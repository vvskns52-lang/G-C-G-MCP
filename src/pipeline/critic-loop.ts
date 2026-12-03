import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createDefaultProviders, type ModelId, type ModelProvider } from "../providers/index.js";

export interface CriticEvaluation {
  score: number;
  pass: boolean;
  summary: string;
  issues: string[];
  rawOutput: string;
  durationMs: number;
}

export interface CriticLoopRound {
  round: number;
  buildOutput: string;
  buildDurationMs: number;
  evaluation: CriticEvaluation;
}

export interface CriticLoopOptions {
  builderModel?: ModelId;
  criticModel?: ModelId;
  threshold?: number;
  maxRounds?: number;
  cwd?: string;
  outputDir?: string;
  dryRun?: boolean;
  timeoutMs?: number;
  onProgress?: (message: string, rounds: CriticLoopRound[]) => void;
}

export interface CriticLoopResult {
  runId: string;
  task: string;
  builderModel: ModelId;
  criticModel: ModelId;
  threshold: number;
  passed: boolean;
  finalOutput: string;
  finalScore: number;
  rounds: CriticLoopRound[];
  totalDurationMs: number;
  reportPath?: string;
}

/**
 * Extracts structured JSON evaluation from critic model output.
 */
export function parseCriticEvaluation(
  raw: string,
  threshold: number,
  durationMs: number
): CriticEvaluation {
  const fenced = raw.match(/```json\s*\n([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : raw.match(/\{[\s\S]*"score"[\s\S]*\}/)?.[0];

  if (candidate) {
    try {
      const parsed = JSON.parse(candidate) as {
        score?: number;
        pass?: boolean;
        summary?: string;
        issues?: string[];
      };
      const score = Math.max(0, Math.min(100, Number(parsed.score ?? 0)));
      const pass = typeof parsed.pass === "boolean" ? parsed.pass && score >= threshold : score >= threshold;
      return {
        score,
        pass,
        summary: String(parsed.summary ?? ""),
        issues: Array.isArray(parsed.issues) ? parsed.issues.map(String) : [],
        rawOutput: raw,
        durationMs,
      };
    } catch {
      // fall through to heuristic parsing
    }
  }

  const scoreMatch = raw.match(/(\d{1,3})\s*(?:점|\/\s*100)/);
  const score = scoreMatch ? Math.min(100, Number(scoreMatch[1])) : 75;
  return {
    score,
    pass: score >= threshold,
    summary: raw.slice(0, 240),
    issues: score < threshold ? ["채점 모델의 피드백을 반영해 전반적인 완성도를 보완하세요."] : [],
    rawOutput: raw,
    durationMs,
  };
}

function buildCriticReport(res: CriticLoopResult): string {
  const lines = [
    "# G-C-G Critic–Fixer Loop Report",
    "",
    `- **Run ID**: \`${res.runId}\``,
    `- **Builder**: \`${res.builderModel}\` / **Critic**: \`${res.criticModel}\``,
    `- **Target Score**: ${res.threshold}점 / **Final Score**: ${res.finalScore}점 (${res.passed ? "PASS" : "MAX ROUNDS"})`,
    `- **Rounds**: ${res.rounds.length}`,
    `- **Total Duration**: ${(res.totalDurationMs / 1000).toFixed(2)}s`,
    "",
    "## Task",
    "",
    res.task,
    "",
  ];

  for (const r of res.rounds) {
    lines.push(
      "---",
      "",
      `## Round ${r.round} — Score: ${r.evaluation.score}/100 (${r.evaluation.pass ? "PASS" : "REVISE"})`,
      "",
      `### Critic Summary (${res.criticModel.toUpperCase()})`,
      r.evaluation.summary || "(요약 없음)",
      "",
      ...(r.evaluation.issues.length > 0
        ? ["### Detected Issues", ...r.evaluation.issues.map((i) => `- ${i}`), ""]
        : []),
      `### Builder Output (${res.builderModel.toUpperCase()})`,
      "",
      r.buildOutput,
      ""
    );
  }

  return lines.join("\n");
}

export class CriticLoopEngine {
  constructor(private readonly providers: Record<ModelId, ModelProvider> = createDefaultProviders()) {}

