// BotArena UI — five screens over one deterministic engine:
// Arena (live duel), Replay (hash-sealed), League (round-robin),
// Versions (X vs Y diff), Developer (bot interface + JSON log export/import).
import { runDuel, START_CAPACITY } from "./engine.js";
import { BOTS, botById } from "./bots.js";
import { roundRobinLeaderboard, compareBotVersions } from "./league.js";
import { BOT_INTERFACE_DOC, EXAMPLE_BOT_CODE, exportDuelLogJSON, importDuelLogJSON } from "./developer.js";

const params = new URLSearchParams(location.search);
const state = {
  screen: params.get("shot") || "arena",
  botA: params.get("a") || "taktik",
  botB: params.get("b") || "spiegel",
  seed: params.get("seed") || "arena-7",
  step: Number(params.get("step") ?? 16), // orders revealed in current half view
  half: Number(params.get("half") ?? 1),
  playing: false,
  timer: null,
  cmpX: "sprint",
  cmpY: "endspurt",
  toast: "",
  toastErr: false,
};
let duel = runDuel(botById(state.botA), botById(state.botB), state.seed);
const app = document.getElementById("app");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Flat list of all 60 revealed rows (half 1 then half 2) for stepping.
const allRows = () => [...duel.halves[0].rows, ...duel.halves[1].rows];
const cursor = () => (state.half - 1) * 30 + state.step; // 0..59, row shown

function header() {
  return `<header>
    <div>
      <div class="logo">BOT<span class="arena">ARENA</span></div>
      <div class="tagline"><b>8 bots</b> · <b>30 orders</b> · seat-swap duels · hash-sealed replays</div>
    </div>
    <div class="seal">
      <div class="chip"><div class="k">SEED</div><div class="v mono">${esc(duel.seed)}</div></div>
      <div class="chip hash"><div class="k">LOG HASH</div><div class="v mono">#${duel.hash}</div></div>
    </div>
  </header>
  <nav class="tabs">${[["arena", "⚔ Arena"], ["replay", "↺ Replay"], ["league", "♛ League"], ["compare", "⇄ Versions"], ["developer", "{ } Developer"]]
    .map(([id, label]) => `<button data-screen="${id}" class="${state.screen === id ? "on" : ""}">${label}</button>`).join("")}
  </nav>`;
}

function botCard(bot, seat, row, score, capacity) {
  const isWinner = row && row.winner === seat;
  const isLoser = row && row.winner === 1 - seat;
  const bid = row ? row.bids[seat] : null;
  const valid = row ? row.valid[seat] : false;
  const cap = Array.from({ length: START_CAPACITY }, (_, i) =>
    `<i style="${i < capacity ? `background:${bot.color}` : ""}"></i>`).join("");
  const burst = isWinner
    ? `<div class="burst">${Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        return `<i style="transform:translate(${Math.cos(a) * 78}px,${Math.sin(a) * 50}px)"></i>`;
      }).join("")}</div><div class="floatgain">+${row.profit}</div>`
    : "";
  return `<div class="botcard ${isWinner ? "winner" : isLoser ? "loser" : ""}">
    ${burst}
    <div class="glyph" style="background:${bot.color}">${bot.glyph}</div>
    <div class="botname" style="color:${bot.color}">${bot.name}</div>
    <div class="botstrat">${bot.tagline}</div>
    <div class="seatlabel">SEAT ${seat === 0 ? "A · WINS TIES" : "B"}</div>
    <div class="bigscore">${score}</div>
    <div class="scorelabel">POINTS THIS HALF</div>
    <div class="capbar">${cap}</div>
    <div class="captext">capacity <b>${capacity}</b> / ${START_CAPACITY}</div>
    <div class="bidreveal">
      <div class="bidlabel">SEALED BID REVEALED</div>
      ${bid === null ? `<div class="bidnum pass">PASS</div>` : `<div class="bidnum" style="color:${valid ? bot.color : "var(--red)"}">${bid}</div>`}
      <div class="bidnote">${row ? (isWinner ? `★ WINS ORDER · banks +${row.profit}` : valid ? "valid, but outbid" : row.reasons[seat]) : ""}</div>
    </div>
  </div>`;
}

