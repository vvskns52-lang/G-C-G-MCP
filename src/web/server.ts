import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import http, { type IncomingMessage, type ServerResponse } from "node:http";
import path from "node:path";
import { ParallelCompareEngine, type CompareModelOutcome, type CompareRunResult } from "../pipeline/compare.js";
import { PipelineEngine } from "../pipeline/engine.js";
import { getPreset, listPresets } from "../pipeline/presets.js";
import type { PipelineRunResult, StepExecutionResult } from "../pipeline/types.js";
import { checkAllProviders, type ModelId } from "../providers/index.js";
import { getDashboardHtml } from "./dashboard.js";

export interface WebServerOptions {
  port?: number;
  host?: string;
  runsDir?: string;
  contextDir?: string;
}

interface JobState {
  id: string;
  type: "pipeline" | "compare";
  status: "running" | "completed" | "failed";
  statusMessage: string;
  startedAt: number;
  steps?: StepExecutionResult[];
  outcomes?: CompareModelOutcome[];
  result?: PipelineRunResult | CompareRunResult;
  htmlArtifactUrl?: string;
  error?: string;
}

function sendJson(res: ServerResponse, statusCode: number, data: unknown): void {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function readJsonBody<T>(req: IncomingMessage): Promise<T> {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.setEncoding("utf8");
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => {
      try {
        resolve((raw ? JSON.parse(raw) : {}) as T);
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function sanitizeKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9._-]/g, "_");
}

/**
 * Extracts the last fenced ```html ... ``` block (or full <!DOCTYPE html> document) from text.
 */
export function extractHtmlBlock(texts: string[]): string | null {
  for (let i = texts.length - 1; i >= 0; i--) {
    const text = texts[i];
    const fencedMatches = [...text.matchAll(/```html\s*\n([\s\S]*?)```/gi)];
    if (fencedMatches.length > 0) {
      return fencedMatches[fencedMatches.length - 1][1].trim();
    }
    const docMatch = text.match(/<!DOCTYPE html>[\s\S]*<\/html>/i);
    if (docMatch) {
      return docMatch[0].trim();
    }
  }
  return null;
}

export function createWebDashboardServer(options: WebServerOptions = {}): http.Server {
  const runsDir = path.resolve(options.runsDir ?? ".gcg-runs");
  const contextDir = path.resolve(options.contextDir ?? ".gcg-context");

  const pipelineEngine = new PipelineEngine();
  const compareEngine = new ParallelCompareEngine();
  const jobs = new Map<string, JobState>();

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      const pathname = url.pathname;

      if (req.method === "GET" && pathname === "/") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(getDashboardHtml());
        return;
      }

      if (req.method === "GET" && pathname === "/api/doctor") {
        const health = await checkAllProviders();
        sendJson(res, 200, health);
        return;
      }

      if (req.method === "GET" && pathname === "/api/presets") {
        sendJson(res, 200, listPresets());
        return;
      }

      // Async Job Status Polling
      if (req.method === "GET" && pathname.startsWith("/api/jobs/")) {
        const jobId = decodeURIComponent(pathname.slice("/api/jobs/".length));
        const job = jobs.get(jobId);
        if (!job) {
          sendJson(res, 404, { error: "Job not found" });
          return;
        }
        sendJson(res, 200, job);
        return;
      }

      // Start Pipeline (async job by default to prevent browser/HTTP timeouts)
      if (req.method === "POST" && pathname === "/api/pipeline/run") {
        const body = await readJsonBody<{
          task?: string;
          presetId?: string;
          dryRun?: boolean;
          sync?: boolean;
        }>(req);

        if (!body.task?.trim()) {
          sendJson(res, 400, { error: "task is required" });
          return;
        }
        const preset = getPreset(body.presetId || "plan-build-review");
        if (!preset) {
          sendJson(res, 400, { error: `Unknown preset "${body.presetId}"` });
          return;
        }

        if (body.sync) {
          const result = await pipelineEngine.run(preset, body.task, {
            outputDir: runsDir,
            dryRun: Boolean(body.dryRun),
          });
          sendJson(res, 200, result);
          return;
        }

        const jobId = randomUUID();
        const job: JobState = {
          id: jobId,
          type: "pipeline",
          status: "running",
          statusMessage: `파이프라인 시작: ${preset.name}`,
          startedAt: Date.now(),
          steps: [],
        };
        jobs.set(jobId, job);

        void pipelineEngine
          .run(preset, body.task, {
            outputDir: runsDir,
            dryRun: Boolean(body.dryRun),
            onStepStart: (step, idx, total) => {
              job.statusMessage = `[${idx + 1}/${total}] ${step.title} (${step.model.toUpperCase()}) 실행 중...`;
            },
            onStepComplete: (stepRes) => {
              job.steps?.push(stepRes);
            },
          })
          .then(async (result) => {
            job.result = result;
            const html = extractHtmlBlock(result.steps.map((s) => s.result.output));
            if (html && result.reportPath) {
              const htmlPath = path.join(path.dirname(result.reportPath), "output.html");
              await writeFile(htmlPath, html, "utf8");
              job.htmlArtifactUrl = `/runs/${encodeURIComponent(result.runId)}/output.html`;
            }
            job.status = "completed";
            job.statusMessage = `완료 (${(result.totalDurationMs / 1000).toFixed(1)}s) — 리포트 저장됨`;
          })
          .catch((err) => {
            job.status = "failed";
            job.error = err instanceof Error ? err.message : String(err);
            job.statusMessage = `오류: ${job.error}`;
          });

        sendJson(res, 202, { jobId });
        return;
      }

      // Start Parallel Compare (async job by default)
      if (req.method === "POST" && pathname === "/api/compare/run") {
        const body = await readJsonBody<{
          prompt?: string;
          models?: ModelId[];
          synthesizeBy?: ModelId | "none";
          dryRun?: boolean;
          sync?: boolean;
        }>(req);

        if (!body.prompt?.trim()) {
          sendJson(res, 400, { error: "prompt is required" });
          return;
        }

        if (body.sync) {
          const result = await compareEngine.run(body.prompt, {
            models: body.models,
            synthesizeBy: body.synthesizeBy,
            outputDir: runsDir,
            dryRun: Boolean(body.dryRun),
          });
          sendJson(res, 200, result);
          return;
        }

        const jobId = randomUUID();
        const job: JobState = {
          id: jobId,
          type: "compare",
          status: "running",
          statusMessage: "선택한 모델들을 병렬로 실행 중...",
          startedAt: Date.now(),
          outcomes: [],
        };
        jobs.set(jobId, job);

        void compareEngine
          .run(body.prompt, {
            models: body.models,
            synthesizeBy: body.synthesizeBy,
            outputDir: runsDir,
            dryRun: Boolean(body.dryRun),
            onModelComplete: (outcome) => {
              job.outcomes?.push(outcome);
              job.statusMessage = `${outcome.model.toUpperCase()} 완료 (${job.outcomes?.length ?? 0}/${body.models?.length ?? 3})...`;
            },
          })
          .then(async (result) => {
            job.result = result;
            const texts = [
              ...result.outcomes.map((o) => o.result?.output ?? ""),
              result.synthesis?.output ?? "",
            ];
            const html = extractHtmlBlock(texts);
            if (html && result.reportPath) {
              const htmlPath = path.join(path.dirname(result.reportPath), "output.html");
              await writeFile(htmlPath, html, "utf8");
              job.htmlArtifactUrl = `/runs/${encodeURIComponent(result.runId)}/output.html`;
            }
            job.status = "completed";
            job.statusMessage = `완료 (${(result.totalDurationMs / 1000).toFixed(1)}s) — 리포트 저장됨`;
          })
          .catch((err) => {
            job.status = "failed";
            job.error = err instanceof Error ? err.message : String(err);
            job.statusMessage = `오류: ${job.error}`;
          });

        sendJson(res, 202, { jobId });
        return;
      }

      // Serve extracted HTML artifact preview directly in browser
      if (req.method === "GET" && pathname.startsWith("/runs/") && pathname.endsWith("/output.html")) {
        const parts = pathname.split("/").filter(Boolean);
        if (parts.length === 3) {
          const runId = sanitizeKey(decodeURIComponent(parts[1]));
          const htmlPath = path.join(runsDir, runId, "output.html");
          try {
            const html = await readFile(htmlPath, "utf8");
            res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
            res.end(html);
            return;
          } catch {
            sendJson(res, 404, { error: "output.html not found" });
            return;
          }
        }
      }

      // MCP Shared Context browser API
      if (req.method === "GET" && pathname === "/api/mcp/contexts") {
        await mkdir(contextDir, { recursive: true });
        const files = await readdir(contextDir);
        const keys = files.filter((f) => f.endsWith(".json")).map((f) => f.replace(/\.json$/, ""));
        sendJson(res, 200, keys);
        return;
      }

      if (req.method === "GET" && pathname.startsWith("/api/mcp/contexts/")) {
        const key = decodeURIComponent(pathname.slice("/api/mcp/contexts/".length));
        const filePath = path.join(contextDir, `${sanitizeKey(key)}.json`);
        try {
          const raw = await readFile(filePath, "utf8");
          sendJson(res, 200, JSON.parse(raw));
        } catch {
          sendJson(res, 404, { error: `Context "${key}" not found` });
        }
        return;
      }

      if (req.method === "POST" && pathname === "/api/mcp/contexts") {
        const body = await readJsonBody<{
          key?: string;
          author?: string;
          content?: string;
          mode?: "save" | "append";
        }>(req);

        if (!body.key?.trim()) {
          sendJson(res, 400, { error: "key is required" });
          return;
        }

        await mkdir(contextDir, { recursive: true });
        const safeKey = sanitizeKey(body.key);
        const filePath = path.join(contextDir, `${safeKey}.json`);
        const now = new Date().toISOString();
        const author = body.author?.trim() || "user:studio";
        const content = body.content ?? "";

        let record: {
          key: string;
          author: string;
          updatedAt: string;
          content: string;
          history: Array<{ author: string; timestamp: string; content: string }>;
        };

        if (body.mode === "append") {
          try {
            const existing = JSON.parse(await readFile(filePath, "utf8"));
            record = existing;
            record.author = author;
            record.updatedAt = now;
            record.content = `${record.content}\n\n---\n### [${author}] (${now})\n${content}`;
            record.history.push({ author, timestamp: now, content });
          } catch {
            record = {
              key: safeKey,
              author,
              updatedAt: now,
              content: `### [${author}] (${now})\n${content}`,
              history: [{ author, timestamp: now, content }],
            };
          }
        } else {
          record = {
            key: safeKey,
            author,
            updatedAt: now,
            content,
            history: [{ author, timestamp: now, content }],
          };
        }

        await writeFile(filePath, JSON.stringify(record, null, 2), "utf8");
        sendJson(res, 200, { message: `Saved "${safeKey}" (${body.mode ?? "save"})`, record });
        return;
      }

      // Past Runs API
      if (req.method === "GET" && pathname === "/api/runs") {
        await mkdir(runsDir, { recursive: true });
        const entries = await readdir(runsDir, { withFileTypes: true });
        const dirs = entries
          .filter((e) => e.isDirectory())
          .map((e) => e.name)
          .sort()
          .reverse();
        sendJson(res, 200, dirs);
        return;
      }

      if (req.method === "GET" && pathname.startsWith("/api/runs/")) {
        const runId = sanitizeKey(decodeURIComponent(pathname.slice("/api/runs/".length)));
        const reportPath = path.join(runsDir, runId, "report.md");
        let hasHtml = false;
        try {
          await readFile(path.join(runsDir, runId, "output.html"), "utf8");
          hasHtml = true;
        } catch {
          hasHtml = false;
        }
        try {
          const report = await readFile(reportPath, "utf8");
          sendJson(res, 200, {
            runId,
            report,
            htmlArtifactUrl: hasHtml ? `/runs/${encodeURIComponent(runId)}/output.html` : undefined,
          });
        } catch {
          sendJson(res, 404, { error: "Report not found" });
        }
        return;
      }

      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
    }
  });

  // Disable request timeout for long-running sync requests
  server.requestTimeout = 0;
  return server;
}

export function startWebDashboard(
  options: WebServerOptions = {}
): Promise<{ url: string; server: http.Server }> {
  const port = options.port ?? 3333;
  const host = options.host ?? "127.0.0.1";
  const server = createWebDashboardServer(options);

  return new Promise((resolve) => {
    server.listen(port, host, () => {
      const addr = server.address();
      const actualPort = typeof addr === "object" && addr ? addr.port : port;
      resolve({ url: `http://${host}:${actualPort}`, server });
    });
  });
}
