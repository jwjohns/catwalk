import type { Model, Provider } from "../types";

// Types for the OpenRouter API response
// Based on the Go structs in cmd/openrouter/main.go

export interface OpenRouterPricing {
  prompt: string;
  completion: string;
  request: string;
  image: string;
  web_search: string;
  internal_reasoning: string;
  input_cache_read: string;
  input_cache_write: string;
}

export interface OpenRouterArchitecture {
  modality: string;
  input_modalities: string[];
  output_modalities: string[];
  tokenizer: string;
  instruct_type: string | null;
}

export interface OpenRouterTopProvider {
  context_length: number;
  max_completion_tokens: number | null;
  is_moderated: boolean;
}

export interface OpenRouterModel {
  id: string;
  canonical_slug: string;
  hugging_face_id: string;
  name: string;
  created: number;
  description: string;
  context_length: number;
  architecture: OpenRouterArchitecture;
  pricing: OpenRouterPricing;
  top_provider: OpenRouterTopProvider;
  supported_parameters: string[];
}

export interface OpenRouterModelsResponse {
  data: OpenRouterModel[];
}

export interface OpenRouterEndpoint {
  name: string;
  context_length: number;
  pricing: OpenRouterPricing;
  provider_name: string;
  tag: string;
  quantization: string | null;
  max_completion_tokens: number | null;
  max_prompt_tokens: number | null;
  supported_parameters: string[];
  status: number;
  uptime_last_30m: number;
}

export interface OpenRouterEndpointsResponse {
  data: {
    id: string;
    name: string;
    created: number;
    description: string;
    endpoints: OpenRouterEndpoint[];
  };
}

const API_BASE_URL = "https://openrouter.ai/api/v1";
const USER_AGENT = "Crush-Client/1.0";

export async function fetchOpenRouterModels(): Promise<OpenRouterModelsResponse> {
  const response = await fetch(`${API_BASE_URL}/models`, {
    headers: { "User-Agent": USER_AGENT },
  });
  if (!response.ok) {
    throw new Error(
      `Failed to fetch OpenRouter models: ${response.status} ${
        response.statusText
      } - ${await response.text()}`
    );
  }
  return response.json();
}

