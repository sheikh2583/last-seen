# What the evidence shows, and what it does not

Every number in the README and the entry text comes from a file in [`results/`](../results), next to the command that made it. These are the terms on which to read them.

## Simulated players

The policy and fairness tests use simulated players. Each has an error in reading speed, an error that grows while the runner is hidden, and a delay before the tap. The sizes of those errors are assumptions in [`sim/player.js`](../sim/player.js), not measurements of people. They can show that a rule is broken for any reasonable player. They cannot show that a game is fun.

- **Policy:** eight rules, three skill levels, 20,000 plays each. Judging each call beat every simple rule by more than three standard errors. The margin is widest for sharp players (10% over the best fixed delay) and narrowest for beginners (2%).
- **Fairness:** 5,000 layouts, 200 plays each. The generated paths alone move a player's average score by 0.7% to 1.3%. When the glimpse comes is left to chance on purpose, and with it the spread is 7.0% to 10.4%.

- **Two players:** 20,000 duels a row between two simulated players, each taking the calls of one seat. At equal skill, seat 1 won 50.1% (beginner), 50.2% (average) and 50.5% (sharp), which is 0.4, 0.5 and 1.3 standard errors from an even split. A better player won 83.1% from seat 1 and 82.6% from seat 2 (average against beginner), and 89.0% against 88.9% (sharp against average). Within a round the second call is worth a little more, 7 to 62 points depending on skill and round. That is why who goes first swaps, and why the rounds come in pairs of a kind. Nothing the first caller did, such as tapping at once or never, moved the second caller's average by more than a point. One thing the simulation does not cover: when the runner shows itself between the calls, the first caller also gets a hint of how their own call went. It comes too late to change it. With a mouse, the pointer also stays where the first player left it until the second one moves it. The runner has moved on by then and is shown again, so it is no use as a guide.

The game has not been tested with a real queue yet, for one player or for two. Speeds and distances are tuned on these simulated players.

## The robot

The browser check and the soak drive the finished game in Chrome with real mouse, touch and key events. The robot reads the answer out of a test window that exists only with `?test` in the address, so its scores say nothing about how well people play.

Early soaks ran the game at twenty times normal speed and reported faults: 5 in the first 600 plays, 12 in the next. They came from the robot. At that speed a round can be called for about a fifth of a second, a busy computer missed several in a row, and the game did what it should when nobody touches it: it went back to the start. A repeat with a recorder in place showed exactly that, 37.8 seconds of game time after the last touch, against a limit of 38. In a few others the robot was still hammering the glass when the name keys appeared, typed a letter, and then blamed the last player for it. The soak now runs at eight times normal speed and waits in game time. The robot also keeps its own watch: a reset is only put down to a slow computer if the robot really had been silent that long, and the report counts those separately. To check that rule, the game was broken in a copy so that calls no longer counted as touches. The soak reported 6 faults in 8 plays, as it should. The runs in `results/` were made this way.

On 26 December the same soak, on the version about to be published, reported 76 faults in 551 plays, on a computer drawing much more slowly than the day before (the older version was just as slow on it). We traced them all:

- Most were the robot reading the page before the next frame had been drawn. It now waits two frames.
- Some were its first letter landing in the 0.45 seconds when a new screen ignores presses, which it does so that a stray tap counts for nothing. The robot now waits for the screen to say it is ready.
- Two were the game. Save pressed in the instant before its button lit up was lost. And a score of 1,000 or more covered some of the letter keys for a third of a second as it landed, so a letter pressed then was lost: 7 names in the next 600 plays. Both are fixed, and each has a browser check of its own.

The first 600 plays after that had one fault: a robot hammering the glass ended with no name typed. The likely cause is its last blow landing on Skip after the computer stalled, in which case the game did as it was told. We could make that happen on purpose, 5 times in 120 plays with every blow aimed at Skip, but did not record it in the act. The soak now notes which buttons were pressed. The next 600 plays had no faults, so that one stays unproven.

Those runs drew ten games at once at eight times normal speed on integrated graphics, so a third of their frames took over 50 ms. They show that the game stays correct on a computer that cannot keep up. How smooth it is at a booth is what `results/soak-booth-speed.md` is for.

The runs now in `results/` were made after the two-player round was added, later the same day, and mix the two games: 229 of the 600 plays were for two, and 13 of the 28 at booth speed. Neither had a fault. That computer was less busy than before, so only 62 frames in 501,047 took over 50 ms. While reviewing the round, another AI ran a short soak of its own next to two other browser jobs and saw 5 faults. They did not come back in the 64 plays it ran with less going on, or in our 628. It put them down to the overload, but nobody traced them.

## The crowd screen

The claim that the crowd cannot see the answer early is checked three ways: a unit test on what `viewFor` returns, a test that the crowd window's code cannot import anything that knows more, and the robot reading both the messages and the pixels of the finished game. To check the last of these, an old bug was put back on purpose. With it, a glimpse bared 88% of the court and the check failed. Without it, 2%.

The square the crowd is told ("It was in A2") is worked out in the crowd window from the revealed position. Nothing about it is sent before the lock.

With two players the same three checks run again. The crowd window is not told about the look between the calls either: it stays under cloud from the moment the clouds close until the second call is locked. The robot also checks that the players' own screen shows no verdict and no runner while the second player calls.

## Known and left

- Sound has not been checked on an iPad.
- Phones were checked as window sizes in Chrome on a computer, with touch events, not on real phones. That includes the notch: the layout leaves room for one, but no real one has been tried.

## The reviews

Three AI reviews looked at the game without knowing how it was made. The first found 13 faults, the second scored it as a judge would and asked for 13 changes, and the third was told to break what those changes had added. It found twelve things. Among them were a warning sound that ran through the whole round instead of the last second, and letter keys that stopped working while a palm rested on the glass. Some upright tablets cut off the Save button, and the picture stayed blurred on a screen showing 30 frames a second. All twelve were fixed before the final runs. What it tried and could not break: across 111 messages, mostly from round 1, nothing sent to the crowd window gave the answer away.

A fourth review looked only at the two-player round and at whether it had changed the game for one. Over 360,000 random steps the one-player rules gave the same results as the version before, and 2,194 drawn frames were the same to the pixel. The only change it saw there was the start screen. It tried both screens for a trace of the first call, a crowd window opened and reloaded halfway, frozen pages, double taps, a resting palm and both kinds of walking off, and found no fault in the rules, the secrecy or the reset. It found eight smaller things. Six were fixed: a tap just beside the new button started a game for one, the second player could be told off for the first one's tap, a line said both players had called when one had not, Escape did nothing on the winner's screen, a unit test claimed more than it checked, and some code was unused. The seventh was one of our own browser checks, which failed on every one of its runs because taking a screenshot took longer than the phase it was meant to catch; the pictures are now taken in separate rounds. The eighth, the mouse pointer, is described above and was left.

While we fixed that, the checks at eleven sizes failed too, once in a while. The cause was the same: a busy computer missed a short phase, waited a round for the next one, and the game reset itself because nobody was playing. The robot now moves on when a round has passed, and the checks run six at a time. Three runs in a row then passed.

## What we do not say

The game practises one habit: glance at the map, remember it, work out where someone has got to. We have not measured whether it makes anyone better at another game, so we do not say it does.
