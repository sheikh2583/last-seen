# Last to Know

**The queue knows the answer before the player does. First, it gets to call a square of its own.**

You tap where a hidden runner is. Everyone behind you has already seen whether you are right.

A one-minute booth game about map awareness, for one player or two, and the whole line behind them. Runners cross a court seen from above. Clouds roll in and hide them, but they keep moving. The player taps where they are now; the longer they wait, the more the call is worth, if it is still close.

**The queue plays on its own screen.** It is stuck under the same clouds, marked out in 18 squares: "Shout a spot, like D2". The moment the player's call is locked, the crowd's screen clears: "It was in A2". The player finds out a second and a half later, from the faces behind them or from the screen.

One tap to start, one tap a round, three letters for the board, and the machine is ready for the next person by itself. No Wi-Fi, no accounts, nothing to install.

**[Play it](https://sheikh2583.github.io/last-to-know-skys-the-limit-2026/)**, on a computer, a tablet or a phone · On a computer, press **Open the crowd screen** for the second window · [How AI and WebStorm built it](AI_SHOWCASE.md)

| The queue, just after the call | The player, at the same moment |
|---|---|
| ![The crowd screen shows the runner, the player's call and the square it was in](docs/screenshots/crowd-knows.png) | ![The player's screen is still under cloud and says: Locked in. The crowd can see it](docs/screenshots/locked.png) |

An entry for the Event Mini Game category of the Sky's The Limit 2026 hackathon, which is run by Cloud9 and JetBrains.

## The brief, line by line

| Asked for | Where it is |
|---|---|
| A full loop: start, play, a clear score | One tap starts it, with no registration. Six rounds, then one large score, the rank it earned today, the best call and the average miss. |
| Under three minutes a play | About a minute, plus three letters for the board. Two players: about a minute, no letters. [Measured](results/browser.md). |
| Simple controls | One tap a round, by mouse or by finger. Nothing to hold, drag or learn. Tap too early and it says "Wait for the clouds". |
| A clean reset for the next player | Automatic from every state, including when someone walks off in the middle. Checked after every play of the [soak](results/soak.md). |
| Responsive under sustained use | Hundreds of plays, with frame times and memory: [sped up, ten games at a time](results/soak.md) and [one game at booth speed](results/soak-booth-speed.md). |
| Teaches something useful | It practises one habit competitive players use all match: glance at the map, remember it, work out where someone has got to. |
| A leaderboard on a second monitor | The crowd screen shows it live, next to the game, with who to beat and by how much. Mouse and touch have separate boards, because a finger is less precise. |
| No Wi-Fi | Everything is kept in the browser after the first visit, and the two windows talk to each other inside the computer. [Checked with the server switched off](results/browser.md). |

## How it plays

1. **Watch.** A runner follows a marked lane for two seconds.
2. **The clouds close.** Everyone keeps moving. A multiplier climbs from 1× to 3×, cast as a shadow on the cloud.
3. **Call it.** Tap where the runner is now. Within 3 metres scores in full, beyond 6 scores nothing, and a call that is dead on earns 50 more. A bar shows the time left.
4. **The crowd finds out**, and then the player: the clouds clear, the runner's path is replayed and a line shows how far off the call was.

Each round adds to the one before: more speed, then a glimpse through the clouds that sends the multiplier back to 1×, then lanes that turn at towers, then two runners, then three for double points. With more than one runner, you are told which to call only once they are hidden. The towers stand above the clouds, so there is always something to steer by.

**The question every round asks:** call now, or wait for more points and maybe a glimpse?

### Two players

One button on the start screen, one mouse or one touchscreen, about a minute, one winner.

**Both call the same runner.** Player 1 calls; the screen says "Locked in" and nothing more. The machine changes hands, the clouds part for a third of a second, and player 2 calls the same runner, which has kept running. Then both calls are shown at once. Four rounds, and who goes first swaps every round. The leaderboard stays a one-player affair.

| Changing hands | Both calls, side by side | The end |
|---|---|---|
| ![The sign says: Player 2, your turn. Player 1 is marked Locked in](docs/screenshots/two-change.png) | ![Two numbered pins on the court, and a line for each call with its points](docs/screenshots/two-reveal.png) | ![The winner in large letters, the lead, and both scores](docs/screenshots/two-winner.png) |

- **Copying does not help.** The runner has moved on by the time the second player calls, and the first call is never drawn before both are in.
- **Neither seat has an edge.** Over 20,000 simulated duels between equal players at each of three skill levels, player 1 won 50.1% to 50.5%, within what chance alone would give. [The figures](results/duel.md).
- **The crowd follows both.** It sees whose turn it is, stays under cloud through both calls, and still learns the answer before the players do.
- **Walk off and it copes.** If one leaves, the other can finish. If both leave, it warns and starts again.

### On a phone

The same game, rearranged. Held upright, the court turns a quarter so it fills the screen; on its side, the letters and buttons grow to fit a thumb. Turn the phone in the middle of a round and the round carries on. The crowd screen is for a second monitor on a computer, and the phone says so.

| ![Upright phone, the last round](docs/screenshots/phone-play.png) | ![Upright phone, a call that was dead on](docs/screenshots/phone-reveal.png) | ![Upright phone, the final score](docs/screenshots/phone-result.png) |
|---|---|---|

## Run it

Online, use the links above. On your own computer you need [Node](https://nodejs.org) 22 or later. There is nothing to install.

```
npm start
```

Then open http://localhost:4173/ and http://localhost:4173/crowd.html.

**In WebStorm:** open the folder, choose **Play** in the run menu, then **Open the game** and **Open the crowd screen**. The tests and simulations below are in the same menu.

### At a booth

1. Open the game once while online. After that it runs without a connection.
2. Press **F2**, or hold the top left corner for two seconds, for the staff panel. Open the crowd screen from there or from the button on the start screen, drag it to the second monitor and double-click it to fill the screen.
3. The panel can hide that button from visitors. It also has sound, volume, how long to wait before resetting an abandoned play, removing a score, exporting all scores and starting a new day. A new day also starts by itself.

Scores stay on that computer. No accounts, no names beyond three letters, nothing sent anywhere.

## Does it hold up?

Every number here comes from a file in [`results/`](results), next to the command that made it.

| Question | Command | Answer |
|---|---|---|
| Do the rules work? | `npm test` | 99 of 99 tests pass, including 3,000 simulated careless visitors who always leave a clean machine behind. |
| Can the crowd screen give the answer away? | `npm run browser` | No. A robot read 101 messages and 365 frames before the lock and found nothing; the crowd was then told within 10 ms. With two players, 62 messages and 756 frames, and nothing until the second call was in. |
| Does it work on my screen? | `npm run browser` | The same robot played it to the end at eleven window sizes, from a 360 × 560 phone to 1920 × 1080, and turned the screen in the middle of a round, once alone and once as two players. Nothing was cut off and no button was under 44 pixels. All 139 checks pass, offline play and touch included. |
| Does it survive a day at a booth? | `npm run soak` | 600 plays, 229 of them for two, ten games at a time and sped up, with 0 faults: every one left a clean machine for the next person. Half an hour at booth speed, with 13 of its 28 plays for two: 0 faults, a steady 100 frames a second with 6 slow ones in 181,078, and memory settled at 2.4 MB. An earlier run found a bug that every other check had missed: [the story](AI_SHOWCASE.md#4-a-robot-stood-in-the-queue-and-found-the-last-bug). |
| Is it fair to both of two players? | `npm run duel` | Yes, for simulated ones: equal players won 50.1% to 50.5% of 20,000 duels from seat 1, and a better player won about as often from either seat (83.1% and 82.6%, or 89.0% and 88.9%). |
| Is there a trick that beats paying attention? | `npm run policy` | No simple rule did. For the average simulated player, judging each call scored 9% more than the best fixed delay, 9% more than always waiting and 53% more than calling at once. |
| Do some people get an easier layout? | `npm run fairness` | Over 5,000 generated layouts, where the runners go moves the average simulated player's score by 1.2%. When the glimpse comes matters more: 8.5% with both. That part is the gamble. |

The players in the policy, fairness and two-player tests are **simulated**. They earned their keep before anyone played: they exposed two lazy ways to win in the early rules, and both were [designed out](docs/design.md#changed-while-building). How they work and what each test does and does not show is in [the evidence notes](docs/evidence.md).

## How it is built

Plain JavaScript modules, a canvas and HTML. No dependencies, no build step, no assets from anywhere else: the clouds, the lettering and the sounds are all generated by code in this repository.

- **[`src/core`](src/core)** holds the rules. It never reads a clock, a random number or the page; time and seeds are passed in. That is why whole evenings of play can be simulated in seconds.
- **[`src/core/view.js`](src/core/view.js)** decides what each screen may know. Both windows draw rounds from its answer, and its answer is the only thing about a round that is sent to the crowd window. (The scores, the name of the current screen and other things that give nothing away go too.) Under cloud, that message does not say where anyone is, so no drawing mistake can leak it. [`test/boundaries.test.js`](test/boundaries.test.js) stops the crowd window from importing anything that knows more.
- **[`src/view`](src/view)** draws. **[`src/app`](src/app)** is the two windows, the staff panel, sound and storage.
- **[`sim`](sim)** and **[`tools`](tools)** hold the simulated players and the robot that plays the finished game in Chrome.

Colour is never the only signal: runners differ by shape and are named in words. The game can be played without sound, and the system's reduced motion setting gives a calm version of every effect.

The design came first and changed as the tests argued with it: [`docs/design.md`](docs/design.md).

## What WebStorm did

The entrant directed the project and set up WebStorm 2026.3 with its own MCP server. Claude Code worked out the design and wrote the code under that direction, with WebStorm open on it. [The full log](docs/jetbrains-log.md) has every step. In short:

- **Inspections** found what the tests could not: a function swallowed by a comment, which stopped the game from starting while every unit test was green; 45 places where parameter types were silently lost; and 22 errors in the new phone layout, gone after one fix. [Pictures](AI_SHOWCASE.md#2-webstorm-saw-what-green-tests-could-not).
- **Call hierarchy** checked the claim above that only one function feeds the screens.
- **Rename** changed names across files, and refused to guess when a name was ambiguous.
- **Reformat** showed that WebStorm's defaults would have rewritten every import, so the project now carries its own style.
- **Run configurations**: ten are shared in [`.idea`](.idea), so the game, tests, simulations and soak all start from the IDE's run menu.
- **The IDE's browser** is where Claude Code played a round from screenshots alone, and landed 1.5 m from the runner.

## Licence

[MIT](LICENSE). The name, art, lettering and sound are original. Not affiliated with or endorsed by any game publisher.
