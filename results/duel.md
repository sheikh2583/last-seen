# Two players: is it fair?

Command: `npm run duel -- --write`. 20,000 duels a row, played by the game's own rules.

The players are simulated. Their skill levels are assumptions set in `sim/player.js`, not measurements of people.

## Two players of the same skill

| Skill | Player 1 wins | Player 2 wins | Draws | Mean score, player 1 | Mean score, player 2 | Usual lead | Settled by distance |
|---|---:|---:|---:|---:|---:|---:|---:|
| beginner | 50.1% | 49.9% | 0.0% | 778 | 777 | 254 | 0.2% |
| average | 50.2% | 49.8% | 0.0% | 1042 | 1040 | 180 | 0.4% |
| sharp | 50.5% | 49.5% | 0.0% | 1231 | 1230 | 74 | 14.9% |

With 20,000 duels, chance alone moves a share by about 0.35 points either way.

## A better player against a weaker one

| | Better player in seat 1 wins | Better player in seat 2 wins |
|---|---:|---:|
| average against beginner | 83.1% | 82.6% |
| sharp against average | 89.0% | 88.9% |

## Calling first or second in a round

Mean points a call. Each player calls first once and second once in each pair of rounds, so whatever is left here cancels out.

| Skill | Rounds 1 and 2, first | second | Rounds 3 and 4, first | second | Second, if the runner did not show itself again |
|---|---:|---:|---:|---:|---:|
| beginner | 189 | 212 | 157 | 219 | 131 |
| average | 252 | 276 | 233 | 279 | 211 |
| sharp | 306 | 313 | 298 | 314 | 292 |

## Can the first caller spoil it for the second?

The second caller's mean points a call, when the first one plays properly, taps at once, waits until the last moment or never calls.

| Skill | Plays | At once | Last moment | Never |
|---|---:|---:|---:|---:|
| beginner | 216 | 217 | 216 | 216 |
| average | 278 | 278 | 278 | 278 |
| sharp | 314 | 314 | 314 | 314 |

Tapping the end of the lane without looking is worth 0 points a call when going first and 25 when going second.

Passed: at every skill level the seats are within 3 standard errors of an even split (beginner 0.4, average 0.5, sharp 1.3).
