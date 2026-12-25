# What the evidence shows, and what it does not

Every number in the README and the entry text comes from a file in [`results/`](../results), next to the command that made it. These are the terms on which to read them.

## Simulated players

The policy and fairness tests use simulated players. Each has an error in reading speed, an error that grows while the runner is hidden, and a delay before the tap. The sizes of those errors are assumptions in [`sim/player.js`](../sim/player.js), not measurements of people. They can show that a rule is broken for any reasonable player. They cannot show that a game is fun.

- **Policy:** eight rules, three skill levels, 20,000 plays each. Judging each call beat every simple rule by more than three standard errors. The margin is widest for sharp players (10% over the best fixed delay) and narrowest for beginners (2%).
- **Fairness:** 5,000 layouts, 200 plays each. The generated paths alone move a player's average score by 0.7% to 1.3%. When the glimpse comes is left to chance on purpose, and with it the spread is 7.0% to 10.4%.

The game has not been tested with a real queue yet. Speeds and distances are tuned on these simulated players.

## The robot

The browser check and the soak drive the finished game in Chrome with real mouse, touch and key events. The robot reads the answer out of a test window that exists only with `?test` in the address, so its scores say nothing about how well people play.

Early soaks ran the game at twenty times normal speed and reported faults: 5 in the first 600 plays, 12 in the next. They came from the robot. At that speed a round can be called for about a fifth of a second, a busy computer missed several in a row, and the game did what it should when nobody touches it: it went back to the start. A repeat with a recorder in place showed exactly that, 37.8 seconds of game time after the last touch, against a limit of 38. In a few others the robot was still hammering the glass when the name keys appeared, typed a letter, and then blamed the last player for it. The soak now runs at eight times normal speed and waits in game time. The robot also keeps its own watch: a reset is only put down to a slow computer if the robot really had been silent that long, and the report counts those separately. To check that rule, the game was broken in a copy so that calls no longer counted as touches. The soak reported 6 faults in 8 plays, as it should. The runs in `results/` were made this way.

On 26 December the same soak, on the version about to be published, reported 76 faults in 551 plays, on a computer drawing much more slowly than the day before (the older version was just as slow on it). We traced them all:

- Most were the robot reading the page before the next frame had been drawn. It now waits two frames.
- Some were its first letter landing in the 0.45 seconds when a new screen ignores presses, which it does so that a stray tap counts for nothing. The robot now waits for the screen to say it is ready.
- Two were the game. Save pressed in the instant before its button lit up was lost. And a score of 1,000 or more covered some of the letter keys for a third of a second as it landed, so a letter pressed then was lost: 7 names in the next 600 plays. Both are fixed, and each has a browser check of its own.

The first 600 plays after that had one fault: a robot hammering the glass ended with no name typed. The likely cause is its last blow landing on Skip after the computer stalled, in which case the game did as it was told. We could make that happen on purpose, 5 times in 120 plays with every blow aimed at Skip, but did not record it in the act. The soak now notes which buttons were pressed. The next 600 plays, the run in `results/soak.md`, had no faults, so that one stays unproven.

Those runs drew ten games at once at eight times normal speed on integrated graphics, so a third of their frames took over 50 ms. They show that the game stays correct on a computer that cannot keep up. How smooth it is at a booth is what `results/soak-booth-speed.md` is for.

## The crowd screen

The claim that the crowd cannot see the answer early is checked three ways: a unit test on what `viewFor` returns, a test that the crowd window's code cannot import anything that knows more, and the robot reading both the messages and the pixels of the finished game. To check the last of these, an old bug was put back on purpose. With it, a glimpse bared 88% of the court and the check failed. Without it, 2%.

The square the crowd is told ("It was in A2") is worked out in the crowd window from the revealed position. Nothing about it is sent before the lock.

## Known and left

- Sound has not been checked on an iPad.
- Phones were checked as window sizes in Chrome on a computer, with touch events, not on real phones. That includes the notch: the layout leaves room for one, but no real one has been tried.

## The reviews

Three AI reviews looked at the game without knowing how it was made. The first found 13 faults, the second scored it as a judge would and asked for 13 changes, and the third was told to break what those changes had added. It found twelve things. Among them were a warning sound that ran through the whole round instead of the last second, and letter keys that stopped working while a palm rested on the glass. Some upright tablets cut off the Save button, and the picture stayed blurred on a screen showing 30 frames a second. All twelve were fixed before the final runs. What it tried and could not break: across 111 messages, mostly from round 1, nothing sent to the crowd window gave the answer away.

## What we do not say

The game practises one habit: glance at the map, remember it, work out where someone has got to. We have not measured whether it makes anyone better at another game, so we do not say it does.
