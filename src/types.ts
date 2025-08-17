/**
 * Represents the type of AI provider.
 */
export type ProviderType =
  | "openai"
  | "anthropic"
  | "gemini"
  | "azure"
  | "bedrock"
  | "vertexai";

/**
 * Represents the inference provider identifier.
 */
export type InferenceProviderID =
  | "openai"
  | "anthropic"
  | "gemini"
  | "azure"
  | "bedrock"
  | "vertexai"
  | "xai"
  | "zai"
  | "groq"
  | "openrouter"
  | "lambda"
  | "cerebras"
  | "venice";

/**
 * Represents an AI model configuration.
 * This interface is based on the Go `Model` struct.
 */
export interface Model {
  id: string;
  name: string;
  cost_per_1m_in: number;
  cost_per_1m_out: number;
  cost_per_1m_in_cached: number;
  cost_per_1m_out_cached: number;
  context_window: number;
  default_max_tokens: number;
  can_reason: boolean;
  has_reasoning_efforts: boolean;
  default_reasoning_effort?: string;
  supports_attachments: boolean;
}

/**
 * Represents an AI provider configuration.
 * This interface is based on the Go `Provider` struct.
 */
export interface Provider {
  name: string;
  id: InferenceProviderID;
  api_key?: string;
  api_endpoint?: string;
  type?: ProviderType;
  default_large_model_id?: string;
  default_small_model_id?: string;
  models?: Model[];
  default_headers?: Record<string, string>;
}
