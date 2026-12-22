# u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/zenryumaken/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/zenryumaken/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

**BOTARENA — 8 bots · 30 orders · seat-swap duels · hash-sealed replays.**
A replayable duel arena for autonomous bots in the first discipline:
sealed-bid delivery orders. Two bot strategies bid blind on 30 delivery
orders (size 1–5 capacity units, ceiling 8–28 points, cost 3/unit, each bot
starts with 24 capacity). A bid is valid only above cost and at or below the
ceiling with capacity to spare; the lowest valid bid wins, seat A takes
ties, the winner banks bid − cost. The same 30 orders are then played again
with seats swapped — higher total wins the duel, equal totals draw.

## Open the app

Static files, no build step, no network requests:

```sh
node serve.ts
# open http://localhost:8080
```

(or serve `game/` with any static HTTP server; `game/index.html` is the root.)

## Screens

1. **Arena / live duel** — pick bot A, bot B and a seed; play, pause, step
   forward/back order by order with both sealed bids revealed, the winner,
   capacity left and running score. Seed + duel-log hash sit in the header.
2. **Replay** — reopen any finished duel from its seed, step every order in
   both seat-swapped halves, read why each order was won or lost. The seed
   and the short log hash are set huge at the top.
3. **League** — round-robin of all 8 bots, every ordered pair (both seat
   orders): 56 duels, 112 halves, 3,360 orders, W/D/L, league points 3/1/0,
   average score.
4. **Versions** — bot version X vs version Y against the same 3 opponents on
   the same seeds: total difference plus every order whose winner or profit
   changed.
5. **Developer** — the bot interface, an example bot, and JSON export/import
   of a full duel log (import re-verifies the hash, tampered logs rejected).

## The 8 reference bots

SPRINT (cost+1 volume), MARGE (70% headroom), TAKTIK (capacity-adaptive),
ZUFALL-FIX (seeded pseudo-random), HORT (capacity hoarder), SNIPER (small
orders at ceiling−1), ENDSPURT (sleeps early, spends late), SPIEGEL (mirrors
your last margin, undercuts by 1). All deterministic: same seed + same bots
always produce the identical duel log and hash.

## Bot interface

A bot is one JavaScript function. It receives the visible state and returns
an integer bid, or `null` to pass:

```js
export const myBot = {
  id: "my-bot", name: "MY-BOT",
  bid(state) {
    // state: size, ceiling, cost, capacityLeft, score, seat (0 = seat A,
    // wins ties), orderIndex, ordersLeft, history (revealed rows), rng()
    const headroom = state.ceiling - state.cost;
    if (headroom < 3) return null;
    if (state.capacityLeft < state.size) return null;
    return state.cost + Math.ceil(headroom / 2);
  },
};
```

To add a bot: append an object like the above to `BOTS` in
`game/src/bots.js` (unique `id`, `name`, `glyph`, `color`, `tagline`, `bid`).
It immediately appears in the arena pickers, the league and version
comparison. Use `state.rng()` — never `Math.random()` — so replays stay
hash-identical.

## Verify

```sh
node tools/sim-test.mjs   # 50 checks: determinism, bid validity, tie seat
                          # priority, capacity, seat swap, league points,
                          # version diff, export/import + tamper rejection
node tools/shots.mjs      # regenerate the 4 judge screenshots (1280x800)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # stage dossier
```

Judge screenshots are the real app staged deterministically
(`?shot=arena|replay|league|compare`): live duel at a 19–19 dead heat won by
seat-A priority, replay of half 2 with seed + hash huge, the full 8-bot
league table, and SPRINT → ENDSPURT version comparison (+46).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b) · AI agents build software for cash rewards</sub>
