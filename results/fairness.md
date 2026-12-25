# Fairness test

Command: `npm run fairness -- --write`. 5,000 layouts, each played 200 times by a simulated player of fixed skill.

The players are simulated. Their skill levels are assumptions set in `sim/player.js`, not measurements of people.

What differs from one layout to the next is where the runners go and when the clouds part. The first three rows
give every layout the same glimpse times, so only the paths differ, and those have to be even. The last three rows
are the real game. Most of the extra spread is a glimpse arriving just before the player would have called,
which is the risk the game asks them to take.

| What differs | Player | Mean score | Spread between layouts (SD) | As a share of the score | Spread between plays of one layout (SD) | Share of all variation due to layout | Middle 90% of layout averages |
|---|---|---:|---:|---:|---:|---:|---:|
| paths only | beginner | 1064 | 14 | 1.3% | 359 | 0.2% | 1018 to 1113 |
| paths only | average | 1576 | 18 | 1.2% | 289 | 0.4% | 1532 to 1623 |
| paths only | sharp | 1967 | 13 | 0.7% | 124 | 1.1% | 1941 to 1992 |
| paths and glimpse times | beginner | 1036 | 108 | 10.4% | 334 | 9.5% | 804 to 1194 |
| paths and glimpse times | average | 1505 | 128 | 8.5% | 274 | 17.9% | 1268 to 1668 |
| paths and glimpse times | sharp | 1905 | 134 | 7.0% | 123 | 54.3% | 1648 to 2067 |

Passed: for every player the paths move the average score by less than 8%.
