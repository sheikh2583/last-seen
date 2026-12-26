# Last to Know: design

A one-minute booth game about map awareness. The queue knows the answer before the player does, and gets to call a square first. The player taps where a hidden runner is.

Entry for Cloud9 x JetBrains: Sky's The Limit 2026, Category 3 (Event Mini Game).

## The name

The game was built under the working title Last Seen. The entrant, who directed the project, then chose Last to Know, from three names Claude Code suggested: another entry was already using the first name, and the new one says what is different here. The player is the last to find out.

## The problem

An event booth has two audiences: one person playing and a queue watching. Most booth games, including aim trainers and reaction tests, only entertain the first. Watching someone else's reflexes is dull, and the queue drifts away.

## The idea

Runners cross an arena seen from above. Clouds roll in and hide them, but they keep moving. Tap where the named runner is now.

- A multiplier climbs on screen while the clouds are down. Wait longer and the call is worth more, but only if it is still close.
- From round 3, a gap in the clouds shows the runner for an instant at a time nobody can predict. Call now, or hold out for a glimpse?
- The queue plays along. The crowd screen stays clouded until the call is locked, then clears about 1.5 seconds before the player's screen. Until then it knows no more than the player, so all it can shout is a guess: one of 18 lettered squares.
- The reveal is the showpiece: the true path replays, a line shows the gap, and the call gets a one-word grade and a sound.

It practises one thing competitive players do all match: glance at the map, remember it, and predict where someone has gone. We say "practises". We do not claim it makes anyone better at another game.

## What is different

Predicting a hidden moving target is a known and well-tested idea: MIT's Darkball uses it, and it is a standard lab task. Other entries to this event hide moving runners too, and at least one gives spectators a view of their own. We do not claim either idea. What we built this game around is one arrangement: the crowd is kept in the dark with the player, has its own call to make, and is then told the answer before the player is. The rest of the design serves that moment. The bet (wait for more points, or call) decides when it comes, and a glimpse that costs you makes it uncertain.

## What it has to do well

1. A mechanic that is not aim or reflexes.
2. The crowd reveal, working on two screens.
3. One tap from the attract screen to playing. No registration.
4. No sky puns, and none of the usual sky-blue arcade look.

## Rules

- One tap per round, by mouse or touch. No tutorial; round 1 teaches it with one slow runner in a straight line.
- Six rounds, about a minute and a name, never more than three minutes.
- Difficulty rises step by step, each round adding to the one before: speed, a glimpse, a turn at a tower, a second runner, a third runner. The last round scores double.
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

## Two players

Added on 26 December, when the entrant decided the game should have a two-player round. The rules below were worked out by Claude Code.

- Both players call the same runner, one after the other, with one mouse or one touchscreen. It needs nothing the booth does not already have.
- Four rounds: two with one runner on a straight lane, then two with two runners and towers. The kinds come in pairs and who calls first swaps every round, so each player calls first once and second once in each kind. No round counts double, because one double round cannot be shared evenly.
- A round: watch, clouds, player 1 has 3 seconds, the machine changes hands (1.3 seconds, still under cloud), the runner shows itself for 0.3 seconds, player 2 has 3 seconds of their own from 1x, and then the crowd and the players find out as usual.
- The first call is not drawn or scored until the second is in, and it sounds the same however good it was. The screen says "Locked in".
- **Why the runner shows itself in between.** The first thought was to let the second player wait longer for a higher multiplier. That makes the second call a different and harder task, and lets the first player spoil it by dawdling. With a look, which already sends the multiplier back to 1x in this game, both players face the same question for the same time. It also makes watching where the first player tapped useless: the runner has just been seen somewhere else.
- The crowd does not get that look. Its screen stays clouded until the last call is locked, and then clears as always, before the players' screen.
- Most points wins. Level on points, the smaller total distance wins, and a call not made counts as a miss right across the court. Level on both is a draw.
- Players are told apart by number, by side of the screen and by words, not by colour alone.
- No names and no leaderboard. The board compares people who played the same six rounds; this is a different game, and the prize is beating the person next to you.
- If one player leaves, their turns run out and the other can finish. If nobody touches it, it warns and goes back to the start.

## Constraints

- Works with no network after the first load. Scores are stored on the machine. The two windows talk to each other locally.
- Works with a mouse and with a touchscreen, on computers, tablets and phones, and is playable with sound off.
- Colour is never the only cue. Reduced motion is respected.
- Original names, art and sound only. No Riot, Cloud9 or JetBrains logos or assets.

## Look

Sky seen from above: daylight, real cloud shapes and long shadows on a pale arena, with runners in strong flat colours and distinct shapes. Deliberately not dark neon, which is what most esports entries use.

## Proof, with real numbers

- A soak test: hundreds of automated sessions, several at a time, reporting frame time, memory and failed resets.
- A fairness test: a scripted player of fixed skill should score about the same across thousands of generated layouts.
- A policy test: for a player of average skill, tapping at once and always waiting to the end should both lose to judging each call. Report the margins, and say the player model is an assumption.

## Use of JetBrains tools

WebStorm is the development environment: run configurations, tests, inspections and refactoring go through it, partly driven by Claude Code over the IDE's built-in MCP server. What each tool did is logged in `docs/jetbrains-log.md`, failures included, and `.idea` is committed.

## Not doing

Online accounts, global leaderboards, a menu of game modes, or anything a booth volunteer would need to be trained on.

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
| Crowd's own call | Point and argue | 18 squares, A to F by 1 to 3. "Shout a spot, like D2", then "It was in A2" | A review pointed out that the crowd had nothing of its own to do before the reveal. The squares cost the player nothing and give nothing away. |
| Dead on | Same points as close | 50 more, before doubling | Within 1 m now stands out. Simulated again: judging each call still wins, by 2% for beginners, 9% for the average player and 10% for sharp ones over the best fixed delay (3%, 10% and 12% before). |
| Deadline | Hidden | A thin bar on both screens; it changes colour and ticks in the last second | People should lose to the clouds, not to a clock they could not see. |
| Tapping too early, or off the court | Ignored | "Wait for the clouds"; taps off the court still do nothing | A tap without an answer looks like a broken screen. |
| A score to chase | Only on the boards | "ADA 984: 247 to go" on both screens | Gives the crowd something to follow from the first round. |
| Buttons | Pressed by a click | Pressed by the finger that lands and lifts on them | A browser sends no click while a palm rests on the screen. |
| A hidden crowd window | Counted as a crowd | Does not count | With one monitor it slips behind the game, and the player would wait for nobody. |
| Runs of good calls | Not shown | "2 in a row", for show only | It rewards a good spell without changing the scoring that was simulated. |
| Last round | Like the others | Opens with its own card, and the final score counts up | A minute-long game needs an ending people notice from the back of the queue. |
| Phones | Landscape, tablet or larger | Any shape. Upright, the court turns a quarter and the words stay level; on its side, bigger keys. Turning the phone does not disturb the round | Decided by the entrant on 25 December. Distances are the same on every shape, so the scores compare. |
| Slow devices | Not covered | If frames stay slow for a second, the court is drawn with fewer pixels; if that does not help, the sharp picture comes back | A phone has a sharper screen and less to draw it with. |
| Mixed mouse and touch | Not covered | One mouse call puts the play on the mouse board | Otherwise finishing with a finger would be a way onto the easier board. |

The policy test also set a bar for itself: judging must beat every simple rule by more than three standard errors. The fairness test holds the generated paths to 8%. With glimpse times left free as well, the spread between layouts is wider, up to about 10% for a simulated beginner. That part is the bet: the clouds part just before you were going to call. `results/fairness.md` reports both.
