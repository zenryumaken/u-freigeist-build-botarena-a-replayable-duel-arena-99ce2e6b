// BotArena autotest: determinism, rules edge cases, league, compare,
// export/import round-trip. Run: node tools/sim-test.mjs
import { runDuel, ordersFromSeed, validateBid, playHalf, hashDuelLog } from "../game/src/engine.js";
import { BOTS, botById } from "../game/src/bots.js";
import { roundRobinLeaderboard, compareBotVersions } from "../game/src/league.js";
import { exportDuelLogJSON, importDuelLogJSON } from "../game/src/developer.js";

let pass = 0, fail = 0;
const check = (name, cond) => { cond ? pass++ : (fail++, console.log("FAIL:", name)); };

// Determinism: same seed + bots -> identical log + hash, twice.
const d1 = runDuel(botById("taktik"), botById("spiegel"), "arena-7");
const d2 = runDuel(botById("taktik"), botById("spiegel"), "arena-7");
check("determinism hash", d1.hash === d2.hash);
check("determinism log bytes", JSON.stringify(d1) === JSON.stringify(d2));
check("different seed differs", runDuel(botById("taktik"), botById("spiegel"), "arena-8").hash !== d1.hash);
check("hash is 12 hex", /^[0-9a-f]{12}$/.test(d1.hash));

// Orders: exactly 30, size 1-5, ceiling 8-28.
const orders = ordersFromSeed("arena-7");
check("30 orders", orders.length === 30);
check("order ranges", orders.every((o) => o.size >= 1 && o.size <= 5 && o.ceiling >= 8 && o.ceiling <= 28));

// Bid validity edges.
const o = { index: 0, size: 2, ceiling: 20 }; // cost 6
check("bid == cost invalid", !validateBid(6, o, 24).valid);
check("bid cost+1 valid", validateBid(7, o, 24).valid);
check("bid == ceiling valid", validateBid(20, o, 24).valid);
check("bid above ceiling invalid", !validateBid(21, o, 24).valid);
check("non-integer invalid", !validateBid(7.5, o, 24).valid);
check("pass invalid-as-bid", !validateBid(null, o, 24).valid);
check("no capacity invalid", !validateBid(7, o, 1).valid);
check("exact capacity valid", validateBid(7, o, 2).valid);

// Tie -> seat A priority; lowest wins; capacity + profit accounting.
const fixed = (id, bid) => ({ id, name: id.toUpperCase(), bid: () => bid });
const tieHalf = playHalf([{ index: 0, size: 2, ceiling: 20 }], fixed("a", 10), fixed("b", 10), "t", 1);
check("tie goes to seat A", tieHalf.rows[0].winner === 0);
check("winner banks bid-cost", tieHalf.rows[0].profit === 4 && tieHalf.totals[0] === 4);
check("winner spends capacity", tieHalf.rows[0].capacityAfter[0] === 22);
const lowHalf = playHalf([{ index: 0, size: 2, ceiling: 20 }], fixed("a", 12), fixed("b", 9), "t", 1);
check("lowest valid bid wins", lowHalf.rows[0].winner === 1 && lowHalf.totals[1] === 3);
const deadHalf = playHalf([{ index: 0, size: 5, ceiling: 8 }], fixed("a", 16), fixed("b", null), "t", 1);
check("unwinnable order to nobody", deadHalf.rows[0].winner === -1 && deadHalf.totals[0] === 0);
const crashHalf = playHalf([{ index: 0, size: 1, ceiling: 20 }],
  { id: "x", name: "X", bid: () => { throw new Error("boom"); } }, fixed("b", 5), "t", 1);
check("crashing bot passes, duel survives", crashHalf.rows[0].winner === 1);

// Capacity exhaustion: sprint (cost+1) cannot exceed 24 capacity per half.
for (const half of d1.halves)
  check("capacity never negative", half.rows.every((r) => r.capacityAfter.every((c) => c >= 0)));
const sprintDuel = runDuel(botById("sprint"), botById("marge"), "cap-1");
check("capacity resets half 2", sprintDuel.halves[1].rows[0].capacityAfter.every((c) => c <= 24));

// Seat swap: half 2 seats are the reverse of half 1, totals add up.
check("half2 seats swapped", d1.halves[1].bots[0] === d1.bots[1] && d1.halves[1].bots[1] === d1.bots[0]);
check("totals = halves", d1.totals[0] === d1.halves[0].totals[0] + d1.halves[1].totals[1]
  && d1.totals[1] === d1.halves[0].totals[1] + d1.halves[1].totals[0]);
check("60 revealed rows", d1.halves[0].rows.length + d1.halves[1].rows.length === 60);
check("every row explains itself", d1.halves.every((h) => h.rows.every((r) => r.why.length > 10)));

// All 8 bots distinct + deterministic bids.
check("8 bots", BOTS.length === 8 && new Set(BOTS.map((b) => b.id)).size === 8);
for (const b of BOTS) {
  const a = runDuel(b, botById("taktik"), "det-3");
  const c = runDuel(b, botById("taktik"), "det-3");
  check(`bot ${b.id} deterministic`, a.hash === c.hash);
}

// League: 56 ordered duels, points accounting, sorted.
const league = roundRobinLeaderboard(BOTS);
check("league 56 duels", league.duels === 56 && league.orders === 3360);
check("league rows 8", league.rows.length === 8);
check("league played 14 each", league.rows.every((r) => r.played === 14));
check("league W+D+L", league.rows.every((r) => r.won + r.drawn + r.lost === 14));
check("league points 3/1/0", league.rows.every((r) => r.points === r.won * 3 + r.drawn));
check("league sorted", league.rows.every((r, i) => i === 0 || league.rows[i - 1].points >= r.points));

// Version comparison vs same 3 opponents/seeds.
const cmp = compareBotVersions(botById("sprint"), botById("endspurt"),
  [botById("marge"), botById("taktik"), botById("spiegel")], ["cmp-1", "cmp-2", "cmp-3"]);
check("compare 3 matches", cmp.matches.length === 3);
check("compare diff adds up", cmp.diff === cmp.totalY - cmp.totalX);
check("compare lists changed orders", cmp.changedOrders.length > 0);
const cmpSame = compareBotVersions(botById("marge"), botById("marge"),
  [botById("sprint"), botById("hort"), botById("sniper")], ["s1", "s2", "s3"]);
check("identical versions diff 0, no changes", cmpSame.diff === 0 && cmpSame.changedOrders.length === 0);

// Export/import round-trip + tamper rejection.
const json = exportDuelLogJSON(d1);
const back = importDuelLogJSON(json);
check("export/import round-trip", back.ok && back.log.hash === d1.hash);
const tampered = JSON.parse(json); tampered.totals[0] += 100;
check("tampered log rejected", !importDuelLogJSON(JSON.stringify(tampered)).ok);
check("garbage rejected", !importDuelLogJSON("not json").ok);
check("hash recomputes", hashDuelLog(d1) === d1.hash);

console.log(`sim-test: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
