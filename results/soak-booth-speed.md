# Soak at booth speed

Command: `npm run soak -- --speed 1 --windows 1 --minutes 30 --write soak-booth-speed`

A robot (`tools/robot.js`) plays with real pointer events while a crowd window follows, on 1 separate
browser at the speed a person would play. After every play
it checks that nothing is left of the last person.

- **28 plays in 30.2 minutes, 0 faults.** 7 save, 2 skip, 2 hammer, 2 leave in play, 2 leave at the name, 4 two finish, 1 both leave, 2 one leaves, 6 two hammer.
- 13 of them were games for two; the boards were the same after each as before it.
- Scores on the boards at the end: 9, as many as were saved.
- Frames drawn: 181,078. Middle 10.0 ms, 99th percentile 10.3 ms, longest 280.2 ms; 6 over 50 ms.

Memory after a forced clean-up, first browser:

| After play | Player window, MB | page elements | listeners | Crowd window, MB | page elements | listeners |
|---|---|---|---|---|---|---|
| 1 | 1.7 | 1252 | 59 | 1.3 | 614 | 5 |
| 21 | 2.4 | 1897 | 59 | 1.4 | 847 | 5 |
| 28 | 2.4 | 1924 | 59 | 1.4 | 837 | 5 |
