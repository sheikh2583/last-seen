# Soak at booth speed

Command: `npm run soak -- --speed 1 --windows 1 --minutes 30 --write soak-booth-speed`

A robot (`tools/robot.js`) plays with real pointer events while a crowd window follows, on 1 separate
browser at the speed a person would play. After every play
it checks that nothing is left of the last person.

- **28 plays in 30.2 minutes, 0 faults.** 11 save, 3 skip, 0 hammer, 9 leave in play, 5 leave at the name.
- Scores on the boards at the end: 11, as many as were saved.
- Frames drawn: 108,535. Middle 16.7 ms, 99th percentile 17.0 ms, longest 266.5 ms; 2 over 50 ms.

Memory after a forced clean-up, first browser:

| After play | Player window, MB | page elements | listeners | Crowd window, MB | page elements | listeners |
|---|---|---|---|---|---|---|
| 1 | 1.5 | 1021 | 57 | 1.2 | 344 | 5 |
| 21 | 1.8 | 1527 | 57 | 1.3 | 488 | 5 |
| 28 | 1.8 | 1524 | 57 | 1.3 | 487 | 5 |
