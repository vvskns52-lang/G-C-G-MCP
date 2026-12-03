export type ModelId = "gpt" | "claude" | "gemini" | "antigravity";

export interface ProviderRunOptions {
  /** Working directory for the CLI subprocess */
  cwd?: string;
  /** Optional system/role instruction prepended to the prompt */
  systemPrompt?: string;
  /** Execution timeout in milliseconds (default: 5 minutes) */
  timeoutMs?: number;
  /** Stream stdout chunks as they arrive */
  onChunk?: (chunk: string) => void;
  /** If true, simulates execution without invoking the external CLI */
  dryRun?: boolean;
}

export interface ProviderResult {
  model: ModelId;
  providerName: string;
  output: string;
  stderr: string;
  durationMs: number;
  command: string;
  dryRun: boolean;
}

export interface ProviderHealth {
  model: ModelId;
  providerName: string;
  binary: string;
  available: boolean;
  version?: string;
  installHint: string;
}

export interface ModelProvider {
  readonly model: ModelId;
  readonly name: string;
  readonly binary: string;
  readonly installHint: string;
  run(prompt: string, options?: ProviderRunOptions): Promise<ProviderResult>;
  healthCheck(): Promise<ProviderHealth>;
}
