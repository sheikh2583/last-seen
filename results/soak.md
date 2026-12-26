# Soak

Command: `npm run soak -- --plays 600 --windows 10 --write soak`

A robot (`tools/robot.js`) plays with real pointer events while a crowd window follows, on 10 separate
browsers at 8 times normal speed. After every play
it checks that nothing is left of the last person.

- **600 plays in 8.6 minutes, 0 faults.** 185 save, 57 skip, 46 hammer, 40 leave in play, 43 leave at the name, 87 two finish, 50 both leave, 38 one leaves, 54 two hammer.
- 229 of them were games for two; the boards were the same after each as before it.
- Scores on the boards at the end: 22, 27, 24, 24, 32, 23, 22, 18, 23, 16, as many as were saved.
- Frames drawn: 501,047. Middle 10.0 ms, 99th percentile 10.2 ms, longest 480.2 ms; 62 over 50 ms.

Memory after a forced clean-up, first browser:

| After play | Player window, MB | page elements | listeners | Crowd window, MB | page elements | listeners |
|---|---|---|---|---|---|---|
| 1 | 1.7 | 1252 | 59 | 1.3 | 659 | 5 |
| 7 | 2.0 | 1633 | 59 | 1.4 | 763 | 5 |
| 13 | 2.1 | 1785 | 59 | 1.4 | 793 | 5 |
| 19 | 2.2 | 1878 | 59 | 1.4 | 856 | 5 |
| 25 | 2.2 | 1947 | 59 | 1.4 | 866 | 5 |
| 31 | 2.2 | 1955 | 59 | 1.3 | 880 | 5 |
| 37 | 2.2 | 1925 | 59 | 1.4 | 844 | 5 |
| 43 | 2.3 | 1921 | 59 | 1.4 | 841 | 5 |
| 49 | 2.3 | 1924 | 59 | 1.4 | 842 | 5 |
| 55 | 2.3 | 1932 | 59 | 1.4 | 845 | 5 |
| 60 | 2.4 | 1927 | 59 | 1.4 | 839 | 5 |
