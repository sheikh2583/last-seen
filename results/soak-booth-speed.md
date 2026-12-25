# Soak at booth speed

Command: `npm run soak -- --speed 1 --windows 1 --minutes 30 --write soak-booth-speed`

A robot (`tools/robot.js`) plays with real pointer events while a crowd window follows, on 1 separate
browser at the speed a person would play. After every play
it checks that nothing is left of the last person.

- **28 plays in 30.1 minutes, 0 faults.** 11 save, 3 skip, 0 hammer, 9 leave in play, 5 leave at the name.
- Scores on the boards at the end: 11, as many as were saved.
- Frames drawn: 180,310. Middle 10.0 ms, 99th percentile 10.3 ms, longest 110.1 ms; 3 over 50 ms.

Memory after a forced clean-up, first browser:

| After play | Player window, MB | page elements | listeners | Crowd window, MB | page elements | listeners |
|---|---|---|---|---|---|---|
| 1 | 1.4 | 842 | 51 | 1.1 | 267 | 3 |
| 21 | 1.8 | 1289 | 51 | 1.2 | 366 | 3 |
| 28 | 1.8 | 1299 | 51 | 1.1 | 367 | 3 |
