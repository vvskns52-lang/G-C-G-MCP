import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { PipelineEngine, renderPromptTemplate } from "../src/pipeline/engine.js";
import { getPreset } from "../src/pipeline/presets.js";

const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe("renderPromptTemplate", () => {
  it("replaces input, previous, and named step outputs", () => {
    const rendered = renderPromptTemplate(
      "Task: {{input}}\nPrev: {{previous}}\nPlan: {{steps.plan.output}}",
      {
        input: "Build a todo app",
        previous: "Claude output",
        steps: { plan: "GPT plan" },
      }
    );

    expect(rendered).toBe("Task: Build a todo app\nPrev: Claude output\nPlan: GPT plan");
  });
});

describe("PipelineEngine (dry-run)", () => {
  it("runs plan-build-review sequentially and writes markdown report", async () => {
    const outDir = await mkdtemp(path.join(os.tmpdir(), "gcg-test-"));
    tempDirs.push(outDir);

    const preset = getPreset("plan-build-review")!;
    const engine = new PipelineEngine();

    const result = await engine.run(preset, "간단한 CLI 메모 앱 설계", {
      dryRun: true,
      outputDir: outDir,
    });

    expect(result.steps).toHaveLength(3);
    expect(result.steps.map((s) => s.step.model)).toEqual(["gpt", "claude", "gemini"]);
    expect(result.steps[1].renderedPrompt).toContain("[DRY-RUN] GPT (Codex CLI)");
    expect(result.steps[2].renderedPrompt).toContain("[DRY-RUN] Claude (Claude Code CLI)");
    expect(result.reportPath).toBeTruthy();

    const report = await readFile(result.reportPath!, "utf8");
    expect(report).toContain("# G-C-G Pipeline Report");
    expect(report).toContain("간단한 CLI 메모 앱 설계");
    expect(report).toContain("Gemini (Gemini CLI)");
  });
});
