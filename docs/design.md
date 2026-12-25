# Last to Know: design

A one-minute booth game about map awareness. You see where they were. You have to know where they are.

Entry for Cloud9 x JetBrains: Sky's The Limit 2026, Category 3 (Event Mini Game).

## The name

The game was built under the working title Last Seen. Its owner then chose Last to Know, from three names Claude Code suggested: another entry was already using the first name, and the new one says what is different here. The player is the last to find out.

## The problem

An event booth has two audiences: one person playing and a queue watching. Most booth games, including aim trainers and reaction tests, only entertain the first. Watching someone else's reflexes is dull, and the queue drifts away.

## The idea

Runners cross an arena seen from above. Clouds roll in and hide them, but they keep moving. Tap where the named runner is now.

- A multiplier climbs on screen while the clouds are down. Wait longer and the call is worth more, but only if it is still close.
- From round 3, a gap in the clouds shows the runner for an instant at a time nobody can predict. Call now, or hold out for a glimpse?
- The queue plays along. The crowd screen stays clouded until the call is locked, then clears about 1.5 seconds before the player's screen. The crowd knows first, and has nothing to shout beforehand.
- The reveal is the showpiece: the true path replays, a line shows the gap, and the call gets a one-word grade and a sound.

It practises one thing competitive players do all match: glance at the map, remember it, and predict where someone has gone. We say "practises". We do not claim it makes anyone better at another game.

## What is different

Predicting a hidden moving target is a known and well-tested idea: MIT's Darkball uses it, and it is a standard lab task. What this game adds is the combination: a wait-or-call bet, a glimpse that costs you, and a crowd that learns the answer before the player does. We have not found those three together elsewhere.

## What it has to do well

1. A mechanic that is not aim or reflexes.
2. The crowd reveal, working on two screens.
3. One tap from the attract screen to playing. No registration.
4. No sky puns, and none of the usual sky-blue arcade look.

## Rules

- One tap per round, by mouse or touch. No tutorial; round 1 teaches it with one slow runner in a straight line.
- Six rounds, about a minute and a name, never more than three minutes.
- Difficulty rises by changing one thing at a time: speed, a glimpse, a turn at a tower, a second runner, a third runner. The last round scores double.
- With more than one runner, the game names the one to call by colour and shape, after the clouds close.
- Turns follow visible rules (runners follow painted lanes and turn at towers), so nobody is caught out by something they could not have seen coming. When a glimpse comes is luck, on purpose.
- No call before the clouds clear scores zero.
- A glimpse sends the multiplier back to 1x, and it climbs again once the clouds close. (Added in the build, see the end.)
- Layouts are generated from a seed, so nobody in the queue can memorise the answers. The paths are matched for difficulty; the glimpse times are not fully (see the end).
- Mouse and touch scores go on separate leaderboards, because touch is less precise.

### Starting numbers, to tune with real players

These are the numbers the build started from. The ones in use are in `src/core/config.js`, and what changed is listed at the end.

| Item | Start |
|---|---|
| Stage | 1920 x 1080 logical |
| Visible before cover | 2 s |
| Cover | 5 s; 4 s in round 1 |
| Runner speed | 160 px/s in round 1, about 200 typical, 240 maximum, 160 with three runners |
| Closeness | full within 60 px, zero beyond 120 px, linear between |
| Multiplier | 1x rising evenly to 3x at 5 s |
| Points | 100 x closeness x multiplier |
| Glimpse | 0.3 s |
| Reveal | 3 s, crowd screen 1.5 s ahead |

The first idea, closeness x time held, was dropped: in simulation, waiting to the end beat every other strategy at every skill level tried.

## Screens

1. Attract: the game plays itself, with today's best scores and "Tap to play".
2. Play.
3. Result: score, average miss, best call, rank today, three-letter name entry with a blocklist.
4. Automatic reset to attract after a short idle time, from any state.
5. Crowd display: a second window for a second monitor, with the play-along view, the early reveal and the leaderboard.
6. Staff panel: new day, remove an entry, export scores, sound, idle time.

## Constraints

- Works with no network after the first load. Scores are stored on the machine. The two windows talk to each other locally.
- Works with a mouse and with a touchscreen, and is playable with sound off.
- Colour is never the only cue. Reduced motion is respected.
- Original names, art and sound only. No Riot, Cloud9 or JetBrains logos or assets.

## Look

Sky seen from above: daylight, real cloud shapes and long shadows on a pale arena, with runners in strong flat colours and distinct shapes. Deliberately not dark neon, which is what most esports entries use.

## Proof, with real numbers

- A soak test: hundreds of automated sessions back to back, reporting frame time, memory and failed resets.
- A fairness test: a scripted player of fixed skill should score about the same across thousands of generated layouts.
- A policy test: for a player of average skill, tapping at once and always waiting to the end should both lose to judging each call. Report the margins, and say the player model is an assumption.

## Use of JetBrains tools

WebStorm is the development environment: run configurations, tests, inspections, refactoring and profiling go through it, partly driven by Claude Code over the IDE's built-in MCP server. What each tool did is logged in `docs/jetbrains-log.md`, failures included, and `.idea` is committed.

## Not doing

Online accounts, global leaderboards, multiple game modes, or anything a booth volunteer would need to be trained on.

## Changed while building

Simulated players are assumptions, not people. They are good for finding rules that are broken, and that is what they did here. The figures in the first and third rows come from trial runs of the old rules, which were not kept; the results for the rules in use are in `results/`.

| What | Before | Now | Why |
|---|---|---|---|
| Glimpse | Free | Sends the multiplier back to 1x | In simulation, waiting to the end was as good as judging each call (1,618 against 1,618 points for the average player), because a glimpse removed the risk of waiting. Now a look has a price, which is also a better question to put to a player. |
| Multiplier | 3x at 5 s | 3x at 2.5 s | Errors grow along the lane about as fast as time passes, so a multiplier that climbed for the whole cover always paid for the extra risk. |
| Cover | 5 s | 4.5 s (4 s in round 1) | Runners used nearly the whole lane, so 85% of them ended within one 180 px band near the end of it. A player could skip the tracking and tap there. |
| Speed | about 200 | 190 in rounds 2 to 4, 180 with two runners | Same reason. Tapping the end of the lane now earns the average player less than half of what tracking does. |
| Glimpse times | Any time | One from each quarter of the window, in shuffled order | Players who drew four early glimpses had a different game from players who drew four late ones. |
| Order of difficulty | Turn before glimpse | Glimpse in round 3, turn in round 4 | The rules said both "from round 3 there is a glimpse" and "speed, a turn, a glimpse". This order keeps the first and still changes one thing a round. |
| Turns "at walls" | Walls | Towers that stand above the clouds | The player keeps one landmark to steer by, and can see beforehand where a runner will turn. |
| Mixed mouse and touch | Not covered | One mouse call puts the play on the mouse board | Otherwise finishing with a finger would be a way onto the easier board. |

The policy test also set a bar for itself: judging must beat every simple rule by more than three standard errors. The fairness test holds the generated paths to 8%. With glimpse times left free as well, the spread between layouts is wider, up to about 10% for a simulated beginner. That part is the bet: the clouds part just before you were going to call. `results/fairness.md` reports both.
