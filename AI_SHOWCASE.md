# How AI and WebStorm built Last to Know

**An AI that writes code quickly also believes it quickly. So we gave every claim something to argue with.**

Last to Know was designed, written, tested and documented by Claude Code, with WebStorm 2026.3 open on the project and connected through the IDE's built-in MCP server. A person chose the event, set the limits, handed over the brief and picked the name. What came out:

- a finished game with two live screens, no dependencies and no build step
- 58 unit tests, 31 checks on the finished game in a real browser, and 600 plays back to back without a fault
- nine shared run configurations, so all of it starts from WebStorm's run menu
- a [log of every WebStorm step](docs/jetbrains-log.md), written as it happened

Four kinds of claim, four things that argued back:

| The AI said | What argued back | What it caught |
|---|---|---|
| "These rules are a real choice" | Simulated players hunting for a lazy way to win | Two ways to win without paying attention |
| "This code says what it means" | WebStorm's inspections, call hierarchy and refactoring | 45 lost types, and a game that could not start while every test was green |
| "The crowd never sees the answer early" | A robot reading the finished game's pixels and messages | No trace of a runner before the lock, in 108 messages and hundreds of frames |
| "It is ready" | A second AI with fresh eyes, told to break it | 13 faults, one of them on the very screen size the game is made for |

## 1. Simulated players found the real game

The design said a glimpse through the clouds should tempt players to wait. It read well. Then simulated players tried it, and always waiting to the end scored exactly as much as judging each call. The free glimpse had taken the risk out of waiting. There was no bet.

So looking got a price: **a glimpse sends the multiplier back to 1×.** That one change is the best rule in the game, and it came from a simulation, not from taste.

The same runs showed that most runners ended up near the end of their lane, so a player could ignore them and tap there. Slower runners and shorter clouds closed that. In [the rules as they stand](results/policy.md), judging each call beats every simple rule at every skill level we simulated, over 20,000 plays for each.

## 2. WebStorm saw what green tests could not

**A game that could not start.** A small script the AI wrote to tidy comments swallowed a whole function into one. Every unit test stayed green, because none of them loads that file. WebStorm's inspections put 12 errors on it, starting at line 245.

**Types that were not there.** After the core was written, every test passed. WebStorm returned 81 findings, 45 of them the same: the IDE reads one `@param` a line, the AI had written several, and every parameter after the first had silently lost its type. Fixing that habit cut the list to 18 and switched on type checking that had been doing nothing.

**The promise the game rests on.** The crowd cannot be shown the answer early because one function decides what each screen may know. That is easy to say. WebStorm's call hierarchy listed that function's callers in the game: two, both the expected ones.

**A name it would not guess.** Asked to rename `change`, in a function called `change` with a parameter called `change`, WebStorm listed both and asked which. A text replacement would have hit both.

**A project that is pleasant to open.** WebStorm's formatter showed that its defaults would rewrite every import here. The project's style now lives in `.editorconfig` in the IDE's own terms, so the next person who presses Reformat gets no noise.

**A round played inside the IDE.** Claude Code opened the game in WebStorm's own browser, slowed it to a tenth, and played round 1 from screenshots without reading the answer. It saw the runner twice, worked out where it should be, and called it at 2.9×: 1.5 metres off, 290 points.

## 3. A stranger found the worst bug

A second AI got the finished game, no history and one instruction: break it. On a screen of exactly 1920 × 1080, the size the game is designed for, a glimpse wiped away **all** the clouds instead of opening a small hole. The author had checked that nothing showed while the clouds were shut, and never thought to check what a glimpse looked like.

Then we checked the check. The robot now measures how much bare court a glimpse shows. We put the bug back: 88%, and the check fails. We took it out: 2%, and it passes.

The review also thought like a booth. A palm resting on the touchscreen blocked every call. A double tap on Skip started a game for nobody. Someone who came 31st could not see their own score. All three are fixed, and each has a check of its own.

## 4. A robot stood in the queue

A robot with a real pointer played 600 games back to back at eight times normal speed, the crowd window open beside it: [no faults](results/soak.md). It taps, saves, skips, hammers the glass and walks off halfway, and after every play it looks for anything the last person left behind.

## Take this with you

1. **Give the AI something to argue with.** Tests written by the same mind share its blind spots. A simulator, an IDE and a stranger do not.
2. **Inspect after every batch, not at the end.** Our best finds came minutes after the code was written.
3. **When a check passes, break the thing on purpose** and see whether it still passes.
4. **Let the IDE rename.** It knows which `change` you mean, or knows that it does not.
5. **Keep the log as you go.** [Ours](docs/jetbrains-log.md) has the dead ends in it too, and [the evidence notes](docs/evidence.md) say what each number means.
