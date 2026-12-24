// BOTARENA v2 — the duel as a visual event.
// Two giant robot duelists fire sealed bids that collide mid-arena; the
// seat-swap half is a full rewind crossing; the replay hash is a slammed
// steel seal; the league is a podium of eight statues, not a table.
// All state comes from the deterministic engine — same seed, same log,
// same hash, same frame. Presentation only; rules live in engine.js.
import { BOTS, botById } from "./bots.js";
import { runDuel } from "./engine.js";
import { roundRobinLeaderboard, compareBotVersions } from "./league.js";
import { BOT_INTERFACE_DOC, EXAMPLE_BOT_CODE, exportDuelLogJSON, importDuelLogJSON } from "./developer.js";

const q = new URLSearchParams(location.search);
const state = {
  screen: q.get("shot") || "arena",
  a: q.get("a") || "taktik",
  b: q.get("b") || "spiegel",
  seed: q.get("seed") || "arena-7",
  half: Number(q.get("half") || 1),
  step: Number(q.get("step") || 7),
  playing: false,
  timer: null,
  devMsg: "",
  devText: "",
};
let log = runDuel(botById(state.a), botById(state.b), state.seed);
const league = roundRobinLeaderboard(BOTS);
const compare = compareBotVersions(
  botById("sprint"), botById("endspurt"),
  [botById("marge"), botById("taktik"), botById("zufall")],
  ["cmp-1", "cmp-2", "cmp-3"],
);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------- giant robot duelists (distinct silhouette per bot) ----------
const GEAR = {
  sprint: `<path d="M70 62 L20 30 L58 92 Z M230 62 L280 30 L242 92 Z" fill="C"/><circle cx="150" cy="46" r="16" fill="C"/>`,
  marge: `<path d="M150 8 L196 70 L104 70 Z" fill="C"/><rect x="96" y="66" width="108" height="14" rx="7" fill="C"/>`,
  taktik: `<path d="M96 78 Q60 6 150 2 Q240 6 204 78 L178 52 Q150 34 122 52 Z" fill="C"/><circle cx="150" cy="30" r="11" fill="#0b1020"/>`,
  zufall: `<rect x="104" y="6" width="92" height="76" rx="18" fill="C" transform="rotate(14 150 44)"/><circle cx="128" cy="30" r="9" fill="#0b1020"/><circle cx="168" cy="52" r="9" fill="#0b1020"/>`,
  hort: `<rect x="82" y="18" width="136" height="58" rx="10" fill="C"/><rect x="118" y="0" width="64" height="26" rx="8" fill="C"/>`,
  sniper: `<circle cx="150" cy="42" r="40" fill="none" stroke="C" stroke-width="13"/><circle cx="150" cy="42" r="9" fill="C"/><path d="M150 0 V26 M150 58 V84 M108 42 H134 M166 42 H192" stroke="C" stroke-width="9"/>`,
  endspurt: `<path d="M150 0 L206 84 L94 84 Z" fill="C"/><path d="M150 26 L178 74 L122 74 Z" fill="#0b1020"/>`,
  spiegel: `<path d="M84 84 A76 76 0 0 1 216 84 L188 84 A48 48 0 0 0 112 84 Z" fill="C"/><path d="M196 30 L228 62 L184 66 Z M104 30 L72 62 L116 66 Z" fill="C"/>`,
};
function botSVG(bot, flip, mood) {
  const c = bot.color;
  const eye = mood === "win" ? "#ffffff" : mood === "lose" ? "#475569" : c;
  const gear = (GEAR[bot.id] || GEAR.sprint).split("C").join(c);
  return `<svg class="bot-svg ${mood}" viewBox="0 0 300 360" style="transform:scaleX(${flip ? -1 : 1})" aria-label="${esc(bot.name)}">
    <ellipse cx="150" cy="344" rx="104" ry="14" fill="#000" opacity=".45"/>
    <path d="M96 300 L78 342 L128 342 L132 300 Z M204 300 L222 342 L172 342 L168 300 Z" fill="#1e293b" stroke="${c}" stroke-width="4"/>
    <path d="M62 168 L14 252 L48 272 L84 206 Z" fill="#16213a" stroke="${c}" stroke-width="5"/>
    <path d="M238 168 L292 128 L306 162 L252 208 Z" fill="#16213a" stroke="${c}" stroke-width="5"/>
    <rect x="276" y="118" width="24" height="52" rx="8" fill="${c}" transform="rotate(38 288 144)"/>
    <path d="M74 140 L226 140 L244 306 L56 306 Z" fill="#111c33" stroke="${c}" stroke-width="6"/>
    <path d="M74 140 L226 140 L234 210 L66 210 Z" fill="${c}" opacity=".30"/>
    <circle cx="70" cy="152" r="27" fill="#16213a" stroke="${c}" stroke-width="6"/>
    <circle cx="230" cy="152" r="27" fill="#16213a" stroke="${c}" stroke-width="6"/>
    <path d="M104 158 L196 158 L186 196 L114 196 Z" fill="${c}" opacity=".55"/>
    <circle cx="96" cy="268" r="7" fill="${c}"/><circle cx="204" cy="268" r="7" fill="${c}"/>
    <circle cx="150" cy="238" r="42" fill="#0b1020" stroke="${c}" stroke-width="6"/>
    <text x="150" y="256" text-anchor="middle" font-size="44" font-weight="900" fill="${c}">${esc(bot.glyph)}</text>
    <rect x="88" y="282" width="124" height="13" rx="6" fill="${c}" opacity=".8"/>
    ${gear}
    <rect x="92" y="78" width="116" height="76" rx="24" fill="#16213a" stroke="${c}" stroke-width="6"/>
    <rect x="108" y="106" width="34" height="13" rx="6" fill="${eye}"/>
    <rect x="158" y="106" width="34" height="13" rx="6" fill="${eye}"/>
    <path d="M122 136 H178" stroke="${c}" stroke-width="7" stroke-linecap="round"/>
    <path d="M92 96 L58 78 M208 96 L242 78" stroke="${c}" stroke-width="9" stroke-linecap="round"/>
  </svg>`;
}
const sparks = (n, cls) => Array.from({ length: n }, (_, i) =>
  `<i class="spark ${cls}" style="left:${(i * 37 + 11) % 100}%;top:${(i * 53 + 7) % 92}%;width:${3 + (i % 4) * 2}px;height:${3 + (i % 4) * 2}px;opacity:${.25 + (i % 5) * .15}"></i>`).join("");

