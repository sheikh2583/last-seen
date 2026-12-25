# Fairness test

Command: `npm run fairness -- --write`. 5,000 layouts, each played 200 times by a simulated player of fixed skill.

The players are simulated. Their skill levels are assumptions set in `sim/player.js`, not measurements of people.

What differs from one layout to the next is where the runners go and when the clouds part. The first three rows
give every layout the same glimpse times, so only the paths differ, and those have to be even. The last three rows
are the real game. Most of the extra spread is a glimpse arriving just before the player would have called,
which is the risk the game asks them to take.

| What differs | Player | Mean score | Spread between layouts (SD) | As a share of the score | Spread between plays of one layout (SD) | Share of all variation due to layout | Middle 90% of layout averages |
|---|---|---:|---:|---:|---:|---:|---:|
| paths only | beginner | 1050 | 14 | 1.3% | 352 | 0.2% | 1004 to 1097 |
| paths only | average | 1545 | 18 | 1.2% | 278 | 0.4% | 1502 to 1591 |
| paths only | sharp | 1889 | 13 | 0.7% | 100 | 1.6% | 1865 to 1912 |
| paths and glimpse times | beginner | 1021 | 106 | 10.4% | 326 | 9.6% | 792 to 1175 |
| paths and glimpse times | average | 1474 | 127 | 8.6% | 263 | 18.8% | 1241 to 1634 |
| paths and glimpse times | sharp | 1830 | 132 | 7.2% | 98 | 64.4% | 1574 to 1985 |

Passed: for every player the paths move the average score by less than 8%.