  async run(task: string, options: CriticLoopOptions = {}): Promise<CriticLoopResult> {
    const start = Date.now();
    const builderModel = options.builderModel ?? "claude";
    const criticModel = options.criticModel ?? "gpt";
    const threshold = options.threshold ?? 90;
    const maxRounds = Math.max(1, Math.min(5, options.maxRounds ?? 3));
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const runId = `${stamp}_critic-loop`;

    const builder = this.providers[builderModel];
    const critic = this.providers[criticModel];
    if (!builder || !critic) {
      throw new Error(`Invalid builder ("${builderModel}") or critic ("${criticModel}") model.`);
    }

    const rounds: CriticLoopRound[] = [];
    let currentOutput = "";
    let lastIssues: string[] = [];
    let passed = false;

    for (let round = 1; round <= maxRounds; round++) {
      options.onProgress?.(
        `[Round ${round}/${maxRounds}] ${builderModel.toUpperCase()} ${round === 1 ? "초안 제작" : "결함 수정"} 중...`,
        rounds
      );

      const buildPrompt =
        round === 1
          ? task
          : [
              "## 원래 요청",
              task,
              "",
              "## 직전 버전 결과물",
              currentOutput,
              "",
              `## ${criticModel.toUpperCase()} 검수자가 지적한 결함 목록 (반드시 모두 수정할 것)`,
              ...lastIssues.map((issue, i) => `${i + 1}. ${issue}`),
              "",
              "위 결함들을 모두 해결한 완전한 개선본을 처음부터 끝까지 생략 없이 출력해 주세요.",
            ].join("\n");

      const buildRes = await builder.run(buildPrompt, {
        cwd: options.cwd,
        timeoutMs: options.timeoutMs,
        dryRun: options.dryRun,
        systemPrompt:
          "당신은 최상위 시니어 엔지니어이자 제작자입니다. 로컬 디스크에 직접 파일을 쓰지 말고, 완성된 전체 결과물(HTML 요청 시 단일 ```html ... ``` 코드 블록)을 생략 없이 직접 출력하세요.",
      });

      currentOutput = buildRes.output;

      options.onProgress?.(
        `[Round ${round}/${maxRounds}] ${criticModel.toUpperCase()} 엄격 채점 및 결함 검수 중...`,
        rounds
      );

      let evaluation: CriticEvaluation;
      if (options.dryRun) {
        const mockScore = round === 1 ? 76 : 94;
        evaluation = {
          score: mockScore,
          pass: mockScore >= threshold,
          summary:
            round === 1
              ? "[DRY-RUN] 기본 구조는 좋으나 반응형 레이아웃과 상세 기능 설명 보강이 필요합니다."
              : "[DRY-RUN] 지적된 결함이 모두 반영되어 기준 점수를 통과했습니다.",
          issues:
            round === 1
              ? ["모바일 반응형 스타일 보완 필요", "각 부품별 인터랙티브 설명 툴팁 추가 필요"]
              : [],
          rawOutput: "",
          durationMs: 12,
        };
      } else {
        const criticPrompt = [
          "## 원래 사용자 요청",
          task,
          "",
          `## Round ${round} 제작 결과물`,
          currentOutput,
          "",
          `위 결과물을 (1) 요구사항 충족도, (2) 기술/기능 완성도, (3) 디자인·가독성, (4) 버그·누락 여부 기준으로 100점 만점으로 엄격하게 채점하세요.`,
          `반드시 아래 JSON 형식만 \`\`\`json 코드 블록 안에 출력하세요:`,
          "```json",
          "{",
          '  "score": 85,',
          '  "pass": false,',
          '  "summary": "전반적 평가 1~2문장",',
          '  "issues": ["구체적으로 수정해야 할 결함 1", "결함 2"]',
          "}",
          "```",
          `기준 통과 점수는 ${threshold}점입니다. ${threshold}점 미만이면 pass는 false로 두고 구체적인 수정 지시를 issues 배열에 작성하세요.`,
        ].join("\n");

        const criticRes = await critic.run(criticPrompt, {
          cwd: options.cwd,
          timeoutMs: options.timeoutMs,
          systemPrompt:
            "당신은 냉철하고 꼼꼼한 QA 리드 및 심사위원입니다. 과찬을 피하고 실제 결함과 개선 포인트를 정확히 짚어 JSON으로 채점하세요.",
        });

        evaluation = parseCriticEvaluation(criticRes.output, threshold, criticRes.durationMs);
      }

      rounds.push({
        round,
        buildOutput: currentOutput,
        buildDurationMs: buildRes.durationMs,
        evaluation,
      });

      options.onProgress?.(
        `[Round ${round}/${maxRounds}] 채점 완료: ${evaluation.score}점 (${evaluation.pass ? "PASS" : "수정 필요"})`,
        rounds
      );

      if (evaluation.pass) {
        passed = true;
        break;
      }
      lastIssues =
        evaluation.issues.length > 0
          ? evaluation.issues
          : [evaluation.summary || "완성도와 디테일을 높여 주세요."];
    }

    const result: CriticLoopResult = {
      runId,
      task,
      builderModel,
      criticModel,
      threshold,
      passed,
      finalOutput: currentOutput,
      finalScore: rounds[rounds.length - 1]?.evaluation.score ?? 0,
      rounds,
      totalDurationMs: Date.now() - start,
    };

    if (options.outputDir) {
      const runDir = path.resolve(options.outputDir, runId);
      await mkdir(runDir, { recursive: true });
      const reportPath = path.join(runDir, "report.md");
      await writeFile(reportPath, buildCriticReport(result), "utf8");
      result.reportPath = reportPath;
    }

    return result;
  }
}