// ---------- shared chrome ----------
function header() {
  const nav = [["arena", "⚔ Arena"], ["replay", "⟲ Replay"], ["league", "♛ League"], ["compare", "⇄ Versions"], ["developer", "{ } Developer"]]
    .map(([id, label]) => `<button class="pill ${state.screen === id ? "on" : ""}" data-act="nav" data-v="${id}">${label}</button>`).join("");
  return `<header>
    <div class="logo">BOT<span>ARENA</span><small>giant bots clash · seats swap · hash-sealed</small></div>
    <nav>${nav}</nav>
    <div class="chips"><div class="chip"><small>SEED</small><b>${esc(state.seed)}</b></div>
    <div class="chip hash"><small>LOG HASH</small><b>#${log.hash}</b></div></div>
  </header>`;
}
function duel() {
  const halfLog = log.halves[state.half - 1];
  const bots = halfLog.bots.map(botById);
  const row = halfLog.rows[Math.min(state.step, 29)];
  return { halfLog, bots, row };
}
function pips(row) {
  const { halfLog } = duel();
  return `<div class="pips">${halfLog.rows.map((r, i) =>
    `<i class="${i === row.index ? "now" : r.winner === 0 ? "w0" : r.winner === 1 ? "w1" : i < row.index ? "none" : ""}" title="order ${i + 1}">${i + 1}</i>`).join("")}</div>`;
}
function controls() {
  const opts = (sel) => BOTS.map((b) => `<option value="${b.id}" ${b.id === sel ? "selected" : ""}>${b.name}</option>`).join("");
  return `<div class="controls">
    <button data-act="step" data-v="-1">◀ Step</button>
    <button class="play" data-act="play">${state.playing ? "❚❚ Pause" : "▶ Play duel"}</button>
    <button data-act="step" data-v="1">Step ▶</button>
    <button data-act="half">⇄ Half ${state.half === 1 ? 2 : 1}</button>
    <span class="where">HALF ${state.half} · ORDER ${Math.min(state.step, 29) + 1}/30</span>
    <select data-sel="a">${opts(state.a)}</select><span class="vs">vs</span>
    <select data-sel="b">${opts(state.b)}</select>
    <input data-seed value="${esc(state.seed)}" aria-label="seed">
    <button class="play" data-act="new">New duel</button>
  </div>`;
}
function capacityBar(bot, left) {
  return `<div class="cap"><div class="cap-track"><i style="width:${(left / 24) * 100}%;background:${bot.color}"></i></div>
    <span>capacity <b>${left}</b>/24</span></div>`;
}

