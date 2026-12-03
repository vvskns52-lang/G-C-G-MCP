import { listPresets } from "../pipeline/presets.js";

function escapeHtmlServer(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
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
  <title>G-C-G-MCP Studio — Gemini · Claude · GPT Orchestrator</title>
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
      max-width: 1280px;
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
      padding: 9px 16px;
      border-radius: 8px;
      cursor: pointer;
      font-size: 0.9rem;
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
    label {
      display: block;
      font-size: 0.85rem;
      color: var(--muted);
      margin-bottom: 6px;
      font-weight: 600;
    }
    textarea, input[type="text"], select {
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
    textarea { min-height: 100px; resize: vertical; }
    .row {
      display: flex;
      gap: 14px;
      flex-wrap: wrap;
      align-items: center;
    }
    .row > .col { flex: 1; min-width: 200px; }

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
      padding: 10px 20px;
      border-radius: 8px;
      font-weight: 700;
      font-size: 0.92rem;
      cursor: pointer;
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
    }
    .model-card.gpt { border-top-color: var(--gpt); }
    .model-card.claude { border-top-color: var(--claude); }
    .model-card.gemini { border-top-color: var(--gemini); }
    .model-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
      font-weight: 700;
    }
    .tag {
      font-size: 0.72rem;
      padding: 2px 8px;
      border-radius: 6px;
      background: var(--surface-2);
      color: var(--muted);
    }
    pre.output {
      margin: 0;
      white-space: pre-wrap;
      word-break: break-word;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.85rem;
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 12px;
      max-height: 460px;
      overflow-y: auto;
    }
    .status-msg {
      font-size: 0.88rem;
      color: var(--accent);
      margin-left: 12px;
    }
    .ctx-list {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 14px;
    }
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <span>⚡ G-C-G-MCP Studio</span>
      <span class="brand-badge">Gemini · Claude · GPT</span>
    </div>
    <div class="health-bar" id="healthBar">
      <span class="pill">CLI 상태 확인 중...</span>
    </div>
  </header>

  <main>
    <div class="tabs">
      <button class="tab-btn active" data-tab="compare">⚔️ 병렬 비교 모드</button>
      <button class="tab-btn" data-tab="pipeline">🔗 역할 분담 파이프라인</button>
      <button class="tab-btn" data-tab="mcp">🧠 MCP 공유 컨텍스트</button>
      <button class="tab-btn" data-tab="runs">📄 실행 히스토리</button>
    </div>

    <!-- 1. Parallel Compare Tab -->
    <section id="tab-compare" class="panel active">
      <div class="card">
        <h2>병렬 비교 & 합의 모드</h2>
        <label for="comparePrompt">세 모델에게 동시에 물어볼 질문 / 작업</label>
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

    <!-- 2. Pipeline Tab -->
    <section id="tab-pipeline" class="panel">
      <div class="card">
        <h2>역할 분담 파이프라인</h2>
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

    <!-- 3. MCP Shared Context Tab -->
    <section id="tab-mcp" class="panel">
      <div class="card">
        <h2>MCP 공유 컨텍스트 (gcg-shared-context)</h2>
        <p style="color:var(--muted);margin-top:0;font-size:0.9rem;">
          세 모델(GPT, Claude, Gemini)과 오케스트레이터가 공통으로 읽고 쓰는 MCP 컨텍스트 저장소입니다.
        </p>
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

    <!-- 4. Runs History Tab -->
    <section id="tab-runs" class="panel">
      <div class="card">
        <div class="row" style="justify-content:space-between;margin-bottom:12px;">
          <h2 style="margin:0;">최근 실행 리포트 (.gcg-runs)</h2>
          <button class="btn-secondary" id="runsRefreshBtn">새로고침</button>
        </div>
        <div class="ctx-list" id="runsList"></div>
        <pre class="output" id="runsPreview">실행 리포트를 선택하면 내용이 표시됩니다.</pre>
      </div>
    </section>
  </main>

  <script>
    // Tab switching
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
        document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
        btn.classList.add("active");
        document.getElementById("tab-" + btn.dataset.tab).classList.add("active");
        if (btn.dataset.tab === "mcp") loadMcpContexts();
        if (btn.dataset.tab === "runs") loadRuns();
      });
    });

    function escapeHtml(str) {
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    }

    async function loadHealth() {
      const res = await fetch("/api/doctor");
      const items = await res.json();
      const bar = document.getElementById("healthBar");
      bar.innerHTML = items.map((item) => \`
        <span class="pill" title="\${escapeHtml(item.installHint)}">
          <span class="dot \${item.available ? "ok" : "miss"}"></span>
          \${item.model.toUpperCase()} \${item.available ? "READY" : "미설치"}
        </span>
      \`).join("");
    }

    async function loadPresets() {
      const res = await fetch("/api/presets");
      const presets = await res.json();
      const sel = document.getElementById("presetSelect");
      sel.innerHTML = presets.map((p) =>
        \`<option value="\${escapeHtml(p.id)}">\${escapeHtml(p.name)} (\${escapeHtml(p.id)})</option>\`
      ).join("");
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

    function formatFetchError(err) {
      const msg = err && err.message ? err.message : String(err);
      if (msg.includes("Failed to fetch") || msg.includes("NetworkError")) {
        return "웹 서버(npm run web)에 연결할 수 없습니다. CMD 창에서 npm run web이 실행 중인지 확인하고 F5로 새로고침해 주세요.";
      }
      return msg;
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
          if (consecutiveErrors >= 3) {
            throw err;
          }
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
    }

    // Parallel Compare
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
      status.textContent = "세 모델 병렬 실행 요청 중...";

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

    // Pipeline Run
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
            <div class="model-card \${escapeHtml(s.step.model)}" style="margin-bottom:14px;">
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

    // MCP Shared Context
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

    // Runs History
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
      document.getElementById("runsPreview").textContent = data.report || "(report.md 없음)";
    };

    document.getElementById("runsRefreshBtn").addEventListener("click", loadRuns);

    loadHealth();
    loadPresets();
  </script>
</body>
</html>`;
}
