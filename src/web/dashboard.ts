import { listPresets } from "../pipeline/presets.js";

function escapeHtmlServer(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function getDashboardHtml(): string {
  const initialPresetOptions = listPresets()
    .map(
      (p) =>
        `<option value="${escapeHtmlServer(p.id)}">${escapeHtmlServer(p.name)} (${escapeHtmlServer(p.id)})</option>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>G-C-G-MCP Studio — Multi-AI Orchestrator & MCP Hub</title>
  <style>
    :root {
      --bg: #0b0f19;
      --surface: #131a2a;
      --surface-2: #1b253b;
      --border: #26334d;
      --text: #e6edf7;
      --muted: #8fa1c2;
      --gpt: #10b981;
      --claude: #f59e0b;
      --gemini: #6366f1;
      --antigravity: #38bdf8;
      --accent: #38bdf8;
      --danger: #ef4444;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans KR", sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.55;
    }
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 16px 24px;
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      position: sticky;
      top: 0;
      z-index: 10;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 700;
      font-size: 1.1rem;
    }
    .brand-badge {
      font-size: 0.72rem;
      padding: 2px 8px;
      border-radius: 999px;
      background: rgba(56, 189, 248, 0.15);
      color: var(--accent);
      border: 1px solid rgba(56, 189, 248, 0.35);
    }
    .health-bar {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.78rem;
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--surface-2);
      border: 1px solid var(--border);
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--muted);
    }
    .dot.ok { background: var(--gpt); box-shadow: 0 0 8px var(--gpt); }
    .dot.miss { background: var(--danger); }

    main {
      max-width: 1320px;
      margin: 0 auto;
      padding: 24px;
    }
    .tabs {
      display: flex;
      gap: 8px;
      margin-bottom: 20px;
      border-bottom: 1px solid var(--border);
      padding-bottom: 12px;
      flex-wrap: wrap;
    }
    .tab-btn {
      background: var(--surface);
      color: var(--muted);
      border: 1px solid var(--border);
      padding: 9px 14px;
      border-radius: 8px;
      cursor: pointer;
      font-size: 0.88rem;
      font-weight: 600;
      transition: all 0.15s ease;
    }
    .tab-btn:hover { color: var(--text); border-color: var(--accent); }
    .tab-btn.active {
      background: rgba(56, 189, 248, 0.14);
      color: var(--accent);
      border-color: var(--accent);
    }

    .panel { display: none; }
    .panel.active { display: block; }

    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 20px;
      margin-bottom: 18px;
    }
    .card h2, .card h3 { margin-top: 0; }
    .hint { color: var(--muted); font-size: 0.88rem; margin-top: -6px; margin-bottom: 14px; }
    label {
      display: block;
      font-size: 0.84rem;
      color: var(--muted);
      margin-bottom: 6px;
      font-weight: 600;
    }
    textarea, input[type="text"], input[type="number"], select {
      width: 100%;
      background: var(--bg);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 10px 12px;
      font-size: 0.92rem;
      font-family: inherit;
      margin-bottom: 14px;
    }
    textarea { min-height: 96px; resize: vertical; }
    .row {
      display: flex;
      gap: 14px;
      flex-wrap: wrap;
      align-items: center;
    }
    .row > .col { flex: 1; min-width: 180px; }

    .checkbox-group {
      display: flex;
      gap: 14px;
      flex-wrap: wrap;
      margin-bottom: 14px;
    }
    .checkbox-group label {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin: 0;
      color: var(--text);
      cursor: pointer;
    }

    .btn-primary {
      background: linear-gradient(135deg, #0284c7, #6366f1);
      color: #fff;
      border: none;
      padding: 10px 18px;
      border-radius: 8px;
      font-weight: 700;
      font-size: 0.9rem;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn-secondary {
      background: var(--surface-2);
      color: var(--text);
      border: 1px solid var(--border);
      padding: 8px 14px;
      border-radius: 8px;
      font-size: 0.84rem;
      cursor: pointer;
    }
    .btn-danger {
      background: rgba(239, 68, 68, 0.15);
      color: #fca5a5;
      border: 1px solid rgba(239, 68, 68, 0.4);
      padding: 6px 12px;
      border-radius: 8px;
      font-size: 0.82rem;
      cursor: pointer;
    }

    .compare-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
      gap: 16px;
    }
    .model-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-top: 3px solid var(--accent);
      border-radius: 12px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      margin-bottom: 14px;
    }
    .model-card.gpt { border-top-color: var(--gpt); }
    .model-card.claude { border-top-color: var(--claude); }
    .model-card.gemini { border-top-color: var(--gemini); }
    .model-card.antigravity { border-top-color: var(--antigravity); }
    .model-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 10px;
      font-weight: 700;
    }
    .tag {
      font-size: 0.74rem;
      padding: 2px 8px;
      border-radius: 6px;
      background: var(--surface-2);
      color: var(--muted);
    }
    .tag.pass { background: rgba(16, 185, 129, 0.18); color: var(--gpt); }
    .tag.revise { background: rgba(245, 158, 11, 0.18); color: var(--claude); }
    pre.output {
      margin: 0;
      white-space: pre-wrap;
      word-break: break-word;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.84rem;
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 12px;
      max-height: 460px;
      overflow-y: auto;
    }
    .status-msg { font-size: 0.88rem; color: var(--accent); }
    .ctx-list { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 14px; }
    .issue-list { margin: 8px 0 12px; padding-left: 20px; color: #fcd34d; font-size: 0.88rem; }
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <span>⚡ G-C-G-MCP Studio</span>
      <span class="brand-badge">Multi-AI + MCP Hub</span>
    </div>
    <div class="health-bar" id="healthBar">
      <span class="pill">CLI 상태 확인 중...</span>
    </div>
  </header>

  <main>
    <div class="tabs">
      <button class="tab-btn active" data-tab="critic">🔥 자동 검수·수정 루프</button>
      <button class="tab-btn" data-tab="split">🧩 병렬 작업 분업</button>
      <button class="tab-btn" data-tab="compare">⚔️ 병렬 비교 모드</button>
      <button class="tab-btn" data-tab="pipeline">🔗 역할 분담 파이프라인</button>
      <button class="tab-btn" data-tab="tools">🔌 외부 MCP 도구</button>
      <button class="tab-btn" data-tab="mcp">🧠 공유 컨텍스트</button>
      <button class="tab-btn" data-tab="runs">📄 실행 히스토리</button>
    </div>

    <!-- 1. Critic-Fixer Loop Tab -->
    <section id="tab-critic" class="panel active">
      <div class="card">
        <h2>🔥 자동 검수·수정 루프 (Generator–Critic–Fixer)</h2>
        <p class="hint">제작 모델이 결과물을 만들면, 다른 모델이 100점 만점으로 냉정하게 채점하고 결함을 지적합니다. 목표 점수를 넘을 때까지 자동으로 수정합니다.</p>
        <label for="criticTask">제작할 작업 내용</label>
        <textarea id="criticTask" placeholder="예: 갤럭시 스마트폰 내부 부품을 클릭하면 구조적·기능적 설명이 뜨는 인터랙티브 HTML 페이지 제작"></textarea>

        <div class="row">
          <div class="col">
            <label for="criticBuilder">제작·수정 담당 (Builder)</label>
            <select id="criticBuilder">
              <option value="claude">Claude (Claude Code CLI)</option>
              <option value="antigravity">Antigravity (agy CLI)</option>
              <option value="gpt">GPT (Codex CLI)</option>
              <option value="gemini">Gemini (Gemini CLI)</option>
            </select>
          </div>
          <div class="col">
            <label for="criticJudge">채점·결함 검수 담당 (Critic)</label>
            <select id="criticJudge">
              <option value="gpt">GPT (Codex CLI)</option>
              <option value="antigravity">Antigravity (agy CLI)</option>
              <option value="claude">Claude (Claude Code CLI)</option>
              <option value="gemini">Gemini (Gemini CLI)</option>
            </select>
          </div>
          <div class="col">
            <label for="criticThreshold">통과 기준 점수</label>
            <input type="number" id="criticThreshold" value="90" min="50" max="100" />
          </div>
          <div class="col">
            <label for="criticMaxRounds">최대 반복 횟수</label>
            <input type="number" id="criticMaxRounds" value="3" min="1" max="5" />
          </div>
        </div>

        <div class="row">
          <label style="display:inline-flex;align-items:center;gap:6px;margin:0;color:var(--text);cursor:pointer;">
            <input type="checkbox" id="criticDryRun" /> Dry-Run (UI 테스트)
          </label>
          <button class="btn-primary" id="runCriticBtn">🔥 자동 검수·수정 시작</button>
          <span class="status-msg" id="criticStatus"></span>
        </div>
      </div>
      <div id="criticResults"></div>
    </section>

    <!-- 2. Divide & Conquer (Parallel Task Split) Tab -->
    <section id="tab-split" class="panel">
      <div class="card">
        <h2>🧩 병렬 작업 분업 (Planner → 전문 파트 병렬 실행 → 최종 통합)</h2>
        <p class="hint">기획 모델이 큰 작업을 3개의 전문 파트(예: 구조/데이터, UI/코드, 심층 콘텐츠/QA)로 쪼개 각 모델에게 병렬 분업시킨 뒤 하나로 통합합니다.</p>
        <label for="splitTask">프로젝트 / 작업 내용</label>
        <textarea id="splitTask" placeholder="예: 1인 개발자를 위한 개인 재무 대시보드 HTML 앱 (데이터 구조 + 차트 UI + 사용 가이드 통합)"></textarea>

        <div class="row">
          <div class="col">
            <label for="splitPlanner">작업 분해 담당 (Planner)</label>
            <select id="splitPlanner">
              <option value="gpt">GPT (Codex CLI)</option>
              <option value="antigravity">Antigravity (agy CLI)</option>
              <option value="claude">Claude (Claude Code CLI)</option>
              <option value="gemini">Gemini (Gemini CLI)</option>
            </select>
          </div>
          <div class="col">
            <label for="splitIntegrator">최종 통합 담당 (Integrator)</label>
            <select id="splitIntegrator">
              <option value="claude">Claude (Claude Code CLI)</option>
              <option value="antigravity">Antigravity (agy CLI)</option>
              <option value="gpt">GPT (Codex CLI)</option>
              <option value="gemini">Gemini (Gemini CLI)</option>
            </select>
          </div>
        </div>

        <label>병렬 분업에 참여할 작업자 모델</label>
        <div class="checkbox-group">
          <label><input type="checkbox" class="split-worker" value="gpt" checked /> GPT</label>
          <label><input type="checkbox" class="split-worker" value="claude" checked /> Claude</label>
          <label><input type="checkbox" class="split-worker" value="antigravity" checked /> Antigravity (agy)</label>
          <label><input type="checkbox" class="split-worker" value="gemini" /> Gemini</label>
        </div>

        <div class="row">
          <label style="display:inline-flex;align-items:center;gap:6px;margin:0;color:var(--text);cursor:pointer;">
            <input type="checkbox" id="splitDryRun" /> Dry-Run (UI 테스트)
          </label>
          <button class="btn-primary" id="runSplitBtn">🧩 병렬 분업 실행</button>
          <span class="status-msg" id="splitStatus"></span>
        </div>
      </div>
      <div id="splitFinalArea"></div>
      <div class="compare-grid" id="splitWorkersArea"></div>
    </section>

    <!-- 3. Parallel Compare Tab -->
    <section id="tab-compare" class="panel">
      <div class="card">
        <h2>⚔️ 병렬 비교 & 합의 모드</h2>
        <label for="comparePrompt">여러 모델에게 동시에 물어볼 질문 / 작업</label>
        <textarea id="comparePrompt" placeholder="예: React vs SvelteKit 중 1인 SaaS MVP에 더 적합한 스택과 이유를 비교해줘"></textarea>

        <div class="row">
          <div class="col">
            <label>참여 모델 선택</label>
            <div class="checkbox-group">
              <label><input type="checkbox" class="cmp-model" value="gpt" checked /> GPT (Codex CLI)</label>
              <label><input type="checkbox" class="cmp-model" value="claude" checked /> Claude (Claude CLI)</label>
              <label><input type="checkbox" class="cmp-model" value="gemini" /> Gemini (Gemini CLI)</label>
              <label><input type="checkbox" class="cmp-model" value="antigravity" checked /> Antigravity (agy CLI)</label>
            </div>
          </div>
          <div class="col">
            <label for="synthesizeBy">최종 종합(Synthesis) 담당 모델</label>
            <select id="synthesizeBy">
              <option value="antigravity">Antigravity(agy)가 비교 후 최종 종합</option>
              <option value="gemini">Gemini가 비교 후 최종 종합</option>
              <option value="claude">Claude가 비교 후 최종 종합</option>
              <option value="gpt">GPT가 비교 후 최종 종합</option>
              <option value="none">종합 안 함 (개별 답변만 비교)</option>
            </select>
          </div>
        </div>

        <div class="row">
          <label style="display:inline-flex;align-items:center;gap:6px;margin:0;color:var(--text);cursor:pointer;">
            <input type="checkbox" id="compareDryRun" /> Dry-Run (CLI 없이 UI 테스트)
          </label>
          <button class="btn-primary" id="runCompareBtn">병렬 비교 실행</button>
          <span class="status-msg" id="compareStatus"></span>
        </div>
      </div>

      <div id="compareSynthesisArea"></div>
      <div class="compare-grid" id="compareResults"></div>
    </section>

    <!-- 4. Pipeline Tab -->
    <section id="tab-pipeline" class="panel">
      <div class="card">
        <h2>🔗 역할 분담 파이프라인</h2>
        <label for="presetSelect">파이프라인 프리셋</label>
        <select id="presetSelect">${initialPresetOptions}</select>

        <label for="pipelineTask">수행할 작업</label>
        <textarea id="pipelineTask" placeholder="예: TypeScript로 웹훅 모니터링 CLI 도구 설계 및 초안 작성"></textarea>

        <div class="row">
          <label style="display:inline-flex;align-items:center;gap:6px;margin:0;color:var(--text);cursor:pointer;">
            <input type="checkbox" id="pipelineDryRun" /> Dry-Run (CLI 없이 UI 테스트)
          </label>
          <button class="btn-primary" id="runPipelineBtn">파이프라인 실행</button>
          <span class="status-msg" id="pipelineStatus"></span>
        </div>
      </div>
      <div id="pipelineResults"></div>
    </section>

    <!-- 5. External MCP Tool Hub Tab -->
    <section id="tab-tools" class="panel">
      <div class="card">
        <div class="row" style="justify-content:space-between; margin-bottom:10px;">
          <div>
            <h2 style="margin-bottom:4px;">🔌 외부 MCP 도구 연결 허브</h2>
            <p class="hint" style="margin:0;">로컬 파일, 실제 브라우저(Playwright), GitHub, 영구 메모리 등 외부 MCP 서버를 원클릭으로 추가하고 모든 AI CLI에 동기화합니다.</p>
          </div>
          <button class="btn-primary" id="syncMcpBtn">🔄 모든 CLI에 일괄 동기화</button>
        </div>
        <div id="mcpToolsStatus" class="status-msg" style="margin-bottom:12px;"></div>
        <h3>현재 연결된 MCP 서버 (mcp.config.json)</h3>
        <div id="configuredMcpList"></div>
      </div>

      <div class="card">
        <h3>추천 외부 MCP 서버 카탈로그 (원클릭 추가)</h3>
        <div class="compare-grid" id="mcpCatalogGrid"></div>
      </div>
    </section>

    <!-- 6. MCP Shared Context Tab -->
    <section id="tab-mcp" class="panel">
      <div class="card">
        <h2>🧠 MCP 공유 컨텍스트 (gcg-shared-context)</h2>
        <p class="hint">GPT, Claude, Gemini, Antigravity가 공통으로 읽고 쓰는 공유 메모리 저장소입니다.</p>
        <div class="row">
          <div class="col">
            <label for="mcpKey">컨텍스트 키</label>
            <input type="text" id="mcpKey" placeholder="예: my-project-spec" />
          </div>
          <div class="col">
            <label for="mcpAuthor">작성자 (모델/역할)</label>
            <input type="text" id="mcpAuthor" value="user:studio" />
          </div>
        </div>
        <label for="mcpContent">저장/이어쓰기 내용</label>
        <textarea id="mcpContent" placeholder="다른 모델들에게 공유할 기획서, 메모, 결정 사항을 입력하세요..."></textarea>
        <div class="row">
          <button class="btn-primary" id="mcpSaveBtn">새로 저장 (save_context)</button>
          <button class="btn-secondary" id="mcpAppendBtn">이어쓰기 (append_handoff)</button>
          <button class="btn-secondary" id="mcpRefreshBtn">목록 새로고침</button>
          <span class="status-msg" id="mcpStatus"></span>
        </div>
      </div>

      <div class="card">
        <h3>저장된 컨텍스트 목록</h3>
        <div class="ctx-list" id="mcpList"></div>
        <pre class="output" id="mcpPreview">컨텍스트를 선택하면 내용이 표시됩니다.</pre>
      </div>
    </section>

    <!-- 7. Runs History Tab -->
    <section id="tab-runs" class="panel">
      <div class="card">
        <div class="row" style="justify-content:space-between;margin-bottom:12px;">
          <h2 style="margin:0;">📄 최근 실행 리포트 (.gcg-runs)</h2>
          <button class="btn-secondary" id="runsRefreshBtn">새로고침</button>
        </div>
        <div class="ctx-list" id="runsList"></div>
        <div id="runsHtmlBanner"></div>
        <pre class="output" id="runsPreview">실행 리포트를 선택하면 내용이 표시됩니다.</pre>
      </div>
    </section>
  </main>

  <script>
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
        document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
        btn.classList.add("active");
        document.getElementById("tab-" + btn.dataset.tab).classList.add("active");
        if (btn.dataset.tab === "mcp") loadMcpContexts();
        if (btn.dataset.tab === "runs") loadRuns();
        if (btn.dataset.tab === "tools") loadMcpHub();
      });
    });

    function escapeHtml(str) {
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    }

    function formatFetchError(err) {
      const msg = err && err.message ? err.message : String(err);
      if (msg.includes("Failed to fetch") || msg.includes("NetworkError")) {
        return "웹 서버(start-studio.bat)에 연결할 수 없습니다. 실행 창이 열려 있는지 확인하고 F5로 새로고침해 주세요.";
      }
      return msg;
    }

    function renderHtmlBanner(htmlUrl) {
      if (!htmlUrl) return "";
      return \`
        <div class="card" style="border-color: var(--gpt); display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px;">
          <span>🎉 <strong>HTML 결과물 파일이 자동 추출되었습니다!</strong></span>
          <div style="display:flex; gap:8px;">
            <a class="btn-primary" href="\${htmlUrl}" target="_blank" style="text-decoration:none;">🌐 새 탭에서 미리보기</a>
            <a class="btn-secondary" href="\${htmlUrl}" download="output.html" style="text-decoration:none;">⬇️ output.html 다운로드</a>
          </div>
        </div>
      \`;
    }

    async function pollJob(jobId, onUpdate) {
      let consecutiveErrors = 0;
      while (true) {
        try {
          const res = await fetch("/api/jobs/" + encodeURIComponent(jobId));
          if (!res.ok) throw new Error("작업 상태를 불러오지 못했습니다.");
          consecutiveErrors = 0;
          const job = await res.json();
          onUpdate(job);
          if (job.status === "completed") return job;
          if (job.status === "failed") throw new Error(job.error || "실행 실패");
        } catch (err) {
          consecutiveErrors++;
          if (consecutiveErrors >= 3) throw err;
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
    }

    async function loadHealth() {
      try {
        const res = await fetch("/api/doctor");
        const items = await res.json();
        const bar = document.getElementById("healthBar");
        bar.innerHTML = items.map((item) => \`
          <span class="pill" title="\${escapeHtml(item.installHint)}">
            <span class="dot \${item.available ? "ok" : "miss"}"></span>
            \${item.model.toUpperCase()} \${item.available ? "READY" : "미설치"}
          </span>
        \`).join("");
      } catch {}
    }

    // 1. Critic-Fixer Loop
    document.getElementById("runCriticBtn").addEventListener("click", async () => {
      const task = document.getElementById("criticTask").value.trim();
      if (!task) return alert("작업 내용을 입력해 주세요.");
      const builderModel = document.getElementById("criticBuilder").value;
      const criticModel = document.getElementById("criticJudge").value;
      const threshold = Number(document.getElementById("criticThreshold").value) || 90;
      const maxRounds = Number(document.getElementById("criticMaxRounds").value) || 3;
      const dryRun = document.getElementById("criticDryRun").checked;

      const btn = document.getElementById("runCriticBtn");
      const status = document.getElementById("criticStatus");
      const area = document.getElementById("criticResults");
      btn.disabled = true;
      area.innerHTML = "";
      status.textContent = "자동 검수·수정 루프 시작 중...";

      try {
        const startRes = await fetch("/api/critic-loop/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ task, builderModel, criticModel, threshold, maxRounds, dryRun }),
        });
        const startData = await startRes.json();
        if (!startRes.ok) throw new Error(startData.error || "실행 실패");

        const finalJob = await pollJob(startData.jobId, (job) => {
          const elapsed = ((Date.now() - job.startedAt) / 1000).toFixed(0);
          status.textContent = \`\${job.statusMessage} (\${elapsed}초 경과)\`;
          const rounds = job.rounds || [];
          area.innerHTML = renderHtmlBanner(job.htmlArtifactUrl) + rounds.map((r) => \`
            <div class="model-card \${escapeHtml(builderModel)}">
              <div class="model-header">
                <span>Round \${r.round} — \${escapeHtml(builderModel.toUpperCase())} 제작 → \${escapeHtml(criticModel.toUpperCase())} 채점</span>
                <span class="tag \${r.evaluation.pass ? "pass" : "revise"}">\${r.evaluation.score}/100 (\${r.evaluation.pass ? "PASS" : "수정 진행"})</span>
              </div>
              <div style="font-size:0.9rem;margin-bottom:8px;"><strong>검수 요약:</strong> \${escapeHtml(r.evaluation.summary || "")}</div>
              \${r.evaluation.issues && r.evaluation.issues.length ? '<ul class="issue-list">' + r.evaluation.issues.map((i) => '<li>' + escapeHtml(i) + '</li>').join('') + '</ul>' : ''}
              <pre class="output">\${escapeHtml(r.buildOutput)}</pre>
            </div>
          \`).join("");
        });
        status.textContent = finalJob.statusMessage;
      } catch (err) {
        status.textContent = "오류: " + formatFetchError(err);
      } finally {
        btn.disabled = false;
      }
    });

    // 2. Divide & Conquer (Parallel Split)
    document.getElementById("runSplitBtn").addEventListener("click", async () => {
      const task = document.getElementById("splitTask").value.trim();
      if (!task) return alert("작업 내용을 입력해 주세요.");
      const plannerModel = document.getElementById("splitPlanner").value;
      const integratorModel = document.getElementById("splitIntegrator").value;
      const availableWorkers = Array.from(document.querySelectorAll(".split-worker:checked")).map((c) => c.value);
      if (availableWorkers.length === 0) return alert("최소 1개 작업자 모델을 선택해 주세요.");
      const dryRun = document.getElementById("splitDryRun").checked;

      const btn = document.getElementById("runSplitBtn");
      const status = document.getElementById("splitStatus");
      const finalArea = document.getElementById("splitFinalArea");
      const workersArea = document.getElementById("splitWorkersArea");
      btn.disabled = true;
      finalArea.innerHTML = "";
      workersArea.innerHTML = "";
      status.textContent = "작업 분해 및 분업 시작 중...";

      try {
        const startRes = await fetch("/api/divide-conquer/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ task, plannerModel, integratorModel, availableWorkers, dryRun }),
        });
        const startData = await startRes.json();
        if (!startRes.ok) throw new Error(startData.error || "실행 실패");

        const finalJob = await pollJob(startData.jobId, (job) => {
          const elapsed = ((Date.now() - job.startedAt) / 1000).toFixed(0);
          status.textContent = \`\${job.statusMessage} (\${elapsed}초 경과)\`;
          const outcomes = job.subtaskOutcomes || [];
          workersArea.innerHTML = outcomes.map((o) => \`
            <div class="model-card \${escapeHtml(o.subtask.model)}">
              <div class="model-header">
                <span>[\${escapeHtml(o.subtask.model.toUpperCase())}] \${escapeHtml(o.subtask.title)}</span>
                <span class="tag">\${(o.durationMs / 1000).toFixed(1)}s</span>
              </div>
              <pre class="output">\${escapeHtml(o.status === "fulfilled" ? o.output : o.error)}</pre>
            </div>
          \`).join("");
        });

        const data = finalJob.result;
        finalArea.innerHTML = renderHtmlBanner(finalJob.htmlArtifactUrl) + \`
          <div class="card" style="border-color: var(--accent);">
            <div class="model-header">
              <span>🏆 최종 통합 결과물 (\${escapeHtml(data.integratorModel.toUpperCase())})</span>
              <span class="tag">\${(data.totalDurationMs / 1000).toFixed(1)}s</span>
            </div>
            <pre class="output">\${escapeHtml(data.integratedOutput)}</pre>
          </div>
        \`;
        status.textContent = finalJob.statusMessage;
      } catch (err) {
        status.textContent = "오류: " + formatFetchError(err);
      } finally {
        btn.disabled = false;
      }
    });

    // 3. Parallel Compare
    document.getElementById("runCompareBtn").addEventListener("click", async () => {
      const prompt = document.getElementById("comparePrompt").value.trim();
      if (!prompt) return alert("질문을 입력해 주세요.");
      const models = Array.from(document.querySelectorAll(".cmp-model:checked")).map((c) => c.value);
      if (models.length === 0) return alert("최소 1개 모델을 선택해 주세요.");
      const synthesizeBy = document.getElementById("synthesizeBy").value;
      const dryRun = document.getElementById("compareDryRun").checked;

      const btn = document.getElementById("runCompareBtn");
      const status = document.getElementById("compareStatus");
      const synthArea = document.getElementById("compareSynthesisArea");
      const grid = document.getElementById("compareResults");
      btn.disabled = true;
      synthArea.innerHTML = "";
      grid.innerHTML = "";
      status.textContent = "병렬 비교 실행 요청 중...";

      try {
        const startRes = await fetch("/api/compare/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt, models, synthesizeBy, dryRun }),
        });
        const startData = await startRes.json();
        if (!startRes.ok) throw new Error(startData.error || "실행 실패");

        const finalJob = await pollJob(startData.jobId, (job) => {
          const elapsed = ((Date.now() - job.startedAt) / 1000).toFixed(0);
          status.textContent = \`\${job.statusMessage} (\${elapsed}초 경과)\`;
          const outcomes = job.result ? job.result.outcomes : (job.outcomes || []);
          grid.innerHTML = outcomes.map((o) => \`
            <div class="model-card \${escapeHtml(o.model)}">
              <div class="model-header">
                <span>\${escapeHtml(o.result ? o.result.providerName : o.model.toUpperCase())}</span>
                <span class="tag">\${o.status === "fulfilled" ? (o.result.durationMs / 1000).toFixed(2) + "s" : "ERROR"}</span>
              </div>
              <pre class="output">\${escapeHtml(o.status === "fulfilled" ? o.result.output : o.error)}</pre>
            </div>
          \`).join("");
        });

        const data = finalJob.result;
        let synthHtml = renderHtmlBanner(finalJob.htmlArtifactUrl);
        if (data.synthesis) {
          synthHtml += \`
            <div class="card" style="border-color: var(--accent);">
              <div class="model-header">
                <span>🏆 최종 종합 결론 (\${escapeHtml(data.synthesis.providerName)})</span>
                <span class="tag">\${(data.synthesis.durationMs / 1000).toFixed(2)}s</span>
              </div>
              <pre class="output">\${escapeHtml(data.synthesis.output)}</pre>
            </div>
          \`;
        }
        synthArea.innerHTML = synthHtml;
        status.textContent = finalJob.statusMessage;
      } catch (err) {
        status.textContent = "오류: " + formatFetchError(err);
      } finally {
        btn.disabled = false;
      }
    });

    // 4. Sequential Pipeline
    document.getElementById("runPipelineBtn").addEventListener("click", async () => {
      const task = document.getElementById("pipelineTask").value.trim();
      if (!task) return alert("작업 내용을 입력해 주세요.");
      const presetId = document.getElementById("presetSelect").value;
      const dryRun = document.getElementById("pipelineDryRun").checked;

      const btn = document.getElementById("runPipelineBtn");
      const status = document.getElementById("pipelineStatus");
      const container = document.getElementById("pipelineResults");
      btn.disabled = true;
      container.innerHTML = "";
      status.textContent = "파이프라인 실행 요청 중...";

      try {
        const startRes = await fetch("/api/pipeline/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ task, presetId, dryRun }),
        });
        const startData = await startRes.json();
        if (!startRes.ok) throw new Error(startData.error || "실행 실패");

        const finalJob = await pollJob(startData.jobId, (job) => {
          const elapsed = ((Date.now() - job.startedAt) / 1000).toFixed(0);
          status.textContent = \`\${job.statusMessage} (\${elapsed}초 경과)\`;
          const steps = job.result ? job.result.steps : (job.steps || []);
          container.innerHTML = renderHtmlBanner(job.htmlArtifactUrl) + steps.map((s, idx) => \`
            <div class="model-card \${escapeHtml(s.step.model)}">
              <div class="model-header">
                <span>Step \${idx + 1}. \${escapeHtml(s.step.title)} — \${escapeHtml(s.result.providerName)}</span>
                <span class="tag">\${(s.result.durationMs / 1000).toFixed(2)}s</span>
              </div>
              <pre class="output">\${escapeHtml(s.result.output)}</pre>
            </div>
          \`).join("");
        });
        status.textContent = finalJob.statusMessage;
      } catch (err) {
        status.textContent = "오류: " + formatFetchError(err);
      } finally {
        btn.disabled = false;
      }
    });

    // 5. External MCP Tool Hub
    async function loadMcpHub() {
      const res = await fetch("/api/mcp/servers");
      const data = await res.json();
      const configuredEl = document.getElementById("configuredMcpList");
      const entries = Object.entries(data.configured || {});

      if (!entries.length) {
        configuredEl.innerHTML = '<p style="color:var(--muted)">아직 등록된 MCP 서버가 없습니다. 아래 카탈로그에서 원클릭으로 추가해 보세요.</p>';
      } else {
        configuredEl.innerHTML = entries.map(([name, cfg]) => \`
          <div class="card" style="padding:14px; margin-bottom:10px;">
            <div class="row" style="justify-content:space-between;">
              <div>
                <strong>\${escapeHtml(name)}</strong>
                <div style="font-size:0.8rem;color:var(--muted);">\${escapeHtml(cfg.command)} \${escapeHtml((cfg.args || []).join(" "))}</div>
              </div>
              <div style="display:flex;gap:8px;">
                <button class="btn-secondary" onclick="testMcpServer('\${escapeHtml(name)}')">🧪 연결 테스트 & 도구 보기</button>
                <button class="btn-danger" onclick="removeMcpServer('\${escapeHtml(name)}')">제거</button>
              </div>
            </div>
            <div id="mcp-test-\${escapeHtml(name)}" style="margin-top:8px;font-size:0.84rem;color:var(--accent);"></div>
          </div>
        \`).join("");
      }

      const catalogEl = document.getElementById("mcpCatalogGrid");
      catalogEl.innerHTML = data.catalog.map((tpl) => {
        const envInputs = (tpl.requiresEnv || []).map((e) => \`
          <label style="margin-top:6px;">\${escapeHtml(e.label)}</label>
          <input type="text" id="env-\${escapeHtml(tpl.id)}-\${escapeHtml(e.key)}" placeholder="\${escapeHtml(e.placeholder)}" />
        \`).join("");
        const isAdded = Boolean(data.configured && data.configured[tpl.id]);
        return \`
          <div class="model-card">
            <div class="model-header">
              <span>\${escapeHtml(tpl.name)}</span>
              <span class="tag \${isAdded ? "pass" : ""}">\${isAdded ? "등록됨" : tpl.category}</span>
            </div>
            <p style="font-size:0.86rem;color:var(--muted);margin-top:0;">\${escapeHtml(tpl.description)}</p>
            \${envInputs}
            <button class="btn-primary" style="margin-top:auto;" onclick="addMcpTemplate('\${escapeHtml(tpl.id)}', \${JSON.stringify((tpl.requiresEnv || []).map((e) => e.key)).replace(/"/g, '&quot;')})">
              \${isAdded ? "설정 덮어쓰기" : "+ MCP 서버 추가"}
            </button>
          </div>
        \`;
      }).join("");
    }

    window.addMcpTemplate = async function(templateId, envKeys) {
      const env = {};
      for (const k of envKeys) {
        const el = document.getElementById("env-" + templateId + "-" + k);
        if (el && el.value.trim()) env[k] = el.value.trim();
      }
      const status = document.getElementById("mcpToolsStatus");
      const res = await fetch("/api/mcp/servers/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateId, env }),
      });
      const data = await res.json();
      status.textContent = data.message || data.error;
      await loadMcpHub();
    };

    window.removeMcpServer = async function(name) {
      const status = document.getElementById("mcpToolsStatus");
      const res = await fetch("/api/mcp/servers/remove", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json();
      status.textContent = data.message || data.error;
      await loadMcpHub();
    };

    window.testMcpServer = async function(name) {
      const box = document.getElementById("mcp-test-" + name);
      box.textContent = "MCP 서버에 연결하여 도구 목록을 조회하는 중...";
      try {
        const res = await fetch("/api/mcp/servers/test", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "연결 실패");
        box.innerHTML = "✅ 연결 성공! 제공 도구 (" + data.tools.length + "개): " +
          data.tools.map((t) => '<span class="tag" style="margin-right:4px;">' + escapeHtml(t.name) + '</span>').join("");
      } catch (err) {
        box.textContent = "❌ 연결 실패: " + formatFetchError(err);
      }
    };

    document.getElementById("syncMcpBtn").addEventListener("click", async () => {
      const status = document.getElementById("mcpToolsStatus");
      status.textContent = "Claude / Codex / Gemini / Antigravity 설정에 동기화 중...";
      const res = await fetch("/api/mcp/servers/sync", { method: "POST" });
      const data = await res.json();
      status.textContent = data.message || data.error;
    });

    // 6. MCP Shared Context
    async function loadMcpContexts() {
      const res = await fetch("/api/mcp/contexts");
      const keys = await res.json();
      const list = document.getElementById("mcpList");
      if (!keys.length) {
        list.innerHTML = '<span style="color:var(--muted)">아직 저장된 컨텍스트가 없습니다.</span>';
        return;
      }
      list.innerHTML = keys.map((k) =>
        \`<button class="btn-secondary" onclick="viewMcpContext('\${escapeHtml(k)}')">\${escapeHtml(k)}</button>\`
      ).join("");
    }

    window.viewMcpContext = async function(key) {
      const res = await fetch("/api/mcp/contexts/" + encodeURIComponent(key));
      const data = await res.json();
      document.getElementById("mcpKey").value = key;
      document.getElementById("mcpPreview").textContent = data.content || JSON.stringify(data, null, 2);
    };

    async function saveMcp(mode) {
      const key = document.getElementById("mcpKey").value.trim();
      const author = document.getElementById("mcpAuthor").value.trim() || "user:studio";
      const content = document.getElementById("mcpContent").value;
      if (!key) return alert("컨텍스트 키를 입력해 주세요.");

      const status = document.getElementById("mcpStatus");
      const res = await fetch("/api/mcp/contexts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, author, content, mode }),
      });
      const data = await res.json();
      status.textContent = data.message || "저장됨";
      await loadMcpContexts();
      await window.viewMcpContext(key);
    }

    document.getElementById("mcpSaveBtn").addEventListener("click", () => saveMcp("save"));
    document.getElementById("mcpAppendBtn").addEventListener("click", () => saveMcp("append"));
    document.getElementById("mcpRefreshBtn").addEventListener("click", loadMcpContexts);

    // 7. Runs History
    async function loadRuns() {
      const res = await fetch("/api/runs");
      const runs = await res.json();
      const list = document.getElementById("runsList");
      if (!runs.length) {
        list.innerHTML = '<span style="color:var(--muted)">아직 실행 기록이 없습니다.</span>';
        return;
      }
      list.innerHTML = runs.map((r) =>
        \`<button class="btn-secondary" onclick="viewRun('\${escapeHtml(r)}')">\${escapeHtml(r)}</button>\`
      ).join("");
    }

    window.viewRun = async function(runId) {
      const res = await fetch("/api/runs/" + encodeURIComponent(runId));
      const data = await res.json();
      document.getElementById("runsHtmlBanner").innerHTML = renderHtmlBanner(data.htmlArtifactUrl);
      document.getElementById("runsPreview").textContent = data.report || "(report.md 없음)";
    };

    document.getElementById("runsRefreshBtn").addEventListener("click", loadRuns);

    loadHealth();
  </script>
</body>
</html>`;
}