// ---------- 1 · ARENA: bids collide mid-arena ----------
function arenaScreen() {
  const { bots, row } = duel();
  const dead = row.winner >= 0 && row.bids[0] === row.bids[1];
  const side = (seat) => {
    const bot = bots[seat];
    const mood = row.winner === seat ? "win" : row.winner === -1 ? "" : "lose";
    return `<section class="fighter ${mood}" style="--c:${bot.color}">
      <div class="plate"><small>${seat === 0 ? "SEAT A · WINS TIES" : "SEAT B"}</small>
        <h2>${esc(bot.name)}</h2><p>${esc(bot.tagline)}</p></div>
      <div class="score s${seat}">${row.scoreAfter[seat]}<small>pts this half</small></div>
      ${botSVG(bot, seat === 1, mood)}
      ${capacityBar(bot, row.capacityAfter[seat])}
      ${row.winner === seat ? `<div class="burst">+${row.profit}</div>` : ""}
    </section>`;
  };
  const bidBall = (seat) => `<div class="bidball b${seat} ${row.winner === seat ? "win" : ""}" style="--c:${bots[seat].color}">
      <small>${esc(bots[seat].name)} SEALED BID</small><b>${row.bids[seat] ?? "PASS"}</b></div>`;
  return `<main class="stage arena">${sparks(46, "gold")}
    <div class="arches"></div><div class="floor"></div>
    ${side(0)}
    <section class="clash">
      <div class="order-crate"><small>${state.half === 1 ? "HALF 1 · SEATS AS DRAWN" : "HALF 2 · SEATS SWAPPED"}</small>
        <h1>ORDER ${row.index + 1}<span>/30</span></h1>
        <div class="size-pips">${Array.from({ length: 5 }, (_, i) => `<i class="${i < row.size ? "on" : ""}"></i>`).join("")}</div>
        <p>needs <b>${row.size}</b> capacity · ceiling <b class="ceil">${row.ceiling}</b> · cost ${row.cost} · lowest wins</p></div>
      <div class="collision">
        <div class="beam bl" style="--c:${bots[0].color}"></div><div class="beam br" style="--c:${bots[1].color}"></div>
        ${bidBall(0)}${bidBall(1)}
        <div class="blast">${dead ? "DEAD<br>HEAT!" : row.winner === -1 ? "NO<br>WINNER" : `${esc(bots[row.winner].name)}<br>TAKES IT!`}
          ${row.winner >= 0 ? `<span>banks +${row.profit}</span>` : ""}</div>
        ${sparks(26, "burst-spark")}
      </div>
      <div class="verdict">${esc(row.why)}</div>
    </section>
    ${side(1)}
    <footer>${pips(row)}${controls()}</footer>
  </main>`;
}

