import { AntigravityCliProvider } from "./antigravity.js";
import { ClaudeCliProvider } from "./claude.js";
import { CodexCliProvider } from "./codex.js";
import { GeminiCliProvider } from "./gemini.js";
import type { ModelId, ModelProvider, ProviderHealth } from "./types.js";

export function createDefaultProviders(): Record<ModelId, ModelProvider> {
  return {
    gpt: new CodexCliProvider(),
    claude: new ClaudeCliProvider(),
    gemini: new GeminiCliProvider(),
    antigravity: new AntigravityCliProvider(),
  };
}

export async function checkAllProviders(
  providers: Record<ModelId, ModelProvider> = createDefaultProviders()
): Promise<ProviderHealth[]> {
  return Promise.all([
    providers.gpt.healthCheck(),
    providers.claude.healthCheck(),
    providers.gemini.healthCheck(),
    providers.antigravity.healthCheck(),
  ]);
}

export * from "./types.js";
export { AntigravityCliProvider } from "./antigravity.js";
export { ClaudeCliProvider } from "./claude.js";
export { CodexCliProvider } from "./codex.js";
export { GeminiCliProvider } from "./gemini.js";
