# How AI and WebStorm built Last to Know

**An AI that writes code quickly also believes it quickly. So every claim got something to argue with.**

The claim that matters most: in Last to Know, the queue sees the answer before the player does, and never a moment before the player's call is locked.

**A person directed it.** The entrant set the goal and the bar for quality, chose the name, decided it had to work on phones as well as desktops, set up WebStorm with its MCP server, and decided to add the two-player round. **Claude Code did the building under that direction:** it worked out the design, wrote the code, the tests and these pages, with WebStorm 2026.3 open on the project and connected through the IDE's built-in MCP server. What came out:

- a finished game with two live screens, for one player or two, on computers, tablets and phones, with no dependencies and no build step
- 99 unit tests, 139 checks on the finished game in a real browser, and 600 plays, ten games at a time, without a fault
- ten shared run configurations, so all of it starts from WebStorm's run menu
- a [log of every WebStorm step](docs/jetbrains-log.md), written as it happened

Five claims, five things that argued back:

| The AI said | What argued back | What it caught |
|---|---|---|
| "These rules are a real choice" | Simulated players hunting for a lazy way to win | Two ways to win without paying attention |
| "This code says what it means" | WebStorm's inspections, call hierarchy and refactoring | A game that could not start while every test was green, 45 lost types, and 22 errors in the phone layout |
| "The crowd never sees the answer early" | A robot reading the finished game's pixels and messages | No trace of a runner before the lock, in 101 messages and 365 frames, or in 62 and 756 with two players |
| "It is ready" | Other AIs with fresh eyes, told to break it, and one told to judge it | 33 faults, one of them on the very screen size the game is made for, and a crowd screen with nothing to do |
| "It is finished" | A robot playing hundreds of games, ten at a time | A letter that vanished about once in 40 names, after every other check had passed |

## 1. Simulated players found the real game

The design said a glimpse through the clouds should tempt players to wait. It read well. Then simulated players tried it, and always waiting to the end scored exactly as much as judging each call. The free glimpse had taken the risk out of waiting. There was no bet.

So looking got a price: **a glimpse sends the multiplier back to 1×.** That one change is the best rule in the game, and it came from a simulation, not from taste.

The same runs showed that most runners ended up near the end of their lane, so a player could ignore them and tap there. Slower runners and shorter clouds closed that. In [the rules as they stand](results/policy.md), judging each call beats every simple rule at every skill level we simulated, over 20,000 plays for each.

**Then they sat down in pairs.** When the entrant decided to add a two-player round, the hard part was fairness: two people, one mouse, so somebody has to call second. Tracking the same runner through somebody else's turn is harder. In simulation, with nothing done about it, the second call in the later rounds was worth 131, 211 or 292 points, depending on skill, against 157, 233 or 298 for the first. The cure was the rule the simulator had already produced: the runner shows itself for a third of a second as the machine changes hands, and the second player's multiplier starts from 1×. That tips it slightly the other way, so who goes first swaps every round, in pairs of rounds of the same kind. Over [20,000 simulated duels a skill level](results/duel.md), seat 1 won 50.1%, 50.2% and 50.5%.

## 2. WebStorm saw what green tests could not

**A game that could not start.** A small script the AI wrote to tidy comments swallowed a whole function into one. Every unit test stayed green, because none of them loads that file. WebStorm's inspections put 12 errors on it, starting at line 245.

![WebStorm marks 12 errors: a whole function now sits inside a comment](docs/webstorm/swallowed-before.png)

*The bug was fixed before it was ever committed, so this picture is a re-creation: the same script, run on a copy of today's file and opened in WebStorm 2026.3. It swallows the same function and WebStorm counts the same 12 errors.*

This is what the code should be, and is again:

```js
  /** @type {HTMLButtonElement} */ (byId('save')).disabled = name.length < 3;
}

function drawBoard() {
  if (!kiosk.saved || !kiosk.summary) return;
```

**Types that were not there.** After the core was written, every test passed. WebStorm returned 81 findings, 45 of them the same: the IDE reads one `@param` a line, the AI had written several, and every parameter after the first had silently lost its type. Fixing that habit cut the list to 18 and switched on type checking that had been doing nothing.

