import type { ModelId, ProviderResult } from "../providers/types.js";

export interface PipelineStep {
  /** Unique identifier for referencing this step's output via {{steps.<id>.output}} */
  id: string;
  /** Human-readable title for logs and reports */
  title: string;
  /** Which model executes this step */
  model: ModelId;
  /** Role instructions sent as the system prompt */
  systemPrompt: string;
  /**
   * Prompt template supporting placeholders:
   * - {{input}}: original user task
   * - {{previous}}: output of the immediately preceding step
   * - {{steps.<id>.output}}: output of any previous step by id
   */
  promptTemplate: string;
}

export interface PipelineDefinition {
  id: string;
  name: string;
  description: string;
  steps: PipelineStep[];
}

export interface StepExecutionResult {
  step: PipelineStep;
  renderedPrompt: string;
  result: ProviderResult;
}

export interface PipelineRunOptions {
  cwd?: string;
  outputDir?: string;
  dryRun?: boolean;
  timeoutMs?: number;
  /** Optional MCP server name to persist handoffs via append_handoff */
  sharedContextServer?: string;
  onStepStart?: (step: PipelineStep, index: number, total: number) => void;
  onStepChunk?: (step: PipelineStep, chunk: string) => void;
  onStepComplete?: (stepResult: StepExecutionResult, index: number, total: number) => void;
}

export interface PipelineRunResult {
  runId: string;
  pipeline: PipelineDefinition;
  input: string;
  steps: StepExecutionResult[];
  totalDurationMs: number;
  reportPath?: string;
}
