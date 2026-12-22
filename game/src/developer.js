// Developer page data: the bot interface contract and duel-log JSON
// export/import. A bot is one function: bid(visibleState) -> bid | null.
import { hashDuelLog, ORDERS_PER_DUEL } from "./engine.js";

export const BOT_INTERFACE_DOC = [
  "bid(state) -> integer bid, or null to pass",
  "state.size          capacity units this order needs (1-5)",
  "state.ceiling       price ceiling in points (8-28)",
  "state.cost          your cost: 3 x size",
  "state.capacityLeft  your remaining capacity (starts 24)",
  "state.score         your running score this half",
  "state.seat          0 = seat A (wins ties), 1 = seat B",
  "state.orderIndex    0-29, state.ordersLeft counts down",
  "state.history       revealed rows: bids, winner, profit",
  "state.rng()         seeded random in [0,1) — stay deterministic",
  "Valid bid: integer, cost < bid <= ceiling, capacityLeft >= size.",
  "Lowest valid bid wins and banks bid - cost. Seats swap for half 2.",
];

export const EXAMPLE_BOT_CODE = `export const myBot = {
  id: "my-bot", name: "MY-BOT",
  bid(state) {
    const headroom = state.ceiling - state.cost;
    if (headroom < 3) return null;            // pass thin orders
    if (state.capacityLeft < state.size) return null;
    return state.cost + Math.ceil(headroom / 2);
  },
};`;

// Full duel log as portable JSON (seed, bots, orders, both halves, hash).
export function exportDuelLogJSON(log) {
  return JSON.stringify(log, null, 2);
}

// Import validates shape and re-computes the hash, so a tampered or
// truncated log is rejected instead of replayed.
export function importDuelLogJSON(text) {
  let log;
  try {
    log = JSON.parse(text);
  } catch {
    return { ok: false, error: "not valid JSON" };
  }
  if (!log || log.game !== "botarena") return { ok: false, error: "not a BotArena log" };
  if (!Array.isArray(log.orders) || log.orders.length !== ORDERS_PER_DUEL)
    return { ok: false, error: "log must hold exactly 30 orders" };
  if (!Array.isArray(log.halves) || log.halves.length !== 2)
    return { ok: false, error: "log must hold both seat-swapped halves" };
  const recomputed = hashDuelLog(log);
  if (log.hash !== recomputed)
    return { ok: false, error: `hash mismatch: file ${log.hash}, recomputed ${recomputed}` };
  return { ok: true, log };
}
