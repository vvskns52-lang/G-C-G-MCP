import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createDefaultProviders, type ModelId, type ModelProvider } from "../providers/index.js";

export interface SubtaskSpec {
  id: string;
  title: string;
  model: ModelId;
  instruction: string;
}

export interface SubtaskOutcome {
  subtask: SubtaskSpec;
  status: "fulfilled" | "rejected";
  output: string;
  durationMs: number;
  error?: string;
}

export interface DivideConquerOptions {
  plannerModel?: ModelId;
  integratorModel?: ModelId;
  availableWorkers?: ModelId[];
  cwd?: string;
  outputDir?: string;
  dryRun?: boolean;
  timeoutMs?: number;
  onProgress?: (message: string, subtasks?: SubtaskSpec[], outcomes?: SubtaskOutcome[]) => void;
}

export interface DivideConquerResult {
  runId: string;
  task: string;
  plannerModel: ModelId;
  integratorModel: ModelId;
  subtasks: SubtaskSpec[];
  outcomes: SubtaskOutcome[];
  integratedOutput: string;
  totalDurationMs: number;
  reportPath?: string;
}

export function parseSubtasksPlan(raw: string, allowedModels: ModelId[]): SubtaskSpec[] {
  const fenced = raw.match(/```json\s*\n([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : raw.match(/\[[\s\S]*\]/)?.[0];
  const fallbackModel = allowedModels[0] ?? "claude";

  if (candidate) {
    try {
      const parsed = JSON.parse(candidate) as Array<{
        id?: string;
        title?: string;
        model?: string;
        instruction?: string;
      }>;
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.slice(0, 4).map((item, idx) => {
          const requested = String(item.model ?? "").toLowerCase() as ModelId;
          const model = allowedModels.includes(requested)
            ? requested
            : allowedModels[idx % allowedModels.length] ?? fallbackModel;
          return {
            id: item.id || `part-${idx + 1}`,
            title: item.title || `하위 작업 ${idx + 1}`,
            model,
            instruction: item.instruction || String(item.title ?? ""),
          };
        });
      }
    } catch {
      // fall back below
    }
  }

  return [
    {
      id: "architecture",
      title: "구조 및 데이터 설계",
      model: allowedModels[0] ?? "gpt",
      instruction: "전체 구조와 핵심 스펙, 데이터/컴포넌트 설계를 작성하세요.",
    },
    {
      id: "implementation",
      title: "핵심 구현 및 인터랙션",
      model: allowedModels[1] ?? allowedModels[0] ?? "claude",
      instruction: "핵심 기능과 사용자 인터페이스 구현 코드를 작성하세요.",
    },
    {
      id: "qa-polish",
      title: "세부 설명·엣지 케이스·최적화",
      model: allowedModels[2] ?? allowedModels[0] ?? "antigravity",
      instruction: "상세 콘텐츠, 예외 처리, 품질 보강 포인트를 작성하세요.",
    },
  ];
}

function buildDivideConquerReport(res: DivideConquerResult): string {
  const lines = [
    "# G-C-G Divide & Conquer (Multi-Agent Split) Report",
    "",
    `- **Run ID**: \`${res.runId}\``,
    `- **Planner**: \`${res.plannerModel}\` / **Integrator**: \`${res.integratorModel}\``,
    `- **Subtasks**: ${res.subtasks.length}`,
    `- **Total Duration**: ${(res.totalDurationMs / 1000).toFixed(2)}s`,
    "",
    "## Original Task",
    "",
    res.task,
    "",
    "## Parallel Worker Outputs",
    "",
  ];

  for (const o of res.outcomes) {
    lines.push(
      "---",
      "",
      `### [${o.subtask.model.toUpperCase()}] ${o.subtask.title} (${(o.durationMs / 1000).toFixed(2)}s)`,
      "",
      o.status === "fulfilled" ? o.output : `> ERROR: ${o.error}`,
      ""
    );
  }

  lines.push(
    "---",
    "",
    `## Final Integrated Deliverable (${res.integratorModel.toUpperCase()})`,
    "",
    res.integratedOutput,
    ""
  );

  return lines.join("\n");
}

export class DivideConquerEngine {
  constructor(private readonly providers: Record<ModelId, ModelProvider> = createDefaultProviders()) {}

