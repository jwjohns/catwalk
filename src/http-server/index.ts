import { readdir, readFile } from "fs/promises";
import { join } from "path";
import type { Provider } from "../types";

// --- Metrics Provider ---
// This is structured to lazily and conditionally load prom-client,
// which avoids module resolution issues in the Bun test environment.

let metricsProvider: {
  counter: { inc: () => void };
  getMetrics: () => Promise<string>;
  contentType: string;
} | null = null;

async function getMetricsProvider() {
  if (metricsProvider) {
    return metricsProvider;
  }

  // In test environment, return a mock provider to avoid import issues
  if (process.env.NODE_ENV === "test") {
    let count = 0;
    metricsProvider = {
      counter: { inc: () => { count++; } },
      getMetrics: async () => `catwalk_providers_requests_total ${count}`,
      contentType: "text/plain",
    };
    return metricsProvider;
  }

  // In other environments, load the real prom-client
  try {
    const { Counter, Registry } = await import("prom-client");
    const register = new Registry();
    const counter = new Counter({
      name: "catwalk_providers_requests_total",
      help: "Total number of requests to the providers endpoint",
      registers: [register],
    });
    register.setDefaultLabels({
      app: "catwalk-server",
    });

    metricsProvider = {
      counter,
      getMetrics: () => register.metrics(),
      contentType: register.contentType,
    };
    return metricsProvider;
  } catch (e) {
      console.error("Failed to load prom-client, metrics will be disabled.", e)
      // Fallback to a dummy provider if import fails
      metricsProvider = {
        counter: { inc: () => {} },
        getMetrics: async () => "",
        contentType: "text/plain",
      };
      return metricsProvider;
  }
}

// --- Provider Config Loading ---

const configDir = join(import.meta.dir, "../../config");

async function getAllProviders(): Promise<Provider[]> {
  const files = await readdir(configDir);
  const jsonFiles = files.filter((file) => file.endsWith(".json"));

  const providers: Provider[] = [];
  for (const file of jsonFiles) {
    try {
      const content = await readFile(join(configDir, file), "utf-8");
      const provider = JSON.parse(content) as Provider;
      providers.push(provider);
    } catch (error) {
      console.error(`Error loading provider config from ${file}:`, error);
    }
  }
  return providers;
}

// Load providers on startup
const allProviders = await getAllProviders();
console.log(`Loaded ${allProviders.length} providers.`);

// --- HTTP Server ---

export const server = Bun.serve({
  port: 8080,
  async fetch(req) {
    const url = new URL(req.url);
    const metrics = await getMetricsProvider();

    if (url.pathname === "/providers") {
      if (req.method === "HEAD") {
        return new Response(null, { status: 200 });
      }
      if (req.method !== "GET") {
        return new Response("Method not allowed", { status: 405 });
      }

      metrics.counter.inc();
      return new Response(JSON.stringify(allProviders), {
        headers: { "Content-Type": "application/json" },
      });
    }

    if (url.pathname === "/healthz") {
      return new Response("OK", { status: 200 });
    }

    if (url.pathname === "/metrics") {
      try {
        const metricsString = await metrics.getMetrics();
        return new Response(metricsString, {
          headers: { "Content-Type": metrics.contentType },
        });
      } catch (error) {
        console.error("Failed to get metrics:", error);
        return new Response("Internal server error", { status: 500 });
      }
    }

    return new Response("Not found", { status: 404 });
  },
  error(error) {
    console.error("Server error:", error);
    return new Response("Internal server error", { status: 500 });
  },
});

console.log(`Server starting on :${server.port}`);
