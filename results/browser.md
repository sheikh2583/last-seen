# Browser check

Command: `npm run browser -- --write`

A robot (`tools/robot.js`) plays the finished game in Chrome with real mouse, touch and key events. It reads the answers
out of the game, so its scores mean nothing; what is checked is what the screens show and what passes between them.

31 of 31 passed in 82 s.

| | Check | Detail |
|---|---|---|
| pass | A whole play at booth speed takes less than three minutes | 64 s from the first tap to the score |
| pass | Before the call is locked, no message to the crowd window holds the answer | 108 messages |
| pass | While the clouds are shut, no message to the crowd window says where any runner is | 39 messages |
| pass | While the clouds are shut, no runner is drawn on the crowd screen | 435 frames sampled, most runner-coloured pixels in one: 0 |
| pass | The same test does see the runners once the crowd is told | up to 956 pixels |
| pass | A glimpse opens a small hole and leaves the rest of the cloud alone, on both screens | at most 2% and 2% of the court in view |
| pass | The crowd is told as soon as the call is locked | slowest 46 ms |
| pass | The player is not shown the answer during that wait | 272 frames sampled |
| pass | A mouse score goes on the mouse board |  |
| pass | Next player starts clean |  |
| pass | Neither window reported an error |  |
| pass | A palm resting on the screen does not block the call |  |
| pass | A name on the blocklist is refused and can be replaced |  |
| pass | A touch score goes on the touch board |  |
| pass | Every key on a 1180 x 820 tablet is at least 44 px | smallest 57 px |
| pass | Next player starts clean after touch |  |
| pass | The touch window reported no error |  |
| pass | Walking off in the middle of a play warns, then resets |  |
| pass | Walking off with a name half typed resets and saves nothing |  |
| pass | The next result has no letters left from the last player |  |
| pass | Tapping Skip twice does not start a game for nobody |  |
| pass | Removing a score takes a second, separate press | 5 scores after a double-click, 4 after one more press |
| pass | Starting a new day clears the board |  |
| pass | The staff run reported no error |  |
| pass | With 30 scores on each board, nothing spills out of either screen | 0, 0 and 0 parts outside |
| pass | Someone far down the board still sees their own score | 31ONE444 |
| pass | With the disk full, scores are kept in memory | ONE,TWO |
| pass | With two games open, the crowd window follows the one being played |  |
| pass | The published files keep one offline copy | last-to-know-f71328859a |
| pass | With the server off, the game loads, plays to the end and saves |  |
| pass | With the server off, the crowd window opens and follows |  |
