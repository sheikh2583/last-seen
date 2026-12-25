# Soak

Command: `npm run soak -- --plays 600 --windows 10 --write soak`

A robot (`tools/robot.js`) plays with real pointer events while a crowd window follows, on 10 separate
browsers at 8 times normal speed. After every play
it checks that nothing is left of the last person.

- **600 plays in 8.7 minutes, 0 faults.** 313 save, 69 skip, 69 hammer, 72 leave in play, 77 leave at the name.
- Scores on the boards at the end: 33, 47, 45, 31, 44, 37, 36, 39, 35, 35, as many as were saved.
- Frames drawn: 505,615. Middle 10.0 ms, 99th percentile 10.3 ms, longest 999.9 ms; 51 over 50 ms.

Memory after a forced clean-up, first browser:

| After play | Player window, MB | page elements | listeners | Crowd window, MB | page elements | listeners |
|---|---|---|---|---|---|---|
| 1 | 1.3 | 842 | 51 | 1.0 | 267 | 3 |
| 7 | 1.6 | 1177 | 51 | 1.1 | 337 | 3 |
| 13 | 1.7 | 1288 | 51 | 1.1 | 366 | 3 |
| 19 | 1.7 | 1292 | 51 | 1.1 | 368 | 3 |
| 25 | 1.7 | 1295 | 51 | 1.1 | 369 | 3 |
| 31 | 1.7 | 1302 | 51 | 1.1 | 367 | 3 |
| 37 | 1.8 | 1306 | 51 | 1.1 | 370 | 3 |
| 43 | 1.8 | 1300 | 51 | 1.1 | 370 | 3 |
| 49 | 1.8 | 1302 | 51 | 1.2 | 369 | 3 |
| 55 | 1.8 | 1303 | 51 | 1.2 | 370 | 3 |
| 60 | 1.8 | 1306 | 51 | 1.2 | 373 | 3 |
