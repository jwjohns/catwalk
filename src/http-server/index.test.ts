import { describe, it, expect, afterAll } from "bun:test";
import { server } from "./index";

const appUrl = `http://${server.hostname}:${server.port}`;

describe("HTTP Server", () => {
  afterAll(() => {
    server.stop();
  });

  it("should return 200 OK for GET /healthz", async () => {
    const response = await fetch(`${appUrl}/healthz`);
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(text).toBe("OK");
  });

  it("should return 404 for non-existent routes", async () => {
    const response = await fetch(`${appUrl}/nonexistent`);
    expect(response.status).toBe(404);
  });

  describe("/providers endpoint", () => {
    it("should return 200 and JSON for GET /providers", async () => {
      const response = await fetch(`${appUrl}/providers`);
      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Type")).toBe("application/json");
      const body = await response.json();
      expect(Array.isArray(body)).toBe(true);
      expect(body.length).toBeGreaterThan(0);
    });

    it("should return 405 for POST /providers", async () => {
      const response = await fetch(`${appUrl}/providers`, { method: "POST" });
      expect(response.status).toBe(405);
    });

    it("should return 200 for HEAD /providers", async () => {
        const response = await fetch(`${appUrl}/providers`, { method: "HEAD" });
        expect(response.status).toBe(200);
        const text = await response.text();
        expect(text).toBe("");
    });
  });

  describe("/metrics endpoint", () => {
    // This test now relies on the mock provider defined in index.ts for the 'test' env
    it("should return 200 and mock metrics for GET /metrics", async () => {
        // Other tests have already hit the /providers endpoint, so the counter should be > 0.
        const response = await fetch(`${appUrl}/metrics`);
        expect(response.status).toBe(200);
        const text = await response.text();

        // Use a regex to make the test more robust to execution order.
        // Check that the metric exists and its value is a number > 0.
        const match = text.match(/catwalk_providers_requests_total (\d+)/);
        expect(match).not.toBeNull();
        if (match) {
            const count = parseInt(match[1], 10);
            expect(count).toBeGreaterThan(0);
        }
    });
  });
});