function stageHTML(replayMode) {
  const rows = allRows();
  const idx = Math.min(cursor(), 59);
  const row = rows[idx];
  const halfBots = state.half === 1
    ? [botById(duel.bots[0]), botById(duel.bots[1])]
    : [botById(duel.bots[1]), botById(duel.bots[0])];
  const blocks = Array.from({ length: 5 }, (_, i) =>
    `<i class="${i < row.size ? "" : "empty"}"></i>`).join("");
  const queue = duel.halves[state.half - 1].rows.map((r, i) => {
    const cls = i === state.step ? "cur " : "";
    const w = i <= state.step ? (r.winner === 0 ? "w0" : r.winner === 1 ? "w1" : "wn") : "";
    return `<i class="${cls}${w}">${i + 1}</i>`;
  }).join("");
  const totalLine = `Duel total so far — <b>${botById(duel.bots[0]).name} ${duel.totals[0]}</b> vs <b>${botById(duel.bots[1]).name} ${duel.totals[1]}</b>${duel.winner === -1 ? " · draw" : ` · ${botById(duel.bots[duel.winner]).name} takes the duel`}`;
  return `<div class="stage">
    <div class="duel-grid">
      ${botCard(halfBots[0], 0, row, row.scoreAfter[0], row.capacityAfter[0])}
      <div class="ordercard">
        <div class="orderk">${replayMode ? "REPLAY" : "LIVE DUEL"} · HALF ${state.half} OF 2 · SEATS ${state.half === 1 ? "AS DRAWN" : "SWAPPED"}</div>
        <div class="ordernum">ORDER ${row.index + 1}<small> / 30</small></div>
        <div class="sizeblocks">${blocks}</div>
        <div class="sizetext">needs ${row.size} capacity unit${row.size > 1 ? "s" : ""}</div>
        <div class="ceiling"><div class="k">PRICE CEILING</div><div class="v">${row.ceiling}</div></div>
        <div class="costline">cost <b>${row.cost}</b> · valid bid <b>${row.cost + 1}–${row.ceiling}</b> · lowest wins</div>
      </div>
      ${botCard(halfBots[1], 1, row, row.scoreAfter[1], row.capacityAfter[1])}
    </div>
    <div class="verdict ${row.winner === -1 ? "none" : ""}">${esc(row.why)}</div>
    <div class="queue">${queue}</div>
    <div class="controls">
      <button class="btn" data-act="back">◀ Step</button>
      <button class="btn primary" data-act="play">${state.playing ? "❚❚ Pause" : "▶ Play duel"}</button>
      <button class="btn" data-act="fwd">Step ▶</button>
      <button class="btn" data-act="half">⇄ Half ${state.half === 1 ? 2 : 1}</button>
      <span class="halflabel">HALF <b>${state.half}</b> · ORDER <b>${row.index + 1}/30</b></span>
      <span class="spacer"></span>
      ${replayMode ? "" : `
      <select id="selA">${BOTS.map((b) => `<option value="${b.id}" ${b.id === state.botA ? "selected" : ""}>${b.name}</option>`).join("")}</select>
      <span class="halflabel">vs</span>
      <select id="selB">${BOTS.map((b) => `<option value="${b.id}" ${b.id === state.botB ? "selected" : ""}>${b.name}</option>`).join("")}</select>
      <input id="seedIn" class="mono" value="${esc(state.seed)}" aria-label="seed">
      <button class="btn primary" data-act="newduel">New duel</button>`}
    </div>
  </div>
  <footer>${totalLine} · same seed + same bots = same log, hash <b class="mono">#${duel.hash}</b></footer>`;
}

function arenaScreen() { return stageHTML(false); }

function replayScreen() {
  return `<div class="replay-seal">
      <div class="chip"><div class="k">REPLAY SEED</div><div class="v mono">${esc(duel.seed)}</div></div>
      <div class="chip hash"><div class="k">DUEL-LOG HASH · VERIFIED</div><div class="v mono">#${duel.hash}</div></div>
    </div>` + stageHTML(true);
}

