# G-C-G-MCP (Gemini · Claude · GPT Orchestrator)

**유료 구독 중인 Gemini, Claude, GPT 공식 CLI**를 하나의 **TypeScript 오케스트레이터**와 **MCP(Model Context Protocol)**로 엮어 역할 분담 파이프라인을 실행하는 프로젝트입니다.

---

## 아키텍처 (패턴 C: 커스텀 오케스트레이터 + MCP)

```text
                [G-C-G 오케스트레이터 (TypeScript CLI)]
        ┌─────────────────────────┼─────────────────────────┐
        ▼                         ▼                         ▼
 [Subscription CLIs]       [Pipeline Engine]         [MCP Client Manager]
  ├─ GPT    (codex)         ├─ plan-build-review      └─ gcg-shared-context
  ├─ Claude (claude)        ├─ research-plan-code        (및 외부 MCP 서버)
  └─ Gemini (gemini)        └─ brainstorm-critique-finalize
```

- **구독 CLI 전용**: 별도 API 종량제 크레딧 없이 ChatGPT / Claude / Gemini 유료 구독 계정으로 로그인한 공식 CLI를 호출합니다.
- **역할 분담 파이프라인**: 이전 모델의 출력 결과를 다음 모델의 입력(`{{steps.<id>.output}}`)으로 자동 전달하고, 전체 결과를 마크다운 리포트(`.gcg-runs/<run-id>/report.md`)로 저장합니다.
- **내장 Shared Context MCP 서버**: 세 모델과 오케스트레이터가 공통 컨텍스트를 저장·공유할 수 있는 MCP 서버(`stdio`)가 포함되어 있습니다.

---

## 1. 사전 준비 (공식 구독 CLI 설치 및 로그인)

```bash
# 1) OpenAI Codex CLI (ChatGPT Plus/Pro 구독 로그인)
npm install -g @openai/codex
codex login

# 2) Claude Code CLI (Claude Pro/Max 구독 로그인)
npm install -g @anthropic-ai/claude-code
claude login

# 3) Gemini CLI (Google / Gemini 구독 로그인)
npm install -g @google/gemini-cli
gemini
```

설치 후 아래 명령어로 준비 상태를 점검할 수 있습니다:

```bash
npm install
npm run build
npm run doctor
```

---

## 2. 사용법

### 파이프라인 프리셋 확인
```bash
npm run dev -- presets
```

기본 제공 프리셋:
1. `plan-build-review` (기본값): **GPT 기획 → Claude 구현 → Gemini 리뷰**
2. `research-plan-code`: **Gemini 리서치 → GPT 기획 → Claude 구현**
3. `brainstorm-critique-finalize`: **Gemini 브레인스토밍 → Claude 비평 → GPT 최종안**

### 드라이런(Dry-Run)으로 먼저 흐름 테스트
CLI가 아직 다 설치되지 않았더라도 `--dry-run` 옵션으로 전체 파이프라인과 리포트 생성을 바로 확인할 수 있습니다.

```bash
npm run dev -- run "할 일 관리 웹앱 기획 및 구조 설계" --dry-run
```

### 실제 파이프라인 실행
```bash
npm run dev -- run "TypeScript로 간단한 웹훅 모니터 만들어줘" --preset plan-build-review
```

실행 결과는 `.gcg-runs/<timestamp>_<preset>/` 폴더에 단계별 `.md` 파일과 통합 `report.md`로 저장됩니다.

### 커스텀 파이프라인 JSON으로 실행
`examples/custom-pipeline.json`처럼 나만의 역할 분담 파이프라인을 JSON으로 만들어 실행할 수 있습니다.
```bash
npm run dev -- run "MCP로 AI 3대장 연결하는 법" --pipeline-file examples/custom-pipeline.json
```

### 병렬 비교 & 합의 모드 (`compare`)
같은 질문을 GPT, Claude, Gemini에 동시에 보내고 결과를 비교·종합합니다.
```bash
npm run compare -- "Next.js vs Remix 중 1인 SaaS에 추천 스택은?" --synthesize gemini
# CLI 없이 테스트:
npm run compare -- "테스트 질문" --dry-run
```

### 웹 대시보드 UI (`web`)
브라우저에서 병렬 비교, 파이프라인 실행, MCP 공유 컨텍스트 조회/저장, 과거 리포트를 한눈에 관리합니다.
```bash
npm run web
# 브라우저에서 http://127.0.0.1:3333 접속
```

### MCP 활용 예제 스크립트 실행
```bash
npm run build
npm run example:mcp
```

---

## 3. 내장 MCP 서버 한 번에 자동 등록 (`setup-mcp`)

아래 명령어 한 줄로 **Claude CLI (`~/.claude.json`), Gemini CLI (`~/.gemini/settings.json`), Codex CLI (`~/.codex/config.toml`), 로컬 오케스트레이터 (`mcp.config.json`)**에 내장 공유 컨텍스트 MCP 서버를 한 번에 등록할 수 있습니다.

```bash
# 변경될 파일 미리 확인 (실제 수정 없음)
npm run setup-mcp -- --dry-run

# 전체 CLI + 로컬 설정에 자동 등록 (기존 설정은 유지됨)
npm run build
npm run setup-mcp

# 특정 CLI만 선택해서 등록하고 싶을 때
npm run setup-mcp -- --targets claude,gemini
```

등록 후에는 `gcg run` 실행 시 각 단계 결과가 MCP `append_handoff` 도구로 자동 기록되며, 세 모델도 각자 `save_context`, `get_context`, `append_handoff`, `list_contexts` 도구를 직접 호출할 수 있습니다.

---

## 4. 프로젝트 구조

```text
src/
├── cli.ts                        # gcg CLI 진입점 (doctor, presets, run, mcp-server)
├── providers/
│   ├── types.ts                  # ModelProvider 인터페이스
│   ├── cli-runner.ts             # 안전한 서브프로세스 실행 유틸
│   ├── codex.ts                  # GPT (OpenAI Codex CLI) 어댑터
│   ├── claude.ts                 # Claude (Claude Code CLI) 어댑터
│   └── gemini.ts                 # Gemini (Gemini CLI) 어댑터
├── pipeline/
│   ├── types.ts                  # 파이프라인/단계 타입 정의
│   ├── presets.ts                # 역할 분담 프리셋 정의
│   └── engine.ts                 # 순차 실행 + 템플릿 치환 + 리포트 생성
└── mcp/
    ├── shared-context-server.ts  # 내장 Shared Context MCP 서버 (stdio)
    └── client-manager.ts         # 오케스트레이터용 MCP 클라이언트 매니저
```

---

## 5. 테스트 및 빌드

```bash
npm run typecheck
npm run build
npm test
```