  async run(task: string, options: DivideConquerOptions = {}): Promise<DivideConquerResult> {
    const start = Date.now();
    const plannerModel = options.plannerModel ?? "gpt";
    const integratorModel = options.integratorModel ?? "claude";
    const availableWorkers: ModelId[] = options.availableWorkers?.length
      ? options.availableWorkers
      : ["gpt", "claude", "antigravity"];

    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const runId = `${stamp}_divide-conquer`;

    const planner = this.providers[plannerModel];
    const integrator = this.providers[integratorModel];
    if (!planner || !integrator) {
      throw new Error(`Invalid planner ("${plannerModel}") or integrator ("${integratorModel}").`);
    }

    // 1. Plan & decompose into independent parallel subtasks
    options.onProgress?.(`[1/3] ${plannerModel.toUpperCase()}가 작업을 독립적인 전문 파트로 분해 중...`);

    let subtasks: SubtaskSpec[];
    if (options.dryRun) {
      subtasks = [
        {
          id: "spec-data",
          title: "핵심 구조 및 스펙 데이터 설계",
          model: availableWorkers[0] ?? "gpt",
          instruction: `${task} — 핵심 구성 요소와 기능별 구조 데이터를 정리하세요.`,
        },
        {
          id: "ui-code",
          title: "인터랙티브 UI/시각화 구현",
          model: availableWorkers[1] ?? availableWorkers[0] ?? "claude",
          instruction: `${task} — 시각적으로 뛰어난 UI 레이아웃과 인터랙션 코드를 작성하세요.`,
        },
        {
          id: "detail-qa",
          title: "심층 설명 콘텐츠 및 검증 포인트",
          model: availableWorkers[2] ?? availableWorkers[0] ?? "antigravity",
          instruction: `${task} — 사용자가 이해하기 쉬운 상세 설명과 품질 검수 체크리스트를 작성하세요.`,
        },
      ];
    } else {
      const planPrompt = [
        "## 목표 작업",
        task,
        "",
        `사용 가능한 작업자 모델: ${availableWorkers.join(", ")}`,
        "위 작업을 서로 겹치지 않는 3개의 전문 파트(예: 구조/데이터 설계, UI/코드 구현, 심층 콘텐츠/검증)로 나누고, 각 파트에 가장 적합한 모델을 배정하세요.",
        "반드시 아래 JSON 배열만 ```json 코드 블록 안에 출력하세요:",
        "```json",
        "[",
        '  { "id": "part1", "title": "파트 제목", "model": "gpt", "instruction": "구체적 작업 지시" }',
        "]",
        "```",
      ].join("\n");

      const planRes = await planner.run(planPrompt, {
        cwd: options.cwd,
        timeoutMs: options.timeoutMs,
        systemPrompt:
          "당신은 멀티 에이전트 프로젝트 매니저입니다. 큰 작업을 병렬 처리 가능한 명확한 하위 작업으로 분해하세요.",
      });
      subtasks = parseSubtasksPlan(planRes.output, availableWorkers);
    }

    // 2. Execute subtasks in parallel across specialized models
    options.onProgress?.(
      `[2/3] ${subtasks.length}개 전문 파트를 병렬 분업 실행 중 (${subtasks.map((s) => s.model.toUpperCase()).join(" + ")})...`,
      subtasks
    );

    const completedOutcomes: SubtaskOutcome[] = [];
    const outcomes = await Promise.all(
      subtasks.map(async (subtask): Promise<SubtaskOutcome> => {
        const worker = this.providers[subtask.model];
        const t0 = Date.now();
        try {
          const res = await worker.run(
            `## 전체 프로젝트 목표\n${task}\n\n## 당신의 담당 파트: ${subtask.title}\n${subtask.instruction}`,
            {
              cwd: options.cwd,
              timeoutMs: options.timeoutMs,
              dryRun: options.dryRun,
              systemPrompt: `당신은 "${subtask.title}" 전담 전문가입니다. 로컬 디스크에 파일을 직접 쓰지 말고, 다른 파트의 결과물과 결합하기 쉽도록 담당 파트를 깊이 있고 명확하게 작성하세요.`,
            }
          );
          const outcome: SubtaskOutcome = {
            subtask,
            status: "fulfilled",
            output: res.output,
            durationMs: res.durationMs,
          };
          completedOutcomes.push(outcome);
          options.onProgress?.(
            `[2/3] 분업 진행 중 (${completedOutcomes.length}/${subtasks.length} 완료: ${subtask.title})`,
            subtasks,
            [...completedOutcomes]
          );
          return outcome;
        } catch (err) {
          const outcome: SubtaskOutcome = {
            subtask,
            status: "rejected",
            output: "",
            durationMs: Date.now() - t0,
            error: err instanceof Error ? err.message : String(err),
          };
          completedOutcomes.push(outcome);
          return outcome;
        }
      })
    );

    // 3. Integrate all worker outputs into one unified deliverable
    options.onProgress?.(
      `[3/3] ${integratorModel.toUpperCase()}가 분업 결과물을 하나로 최종 통합 중...`,
      subtasks,
      outcomes
    );

    const integratePrompt = [
      "## 원래 프로젝트 목표",
      task,
      "",
      "## 각 전문 모델이 병렬로 작성한 파트별 결과물",
      ...outcomes.flatMap((o) => [
        `### [${o.subtask.model.toUpperCase()}] ${o.subtask.title}`,
        o.status === "fulfilled" ? o.output : `(실패: ${o.error})`,
        "",
      ]),
      "위 파트별 결과물들의 장점을 모두 살려 하나의 완성된 최종 결과물(HTML 요청 시 단일 ```html ... ``` 코드 블록)로 완벽하게 통합해 주세요.",
    ].join("\n");

    const integratedRes = await integrator.run(integratePrompt, {
      cwd: options.cwd,
      timeoutMs: options.timeoutMs,
      dryRun: options.dryRun,
      systemPrompt:
        "당신은 수석 통합 아키텍트입니다. 여러 전문가의 산출물을 누락 없이 매끄럽게 하나로 결합하세요. 로컬 디스크에 파일을 직접 쓰지 말고 완성본을 직접 출력하세요.",
    });

    const result: DivideConquerResult = {
      runId,
      task,
      plannerModel,
      integratorModel,
      subtasks,
      outcomes,
      integratedOutput: integratedRes.output,
      totalDurationMs: Date.now() - start,
    };

    if (options.outputDir) {
      const runDir = path.resolve(options.outputDir, runId);
      await mkdir(runDir, { recursive: true });
      const reportPath = path.join(runDir, "report.md");
      await writeFile(reportPath, buildDivideConquerReport(result), "utf8");
      result.reportPath = reportPath;
    }

    return result;
  }
}
