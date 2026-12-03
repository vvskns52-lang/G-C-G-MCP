import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { McpConfigFile, McpServerConfig } from "./client-manager.js";

export interface ExternalMcpTemplate {
  id: string;
  name: string;
  description: string;
  category: "builtin" | "files" | "web" | "dev" | "memory";
  requiresEnv?: Array<{ key: string; label: string; placeholder: string }>;
  buildConfig: (projectDir: string, customEnv?: Record<string, string>) => McpServerConfig;
}

export const EXTERNAL_MCP_CATALOG: ExternalMcpTemplate[] = [
  {
    id: "gcg-shared-context",
    name: "G-C-G 공유 컨텍스트 (내장)",
    description: "GPT, Claude, Gemini, Antigravity가 작업 맥락과 핸드오프를 공유하는 내장 MCP 서버",
    category: "builtin",
    buildConfig: (projectDir) => ({
      command: "node",
      args: [path.join(projectDir, "dist", "mcp", "shared-context-server.js")],
      env: {
        GCG_CONTEXT_DIR: path.join(projectDir, ".gcg-context"),
      },
    }),
  },
  {
    id: "filesystem",
    name: "Filesystem MCP (로컬 파일 제어)",
    description: "지정한 로컬 폴더의 파일을 모델들이 안전하게 읽고·쓰고·검색할 수 있게 연결합니다.",
    category: "files",
    requiresEnv: [
      {
        key: "ALLOWED_DIR",
        label: "허용할 폴더 경로 (비우면 현재 프로젝트 폴더)",
        placeholder: "C:\\Users\\User\\G-C-G-MCP",
      },
    ],
    buildConfig: (projectDir, customEnv) => ({
      command: process.platform === "win32" ? "npx.cmd" : "npx",
      args: ["-y", "@modelcontextprotocol/server-filesystem", customEnv?.ALLOWED_DIR || projectDir],
    }),
  },
  {
    id: "playwright",
    name: "Playwright MCP (실제 브라우저 자동화)",
    description: "실제 웹 브라우저를 열어 페이지 탐색, HTML 렌더링 확인, 스크린샷 캡처를 수행합니다.",
    category: "web",
    buildConfig: () => ({
      command: process.platform === "win32" ? "npx.cmd" : "npx",
      args: ["-y", "@playwright/mcp@latest"],
    }),
  },
  {
    id: "memory",
    name: "Memory MCP (영구 지식 그래프)",
    description: "세션이 바뀌어도 프로젝트 지식, 결정 사항, 사용자 선호를 영구 기억합니다.",
    category: "memory",
    buildConfig: () => ({
      command: process.platform === "win32" ? "npx.cmd" : "npx",
      args: ["-y", "@modelcontextprotocol/server-memory"],
    }),
  },
  {
    id: "github",
    name: "GitHub MCP (레포·이슈·PR 관리)",
    description: "GitHub 이슈 조회, PR 생성, 코드 검색 등을 모델들이 직접 실행합니다.",
    category: "dev",
    requiresEnv: [
      {
        key: "GITHUB_PERSONAL_ACCESS_TOKEN",
        label: "GitHub Personal Access Token",
        placeholder: "ghp_xxxxxxxxxxxx",
      },
    ],
    buildConfig: (_projectDir, customEnv) => ({
      command: process.platform === "win32" ? "npx.cmd" : "npx",
      args: ["-y", "@modelcontextprotocol/server-github"],
      env: {
        GITHUB_PERSONAL_ACCESS_TOKEN: customEnv?.GITHUB_PERSONAL_ACCESS_TOKEN || "",
      },
    }),
  },
];

export async function readLocalMcpConfig(configPath: string): Promise<McpConfigFile> {
  try {
    const raw = await readFile(configPath, "utf8");
    const parsed = JSON.parse(raw) as McpConfigFile;
    return { servers: parsed.servers ?? {} };
  } catch {
    return { servers: {} };
  }
}

export async function writeLocalMcpConfig(
  configPath: string,
  config: McpConfigFile
): Promise<void> {
  await writeFile(configPath, JSON.stringify(config, null, 2) + "\n", "utf8");
}

export function getExternalMcpTemplate(id: string): ExternalMcpTemplate | undefined {
  return EXTERNAL_MCP_CATALOG.find((t) => t.id === id);
}
