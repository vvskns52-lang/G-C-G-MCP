import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { CriticLoopEngine, parseCriticEvaluation } from "../src/pipeline/critic-loop.js";
import { DivideConquerEngine } from "../src/pipeline/divide-conquer.js";
import { getDashboardHtml } from "../src/web/dashboard.js";
import { startWebDashboard } from "../src/web/server.js";

const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe("CriticLoopEngine", () => {
  it("parses JSON critic evaluation accurately", () => {
    const ev = parseCriticEvaluation(
      '```json\n{"score":82,"pass":false,"summary":"좋음","issues":["버그1"]}\n```',
      90,
      100
    );
    expect(ev.score).toBe(82);
    expect(ev.pass).toBe(false);
    expect(ev.issues).toEqual(["버그1"]);
  });

  it("iterates until threshold is met in dry-run mode", async () => {
    const outDir = await mkdtemp(path.join(os.tmpdir(), "gcg-critic-"));
    tempDirs.push(outDir);

    const engine = new CriticLoopEngine();
    const res = await engine.run("인터랙티브 HTML 제작", {
      builderModel: "claude",
      criticModel: "gpt",
      threshold: 90,
      maxRounds: 3,
      outputDir: outDir,
      dryRun: true,
    });

    expect(res.rounds).toHaveLength(2);
    expect(res.rounds[0].evaluation.pass).toBe(false);
    expect(res.rounds[1].evaluation.pass).toBe(true);
    expect(res.passed).toBe(true);
    expect(res.finalScore).toBeGreaterThanOrEqual(90);
  });
});

describe("DivideConquerEngine", () => {
  it("splits into parallel subtasks and integrates outputs in dry-run mode", async () => {
    const outDir = await mkdtemp(path.join(os.tmpdir(), "gcg-split-"));
    tempDirs.push(outDir);

    const engine = new DivideConquerEngine();
    const res = await engine.run("개인 재무 대시보드 제작", {
      plannerModel: "gpt",
      integratorModel: "claude",
      availableWorkers: ["gpt", "claude", "antigravity"],
      outputDir: outDir,
      dryRun: true,
    });

    expect(res.subtasks).toHaveLength(3);
    expect(res.outcomes).toHaveLength(3);
    expect(res.outcomes.every((o) => o.status === "fulfilled")).toBe(true);
    expect(res.integratedOutput).toBeTruthy();
  });
});

describe("Dashboard JS syntax & External MCP Hub APIs", () => {
  it("renders valid inline JavaScript in dashboard HTML", () => {
    const html = getDashboardHtml();
    const match = html.match(/<script>([\s\S]*?)<\/script>/);
    expect(match).toBeTruthy();
    expect(() => new Function(match![1])).not.toThrow();
  });

  it("adds, lists, and removes external MCP servers via HTTP API", async () => {
    const tmpRoot = await mkdtemp(path.join(os.tmpdir(), "gcg-hub-"));
    tempDirs.push(tmpRoot);

    const { url, server } = await startWebDashboard({
      port: 0,
      host: "127.0.0.1",
      projectDir: tmpRoot,
    });

    try {
      const listRes = await fetch(url + "/api/mcp/servers");
      expect(listRes.status).toBe(200);
      const listData = (await listRes.json()) as { catalog: Array<{ id: string }> };
      expect(listData.catalog.some((c) => c.id === "playwright")).toBe(true);
      expect(listData.catalog.some((c) => c.id === "filesystem")).toBe(true);

      const addRes = await fetch(url + "/api/mcp/servers/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateId: "memory" }),
      });
      expect(addRes.status).toBe(200);
      const addData = (await addRes.json()) as { configured: Record<string, unknown> };
      expect(addData.configured.memory).toBeTruthy();

      const rmRes = await fetch(url + "/api/mcp/servers/remove", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "memory" }),
      });
      expect(rmRes.status).toBe(200);
      const rmData = (await rmRes.json()) as { configured: Record<string, unknown> };
      expect(rmData.configured.memory).toBeUndefined();
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