function leagueScreen() {
  const { rows, duels, halves, orders } = roundRobinLeaderboard(BOTS);
  const body = rows.map((r, i) => `<tr class="${i === 0 ? "champ" : ""}">
    <td class="botcell"><span class="rank">${i + 1}</span><span class="g" style="background:${r.bot.color}">${r.bot.glyph}</span>${r.bot.name}${i === 0 ? " ♛" : ""}
      <small>${r.bot.tagline}</small></td>
    <td>${r.played}</td><td>${r.won}</td><td>${r.drawn}</td><td>${r.lost}</td>
    <td class="pts">${r.points}</td><td class="avg">${r.avgScore.toFixed(1)}</td></tr>`).join("");
  return `<div class="league-head"><h2>♛ Round-robin league</h2>
    <div class="counts"><b>8 bots</b> · <b>${duels} duels</b> · ${halves} halves · <b>${orders.toLocaleString()} orders</b> · 3/1/0 points</div></div>
  <table class="league"><tr><th>BOT</th><th>PLAYED</th><th>W</th><th>D</th><th>L</th><th>LEAGUE PTS</th><th>AVG SCORE</th></tr>${body}</table>
  <footer>Every pair duels in <b>both seat orders</b> on fixed league seeds — re-running the league always crowns the same champion.</footer>`;
}

function compareScreen() {
  const x = botById(state.cmpX);
  const y = botById(state.cmpY);
  const opps = BOTS.filter((b) => b.id !== x.id && b.id !== y.id).slice(0, 3);
  const cmp = compareBotVersions(x, y, opps, ["cmp-1", "cmp-2", "cmp-3"]);
  const card = (bot, ver, total, cls) => `<div class="cmp-card ${cls}">
    <div class="ver">${ver}</div>
    <div class="glyph" style="background:${bot.color};margin-top:10px">${bot.glyph}</div>
    <div class="botname" style="color:${bot.color}">${bot.name}</div>
    <div class="botstrat">${bot.tagline}</div>
    <div class="total">${total}</div>
    <div class="scorelabel">TOTAL vs SAME 3 OPPONENTS · SAME SEEDS</div></div>`;
  const rows = cmp.matches.map((m) => `<div class="cmp-row">
    <span>vs ${m.opponent.name} <span class="seed mono">seed ${m.seed}</span></span>
    <span class="x">${m.scoreX}</span><span>→</span><span class="y">${m.scoreY}</span></div>`).join("");
  const chips = cmp.changedOrders.slice(0, 24).map((c) =>
    `<span>${c.opponent} H${c.half} #${c.index} · ${c.size}u ≤${c.ceiling}: ${c.before} → <b>${c.after}</b></span>`).join("");
  return `<div class="league-head"><h2>⇄ Version comparison</h2>
    <div class="counts">same <b>3 opponents</b> · same <b>3 seeds</b> · only the bot changed</div></div>
  <div class="cmp-grid">
    ${card(x, "VERSION X · BEFORE", cmp.totalX, "")}
    <div class="diffcard"><div><div class="arrow">─▶</div>
      <div class="diff">${cmp.diff >= 0 ? "+" : ""}${cmp.diff}</div>
      <div class="dk">POINTS GAINED BY V2</div></div></div>
    ${card(y, "VERSION Y · AFTER", cmp.totalY, "new")}
  </div>
  <div class="cmp-rows">${rows}</div>
  <div class="changed"><h3><b>${cmp.changedOrders.length} orders</b> changed winner or profit — first 24:</h3>
    <div class="chips">${chips}</div></div>
  <div class="controls">
    <span class="halflabel">COMPARE</span>
    <select id="cmpX">${BOTS.map((b) => `<option value="${b.id}" ${b.id === state.cmpX ? "selected" : ""}>${b.name}</option>`).join("")}</select>
    <span class="halflabel">→</span>
    <select id="cmpY">${BOTS.map((b) => `<option value="${b.id}" ${b.id === state.cmpY ? "selected" : ""}>${b.name}</option>`).join("")}</select>
  </div>
  <div class="dev-strip">Developer: a bot is <b>bid(state) → bid | pass</b> · full duel log exports / imports as <b>JSON</b> · hash-verified on import</div>`;
}

