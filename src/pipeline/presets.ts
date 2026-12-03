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

  "gpt-claude": {
    id: "gpt-claude",
    name: "[2모델] GPT 기획 → Claude 구현",
    description:
      "GPT가 빠르게 구조와 요구사항을 설계하고, Claude가 완성된 코드·결과물을 구현하는 2단계 고속 개발 조합입니다.",
    steps: [
      {
        id: "plan",
        title: "핵심 설계",
        model: "gpt",
        systemPrompt:
          "당신은 시니어 소프트웨어 아키텍트입니다. 요구사항, 핵심 구조, 구현 체크리스트를 간결하고 명확한 마크다운으로 정리해 주세요.",
        promptTemplate: "다음 작업을 위한 핵심 설계서를 작성해 주세요:\n\n{{input}}",
      },
      {
        id: "build",
        title: "최종 구현",
        model: "claude",
        systemPrompt:
          "당신은 시니어 풀스택 엔지니어입니다. 로컬 디스크에 파일을 직접 쓰거나 셸 명령을 실행하지 말고, 완성된 전체 코드를 마크다운 코드 블록(예: ```html ... ```)으로 응답에 직접 출력하세요.",
        promptTemplate: [
          "## 원래 요청",
          "{{input}}",
          "",
          "## GPT 설계서",
          "{{steps.plan.output}}",
          "",
          "위 설계서를 바탕으로 바로 실행 가능한 완성 코드를 작성해 주세요.",
        ].join("\n"),
      },
    ],
  },

  "gemini-gpt": {
    id: "gemini-gpt",
    name: "[2모델] Gemini 리서치/초안 → GPT 정리/검증",
    description:
      "Gemini가 폭넓게 조사하고 초안을 만든 뒤, GPT가 논리적으로 검증·구조화해 최종 결과물을 완성합니다.",
    steps: [
      {
        id: "draft",
        title: "리서치 및 초안 생성",
        model: "gemini",
        systemPrompt:
          "당신은 리서처이자 크리에이터입니다. 주제에 대한 핵심 정보, 구조적·기능적 설명, 구체적인 초안(필요 시 전체 코드 포함)을 풍부하게 작성해 주세요.",
        promptTemplate: "다음 요청에 대해 상세한 자료 정리와 초안을 작성해 주세요:\n\n{{input}}",
      },
      {
        id: "verify",
        title: "논리 검증 및 최종 완성",
        model: "gpt",
        systemPrompt:
          "당신은 시니어 에디터이자 아키텍트입니다. 앞선 초안의 누락·오류를 보완하고, HTML/코드 요청이라면 완성된 전체 코드를 마크다운 코드 블록(예: ```html ... ```)으로 깔끔하게 정리해 주세요.",
        promptTemplate: [
          "## 원래 요청",
          "{{input}}",
          "",
          "## Gemini 초안",
          "{{steps.draft.output}}",
          "",
          "초안을 검증하고 보완하여 최종 완성본을 출력해 주세요.",
        ].join("\n"),
      },
    ],
  },

  "gemini-claude": {
    id: "gemini-claude",
    name: "[2모델] Gemini 리서치 → Claude 구현/집필",
    description:
      "Gemini가 배경 지식과 구조를 조사하고, Claude가 고품질 코드나 문서로 최종 구현하는 2단계 조합입니다.",
    steps: [
      {
        id: "research",
        title: "자료 조사 및 구조화",
        model: "gemini",
        systemPrompt:
          "당신은 전문 기술 리서처입니다. 요청을 구현하는 데 필요한 핵심 개념, 구성 요소, 기능 설명을 체계적으로 정리해 주세요.",
        promptTemplate: "다음 요청을 구현하기 위한 핵심 자료와 구조를 정리해 주세요:\n\n{{input}}",
      },
      {
        id: "implement",
        title: "최종 구현/집필",
        model: "claude",
        systemPrompt:
          "당신은 시니어 엔지니어이자 라이터입니다. 로컬 디스크에 파일을 직접 쓰지 말고, 완성된 전체 결과물(HTML/코드라면 ```html ... ``` 코드 블록)을 응답에 직접 출력하세요.",
        promptTemplate: [
          "## 원래 요청",
          "{{input}}",
          "",
          "## Gemini 리서치 자료",
          "{{steps.research.output}}",
          "",
          "위 자료를 바탕으로 완성도 높은 최종 결과물을 만들어 주세요.",
        ].join("\n"),
      },
    ],
  },

  "claude-gemini": {
    id: "claude-gemini",
    name: "[2모델] Claude 구현 → Gemini 리뷰/개선",
    description:
      "Claude가 빠르게 구현 초안을 만들고, Gemini가 전체 정합성과 엣지 케이스를 리뷰해 최종본을 다듬습니다.",
    steps: [
      {
        id: "build",
        title: "구현 초안 작성",
        model: "claude",
        systemPrompt:
          "당신은 시니어 엔지니어입니다. 로컬 디스크에 파일을 직접 쓰지 말고, 완성된 전체 코드를 마크다운 코드 블록으로 직접 출력하세요.",
        promptTemplate: "다음 요청에 대한 완성 코드를 작성해 주세요:\n\n{{input}}",
      },
      {
        id: "review",
        title: "리뷰 및 최종 개선본",
        model: "gemini",
        systemPrompt:
          "당신은 꼼꼼한 테크 리드입니다. 앞선 구현의 버그, 누락 기능, UI/UX 개선점을 짚고 개선된 최종 코드(필요 시 ```html ... ``` 코드 블록)를 제시하세요.",
        promptTemplate: [
          "## 원래 요청",
          "{{input}}",
          "",
          "## Claude 구현안",
          "{{steps.build.output}}",
          "",
          "구현안을 리뷰하고 개선된 최종 결과물을 작성해 주세요.",
        ].join("\n"),
      },
    ],
  },

  "gpt-claude-agy": {
    id: "gpt-claude-agy",
    name: "GPT 기획 → Claude 구현 → Antigravity 리뷰",
    description:
      "GPT가 설계하고, Claude가 구현하며, Antigravity CLI(agy)가 최종 리뷰 및 완성본을 정리합니다.",
    steps: [
      {
        id: "plan",
        title: "기획 및 아키텍처 설계",
        model: "gpt",
        systemPrompt:
          "당신은 시니어 소프트웨어 아키텍트입니다. 사용자의 요구사항을 명확한 목표, 핵심 기능, 구조, 구현 체크리스트로 정리해 주세요.",
        promptTemplate: "다음 작업을 위한 상세 구현 계획을 수립해 주세요:\n\n{{input}}",
      },
      {
        id: "build",
        title: "구현 초안 작성",
        model: "claude",
        systemPrompt:
          "당신은 시니어 풀스택 엔지니어입니다. 로컬 디스크에 파일을 직접 쓰지 말고, 완성된 전체 코드를 마크다운 코드 블록(예: ```html ... ```)으로 응답에 직접 출력하세요.",
        promptTemplate: [
          "## 원래 요청",
          "{{input}}",
          "",
          "## GPT 설계서",
          "{{steps.plan.output}}",
          "",
          "위 설계서를 바탕으로 완성 코드를 작성해 주세요.",
        ].join("\n"),
      },
      {
        id: "review",
        title: "Antigravity 최종 리뷰 및 완성",
        model: "antigravity",
        systemPrompt:
          "당신은 시니어 테크 리드입니다. 앞선 설계서와 구현안을 검토해 누락 사항과 개선점을 반영한 최종 완성본(HTML/코드 요청 시 ```html ... ``` 코드 블록 포함)을 출력하세요.",
        promptTemplate: [
          "## 원래 요청",
          "{{input}}",
          "",
          "## GPT 설계서",
          "{{steps.plan.output}}",
          "",
          "## Claude 구현안",
          "{{steps.build.output}}",
          "",
          "전체 결과물을 리뷰하고 최종 완성본을 제시해 주세요.",
        ].join("\n"),
      },
    ],
  },

  "agy-gpt": {
    id: "agy-gpt",
    name: "[2모델] Antigravity 초안 → GPT 검증/완성",
    description:
      "Antigravity CLI(agy)가 리서치와 초안을 만들고, GPT가 검증·구조화해 최종 완성합니다.",
    steps: [
      {
        id: "draft",
        title: "Antigravity 초안 생성",
        model: "antigravity",
        systemPrompt:
          "요청에 대한 상세한 구조적·기능적 설명과 완성도 높은 초안(HTML/코드 요청 시 ```html ... ``` 코드 블록)을 응답에 직접 출력하세요.",
        promptTemplate: "다음 요청에 대한 상세 자료와 초안을 작성해 주세요:\n\n{{input}}",
      },
      {
        id: "verify",
        title: "GPT 검증 및 최종 정리",
        model: "gpt",
        systemPrompt:
          "앞선 초안의 누락·오류를 보완하고 완성된 최종 결과물(HTML/코드 요청 시 ```html ... ``` 코드 블록)을 출력하세요.",
        promptTemplate: [
          "## 원래 요청",
          "{{input}}",
          "",
          "## Antigravity 초안",
          "{{steps.draft.output}}",
          "",
          "초안을 검증·보완하여 최종 완성본을 출력해 주세요.",
        ].join("\n"),
      },
    ],
  },

  "gpt-agy": {
    id: "gpt-agy",
    name: "[2모델] GPT 기획 → Antigravity 구현/완성",
    description:
      "GPT가 구조를 설계하고, Antigravity CLI(agy)가 완성 코드와 결과물을 제작합니다.",
    steps: [
      {
        id: "plan",
        title: "GPT 핵심 설계",
        model: "gpt",
        systemPrompt:
          "당신은 시니어 아키텍트입니다. 요구사항, 화면/모듈 구성, 핵심 기능을 명확하게 설계해 주세요.",
        promptTemplate: "다음 작업을 위한 핵심 설계서를 작성해 주세요:\n\n{{input}}",
      },
      {
        id: "build",
        title: "Antigravity 최종 구현",
        model: "antigravity",
        systemPrompt:
          "앞선 설계서를 바탕으로 바로 실행 가능한 완성 코드(HTML 요청 시 단일 ```html ... ``` 코드 블록)를 응답에 직접 출력하세요.",
        promptTemplate: [
          "## 원래 요청",
          "{{input}}",
          "",
          "## GPT 설계서",
          "{{steps.plan.output}}",
          "",
          "위 설계서를 바탕으로 완성도 높은 결과물을 작성해 주세요.",
        ].join("\n"),
      },
    ],
  },

  "agy-claude": {
    id: "agy-claude",
    name: "[2모델] Antigravity 리서치 → Claude 구현",
    description:
      "Antigravity CLI(agy)가 배경 지식과 구조를 조사하고, Claude가 최종 구현합니다.",
    steps: [
      {
        id: "research",
        title: "Antigravity 리서치/구조화",
        model: "antigravity",
        systemPrompt:
          "요청을 구현하기 위한 핵심 개념, 구성 요소, 기능적 설명을 체계적으로 정리해 주세요.",
        promptTemplate: "다음 요청에 필요한 핵심 자료와 구조를 정리해 주세요:\n\n{{input}}",
      },
      {
        id: "implement",
        title: "Claude 최종 구현",
        model: "claude",
        systemPrompt:
          "로컬 디스크에 파일을 직접 쓰지 말고, 완성된 전체 코드(HTML 요청 시 ```html ... ``` 코드 블록)를 응답에 직접 출력하세요.",
        promptTemplate: [
          "## 원래 요청",
          "{{input}}",
          "",
          "## Antigravity 리서치 자료",
          "{{steps.research.output}}",
          "",
          "위 자료를 바탕으로 완성된 결과물을 작성해 주세요.",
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
