# Soak

Command: `npm run soak -- --plays 600 --windows 10 --write soak`

A robot (`tools/robot.js`) plays with real pointer events while a crowd window follows, on 10 separate
browsers at 8 times normal speed. After every play
it checks that nothing is left of the last person.

- **600 plays in 9.3 minutes, 0 faults.** 312 save, 63 skip, 73 hammer, 84 leave in play, 68 leave at the name.
- Scores on the boards at the end: 32, 39, 45, 36, 44, 33, 41, 39, 39, 37, as many as were saved.
- Frames drawn: 138,803. Middle 33.3 ms, 99th percentile 116.7 ms, longest 866.7 ms; 46134 over 50 ms.

Memory after a forced clean-up, first browser:

| After play | Player window, MB | page elements | listeners | Crowd window, MB | page elements | listeners |
|---|---|---|---|---|---|---|
| 1 | 1.4 | 1021 | 57 | 1.1 | 362 | 5 |
| 7 | 1.7 | 1398 | 57 | 1.2 | 448 | 5 |
| 13 | 1.8 | 1519 | 57 | 1.2 | 484 | 5 |
| 19 | 1.8 | 1504 | 57 | 1.2 | 477 | 5 |
| 25 | 1.8 | 1516 | 57 | 1.2 | 479 | 5 |
| 31 | 1.9 | 1518 | 57 | 1.2 | 480 | 5 |
| 37 | 1.9 | 1550 | 57 | 1.2 | 484 | 5 |
| 43 | 1.8 | 1535 | 57 | 1.2 | 487 | 5 |
| 49 | 1.9 | 1545 | 57 | 1.2 | 494 | 5 |
| 55 | 1.9 | 1534 | 57 | 1.2 | 487 | 5 |
| 60 | 1.9 | 1539 | 57 | 1.2 | 494 | 5 |
