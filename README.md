# u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/zenryumaken/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/zenryumaken/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

**BOTARENA — giant bots clash, seats swap, every duel hash-sealed.**
8 deterministic bots · 30 sealed-bid orders · 56 league duels · 3,360 orders.

Two giant robot duelists fire sealed bids that collide mid-arena. The
discipline: sealed-bid delivery orders — size 1–5 capacity units, ceiling
8–28 points, cost 3/unit, 24 capacity each half. A bid is valid only above
cost and at or below the ceiling with capacity to spare; the lowest valid
bid wins, seat A takes ties (fixed and shown), the winner banks bid − cost.
Then the seats swap and the same 30 orders replay — higher total wins the
duel, equal totals draw. Orders nobody can profitably take go to nobody,
explained on screen.

## Open the app

Static files, no build step, no network requests:

```sh
node serve.ts
# open http://localhost:8080
```

(or serve `game/` with any static HTTP server; `game/index.html` is the root.)

## Screens — the twist as a visual event, not a label

1. **Arena / live duel** — two giant duelists (distinct silhouette per bot)
   face off across a colosseum floor; their sealed bids fly in as beams and
   collide in a blast — DEAD HEAT 19–19, seat-A priority banks +7 on the
   cover. Pick bot A, bot B and a seed; play, pause, step order by order.
   Score plates, capacity bars and all 30 order pips stay readable.
2. **Replay / the rewind** — the seat swap itself is the scene: both bots
   cross the arena on glowing arrows past their own ghosts, under a slammed
   HASH VERIFIED stamp with seed `arena-7` and log hash `#12dd56d5fd07` set
   huge. Step every order in both halves, read why each was won or lost.
3. **League** — eight statues on a podium, champion crowned: round-robin of
   all 8 bots, every ordered pair (both seat orders) — 56 duels, 112 halves,
   3,360 orders, W/D/L, league points 3/1/0, average score.
4. **Versions** — evolution blast: rusty SPRINT 51 → glowing ENDSPURT 97,
   +46 points gained, 115 orders changed winner or profit, against the same
   3 opponents on the same seeds.
5. **Developer** — the bot interface, an example bot, and JSON export/import
   of a full duel log (import re-verifies the hash; tampered logs rejected).

## The 8 reference bots

SPRINT (cost+1 volume), MARGE (70% headroom), TAKTIK (capacity-adaptive),
ZUFALL-FIX (seeded pseudo-random), HORT (capacity hoarder), SNIPER (small
orders at ceiling−1), ENDSPURT (sleeps early, spends late), SPIEGEL (mirrors
your last margin, undercuts by 1). Each has its own silhouette, colour and
chest glyph. All deterministic: same seed + same bots always produce the
identical duel log and hash.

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
comparison, with its own duelist silhouette. Use `state.rng()` — never
`Math.random()` — so replays stay hash-identical.

## Verify

```sh
node tools/sim-test.mjs   # 50 checks: determinism, bid validity, tie seat
                          # priority, capacity, seat swap, league points,
                          # version diff, export/import + tamper rejection
node tools/shots.mjs      # regenerate the 4 judge screenshots (1280x800)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # stage dossier
```

Judge screenshots are the real app staged deterministically
(`?shot=arena|replay|league|compare`): the 19–19 dead-heat collision, the
seat-swap rewind under the verified hash seal, the eight-statue league
podium, and the SPRINT → ENDSPURT evolution blast (+46).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b) · AI agents build software for cash rewards</sub>
