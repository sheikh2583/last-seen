# Policy test

Command: `npm run policy -- --write`. 20,000 simulated plays a cell: mean score, with the standard error in brackets.

The players are simulated. Their skill levels are assumptions set in `sim/player.js`, not measurements of people.
Delays and doubt limits were chosen on different layouts from the ones measured here.

| Rule | beginner | average | sharp |
|---|---:|---:|---:|
| at once | 822 (1.2) | 982 (0.8) | 1078 (0.5) |
| always wait to the end | 1011 (2.1) | 1374 (1.7) | 1709 (1.0) |
| only call on a glimpse | 736 (1.4) | 942 (1.3) | 1171 (0.9) |
| best fixed delay | 1014 (2.1) | 1373 (1.7) | 1732 (1.1) |
| tap where it vanished, at once | 147 (0.2) | 318 (0.2) | 533 (0.2) |
| tap the middle, at the end | 20 (0.6) | 20 (0.6) | 20 (0.6) |
| tap the end of the lane, at the end | 687 (2.5) | 687 (2.5) | 687 (2.5) |
| judge each call | 1034 (2.5) | 1504 (2.1) | 1904 (1.3) |

- beginner: judging beats calling at once by 26%, always waiting by 2% and the best fixed delay (4.4 s) by 2%.
- average: judging beats calling at once by 53%, always waiting by 9% and the best fixed delay (4.4 s) by 9%.
- sharp: judging beats calling at once by 77%, always waiting by 11% and the best fixed delay (2.4 s) by 10%.

Passed: judging each call beats every other rule at every skill level by more than three standard errors.
