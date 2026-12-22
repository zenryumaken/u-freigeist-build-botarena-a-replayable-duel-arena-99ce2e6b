// Eight deterministic reference bots — eight visibly different strategies.
// Bot interface: bid(state) -> integer bid, or null to pass. State carries
// size, ceiling, cost, capacityLeft, score, seat, history and a seeded rng.
const clampBid = (want, s) => {
  const bid = Math.min(Math.floor(want), s.ceiling);
  return bid > s.cost && s.capacityLeft >= s.size ? bid : null;
};
const margin = (s) => s.ceiling - s.cost; // headroom above cost

export const BOTS = [
  {
    id: "sprint", name: "SPRINT", glyph: "»", color: "#ffb020",
    tagline: "Bids cost+1, wins volume, banks thin",
    bid: (s) => clampBid(s.cost + 1, s),
  },
  {
    id: "marge", name: "MARGE", glyph: "◈", color: "#2dd4bf",
    tagline: "Holds out for 70% of the headroom",
    bid: (s) => (margin(s) >= 4 ? clampBid(s.cost + Math.ceil(margin(s) * 0.7), s) : null),
  },
  {
    id: "taktik", name: "TAKTIK", glyph: "♞", color: "#7dd3fc",
    tagline: "Adapts price to capacity vs orders left",
    bid: (s) => {
      const pressure = s.capacityLeft / Math.max(1, s.ordersLeft); // units per order
      const share = pressure > 1.2 ? 0.25 : pressure > 0.7 ? 0.45 : 0.65;
      return clampBid(s.cost + Math.max(1, Math.round(margin(s) * share)), s);
    },
  },
  {
    id: "zufall", name: "ZUFALL-FIX", glyph: "⚄", color: "#c084fc",
    tagline: "Seeded pseudo-random, same seed same bids",
    bid: (s) => (s.rng() < 0.15 ? null : clampBid(s.cost + 1 + Math.floor(s.rng() * Math.max(1, margin(s))), s)),
  },
  {
    id: "hort", name: "HORT", glyph: "▣", color: "#f472b6",
    tagline: "Hoards capacity, only fat orders early",
    bid: (s) => {
      const fat = margin(s) >= 9 || s.ordersLeft <= 8;
      return fat ? clampBid(s.cost + Math.max(1, Math.round(margin(s) * 0.4)), s) : null;
    },
  },
  {
    id: "sniper", name: "SNIPER", glyph: "◎", color: "#f87171",
    tagline: "Only snipes small orders at ceiling−1",
    bid: (s) => (s.size <= 2 && margin(s) >= 6 ? clampBid(s.ceiling - 1, s) : null),
  },
  {
    id: "endspurt", name: "ENDSPURT", glyph: "▲", color: "#a3e635",
    tagline: "Sleeps early, spends everything late",
    bid: (s) => {
      if (s.orderIndex < 18) return margin(s) >= 12 ? clampBid(s.cost + 2, s) : null;
      return clampBid(s.cost + 1, s);
    },
  },
  {
    id: "spiegel", name: "SPIEGEL", glyph: "⇄", color: "#facc15",
    tagline: "Mirrors your last bid, undercuts by 1",
    bid: (s) => {
      const past = [...s.history].reverse().find((r) => r.valid[1 - s.seat]);
      if (!past) return clampBid(s.cost + Math.max(1, Math.round(margin(s) * 0.5)), s);
      const theirMargin = past.bids[1 - s.seat] - past.cost;
      return clampBid(s.cost + Math.max(1, theirMargin - 1), s);
    },
  },
];

export function botById(id) {
  return BOTS.find((b) => b.id === id) || BOTS[0];
}