// ---------- 2 · REPLAY: the seat-swap rewind + slammed hash seal ----------
function replayScreen() {
  const { bots, row } = duel();
  return `<main class="stage replay">${sparks(40, "violet")}
    <div class="seal-banner">
      <div><small>REPLAY SEED</small><b>${esc(state.seed)}</b></div>
      <div class="seal-hash"><small>DUEL-LOG HASH</small><b>#${log.hash}</b></div>
      <div class="stamp">HASH<br>VERIFIED ✓</div>
    </div>
    <div class="rewind">
      <svg class="swap-arrows" viewBox="0 0 1200 300" preserveAspectRatio="none">
        <path d="M90 46 C 420 -6, 780 96, 1090 40" fill="none" stroke="${bots[0].color}" stroke-width="16" stroke-linecap="round" opacity=".85"/>
        <path d="M1110 262 C 780 316, 420 216, 110 268" fill="none" stroke="${bots[1].color}" stroke-width="16" stroke-linecap="round" opacity=".85"/>
        <path d="M1040 18 L1106 56 L1028 92 Z" fill="${bots[0].color}"/>
        <path d="M160 292 L94 254 L172 218 Z" fill="${bots[1].color}"/>
      </svg>
      <div class="ghost g0">${botSVG(bots[1], false, "")}</div>
      <div class="ghost g1">${botSVG(bots[0], true, "")}</div>
      <section class="fighter mini" style="--c:${bots[0].color}"><h2>${esc(bots[0].name)}</h2>
        <div class="score s0">${row.scoreAfter[0]}<small>pts</small></div>${botSVG(bots[0], false, row.winner === 0 ? "win" : "lose")}
        <div class="bidtag">bid <b>${row.bids[0] ?? "PASS"}</b> · cap ${row.capacityAfter[0]}/24</div></section>
      <div class="rewind-core"><div class="big-swap">⇄</div>
        <h1>SEATS SWAP.<br>SAME 30 ORDERS.<br>REPLAYED.</h1>
        <p>ORDER ${row.index + 1}/30 · ceiling ${row.ceiling} · ${esc(row.why)}</p></div>
      <section class="fighter mini" style="--c:${bots[1].color}"><h2>${esc(bots[1].name)}</h2>
        <div class="score s1">${row.scoreAfter[1]}<small>pts</small></div>${botSVG(bots[1], true, row.winner === 1 ? "win" : "lose")}
        <div class="bidtag">bid <b>${row.bids[1] ?? "PASS"}</b> · cap ${row.capacityAfter[1]}/24</div></section>
    </div>
    <footer>${pips(row)}${controls()}</footer>
  </main>`;
}

// ---------- 3 · LEAGUE: eight statues on a podium ----------
function leagueScreen() {
  const max = Math.max(...league.rows.map((r) => r.points));
  const cols = league.rows.map((r, i) => `
    <section class="statue ${i === 0 ? "champ" : ""}" style="--c:${r.bot.color}">
      ${i === 0 ? `<div class="crown">♛</div>` : ""}
      <div class="rank">${i + 1}</div>
      ${botSVG(r.bot, false, i === 0 ? "win" : "")}
      <h3>${esc(r.bot.name)}</h3>
      <div class="podium" style="height:${70 + (r.points / max) * 150}px">
        <b>${r.points}</b><small>league pts</small>
        <span>${r.won}W · ${r.drawn}D · ${r.lost}L</span>
        <span>avg ${r.avgScore.toFixed(1)}</span>
      </div>
    </section>`).join("");
  return `<main class="stage league">${sparks(36, "gold")}
    <div class="league-head"><h1>♛ ROUND-ROBIN LEAGUE</h1>
      <p><b>8</b> bots · <b>${league.duels}</b> duels · <b>${league.halves}</b> halves · <b>${league.orders.toLocaleString("en-US")}</b> orders · every pair, both seat orders · 3/1/0 pts</p></div>
    <div class="statues">${cols}</div>
  </main>`;
}

// ---------- 4 · VERSIONS: evolution blast ----------
function compareScreen() {
  const x = botById("sprint"), y = botById("endspurt");
  const rows = compare.matches.map((m) => `<div class="cmp-row"><span>vs <b>${esc(m.opponent.name)}</b> · seed ${esc(m.seed)}</span>
    <span class="cmp-nums"><i>${m.scoreX}</i> → <b>${m.scoreY}</b></span></div>`).join("");
  return `<main class="stage compare">${sparks(40, "green")}
    <div class="evo">
      <section class="evo-side old" style="--c:${x.color}"><small>VERSION X · BEFORE</small>
        ${botSVG(x, false, "lose")}<h2>${esc(x.name)}</h2><p>${esc(x.tagline)}</p>
        <div class="evo-score">${compare.totalX}</div><small>total vs same 3 opponents · same seeds</small></section>
      <div class="evo-core"><div class="evo-arrow">➜</div>
        <div class="evo-diff">+${compare.diff}</div><p>POINTS GAINED<br>BY V2</p>
        <div class="changed"><b>${compare.changedOrders.length}</b> orders changed<br>winner or profit</div></div>
      <section class="evo-side new" style="--c:${y.color}"><small>VERSION Y · AFTER</small>
        ${botSVG(y, true, "win")}<h2>${esc(y.name)}</h2><p>${esc(y.tagline)}</p>
        <div class="evo-score">${compare.totalY}</div><small>total vs same 3 opponents · same seeds</small></section>
    </div>
    <div class="cmp-rows">${rows}</div>
  </main>`;
}

