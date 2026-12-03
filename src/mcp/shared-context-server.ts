#!/usr/bin/env node
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const CONTEXT_DIR = path.resolve(process.env.GCG_CONTEXT_DIR || ".gcg-context");

function sanitizeKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9._-]/g, "_");
}

function getContextPath(key: string): string {
  return path.join(CONTEXT_DIR, `${sanitizeKey(key)}.json`);
}

interface ContextRecord {
  key: string;
  author: string;
  updatedAt: string;
  content: string;
  history: Array<{
    author: string;
    timestamp: string;
    content: string;
  }>;
}

async function ensureDir(): Promise<void> {
  await mkdir(CONTEXT_DIR, { recursive: true });
}

export function createSharedContextServer(): McpServer {
  const server = new McpServer({
    name: "gcg-shared-context",
    version: "0.1.0",
  });

  server.tool(
    "save_context",
    "Save or overwrite a shared context entry so GPT, Claude, and Gemini can share state.",
    {
      key: z.string().min(1).describe("Context identifier (e.g. run-123 or project-spec)"),
      author: z.string().min(1).describe("Model or role name (e.g. gpt-planner, claude-coder)"),
      content: z.string().describe("Markdown or text content to store"),
    },
    async ({ key, author, content }) => {
      await ensureDir();
      const now = new Date().toISOString();
      const record: ContextRecord = {
        key,
        author,
        updatedAt: now,
        content,
        history: [{ author, timestamp: now, content }],
      };
      await writeFile(getContextPath(key), JSON.stringify(record, null, 2), "utf8");
      return {
        content: [
          {
            type: "text",
            text: `Saved context "${key}" by ${author} at ${now}.`,
          },
        ],
      };
    }
  );

  server.tool(
    "append_handoff",
    "Append a stage handoff note to an existing shared context entry.",
    {
      key: z.string().min(1).describe("Context identifier"),
      author: z.string().min(1).describe("Model or role appending the note"),
      content: z.string().describe("Handoff content to append"),
    },
    async ({ key, author, content }) => {
      await ensureDir();
      const filePath = getContextPath(key);
      const now = new Date().toISOString();
      let record: ContextRecord;

      try {
        const raw = await readFile(filePath, "utf8");
        record = JSON.parse(raw) as ContextRecord;
        record.author = author;
        record.updatedAt = now;
        record.content = `${record.content}\n\n---\n### [${author}] (${now})\n${content}`;
        record.history.push({ author, timestamp: now, content });
      } catch {
        record = {
          key,
          author,
          updatedAt: now,
          content: `### [${author}] (${now})\n${content}`,
          history: [{ author, timestamp: now, content }],
        };
      }

      await writeFile(filePath, JSON.stringify(record, null, 2), "utf8");
      return {
        content: [
          {
            type: "text",
            text: `Appended handoff to "${key}" by ${author} (total entries: ${record.history.length}).`,
          },
        ],
      };
    }
  );

  server.tool(
    "get_context",
    "Read a shared context entry by key.",
    {
      key: z.string().min(1).describe("Context identifier to read"),
    },
    async ({ key }) => {
      try {
        const raw = await readFile(getContextPath(key), "utf8");
        const record = JSON.parse(raw) as ContextRecord;
        return {
          content: [
            {
              type: "text",
              text: record.content,
            },
          ],
        };
      } catch {
        return {
          content: [
            {
              type: "text",
              text: `Context "${key}" not found.`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  server.tool("list_contexts", "List all stored shared context keys.", {}, async () => {
    await ensureDir();
    const files = await readdir(CONTEXT_DIR);
    const keys = files
      .filter((f) => f.endsWith(".json"))
      .map((f) => f.replace(/\.json$/, ""));
    return {
      content: [
        {
          type: "text",
          text: keys.length ? keys.join("\n") : "(no shared contexts yet)",
        },
      ],
    };
  });

  return server;
}

export async function startSharedContextServer(): Promise<void> {
  const server = createSharedContextServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

// Run directly when invoked as a standalone script
const isMain =
  process.argv[1] &&
  (process.argv[1].endsWith("shared-context-server.ts") ||
    process.argv[1].endsWith("shared-context-server.js"));

if (isMain) {
  startSharedContextServer().catch((err) => {
    console.error("Failed to start GCG Shared Context MCP Server:", err);
    process.exit(1);
  });
}
