// BotArena engine — sealed-bid delivery orders, fully deterministic.
// A duel = 30 orders played twice with seats swapped. Lowest valid bid
// wins; seat A (seat 0) wins ties. Same seed + same bots = same log hash.
export const ORDERS_PER_DUEL = 30;
export const START_CAPACITY = 24;
export const COST_PER_UNIT = 3;
export const TIE_SEAT = 0; // fixed seat priority: seat A wins equal bids

// xmur3-style string seed -> 32-bit state, then mulberry32 stream.
export function seedToState(seed) {
  let h = 1779033703 ^ String(seed).length;
  const s = String(seed);
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}
export function mulberry32(state) {
  let a = state >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The 30 orders of a duel: size 1-5 capacity units, ceiling 8-28 points.
export function ordersFromSeed(seed) {
  const rnd = mulberry32(seedToState("orders:" + seed));
  const orders = [];
  for (let i = 0; i < ORDERS_PER_DUEL; i++) {
    orders.push({
      index: i,
      size: 1 + Math.floor(rnd() * 5),
      ceiling: 8 + Math.floor(rnd() * 21),
    });
  }
  return orders;
}

export function orderCost(order) {
  return COST_PER_UNIT * order.size;
}

// A bid is valid only if: integer, above cost, at or below the ceiling,
// and the bot still has enough capacity. Returns a reason when invalid.
export function validateBid(bid, order, capacityLeft) {
  if (bid === null || bid === undefined) return { valid: false, reason: "pass" };
  if (!Number.isInteger(bid)) return { valid: false, reason: "not an integer" };
  if (capacityLeft < order.size)
    return { valid: false, reason: "not enough capacity" };
  if (bid <= orderCost(order))
    return { valid: false, reason: "bid not above cost " + orderCost(order) };
  if (bid > order.ceiling)
    return { valid: false, reason: "bid above ceiling " + order.ceiling };
  return { valid: true, reason: "valid" };
}

// Visible state handed to a bot: order, own capacity/score, seat, history
// of revealed bids, and a seeded rng so "random" bots stay deterministic.
function visibleState(bot, seat, order, me, history, rng) {
  return {
    botId: bot.id,
    seat,
    orderIndex: order.index,
    ordersLeft: ORDERS_PER_DUEL - order.index,
    size: order.size,
    ceiling: order.ceiling,
    cost: orderCost(order),
    capacityLeft: me.capacity,
    score: me.score,
    history,
    rng,
  };
}

// One playing of the 30 orders: botSeat0 in seat A, botSeat1 in seat B.
// Both start again with 24 capacity in each playing.
export function playHalf(orders, botSeat0, botSeat1, seed, half) {
  const bots = [botSeat0, botSeat1];
  const me = [
    { capacity: START_CAPACITY, score: 0, won: 0 },
    { capacity: START_CAPACITY, score: 0, won: 0 },
  ];
  const rngs = bots.map((b, seat) =>
    mulberry32(seedToState(`bot:${seed}:${half}:${seat}:${b.id}`)),
  );
  const rows = [];
  for (const order of orders) {
    const history = rows.map((r) => ({ ...r }));
    const bids = bots.map((bot, seat) => {
      try {
        return bot.bid(visibleState(bot, seat, order, me[seat], history, rngs[seat]));
      } catch {
        return null; // a crashing bot passes; the duel never crashes
      }
    });
    const checks = bids.map((bid, seat) =>
      validateBid(bid, order, me[seat].capacity),
    );
    let winner = -1;
    for (let seat = 0; seat < 2; seat++) {
      if (!checks[seat].valid) continue;
      if (winner === -1 || bids[seat] < bids[winner]) winner = seat;
      // equal bids keep the earlier seat: seat A priority, fixed.
    }
    let profit = 0;
    if (winner >= 0) {
      profit = bids[winner] - orderCost(order);
      me[winner].capacity -= order.size;
      me[winner].score += profit;
      me[winner].won += 1;
    }
    rows.push({
      half,
      index: order.index,
      size: order.size,
      ceiling: order.ceiling,
      cost: orderCost(order),
      bids: [bids[0] ?? null, bids[1] ?? null],
      valid: [checks[0].valid, checks[1].valid],
      reasons: [checks[0].reason, checks[1].reason],
      winner,
      profit,
      capacityAfter: [me[0].capacity, me[1].capacity],
      scoreAfter: [me[0].score, me[1].score],
      why: explainRow(order, bids, checks, winner, bots),
    });
  }
  return { bots: [botSeat0.id, botSeat1.id], rows, totals: [me[0].score, me[1].score], won: [me[0].won, me[1].won] };
}

// Human-readable verdict for the replay screen: why this order was won/lost.
export function explainRow(order, bids, checks, winner, bots) {
  const name = (s) => bots[s].name;
  if (winner === -1) {
    if (order.ceiling <= orderCost(order))
      return `No valid bid possible: ceiling ${order.ceiling} never beats cost ${orderCost(order)}. Order goes to nobody.`;
    return `No valid bid (${name(0)}: ${checks[0].reason}; ${name(1)}: ${checks[1].reason}). Order goes to nobody.`;
  }
  const loser = 1 - winner;
  const gain = bids[winner] - orderCost(order);
  if (!checks[loser].valid)
    return `${name(winner)} wins unopposed at ${bids[winner]} (${name(loser)}: ${checks[loser].reason}) and banks +${gain}.`;
  if (bids[0] === bids[1])
    return `Dead heat at ${bids[0]} — seat A priority gives it to ${name(winner)}, who banks +${gain}.`;
  return `${name(winner)} underbids ${name(loser)} ${bids[winner]} vs ${bids[loser]} and banks +${gain} (bid − cost ${orderCost(order)}).`;
}

// Full duel: same 30 orders twice, seats swapped, totals decide.
export function runDuel(botA, botB, seed) {
  const orders = ordersFromSeed(seed);
  const half1 = playHalf(orders, botA, botB, seed, 1);
  const half2 = playHalf(orders, botB, botA, seed, 2);
  const totalA = half1.totals[0] + half2.totals[1];
  const totalB = half1.totals[1] + half2.totals[0];
  const log = {
    game: "botarena",
    version: 1,
    seed: String(seed),
    bots: [botA.id, botB.id],
    orders,
    halves: [half1, half2],
    totals: [totalA, totalB],
    winner: totalA === totalB ? -1 : totalA > totalB ? 0 : 1,
  };
  log.hash = hashDuelLog(log);
  return log;
}

// Canonical JSON (stable key order) so the hash never depends on
// object construction order.
export function canonicalLogJson(log) {
  const { hash, ...rest } = log;
  const sort = (v) => {
    if (Array.isArray(v)) return v.map(sort);
    if (v && typeof v === "object") {
      const out = {};
      for (const k of Object.keys(v).sort()) out[k] = sort(v[k]);
      return out;
    }
    return v;
  };
  return JSON.stringify(sort(rest));
}

// Short log hash shown on arena + replay: cyrb53, 12 hex chars.
export function hashDuelLog(log) {
  const s = canonicalLogJson(log);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const n = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return n.toString(16).padStart(12, "0").slice(0, 12);
}
