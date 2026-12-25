# Policy test

Command: `npm run policy -- --write`. 20,000 simulated plays a cell: mean score, with the standard error in brackets.

The players are simulated. Their skill levels are assumptions set in `sim/player.js`, not measurements of people.
Delays and doubt limits were chosen on different layouts from the ones measured here.

| Rule | beginner | average | sharp |
|---|---:|---:|---:|
| at once | 793 (1.1) | 924 (0.6) | 947 (0.1) |
| always wait to the end | 990 (2.0) | 1331 (1.6) | 1606 (0.9) |
| only call on a glimpse | 706 (1.4) | 884 (1.3) | 1041 (0.7) |
| best fixed delay | 993 (2.0) | 1334 (1.8) | 1639 (1.0) |
| tap where it vanished, at once | 147 (0.2) | 318 (0.2) | 533 (0.2) |
| tap the middle, at the end | 20 (0.6) | 20 (0.6) | 20 (0.6) |
| tap the end of the lane, at the end | 646 (2.4) | 646 (2.4) | 646 (2.4) |
| judge each call | 1019 (2.4) | 1472 (2.1) | 1829 (1.2) |

- beginner: judging beats calling at once by 29%, always waiting by 3% and the best fixed delay (4.4 s) by 3%.
- average: judging beats calling at once by 59%, always waiting by 11% and the best fixed delay (2.4 s) by 10%.
- sharp: judging beats calling at once by 93%, always waiting by 14% and the best fixed delay (2.4 s) by 12%.

Passed: judging each call beats every other rule at every skill level by more than three standard errors.
