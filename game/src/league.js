// League + version comparison, built only on the deterministic engine.
// Round-robin: every ordered pair duels (both seat orders), 3/1/0 points.
import { runDuel } from "./engine.js";

export function roundRobinLeaderboard(bots, seedBase = "league") {
  const table = new Map(
    bots.map((b) => [b.id, { bot: b, played: 0, won: 0, drawn: 0, lost: 0, points: 0, scoreFor: 0 }]),
  );
  let duels = 0;
  for (const a of bots) {
    for (const b of bots) {
      if (a.id === b.id) continue;
      const log = runDuel(a, b, `${seedBase}-${a.id}-vs-${b.id}`);
      duels++;
      const ra = table.get(a.id);
      const rb = table.get(b.id);
      ra.played++; rb.played++;
      ra.scoreFor += log.totals[0];
      rb.scoreFor += log.totals[1];
      if (log.winner === -1) {
        ra.drawn++; rb.drawn++; ra.points += 1; rb.points += 1;
      } else if (log.winner === 0) {
        ra.won++; rb.lost++; ra.points += 3;
      } else {
        rb.won++; ra.lost++; rb.points += 3;
      }
    }
  }
  const rows = [...table.values()]
    .map((r) => ({ ...r, avgScore: r.played ? r.scoreFor / r.played : 0 }))
    .sort((x, y) => y.points - x.points || y.avgScore - x.avgScore || x.bot.name.localeCompare(y.bot.name));
  return { rows, duels, halves: duels * 2, orders: duels * 60 };
}

// Version X vs version Y against the same 3 opponents on the same seeds:
// total diff plus every order whose winner or profit changed.
export function compareBotVersions(botX, botY, opponents, seeds) {
  const matches = [];
  let totalX = 0;
  let totalY = 0;
  const changedOrders = [];
  opponents.forEach((opp, i) => {
    const seed = seeds[i % seeds.length];
    const duelX = runDuel(botX, opp, seed);
    const duelY = runDuel(botY, opp, seed);
    totalX += duelX.totals[0];
    totalY += duelY.totals[0];
    matches.push({
      opponent: opp, seed,
      scoreX: duelX.totals[0], scoreY: duelY.totals[0],
      oppVsX: duelX.totals[1], oppVsY: duelY.totals[1],
      hashX: duelX.hash, hashY: duelY.hash,
    });
    for (let half = 0; half < 2; half++) {
      for (let idx = 0; idx < 30; idx++) {
        const rx = duelX.halves[half].rows[idx];
        const ry = duelY.halves[half].rows[idx];
        // Winner expressed from the tested bot's side (seat flips in half 2).
        const sideX = rx.winner === -1 ? "none" : (half === 0 ? rx.winner === 0 : rx.winner === 1) ? "me" : "opp";
        const sideY = ry.winner === -1 ? "none" : (half === 0 ? ry.winner === 0 : ry.winner === 1) ? "me" : "opp";
        const profitX = sideX === "me" ? rx.profit : 0;
        const profitY = sideY === "me" ? ry.profit : 0;
        if (sideX !== sideY || profitX !== profitY) {
          changedOrders.push({
            opponent: opp.name, half: half + 1, index: idx + 1,
            size: rx.size, ceiling: rx.ceiling,
            before: sideX === "none" ? "nobody" : sideX === "me" ? `+${profitX}` : "lost",
            after: sideY === "none" ? "nobody" : sideY === "me" ? `+${profitY}` : "lost",
          });
        }
      }
    }
  });
  return { matches, totalX, totalY, diff: totalY - totalX, changedOrders };
}
