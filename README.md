# Last to Know

**You see where they were. You have to know where they are.**

A one-minute booth game about map awareness. Runners cross a court seen from above. Clouds roll in and hide them, but they keep moving. Tap where they are now. The longer you wait, the more the call is worth, if it is still close.

**The queue plays too.** It has its own screen, stuck under the same clouds, so everyone points and argues. The moment the call is locked, the crowd sees how close it was. The player finds out a second and a half later.

One tap to start, one tap a round, three letters for the board, and the machine is ready for the next person by itself. No Wi-Fi, no accounts, nothing to install.

**[Play it](https://sheikh2583.github.io/last-to-know/)** · **[Open the crowd screen](https://sheikh2583.github.io/last-to-know/crowd.html)** in a second window of the same browser · [How AI and WebStorm built it](AI_SHOWCASE.md)

![The player's screen, seen from above: a runner on a painted court](docs/screenshots/reveal-three.png)

| The player, after the call | The queue, at the same moment |
|---|---|
| ![The player's screen is still under cloud](docs/screenshots/locked.png) | ![The crowd screen already shows the runner and the gap](docs/screenshots/crowd-knows.png) |

An entry for the Event Mini Game category of the Sky's The Limit 2026 hackathon, which is run by Cloud9 and JetBrains.

## The brief, line by line

| Asked for | Where it is |
|---|---|
| A full loop: start, play, a clear score | One tap starts it, with no registration. Six rounds, then one large score, the rank it earned today, the best call and the average miss. |
| Under three minutes a play | About a minute, plus three letters for the board. [Measured](results/browser.md). |
| Simple controls | One tap a round, by mouse or by finger. Nothing to hold, drag or learn. |
| A clean reset for the next player | Automatic from every state, including when someone walks off in the middle. Checked after every play of the [soak](results/soak.md). |
| Responsive under sustained use | Hundreds of plays back to back, with frame times and memory: [sped up](results/soak.md) and [at booth speed](results/soak-booth-speed.md). |
| Teaches something useful | It practises one habit competitive players use all match: glance at the map, remember it, work out where someone has got to. |
| A leaderboard on a second monitor | The crowd screen shows it live, next to the game. Mouse and touch have separate boards, because a finger is less precise. |
| No Wi-Fi | Everything is kept in the browser after the first visit, and the two windows talk to each other inside the computer. [Checked with the server switched off](results/browser.md). |

## How it plays

1. **Watch.** A runner follows a marked lane for two seconds.
2. **The clouds close.** Everyone keeps moving. A multiplier climbs from 1× to 3×, cast as a shadow on the cloud.
3. **Call it.** Tap where the runner is now. Within 3 metres scores in full, beyond 6 scores nothing.
4. **The reveal.** The clouds clear, the runner's path is replayed and a line shows how far off you were.

Each round changes one thing: first speed, then a glimpse through the clouds that sends the multiplier back to 1×, then lanes that turn at towers, then two runners, then three for double points. With more than one runner, you are told which to call only once they are hidden. The towers stand above the clouds, so there is always something to steer by.

**The question every round asks:** call now, or wait for more points and maybe a glimpse?

## Run it

Online, use the links above. On your own computer you need [Node](https://nodejs.org) 22 or later. There is nothing to install.

```
npm start
```

Then open http://localhost:4173/ and http://localhost:4173/crowd.html.

**In WebStorm:** open the folder, choose **Play** in the run menu, then **Open the game** and **Open the crowd screen**. The tests and simulations below are in the same menu.

### At a booth

1. Open the game once while online. After that it runs without a connection.
2. Press **F2**, or hold the top left corner for two seconds, for the staff panel. Open the crowd screen from there, drag it to the second monitor and double-click it to fill the screen.
3. The panel also has sound, volume, how long to wait before resetting an abandoned play, removing a score, exporting all scores and starting a new day. A new day also starts by itself.

Scores stay on that computer. No accounts, no names beyond three letters, nothing sent anywhere.

## Does it hold up?

Every number here comes from a file in [`results/`](results), next to the command that made it.

| Question | Command | Answer |
|---|---|---|
| Do the rules work? | `npm test` | 58 of 58 tests pass, including 3,000 simulated careless visitors who always leave a clean machine behind. |
| Can the crowd screen give the answer away? | `npm run browser` | No. A robot read 108 messages and hundreds of frames before the lock and found nothing; the crowd was then told within 46 ms. 31 of 31 checks pass on the finished game, offline play and touch included. |
| Does it survive a day at a booth? | `npm run soak` | 600 plays back to back, sped up, with 0 faults: every one left a clean machine for the next person. Half an hour at booth speed: 0 faults, and 3 slow frames in 180,310. The middle frame took 10 ms and memory settled at 1.8 MB. |
| Is there a trick that beats paying attention? | `npm run policy` | No simple rule did. For the average simulated player, judging each call scored 10% more than the best fixed delay, 11% more than always waiting and 59% more than calling at once. |
| Do some people get an easier layout? | `npm run fairness` | Over 5,000 generated layouts, where the runners go moves the average simulated player's score by 1.2%. When the glimpse comes matters more: 8.6% with both. That part is the gamble. |

The players in the policy and fairness tests are **simulated**. They earned their keep before anyone played: they exposed two lazy ways to win in the early rules, and both were [designed out](docs/design.md#changed-while-building). How they work and what each test does and does not show is in [the evidence notes](docs/evidence.md).

## How it is built

Plain JavaScript modules, a canvas and HTML. No dependencies, no build step, no assets from anywhere else: the clouds, the lettering and the sounds are all generated by code in this repository.

- **[`src/core`](src/core)** holds the rules. It never reads a clock, a random number or the page; time and seeds are passed in. That is why whole evenings of play can be simulated in seconds.
- **[`src/core/view.js`](src/core/view.js)** decides what each screen may know. Both windows draw from its answer and from nothing else, and its answer is the only thing sent to the crowd window. Under cloud, that message does not say where anyone is, so no drawing mistake can leak it. [`test/boundaries.test.js`](test/boundaries.test.js) stops the crowd window from importing anything that knows more.
- **[`src/view`](src/view)** draws. **[`src/app`](src/app)** is the two windows, the staff panel, sound and storage.
- **[`sim`](sim)** and **[`tools`](tools)** hold the simulated players and the robot that plays the finished game in Chrome.

Colour is never the only signal: runners differ by shape and are named in words. The game can be played without sound, and it respects the system's reduced motion setting. It is made for a landscape screen the size of a tablet or larger.

The design came first and changed as the tests argued with it: [`docs/design.md`](docs/design.md).

## What WebStorm did

The project was written by Claude Code with WebStorm 2026.3 open on it, connected through the IDE's own MCP server. [The full log](docs/jetbrains-log.md) has every step. In short:

- **Inspections** found what the tests could not: 45 places where parameter types were silently lost, and a function swallowed by a comment, which stopped the game from starting while every unit test was green.
- **Call hierarchy** checked the claim above that only one function feeds the screens.
- **Rename** changed names across files, and refused to guess when a name was ambiguous.
- **Reformat** showed that WebStorm's defaults would have rewritten every import, so the project now carries its own style.
- **Run configurations**: nine are shared in [`.idea`](.idea), so the game, tests, simulations and soak all start from the IDE's run menu.
- **The IDE's browser** is where Claude Code played a round from screenshots alone, and landed 1.5 m from the runner.

## Licence

[MIT](LICENSE). The name, art, lettering and sound are original. Not affiliated with or endorsed by any game publisher.