// ---------- 5 · DEVELOPER ----------
function developerScreen() {
  return `<main class="stage developer">
    <section class="dev-card"><h1>{ } Write a bot</h1>
      <p>One function. Visible state in, integer bid (or <code>null</code> to pass) out.
      Use <code>state.rng()</code> — never <code>Math.random()</code> — so replays stay hash-identical.</p>
      <pre>${esc(EXAMPLE_BOT_CODE)}</pre>
      <pre class="doc">${esc(BOT_INTERFACE_DOC.join("\n"))}</pre></section>
    <section class="dev-card"><h1>⇪ Duel-log export / import</h1>
      <p>Export the current duel (${esc(botById(state.a).name)} vs ${esc(botById(state.b).name)}, seed ${esc(state.seed)}, hash #${log.hash}).
      Import re-computes the hash — a tampered log is rejected, never replayed.</p>
      <textarea id="dev-text" rows="14" placeholder="duel-log JSON">${esc(state.devText)}</textarea>
      <div class="controls"><button class="play" data-act="export">Export log</button>
      <button data-act="import">Import + verify hash</button>
      <span class="where">${esc(state.devMsg)}</span></div></section>
  </main>`;
}

function render() {
  const screens = { arena: arenaScreen, replay: replayScreen, league: leagueScreen, compare: compareScreen, developer: developerScreen };
  document.getElementById("app").innerHTML = header() + (screens[state.screen] || arenaScreen)();
}
function advance() {
  if (state.step < 29) state.step++;
  else if (state.half === 1) { state.half = 2; state.step = 0; }
  else stopPlay();
  render();
}
function stopPlay() { state.playing = false; clearInterval(state.timer); state.timer = null; }
document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-act]");
  if (!btn) return;
  const act = btn.dataset.act;
  if (act === "nav") { stopPlay(); state.screen = btn.dataset.v; }
  if (act === "step") state.step = Math.max(0, Math.min(29, state.step + Number(btn.dataset.v)));
  if (act === "half") { state.half = state.half === 1 ? 2 : 1; }
  if (act === "play") {
    state.playing = !state.playing;
    if (state.playing) state.timer = setInterval(advance, 950); else stopPlay();
  }
  if (act === "new") {
    const seedEl = document.querySelector("[data-seed]");
    if (seedEl && seedEl.value.trim()) state.seed = seedEl.value.trim();
    log = runDuel(botById(state.a), botById(state.b), state.seed);
    state.half = 1; state.step = 0; stopPlay();
  }
  if (act === "export") { state.devText = exportDuelLogJSON(log); state.devMsg = `exported · hash #${log.hash}`; }
  if (act === "import") {
    const text = document.getElementById("dev-text")?.value || "";
    const res = importDuelLogJSON(text);
    if (res.ok) {
      log = res.log; state.a = log.bots[0]; state.b = log.bots[1]; state.seed = log.seed;
      state.half = 1; state.step = 0; state.devMsg = `✓ hash verified #${log.hash} — replay loaded`;
      state.screen = "replay";
    } else state.devMsg = `✗ rejected: ${res.error}`;
  }
  render();
});
document.addEventListener("change", (e) => {
  const sel = e.target.closest("[data-sel]");
  if (!sel) return;
  state[sel.dataset.sel] = sel.value;
  log = runDuel(botById(state.a), botById(state.b), state.seed);
  state.step = 0;
  render();
});
render();