function developerScreen() {
  return `<div class="league-head"><h2>{ } Developer</h2>
    <div class="counts">write a bot in <b>one function</b>, duel it against all <b>8 reference bots</b></div></div>
  <div class="dev-grid">
    <div class="dev-card"><h3>Bot interface</h3><pre>${esc(BOT_INTERFACE_DOC.join("\n"))}</pre>
      <h3 style="margin-top:16px">Example bot</h3><pre>${esc(EXAMPLE_BOT_CODE)}</pre></div>
    <div class="dev-card"><h3>Duel log · JSON export / import</h3>
      <textarea id="logBox" spellcheck="false" placeholder="Export writes the full duel log here. Paste a log and import to replay it — the hash is re-verified."></textarea>
      <div class="dev-actions">
        <button class="btn primary" data-act="export">Export current duel</button>
        <button class="btn" data-act="import">Import + replay</button>
        <span class="toast ${state.toastErr ? "err" : ""}">${esc(state.toast)}</span>
      </div>
      <pre style="margin-top:14px">seed ${esc(duel.seed)} · hash #${duel.hash}
${botById(duel.bots[0]).name} ${duel.totals[0]} — ${duel.totals[1]} ${botById(duel.bots[1]).name}
30 orders x 2 seat-swapped halves = 60 revealed bids</pre>
    </div>
  </div>`;
}

function render() {
  const screens = { arena: arenaScreen, replay: replayScreen, league: leagueScreen, compare: compareScreen, developer: developerScreen };
  app.innerHTML = header() + (screens[state.screen] || arenaScreen)();
  app.querySelectorAll("[data-screen]").forEach((b) =>
    b.addEventListener("click", () => { stopPlay(); state.screen = b.dataset.screen; render(); }));
  app.querySelectorAll("[data-act]").forEach((b) =>
    b.addEventListener("click", () => act(b.dataset.act)));
  const selA = document.getElementById("selA");
  if (selA) {
    selA.addEventListener("change", () => { state.botA = selA.value; newDuel(); });
    document.getElementById("selB").addEventListener("change", (e) => { state.botB = e.target.value; newDuel(); });
  }
  const cmpX = document.getElementById("cmpX");
  if (cmpX) {
    cmpX.addEventListener("change", () => { state.cmpX = cmpX.value; render(); });
    document.getElementById("cmpY").addEventListener("change", (e) => { state.cmpY = e.target.value; render(); });
  }
}

function newDuel() {
  const seedIn = document.getElementById("seedIn");
  if (seedIn && seedIn.value.trim()) state.seed = seedIn.value.trim();
  duel = runDuel(botById(state.botA), botById(state.botB), state.seed);
  state.half = 1; state.step = 0; stopPlay(); render();
}
function stopPlay() {
  state.playing = false;
  if (state.timer) { clearInterval(state.timer); state.timer = null; }
}
function act(kind) {
  if (kind === "fwd" || kind === "back") {
    stopPlay();
    let c = cursor() + (kind === "fwd" ? 1 : -1);
    c = Math.max(0, Math.min(59, c));
    state.half = c >= 30 ? 2 : 1;
    state.step = c % 30;
    render();
  } else if (kind === "half") {
    stopPlay();
    state.half = state.half === 1 ? 2 : 1;
    render();
  } else if (kind === "play") {
    if (state.playing) { stopPlay(); render(); return; }
    state.playing = true;
    state.timer = setInterval(() => {
      let c = cursor() + 1;
      if (c > 59) { stopPlay(); render(); return; }
      state.half = c >= 30 ? 2 : 1;
      state.step = c % 30;
      render();
    }, 1100);
    render();
  } else if (kind === "newduel") {
    newDuel();
  } else if (kind === "export") {
    const box = document.getElementById("logBox");
    box.value = exportDuelLogJSON(duel);
    state.toast = `Exported seed ${duel.seed} · #${duel.hash}`;
    state.toastErr = false;
    render();
    document.getElementById("logBox").value = exportDuelLogJSON(duel);
  } else if (kind === "import") {
    const box = document.getElementById("logBox");
    const res = importDuelLogJSON(box.value);
    if (!res.ok) {
      state.toast = "Import rejected: " + res.error;
      state.toastErr = true;
      render();
      return;
    }
    duel = res.log;
    state.botA = duel.bots[0]; state.botB = duel.bots[1]; state.seed = duel.seed;
    state.half = 1; state.step = 0; state.screen = "replay";
    state.toast = ""; render();
  }
}

render();
