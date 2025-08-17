import { describe, it, expect } from "bun:test";
import { selectBestEndpoint, isBetterEndpoint, type OpenRouterEndpoint } from "./index";

// Partial mock endpoint for testing
const createMockEndpoint = (
  id: string,
  overrides: Partial<OpenRouterEndpoint>
): OpenRouterEndpoint => ({
  name: `endpoint-${id}`,
  context_length: 16000,
  pricing: {
    prompt: "0",
    completion: "0",
    request: "0",
    image: "0",
    web_search: "0",
    internal_reasoning: "0",
    input_cache_read: "0",
    input_cache_write: "0",
  },
  provider_name: "provider",
  tag: "tag",
  quantization: null,
  max_completion_tokens: null,
  max_prompt_tokens: null,
  supported_parameters: ["tools"],
  status: 1,
  uptime_last_30m: 99.9,
  ...overrides,
});

describe("isBetterEndpoint", () => {
  const current = createMockEndpoint("current", {
    context_length: 16000,
    uptime_last_30m: 95,
    supported_parameters: [],
  });

  it("should prefer endpoint with tool support", () => {
    const candidate = createMockEndpoint("candidate", {
      supported_parameters: ["tools"],
    });
    expect(isBetterEndpoint(candidate, current)).toBe(true);
  });

  it("should not prefer endpoint without tool support if current has it", () => {
    const candidate = createMockEndpoint("candidate", {
        supported_parameters: [],
    });
    const currentWithTools = createMockEndpoint("currentWithTools", {
        supported_parameters: ["tools"],
    });
    expect(isBetterEndpoint(candidate, currentWithTools)).toBe(false);
  });

  it("should prefer endpoint with larger context length", () => {
    const candidate = createMockEndpoint("candidate", {
      context_length: 32000,
      supported_parameters: [], // Ensure tool support is same as 'current'
    });
    expect(isBetterEndpoint(candidate, current)).toBe(true);
  });

  it("should prefer endpoint with higher uptime if context length is same", () => {
    const candidate = createMockEndpoint("candidate", {
      context_length: current.context_length,
      uptime_last_30m: 99,
      supported_parameters: [], // Ensure tool support is same as 'current'
    });
    expect(isBetterEndpoint(candidate, current)).toBe(true);
  });

    it("should not prefer endpoint with lower uptime if context length is same", () => {
    const candidate = createMockEndpoint("candidate", {
      context_length: current.context_length,
      uptime_last_30m: 90,
      supported_parameters: [], // FIX: Ensure tool support is same as 'current'
    });
    expect(isBetterEndpoint(candidate, current)).toBe(false);
    });
});


describe("selectBestEndpoint", () => {
  it("should return null for an empty list", () => {
    expect(selectBestEndpoint([])).toBeNull();
  });

  it("should select the only valid endpoint", () => {
    const good = createMockEndpoint("good", { uptime_last_30m: 99 });
    const bad = createMockEndpoint("bad", { uptime_last_30m: 80 });
    expect(selectBestEndpoint([good, bad])).toBe(good);
  });

  it("should select the best among several valid endpoints", () => {
    const e1 = createMockEndpoint("e1", { context_length: 8000 });
    const e2 = createMockEndpoint("e2", { context_length: 32000 }); // best
    const e3 = createMockEndpoint("e3", { context_length: 16000 });
    expect(selectBestEndpoint([e1, e2, e3])).toBe(e2);
  });

  it("should fall back to the first endpoint if none are considered good", () => {
    const e1 = createMockEndpoint("e1", { uptime_last_30m: 10 });
    const e2 = createMockEndpoint("e2", { status: -1 });
    expect(selectBestEndpoint([e1, e2])).toBe(e1);
  });

  it("should prefer tools over other metrics", () => {
    const noTools = createMockEndpoint("no-tools", { supported_parameters: [], context_length: 128000 });
    const withTools = createMockEndpoint("with-tools", { supported_parameters: ["tools"], context_length: 8000 });
    expect(selectBestEndpoint([noTools, withTools])).toBe(withTools);
  });
});
