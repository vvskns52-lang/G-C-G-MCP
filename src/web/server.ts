import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import http, { type IncomingMessage, type ServerResponse } from "node:http";
import path from "node:path";
import { ParallelCompareEngine } from "../pipeline/compare.js";
import { PipelineEngine } from "../pipeline/engine.js";
import { getPreset, listPresets } from "../pipeline/presets.js";
import { checkAllProviders, type ModelId } from "../providers/index.js";
import { getDashboardHtml } from "./dashboard.js";

export interface WebServerOptions {
  port?: number;
  host?: string;
  runsDir?: string;
  contextDir?: string;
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

export function createWebDashboardServer(options: WebServerOptions = {}): http.Server {
  const runsDir = path.resolve(options.runsDir ?? ".gcg-runs");
  const contextDir = path.resolve(options.contextDir ?? ".gcg-context");

  const pipelineEngine = new PipelineEngine();
  const compareEngine = new ParallelCompareEngine();

  return http.createServer(async (req, res) => {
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

      if (req.method === "POST" && pathname === "/api/pipeline/run") {
        const body = await readJsonBody<{
          task?: string;
          presetId?: string;
          dryRun?: boolean;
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

        const result = await pipelineEngine.run(preset, body.task, {
          outputDir: runsDir,
          dryRun: Boolean(body.dryRun),
        });
        sendJson(res, 200, result);
        return;
      }

      if (req.method === "POST" && pathname === "/api/compare/run") {
        const body = await readJsonBody<{
          prompt?: string;
          models?: ModelId[];
          synthesizeBy?: ModelId | "none";
          dryRun?: boolean;
        }>(req);

        if (!body.prompt?.trim()) {
          sendJson(res, 400, { error: "prompt is required" });
          return;
        }

        const result = await compareEngine.run(body.prompt, {
          models: body.models,
          synthesizeBy: body.synthesizeBy,
          outputDir: runsDir,
          dryRun: Boolean(body.dryRun),
        });
        sendJson(res, 200, result);
        return;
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
        try {
          const report = await readFile(reportPath, "utf8");
          sendJson(res, 200, { runId, report });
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
}

export function startWebDashboard(options: WebServerOptions = {}): Promise<{ url: string; server: http.Server }> {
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