**A phone layout resting on nothing.** When the phone layout was finished, all 71 unit tests and all 71 browser checks of the time passed. WebStorm's inspection of the whole project returned 22 errors: the room left for a phone's notch used values that no stylesheet defined, only a script. If the script were ever late, the rules would be thrown away. [One fix](https://github.com/sheikh2583/last-to-know-skys-the-limit-2026/commit/d5e5027) gave them a value from the start, and the errors in the project went to none.

| Before: 22 errors | After: none |
|---|---|
| ![WebStorm underlines --in-top and counts 22 errors](docs/webstorm/insets-before.png) | ![The same lines, no errors](docs/webstorm/insets-after.png) |

**The promise the game rests on.** The crowd cannot be shown the answer early because one function decides what each screen may know. That is easy to say. WebStorm's call hierarchy listed that function's callers in the game: two, both the expected ones.

**A name it would not guess.** Asked to rename `change`, in a function called `change` with a parameter called `change`, WebStorm listed both and asked which. A text replacement would have hit both.

**A project that is pleasant to open.** WebStorm's formatter showed that its defaults would rewrite every import here. The project's style now lives in `.editorconfig` in the IDE's own terms, so the next person who presses Reformat gets no noise.

**A round played inside the IDE.** Claude Code opened the game in WebStorm's own browser, slowed it to a tenth, and played round 1 from screenshots without reading the answer. It saw the runner twice, worked out where it should be, and called it at 2.9×: 1.5 metres off, 290 points.

## 3. A stranger found the worst bug

A second AI got the finished game, no history and one instruction: break it. On a screen of exactly 1920 × 1080, the size the game is designed for, a glimpse wiped away **all** the clouds instead of opening a small hole. The author had checked that nothing showed while the clouds were shut, and never thought to check what a glimpse looked like.

Then we checked the check. The robot now measures how much bare court a glimpse shows. We put the bug back: 88%, and the check fails. We took it out: 2%, and it passes.

The review also thought like a booth. A palm resting on the touchscreen blocked every call. A double tap on Skip started a game for nobody. Someone who came 31st could not see their own score. All three are [fixed](https://github.com/sheikh2583/last-to-know-skys-the-limit-2026/commit/c285129), and each has a check of its own.

**Then another AI was asked to score it as a judge would.** Its best note was about people: the crowd knew the answer first, but had nothing to do until then. So the crowd got a call of its own. Its screen now has 18 lettered squares and asks it to shout a spot, "like D2", and the reveal says which was right. The notes also brought a [bar that shows the time left, an answer for people who tap too early, and a score to chase](https://github.com/sheikh2583/last-to-know-skys-the-limit-2026/commit/6098eb7).

**New work got a new stranger.** Once all that was in, a third reviewer was told to break it, and found twelve more things. The warning sound for the last second was beeping through the whole round. Save fell off the bottom of some upright tablets. With a palm on the glass, the letter keys went dead. And "Shout a square" was confusing, since one of the runners is a green square. All twelve are fixed.

**The two-player round got a stranger too.** It compared the one-player game with the version before, over 360,000 random steps and 2,194 frames, and found them the same. It could not get the first call out of either screen early. What it did find was smaller: a tap a few pixels beside the new button started a game for one, a player could be told off for the other's early tap, and one of our own checks depended on how fast the computer took a screenshot. [What was fixed, and the one thing that was left](docs/evidence.md#the-reviews).

**And the name changed.** The game was built as Last Seen, until research turned up another entry with that name. The AI proposed three new ones, and on 25 December 2026 the entrant chose [Last to Know](https://github.com/sheikh2583/last-to-know-skys-the-limit-2026/commit/59980c2). The rules stayed as they were. The name now says what the game is about: the player is the last to find out.

## 4. A robot stood in the queue and found the last bug

By now every unit test and every browser check passed, and three reviews were behind us. Then a robot played hundreds of games, ten at a time, at eight times normal speed. It taps, saves, skips, hammers the glass and walks off halfway, and after every play it looks for anything the last person left behind.

Now and then a name came out one letter short. The easy answer was that the robot was too fast, and part of the time it was. But with that fixed, seven names in about 300 were still short. So the AI logged every press, and there it was: when a score of 1,000 or more lands, the number swells for a third of a second, right over the letter keys. Any letter pressed in that moment was lost. It only ever happened to people with a good score.

[One line fixed it](https://github.com/sheikh2583/last-to-know-skys-the-limit-2026/commit/139c32c). A new check holds the score at its largest and tests every button, at eleven window sizes. It failed on five of them before the fix and passes on all of them now. The last run, with one- and two-player games mixed: [600 plays, no faults](results/soak.md).

## Take this with you

1. **Give the AI something to argue with.** Tests written by the same mind share its blind spots. A simulator, an IDE and a stranger do not.
2. **Inspect after every batch, not at the end.** Our best finds came minutes after the code was written.
3. **When a check passes, break the thing on purpose** and see whether it still passes.
4. **Let the IDE rename.** It knows which `change` you mean, or knows that it does not.
5. **Keep the log as you go.** [Ours](docs/jetbrains-log.md) has the dead ends in it too, and [the evidence notes](docs/evidence.md) say what each number means.
