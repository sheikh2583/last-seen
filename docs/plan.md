# Last to Know: build plan

**Goal:** a booth game that runs offline from static files, with a crowd window that learns each answer about 1.5 s before the player.

**Architecture:** a pure core (seeded layouts, scoring, a state machine driven by an explicit clock) knows nothing about the browser. One function, `viewFor(state, audience)`, decides what each screen may know, and both windows draw only from that view. The player window owns the game and sends the crowd view over `BroadcastChannel`.

**Stack:** plain ES modules, Canvas 2D and DOM. No dependencies at all, no bundler, no install step. `node:test` for tests; the installed Chrome, driven over its debugging protocol by a small client in `tools/`, for browser tests.

**Spec:** [design.md](design.md)

## Rules that hold everywhere

- Stage is 1920 x 1080 logical pixels; 20 px is shown to players as 1 m.
- `src/core` never calls `Math.random`, `Date`, `performance` or touches the DOM. Time and seeds come in as arguments.
- Nothing the crowd may not know is ever sent to the crowd window: no seed, no runner position under cloud, no glimpse time.
- Colour is never the only cue. Sound is never the only cue.
- Every number in a write-up comes from a file in `results/`, next to the command that made it.

## Files

| File | Job |
|---|---|
| `src/core/config.js` | Every tunable number |
| `src/core/random.js` | Seeded generator |
| `src/core/path.js` | Position along a lane |
| `src/core/layout.js` | `createLayout(seed)`: six rounds at matched difficulty |
| `src/core/scoring.js` | Multiplier, closeness, points, grades |
| `src/core/session.js` | `createSession`, `advance`, `tap`: the state machine |
| `src/core/view.js` | `viewFor(state, audience)`: who may know what |
| `src/core/board.js`, `names.js` | Leaderboards, name rules |
| `src/view/*` | Arena, clouds, HUD, all drawn from a view |
| `src/app/*` | Player window, crowd window, staff panel, sound, storage, link |
| `sim/*` | Simulated player, fairness and policy tests |
| `tools/*` | Local server, soak test, browser checks, Pages build |

## Tasks

1. Core and unit tests. Done when `npm test` passes.
2. Fairness and policy simulations; tune numbers; record changes in the design.
3. Rendering: arena, clouds, reveal.
4. Player window, crowd window, staff panel, sound, storage, offline.
5. Browser checks, soak test.
6. WebStorm inspections, refactors, run configurations.
7. Independent review, fixes, write-ups, publish.

## Failures most likely to bite at a booth

| What happens | What should happen |
|---|---|
| Player walks off in the middle of a round | Back to attract by itself, nothing of theirs left behind |
| Double tap, palm on the screen, two fingers | One call per round; the first counts |
| Crowd window opened, closed or reloaded mid-round | It joins at the current moment, still without the answer |
| Stored scores damaged or storage blocked | Game still plays; staff panel says so |
| Laptop sleeps or the window is hidden | Clock pauses and resumes; no skipped rounds |
