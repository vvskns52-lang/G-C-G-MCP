import type { PipelineDefinition } from "./types.js";

export const PIPELINE_PRESETS: Record<string, PipelineDefinition> = {
  "plan-build-review": {
    id: "plan-build-review",
    name: "GPT 기획 → Claude 구현 → Gemini 리뷰",
    description:
      "GPT가 요구사항과 아키텍처를 설계하고, Claude가 구체적 구현안을 작성하며, Gemini가 전체 정합성과 엣지 케이스를 리뷰합니다.",
    steps: [
      {
        id: "plan",
        title: "기획 및 아키텍처 설계",
        model: "gpt",
        systemPrompt:
          "당신은 시니어 소프트웨어 아키텍트입니다. 사용자의 요구사항을 명확한 목표, 핵심 기능, 파일/모듈 구조, 구현 체크리스트로 구조화해 주세요. 불필요한 서론 없이 실전 중심의 마크다운 설계서를 작성하세요.",
        promptTemplate: "다음 작업을 위한 상세 구현 계획을 수립해 주세요:\n\n{{input}}",
      },
      {
        id: "build",
        title: "구현 초안 작성",
        model: "claude",
        systemPrompt:
          "당신은 시니어 풀스택 엔지니어입니다. 앞선 설계서를 바탕으로 깔끔하고 유지보수하기 좋은 완성 코드를 작성하세요. 로컬 디스크에 파일을 직접 쓰거나 셸 명령을 실행하지 말고, 완성된 전체 코드를 마크다운 코드 블록(예: ```html ... ```)으로 응답에 직접 출력하세요.",
        promptTemplate: [
          "## 원래 요청",
          "{{input}}",
          "",
          "## GPT 아키텍트 설계서",
          "{{steps.plan.output}}",
          "",
          "위 설계서를 바탕으로 핵심 구현 코드와 사용 예시를 작성해 주세요.",
        ].join("\n"),
      },
      {
        id: "review",
        title: "교차 검증 및 최종 정리",
        model: "gemini",
        systemPrompt:
          "당신은 꼼꼼한 테크 리드이자 코드 리뷰어입니다. 원래 요청과 설계서, 구현안을 대조하여 누락된 요구사항, 잠재적 버그/보안 이슈, 개선 포인트를 짚고 최종 실행 요약본을 제시하세요.",
        promptTemplate: [
          "## 원래 요청",
          "{{input}}",
          "",
          "## 1단계: GPT 설계서",
          "{{steps.plan.output}}",
          "",
          "## 2단계: Claude 구현안",
          "{{steps.build.output}}",
          "",
          "전체 결과물을 리뷰하고, 개선할 점과 최종 정리본을 작성해 주세요.",
        ].join("\n"),
      },
    ],
  },

  "research-plan-code": {
    id: "research-plan-code",
    name: "Gemini 리서치 → GPT 기획 → Claude 구현",
    description:
      "Gemini가 넓은 관점에서 배경 지식과 대안을 조사하고, GPT가 최적의 계획을 선정하며, Claude가 최종 구현을 맡습니다.",
    steps: [
      {
        id: "research",
        title: "배경 조사 및 대안 비교",
        model: "gemini",
        systemPrompt:
          "당신은 기술 리서처입니다. 주제와 관련된 핵심 개념, 최신 베스트 프랙티스, 가능한 접근법 2~3가지와 장단점을 표로 정리해 주세요.",
        promptTemplate: "다음 주제에 대해 기술 리서치와 접근 대안을 정리해 주세요:\n\n{{input}}",
      },
      {
        id: "plan",
        title: "최적안 선정 및 실행 계획",
        model: "gpt",
        systemPrompt:
          "당신은 프로덕트/기술 기획자입니다. 리서치 결과를 평가해 가장 현실적이고 효과적인 1개 방안을 선택하고, 단계별 실행 계획을 작성하세요.",
        promptTemplate: [
          "## 원래 요청",
          "{{input}}",
          "",
          "## Gemini 리서치 결과",
          "{{steps.research.output}}",
          "",
          "가장 적합한 방안을 선정하고 구체적인 설계/작업 계획을 세워 주세요.",
        ].join("\n"),
      },
      {
        id: "code",
        title: "최종 구현 및 문서화",
        model: "claude",
        systemPrompt:
          "당신은 숙련된 개발자입니다. 확정된 계획을 바탕으로 바로 적용 가능한 수준의 결과물과 실행 방법을 작성하세요.",
        promptTemplate: [
          "## 원래 요청",
          "{{input}}",
          "",
          "## 확정된 실행 계획",
          "{{steps.plan.output}}",
          "",
          "이 계획에 따라 최종 결과물을 작성해 주세요.",
        ].join("\n"),
      },
    ],
  },

  "brainstorm-critique-finalize": {
    id: "brainstorm-critique-finalize",
    name: "Gemini 브레인스토밍 → Claude 비평 → GPT 최종안",
    description:
      "기획/콘텐츠/아이디어 작업에 특화된 파이프라인입니다. 발산(Gemini) → 날카로운 피드백(Claude) → 구조화된 최종안(GPT) 순으로 진행합니다.",
    steps: [
      {
        id: "brainstorm",
        title: "아이디어 발산",
        model: "gemini",
        systemPrompt:
          "당신은 창의적인 전략가입니다. 기존 틀을 깨는 다양한 아이디어와 구체적인 시나리오를 풍부하게 제안하세요.",
        promptTemplate: "다음 주제로 창의적인 아이디어를 다양하게 제안해 주세요:\n\n{{input}}",
      },
      {
        id: "critique",
        title: "현실성 검증 및 비평",
        model: "claude",
        systemPrompt:
          "당신은 냉철한 비평가입니다. 제안된 아이디어들의 약점, 리스크, 실행 난이도를 객관적으로 분석하고 가장 유망한 후보를 추려 주세요.",
        promptTemplate: [
          "## 원래 주제",
          "{{input}}",
          "",
          "## Gemini 아이디어 목록",
          "{{steps.brainstorm.output}}",
          "",
          "각 아이디어를 냉정하게 평가하고 보완점을 제시해 주세요.",
        ].join("\n"),
      },
      {
        id: "finalize",
        title: "최종 실행안 정리",
        model: "gpt",
        systemPrompt:
          "당신은 실행 중심의 총괄 디렉터입니다. 앞선 아이디어와 비평을 종합해 바로 착수할 수 있는 최종 액션 플랜을 작성하세요.",
        promptTemplate: [
          "## 원래 주제",
          "{{input}}",
          "",
          "## 브레인스토밍",
          "{{steps.brainstorm.output}}",
          "",
          "## 비평 및 선별",
          "{{steps.critique.output}}",
          "",
          "위 내용을 종합해 최종 제안서와 실행 로드맵을 완성해 주세요.",
        ].join("\n"),
      },
    ],
  },
};

export function getPreset(id: string): PipelineDefinition | undefined {
  return PIPELINE_PRESETS[id];
}

export function listPresets(): PipelineDefinition[] {
  return Object.values(PIPELINE_PRESETS);
}