export async function fetchModelEndpoints(
  modelId: string
): Promise<OpenRouterEndpointsResponse | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/models/${modelId}/endpoints`, {
      headers: { "User-Agent": USER_AGENT },
    });
    if (!response.ok) {
      console.warn(
        `Failed to fetch endpoints for ${modelId}: ${response.status} ${
          response.statusText
        } - ${await response.text()}`
      );
      return null;
    }
    return response.json();
  } catch (error) {
    console.warn(`Error fetching endpoints for ${modelId}:`, error);
    return null;
  }
}

export function isBetterEndpoint(
  candidate: OpenRouterEndpoint,
  current: OpenRouterEndpoint
): boolean {
  const candidateHasTools = candidate.supported_parameters.includes("tools");
  const currentHasTools = current.supported_parameters.includes("tools");

  if (candidateHasTools && !currentHasTools) return true;
  if (!candidateHasTools && currentHasTools) return false;

  if (candidate.context_length > current.context_length) return true;
  if (
    candidate.context_length === current.context_length &&
    candidate.uptime_last_30m > current.uptime_last_30m
  ) {
    return true;
  }

  return false;
}

export function selectBestEndpoint(
  endpoints: OpenRouterEndpoint[]
): OpenRouterEndpoint | null {
  if (endpoints.length === 0) return null;

  let best: OpenRouterEndpoint | null = null;

  for (const endpoint of endpoints) {
    if (endpoint.status < 0 || endpoint.uptime_last_30m < 90.0) {
      continue;
    }
    if (best === null) {
      best = endpoint;
      continue;
    }
    if (isBetterEndpoint(endpoint, best)) {
      best = endpoint;
    }
  }

  return best ?? endpoints[0]; // Fallback to the first endpoint
}

function getPricing(pricing: OpenRouterPricing) {
  const safeParseFloat = (val: string) => {
    const num = parseFloat(val);
    return isNaN(num) ? 0.0 : num;
  };

  return {
    costPer1MIn: safeParseFloat(pricing.prompt) * 1_000_000,
    costPer1MOut: safeParseFloat(pricing.completion) * 1_000_000,
    costPer1MInCached: safeParseFloat(pricing.input_cache_write) * 1_000_000,
    costPer1MOutCached: safeParseFloat(pricing.input_cache_read) * 1_000_000,
  };
}

export async function main() {
  console.log("Fetching OpenRouter models...");
  const modelsResp = await fetchOpenRouterModels();
  console.log(`Found ${modelsResp.data.length} models.`);

  const openRouterProvider: Provider = {
    name: "OpenRouter",
    id: "openrouter",
    api_key: "$OPENROUTER_API_KEY",
    api_endpoint: "https://openrouter.ai/api/v1",
    type: "openai",
    default_large_model_id: "anthropic/claude-sonnet-4",
    default_small_model_id: "anthropic/claude-3.5-haiku",
    models: [],
    default_headers: {
      "HTTP-Referer": "https://charm.land",
      "X-Title": "Crush",
    },
  };

  const processedModels: Model[] = [];

  for (const model of modelsResp.data) {
    // Skip non-text models or those without tools support
    if (
      !model.supported_parameters.includes("tools") ||
      !model.architecture.input_modalities.includes("text") ||
      !model.architecture.output_modalities.includes("text")
    ) {
      continue;
    }

    const endpointsResp = await fetchModelEndpoints(model.id);

    if (!endpointsResp) {
      // Fallback to using the original model data if endpoints fetch fails
      console.warn(`Using fallback data for model ${model.id}`);
      const pricing = getPricing(model.pricing);
      const canReason = model.supported_parameters.includes("reasoning");
      const supportsImages =
        model.architecture.input_modalities.includes("image");

      const newModel: Model = {
        id: model.id,
        name: model.name,
        ...pricing,
        context_window:
          model.top_provider.context_length > 0
            ? model.top_provider.context_length
            : model.context_length,
        default_max_tokens:
          model.top_provider.max_completion_tokens != null
            ? Math.floor(model.top_provider.max_completion_tokens / 2)
            : Math.floor(model.context_length / 10),
        can_reason: canReason,
        has_reasoning_efforts: false, // This info is not in the fallback data
        supports_attachments: supportsImages,
      };
      processedModels.push(newModel);
      continue;
    }

    const bestEndpoint = selectBestEndpoint(endpointsResp.data.endpoints);
    if (!bestEndpoint) {
      console.warn(`No suitable endpoint found for ${model.id}`);
      continue;
    }

    // Skip if the best endpoint somehow doesn't support tools
    if (!bestEndpoint.supported_parameters.includes("tools")) {
      continue;
    }

    const pricing = getPricing(bestEndpoint.pricing);
    const canReason = bestEndpoint.supported_parameters.includes("reasoning");
    const supportsImages =
      model.architecture.input_modalities.includes("image");

    const newModel: Model = {
      id: model.id,
      name: model.name,
      ...pricing,
      context_window: bestEndpoint.context_length,
      default_max_tokens:
        bestEndpoint.max_completion_tokens != null
          ? Math.floor(bestEndpoint.max_completion_tokens / 2)
          : Math.floor(bestEndpoint.context_length / 10),
      can_reason: canReason,
      has_reasoning_efforts: false, // This info seems to be missing from endpoints too
      supports_attachments: supportsImages,
    };

    processedModels.push(newModel);
    console.log(
      `Added model ${model.id} with context window ${bestEndpoint.context_length} from provider ${bestEndpoint.provider_name}`
    );
  }

  openRouterProvider.models = processedModels;

  const outputPath = "config/openrouter.json";
  console.log(`Writing config to ${outputPath}...`);

  await Bun.write(outputPath, JSON.stringify(openRouterProvider, null, 2));

  console.log("Config generation complete.");
}

// Run main only when the script is executed directly
if (import.meta.main) {
  main().catch((err) => {
    console.error("An error occurred during config generation:", err);
    process.exit(1);
  });
}
