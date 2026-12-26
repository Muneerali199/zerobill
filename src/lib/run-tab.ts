function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function inlineJson(value: string): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

const RUN_TAB_TEMPLATE = String.raw`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Booting __NAME_HTML__ — OssVault Run in Browser</title>
<style>
  :root {
    --bg: #050507;
    --ink: #f7f7f8;
    --muted: #8f8f9b;
    --yellow: #facc15;
    --green: #4ade80;
    --red: #fb7185;
    --violet: #8b5cf6;
    --cyan: #22d3ee;
    --line: rgba(255,255,255,.09);
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; min-height: 100%; background: var(--bg); color: var(--ink); }
  body {
    font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    position: relative;
    overflow-x: hidden;
    padding: 28px clamp(18px, 4vw, 56px) 48px;
    -webkit-font-smoothing: antialiased;
  }
  .bg { position: fixed; inset: 0; z-index: 0; overflow: hidden; pointer-events: none; }
  .blob { position: absolute; border-radius: 999px; filter: blur(90px); opacity: .42; mix-blend-mode: screen; will-change: transform; }
  .b1 { width: 560px; height: 560px; left: -160px; top: -190px; background: radial-gradient(circle at 35% 35%, #facc15, transparent 68%); animation: drift1 13s ease-in-out infinite alternate; }
  .b2 { width: 600px; height: 600px; right: -180px; top: -120px; background: radial-gradient(circle at 60% 40%, #8b5cf6, transparent 68%); animation: drift2 16s ease-in-out infinite alternate; }
  .b3 { width: 520px; height: 520px; left: 28%; bottom: -280px; background: radial-gradient(circle at 50% 50%, #22d3ee, transparent 68%); opacity: .28; animation: drift3 18s ease-in-out infinite alternate; }
  .b4 { width: 360px; height: 360px; right: 10%; bottom: -120px; background: radial-gradient(circle at 50% 50%, #4ade80, transparent 68%); opacity: .22; animation: drift1 11s ease-in-out infinite alternate-reverse; }
  .grid {
    position: absolute; inset: 0;
    background-image: linear-gradient(rgba(255,255,255,.055) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.055) 1px, transparent 1px);
    background-size: 46px 46px;
    mask-image: radial-gradient(ellipse 90% 70% at 50% 20%, #000 20%, transparent 78%);
    -webkit-mask-image: radial-gradient(ellipse 90% 70% at 50% 20%, #000 20%, transparent 78%);
  }
  .scan {
    position: absolute; inset: 0;
    background: repeating-linear-gradient(0deg, rgba(255,255,255,.026) 0 1px, transparent 1px 4px);
    opacity: .35;
  }
  @keyframes drift1 { from { transform: translate3d(0,0,0) scale(1); } to { transform: translate3d(90px,60px,0) scale(1.12); } }
  @keyframes drift2 { from { transform: translate3d(0,0,0) scale(1.05); } to { transform: translate3d(-80px,80px,0) scale(.92); } }
  @keyframes drift3 { from { transform: translate3d(-40px,0,0) scale(.96); } to { transform: translate3d(70px,-50px,0) scale(1.1); } }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes pulse { 0%,100% { opacity:1; transform:scale(1); } 50% { opacity:.35; transform:scale(.72); } }
  @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
  @keyframes sweep { 0% { transform: translateX(-140%); } 100% { transform: translateX(420%); } }
  @keyframes rise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes blink { 0%,45% { opacity:1; } 50%,100% { opacity:0; } }

  .shell { position: relative; z-index: 1; max-width: 1180px; margin: 0 auto; }
  .top { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: clamp(26px, 5vh, 54px); }
  .brand { display: flex; align-items: center; gap: 10px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; letter-spacing: .16em; text-transform: uppercase; color: #d4d4d8; }
  .brand-mark { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 8px; background: var(--yellow); color: #09090b; font-weight: 900; font-size: 14px; box-shadow: 0 0 28px rgba(250,204,21,.45); }
  .slash { color: #52525b; }
  .status { display: inline-flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 999px; border: 1px solid rgba(250,204,21,.28); background: rgba(250,204,21,.08); color: var(--yellow); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10.5px; font-weight: 700; letter-spacing: .12em; }
  .status .dot { width: 7px; height: 7px; border-radius: 999px; background: currentColor; box-shadow: 0 0 12px currentColor; animation: pulse 1.2s ease-in-out infinite; }

  .hero { display: grid; grid-template-columns: minmax(0, 1.06fr) minmax(0, .94fr); gap: clamp(22px, 3vw, 42px); align-items: stretch; animation: rise .5s ease-out both; }
  .copy { min-width: 0; display: flex; flex-direction: column; }
  .eyebrow { display: inline-flex; width: fit-content; align-items: center; gap: 8px; padding: 6px 10px; border: 1px solid var(--line); border-radius: 999px; background: rgba(255,255,255,.03); color: #a1a1aa; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10px; letter-spacing: .14em; text-transform: uppercase; }
  .eyebrow::before { content: ""; width: 6px; height: 6px; border-radius: 999px; background: var(--green); box-shadow: 0 0 10px var(--green); }
  h1 { margin: 18px 0 0; font-size: clamp(38px, 5.4vw, 74px); line-height: .98; letter-spacing: -.045em; font-weight: 800; text-wrap: balance; }
  .grad { background: linear-gradient(100deg, #facc15 0%, #f472b6 34%, #a78bfa 62%, #22d3ee 100%); background-size: 220% auto; -webkit-background-clip: text; background-clip: text; color: transparent; animation: shimmer 5s linear infinite; }
  .cursor { display: inline-block; margin-left: 4px; color: var(--yellow); animation: blink 1s steps(1) infinite; font-weight: 500; }
  .sub { margin: 18px 0 0; max-width: 56ch; color: #b4b4be; font-size: clamp(13.5px, 1.2vw, 15.5px); line-height: 1.65; }

  .progress-wrap { margin-top: clamp(22px, 4vh, 38px); }
  .progress-meta { display: flex; align-items: baseline; justify-content: space-between; gap: 14px; margin-bottom: 10px; }
  #phaseLabel { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: var(--yellow); }
  #progressLabel { font-size: clamp(32px, 4vw, 52px); line-height: 1; font-weight: 800; letter-spacing: -.05em; font-variant-numeric: tabular-nums; background: linear-gradient(180deg, #fff, #a1a1aa); -webkit-background-clip: text; background-clip: text; color: transparent; }
  .bar { position: relative; height: 10px; border-radius: 999px; overflow: hidden; background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.08); }
  .bar-fill { position: absolute; inset: 0 auto 0 0; width: 8%; border-radius: inherit; background: linear-gradient(90deg, #facc15, #fb7185 46%, #a78bfa 78%, #22d3ee); box-shadow: 0 0 24px rgba(250,204,21,.4); transition: width .45s cubic-bezier(.2,.8,.2,1); }
  .bar-fill::after { content: ""; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 20%, rgba(255,255,255,.8) 50%, transparent 80%); animation: sweep 1.8s linear infinite; }
  .stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin-top: 16px; }
  .stats > div { min-width: 0; padding: 11px 12px; border-radius: 14px; border: 1px solid var(--line); background: rgba(8,8,11,.7); }
  .stats span { display: block; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 9px; letter-spacing: .14em; color: #71717a; text-transform: uppercase; }
  .stats strong { display: block; margin-top: 4px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; color: #e4e4e7; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  .stages { list-style: none; margin: 18px 0 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }
  .stages li { display: flex; align-items: center; gap: 9px; min-width: 0; padding: 10px 12px; border-radius: 13px; border: 1px solid var(--line); background: rgba(255,255,255,.018); color: #71717a; transition: border-color .25s, background .25s, color .25s, transform .25s; }
  .stages li .idx { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 9.5px; color: inherit; opacity: .75; }
  .stages li .st-name { flex: 1; min-width: 0; font-size: 11.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .stages li .st-state { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10px; }
  .stages li.done { color: var(--green); border-color: rgba(74,222,128,.22); background: rgba(74,222,128,.055); }
  .stages li.active { color: var(--yellow); border-color: rgba(250,204,21,.38); background: rgba(250,204,21,.075); transform: translateY(-1px); box-shadow: 0 8px 28px rgba(250,204,21,.07); }
  .stages li.active .st-state { animation: pulse 1s ease-in-out infinite; }

  .done-link { display: none; margin-top: 18px; width: fit-content; align-items: center; gap: 8px; padding: 11px 18px; border-radius: 999px; background: var(--green); color: #052e16; font-size: 12.5px; font-weight: 800; text-decoration: none; box-shadow: 0 0 34px rgba(74,222,128,.35); }
  body.success .done-link { display: inline-flex; }
  body.success .status { border-color: rgba(74,222,128,.35); background: rgba(74,222,128,.1); color: var(--green); }
  body.success .eyebrow::before { background: var(--green); }
  body.error .status { border-color: rgba(251,113,133,.35); background: rgba(251,113,133,.1); color: var(--red); }
  body.error .eyebrow::before { background: var(--red); }
  body.error .bar-fill { background: linear-gradient(90deg, #fb7185, #f97316); box-shadow: 0 0 24px rgba(251,113,133,.4); }
  body.error .grad { background: linear-gradient(100deg, #fb7185, #f97316); -webkit-background-clip: text; background-clip: text; }
  body.error #phaseLabel { color: var(--red); }

  .term { min-width: 0; display: flex; flex-direction: column; border-radius: 22px; border: 1px solid rgba(255,255,255,.12); background: rgba(7,7,10,.86); box-shadow: 0 30px 80px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.06); overflow: hidden; animation: rise .6s .08s ease-out both; }
  .term-head { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-bottom: 1px solid var(--line); background: rgba(255,255,255,.025); }
  .lights { display: inline-flex; gap: 5px; }
  .lights i { width: 9px; height: 9px; border-radius: 999px; background: #3f3f46; }
  .lights i:nth-child(1) { background: #fb7185; }
  .lights i:nth-child(2) { background: #facc15; }
  .lights i:nth-child(3) { background: #4ade80; }
  .term-title { flex: 1; min-width: 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10.5px; color: #a1a1aa; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .term-live { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 9px; letter-spacing: .12em; color: var(--green); padding: 3px 7px; border-radius: 999px; border: 1px solid rgba(74,222,128,.25); background: rgba(74,222,128,.07); }
  .term-body { flex: 1; min-height: 320px; max-height: min(56vh, 520px); overflow: auto; padding: 16px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; line-height: 1.65; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.18) transparent; }
  .ln { white-space: pre-wrap; overflow-wrap: anywhere; color: #c7c7d1; padding: 1px 0; }
  .ln.dim { color: #6b6b78; }
  .ln.hi { color: var(--yellow); }
  .ln.warn { color: #fde68a; }
  .ln.ok { color: var(--green); }
  .ln.err { color: var(--red); }
  .ln.cmd { color: #67e8f9; }
  .ln:last-child::after { content: "▌"; margin-left: 4px; color: var(--yellow); animation: blink 1s steps(1) infinite; }
  body.success .ln:last-child::after, body.error .ln:last-child::after { content: ""; }
  .term-foot { display: flex; align-items: center; gap: 8px; padding: 11px 14px; border-top: 1px solid var(--line); background: rgba(255,255,255,.02); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 9.5px; letter-spacing: .08em; color: #71717a; text-transform: uppercase; }
  .pulse-dot { width: 6px; height: 6px; border-radius: 999px; background: var(--green); box-shadow: 0 0 10px var(--green); animation: pulse 1.2s ease-in-out infinite; }
  body.error .pulse-dot { background: var(--red); box-shadow: 0 0 10px var(--red); animation: none; }

  @media (max-width: 900px) {
    .hero { grid-template-columns: 1fr; }
    .term-body { min-height: 240px; max-height: 42vh; }
    .top { margin-bottom: 28px; }
    .brand { font-size: 9.5px; letter-spacing: .1em; }
  }
  @media (max-width: 560px) {
    body { padding: 18px 14px 34px; }
    .status { padding: 6px 9px; font-size: 9px; }
    .brand .slash, .brand .brand-long { display: none; }
    .stages { grid-template-columns: 1fr; }
    .stats { grid-template-columns: 1fr 1fr; }
    .stats > div:last-child { display: none; }
    .term-head { padding: 10px 11px; }
    .term-body { padding: 12px; font-size: 10.5px; }
  }
</style>
</head>
<body>
  <div class="bg" aria-hidden="true">
    <div class="blob b1"></div>
    <div class="blob b2"></div>
    <div class="blob b3"></div>
    <div class="blob b4"></div>
    <div class="grid"></div>
    <div class="scan"></div>
  </div>
  <main class="shell">
    <header class="top">
      <div class="brand">
        <span class="brand-mark">Z</span>
        <span>OssVault</span><span class="slash">//</span><span class="brand-long">Run in Browser</span>
      </div>
      <div class="status"><span class="dot"></span><span id="statusText">SETTING UP LOCALLY</span></div>
    </header>

    <section class="hero">
      <div class="copy">
        <div class="eyebrow">Local · Open source · Zero SaaS</div>
        <h1 id="headline">Booting <span class="grad">__NAME_HTML__</span><span class="cursor">_</span></h1>
        <p class="sub" id="subline">Downloading the app, wiring it up on localhost, and opening it right here. No signup. No cloud. No hosted clone.</p>

        <div class="progress-wrap">
          <div class="progress-meta">
            <span id="phaseLabel">Preparing workspace</span>
            <span id="progressLabel">8%</span>
          </div>
          <div class="bar"><div class="bar-fill" id="barFill"></div></div>
        </div>

        <div class="stats">
          <div><span>Elapsed</span><strong id="timer">00:00</strong></div>
          <div><span>Engine</span><strong>localhost:4545</strong></div>
          <div><span>Mode</span><strong>LOCAL DOCKER</strong></div>
        </div>

        <ol class="stages" id="stages">
          <li data-stage="0"><span class="idx">01</span><span class="st-name">Prepare workspace</span><span class="st-state">●</span></li>
          <li data-stage="1"><span class="idx">02</span><span class="st-name">Download repo + image</span><span class="st-state">○</span></li>
          <li data-stage="2"><span class="idx">03</span><span class="st-name">Start local server</span><span class="st-state">○</span></li>
          <li data-stage="3"><span class="idx">04</span><span class="st-name">Open live app here</span><span class="st-state">○</span></li>
        </ol>

        <a class="done-link" id="doneLink" href="#" target="_self" rel="noreferrer">Open localhost app →</a>
      </div>

      <aside class="term" aria-label="Live setup log">
        <div class="term-head">
          <span class="lights" aria-hidden="true"><i></i><i></i><i></i></span>
          <span class="term-title">ossvault@localhost: ~/run/__SLUG_HTML__</span>
          <span class="term-live" id="termLive">STREAMING</span>
        </div>
        <div class="term-body" id="terminal" role="log" aria-live="polite">
          <div class="ln dim">$ npx ossvault serve</div>
          <div class="ln hi">→ starting run-in-browser pipeline for __NAME_HTML__</div>
          <div class="ln dim">→ pulling app + dependencies, starting local services…</div>
        </div>
        <div class="term-foot"><span class="pulse-dot"></span> live setup stream · download → compose up → localhost</div>
      </aside>
    </section>
  </main>

<script>
(function () {
  var name = __NAME_JSON__;
  var slug = __SLUG_JSON__;
  var progress = 8;
  var phase = "prepare";
  var finished = false;
  var failed = false;
  var startedAt = Date.now();
  var navigated = false;

  var terminal = document.getElementById("terminal");
  var barFill = document.getElementById("barFill");
  var progressLabel = document.getElementById("progressLabel");
  var phaseLabel = document.getElementById("phaseLabel");
  var statusText = document.getElementById("statusText");
  var termLive = document.getElementById("termLive");
  var subline = document.getElementById("subline");
  var headline = document.getElementById("headline");
  var timer = document.getElementById("timer");
  var doneLink = document.getElementById("doneLink");
  var stages = document.querySelectorAll("#stages li");

  var phaseInfo = {
    prepare: { label: "Preparing workspace", stage: 0 },
    pull: { label: "Downloading repo + dependencies", stage: 1 },
    wait: { label: "Starting local server", stage: 2 },
    running: { label: "Ready — opening browser", stage: 3 },
    done: { label: "Ready — opening browser", stage: 3 }
  };

  function esc(value) {
    var div = document.createElement("div");
    div.textContent = String(value == null ? "" : value);
    return div.innerHTML;
  }

  function setProgress(value) {
    if (typeof value !== "number" || !isFinite(value)) return;
    progress = Math.max(finished ? 100 : 4, Math.min(100, value));
    if (failed) progress = Math.min(progress, 99);
    barFill.style.width = progress + "%";
    progressLabel.textContent = Math.round(finished ? 100 : progress) + "%";
  }

  function setPhase(next) {
    if (!next || !phaseInfo[next]) return;
    phase = next;
    var info = phaseInfo[next];
    phaseLabel.textContent = info.label;
    stages.forEach(function (item) {
      var idx = Number(item.getAttribute("data-stage"));
      item.classList.remove("done", "active");
      var state = item.querySelector(".st-state");
      if (finished || idx < info.stage) {
        item.classList.add("done");
        state.textContent = "✓";
      } else if (idx === info.stage) {
        item.classList.add("active");
        state.textContent = "●";
      } else {
        state.textContent = "○";
      }
    });
  }

  function classify(text) {
    if (/error|failed|panic|denied|cannot|not found/i.test(text)) return "err";
    if (/pull|download|extract|clone|fetch|creating|recreat|network/i.test(text)) return "warn";
    if (/ready|running|started|done|live|created|healthy|complete/i.test(text)) return "ok";
    return "";
  }

  function addLog(text, type) {
    if (text == null) return;
    var line = String(text).replace(/\s+$/, "");
    if (!line) return;
    var node = document.createElement("div");
    node.className = "ln" + (type ? " " + type : "");
    node.textContent = line;
    terminal.appendChild(node);
    while (terminal.children.length > 160) terminal.removeChild(terminal.firstElementChild);
    terminal.scrollTop = terminal.scrollHeight;
  }

  function tick() {
    if (finished || failed) return;
    var sec = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
    timer.textContent = String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0");
  }

  function render(ev) {
    if (!ev || typeof ev !== "object") return;
    if (ev.type === "status" || ev.type === "log") {
      if (ev.phase) setPhase(ev.phase);
      if (typeof ev.progress === "number") setProgress(ev.progress);
      if (ev.message) addLog(ev.message, ev.type === "status" ? "hi" : "");
      return;
    }
    if (ev.type === "done") {
      finished = true;
      setPhase("running");
      setProgress(100);
      document.body.classList.add("success");
      statusText.textContent = "LIVE ON LOCALHOST";
      termLive.textContent = "LIVE";
      headline.innerHTML = 'Launching <span class="grad">' + esc(name) + '</span><span class="cursor">_</span>';
      subline.textContent = name + " is live on localhost. Taking this tab there now…";
      if (ev.url) {
        doneLink.href = ev.url;
        doneLink.textContent = "Open " + ev.url.replace(/^https?:\/\//, "") + " →";
        addLog("✓ " + name + " is live at " + ev.url, "ok");
        addLog("$ open " + ev.url, "cmd");
        setTimeout(function () {
          if (navigated) return;
          navigated = true;
          window.location.replace(ev.url);
        }, 1100);
      }
      return;
    }
    if (ev.type === "error") {
      failed = true;
      document.body.classList.add("error");
      statusText.textContent = "SETUP FAILED";
      termLive.textContent = "STOPPED";
      headline.innerHTML = 'Setup hit a <span class="grad">snag</span>';
      subline.textContent = ev.message || "Could not start the local app.";
      addLog("✗ " + (ev.message || "Could not start the local app."), "err");
    }
  }

  window.__ossvaultRun = render;
  window.addEventListener("message", function (event) {
    if (event.data && event.data.__ossvaultRun) render(event.data.__ossvaultRun);
  });
  setPhase("prepare");
  setProgress(8);
  setInterval(tick, 250);
})();
</script>
</body>
</html>`;

export function buildRunTabHtml(tool: { slug: string; name: string }): string {
  const nameHtml = escapeHtml(tool.name);
  const slugHtml = escapeHtml(tool.slug);
  return RUN_TAB_TEMPLATE
    .split("__NAME_HTML__").join(nameHtml)
    .split("__SLUG_HTML__").join(slugHtml)
    .split("__NAME_JSON__").join(inlineJson(tool.name))
    .split("__SLUG_JSON__").join(inlineJson(tool.slug));
}
