# Browser check

Command: `npm run browser -- --write`

A robot (`tools/robot.js`) plays the finished game in Chrome with real mouse, touch and key events. It reads the answers
out of the game, so its scores mean nothing; what is checked is what the screens show and what passes between them.

139 of 139 passed in 240 s.

| | Check | Detail |
|---|---|---|
| pass | A whole play at booth speed takes less than three minutes | 62 s from the first tap to the score |
| pass | Before the call is locked, no message to the crowd window holds the answer | 101 messages |
| pass | While the clouds are shut, no message to the crowd window says where any runner is | 33 messages |
| pass | While the clouds are shut, no runner is drawn on the crowd screen | 365 frames sampled, most runner-coloured pixels in one: 0 |
| pass | The same test does see the runners once the crowd is told | up to 834 pixels |
| pass | A glimpse opens a small hole and leaves the rest of the cloud alone, on both screens | at most 2% and 2% of the court in view |
| pass | The crowd is told as soon as the call is locked | slowest 10 ms |
| pass | The player is not shown the answer during that wait | 292 frames sampled |
| pass | A mouse score goes on the mouse board |  |
| pass | Next player starts clean |  |
| pass | Neither window reported an error |  |
| pass | A palm resting on the screen does not block the call |  |
| pass | Nor does it block the keys for the name | SKY |
| pass | A name on the blocklist is refused and can be replaced |  |
| pass | A touch score goes on the touch board |  |
| pass | Every key on a 1180 x 820 tablet is at least 44 px | smallest 57 px |
| pass | Next player starts clean after touch |  |
| pass | The touch window reported no error |  |
| pass | Walking off in the middle of a play warns, then resets |  |
| pass | Walking off with a name half typed resets and saves nothing |  |
| pass | The next result has no letters left from the last player |  |
| pass | Save pressed before it has lit up still counts, and two letters are not enough | two letters kept back: true, three saved: true |
| pass | Tapping Skip twice does not start a game for nobody |  |
| pass | Removing a score takes a second, separate press | 6 scores after a double-click, 5 after one more press |
| pass | Starting a new day clears the board |  |
| pass | The staff run reported no error |  |
| pass | With 30 scores on each board, nothing spills out of either screen | 0, 0 and 0 parts outside |
| pass | Someone far down the board still sees their own score | 31ONE109 |
| pass | With the disk full, scores are kept in memory | ONE,TWO |
| pass | With two games open, the crowd window follows the one being played |  |
| pass | The published files keep one offline copy | last-to-know-9ca65713e3 |
| pass | With the server off, the game loads, plays to the end and saves |  |
| pass | With the server off, the crowd window opens and follows |  |
| pass | Two players: a whole game at booth speed takes about a minute | 64 s from the first tap to the winner |
| pass | Two players: until the last call is locked, no message to the crowd window says where a runner is or where anyone called | 62 messages |
| pass | Two players: until then, no runner is drawn on the crowd screen, not even while the players get their look | 756 frames sampled, most runner-coloured pixels in one: 0 |
| pass | Two players: the crowd is told as soon as the last call is locked | slowest 9 ms |
| pass | Two players: they are not shown the answer during that wait, nor a runner while they call | 901 frames sampled |
| pass | Two players: once the first call of a round is in, no verdict is shown before the second |  |
| pass | Two players: the look between the calls shows the runner through a small hole | 36 frames, at most 2% of the court in view |
| pass | Two players: all eight calls land, both screens name the winner, and the points add up | Player 1 wins, 1168 to 635 |
| pass | Two players: nothing is written on the boards of the game for one |  |
| pass | Two players: the next people start clean |  |
| pass | Two players: neither window reported an error |  |
| pass | Two players: both walking off warns, then resets |  |
| pass | Two players: one walking off lets the other finish, win and leave a clean machine | 967 to 0 |
| pass | Two players: a double tap is not the other player's call |  |
| pass | Two players: a palm resting on the screen does not block a call |  |
| pass | Two players: a tap just outside the button still counts as the button | duel, duel, duel |
| pass | The start screen still begins a game for one, and the new button works from the keyboard | duel |
| pass | Two players: the walk-off run reported no error |  |
| pass | small phone, 360 x 640: a whole play, saved on the right board, and clean for the next | 1364 points |
| pass | small phone, 360 x 640: turned in the middle of a round, it is the same round and a call lands where it was aimed | round 3, the call 0.0 units from where it was aimed |
| pass | small phone, 360 x 640: nothing cut off, nothing scrolls, every button at least 44 px | smallest 46 px |
| pass | small phone, 360 x 640: no button is covered while the score lands |  |
| pass | small phone, 360 x 640: a tap before the clouds close is answered | Wait for the clouds |
| pass | small phone with the browser's bars, 360 x 560: a whole play, saved on the right board, and clean for the next | 1323 points |
| pass | small phone with the browser's bars, 360 x 560: turned in the middle of a round, it is the same round and a call lands where it was aimed | round 3, the call 0.0 units from where it was aimed |
| pass | small phone with the browser's bars, 360 x 560: nothing cut off, nothing scrolls, every button at least 44 px | smallest 46 px |
| pass | small phone with the browser's bars, 360 x 560: no button is covered while the score lands |  |
| pass | small phone with the browser's bars, 360 x 560: a tap before the clouds close is answered | Wait for the clouds |
| pass | phone, 375 x 812: a whole play, saved on the right board, and clean for the next | 1392 points |
| pass | phone, 375 x 812: turned in the middle of a round, it is the same round and a call lands where it was aimed | round 3, the call 0.0 units from where it was aimed |
| pass | phone, 375 x 812: nothing cut off, nothing scrolls, every button at least 44 px | smallest 48 px |
| pass | phone, 375 x 812: no button is covered while the score lands |  |
| pass | phone, 375 x 812: a tap before the clouds close is answered | Wait for the clouds |
| pass | large phone, 412 x 915: a whole play, saved on the right board, and clean for the next | 1322 points |
| pass | large phone, 412 x 915: turned in the middle of a round, it is the same round and a call lands where it was aimed | round 3, the call 0.0 units from where it was aimed |
| pass | large phone, 412 x 915: nothing cut off, nothing scrolls, every button at least 44 px | smallest 52 px |
| pass | large phone, 412 x 915: no button is covered while the score lands |  |
| pass | large phone, 412 x 915: a tap before the clouds close is answered | Wait for the clouds |
| pass | phone on its side, 812 x 375: a whole play, saved on the right board, and clean for the next | 1378 points |
| pass | phone on its side, 812 x 375: turned in the middle of a round, it is the same round and a call lands where it was aimed | round 3, the call 0.0 units from where it was aimed |
| pass | phone on its side, 812 x 375: nothing cut off, nothing scrolls, every button at least 44 px | smallest 47 px |
| pass | phone on its side, 812 x 375: no button is covered while the score lands |  |
| pass | phone on its side, 812 x 375: a tap before the clouds close is answered | Wait for the clouds |
| pass | small phone on its side, 640 x 360: a whole play, saved on the right board, and clean for the next | 1297 points |
| pass | small phone on its side, 640 x 360: turned in the middle of a round, it is the same round and a call lands where it was aimed | round 3, the call 0.0 units from where it was aimed |
| pass | small phone on its side, 640 x 360: nothing cut off, nothing scrolls, every button at least 44 px | smallest 45 px |
| pass | small phone on its side, 640 x 360: no button is covered while the score lands |  |
| pass | small phone on its side, 640 x 360: a tap before the clouds close is answered | Wait for the clouds |
| pass | upright tablet, 768 x 1024: a whole play, saved on the right board, and clean for the next | 1251 points |
| pass | upright tablet, 768 x 1024: turned in the middle of a round, it is the same round and a call lands where it was aimed | round 3, the call 0.0 units from where it was aimed |
| pass | upright tablet, 768 x 1024: nothing cut off, nothing scrolls, every button at least 44 px | smallest 87 px |
| pass | upright tablet, 768 x 1024: no button is covered while the score lands |  |
| pass | upright tablet, 768 x 1024: a tap before the clouds close is answered | Wait for the clouds |
| pass | upright tablet with the browser's bars, 768 x 954: a whole play, saved on the right board, and clean for the next | 1147 points |
| pass | upright tablet with the browser's bars, 768 x 954: turned in the middle of a round, it is the same round and a call lands where it was aimed | round 3, the call 0.0 units from where it was aimed |
| pass | upright tablet with the browser's bars, 768 x 954: nothing cut off, nothing scrolls, every button at least 44 px | smallest 87 px |
| pass | upright tablet with the browser's bars, 768 x 954: no button is covered while the score lands |  |
| pass | upright tablet with the browser's bars, 768 x 954: a tap before the clouds close is answered | Wait for the clouds |
| pass | tablet, 1180 x 820: a whole play, saved on the right board, and clean for the next | 1336 points |
| pass | tablet, 1180 x 820: turned in the middle of a round, it is the same round and a call lands where it was aimed | round 3, the call 0.0 units from where it was aimed |
| pass | tablet, 1180 x 820: nothing cut off, nothing scrolls, every button at least 44 px | smallest 57 px |
| pass | tablet, 1180 x 820: no button is covered while the score lands |  |
| pass | tablet, 1180 x 820: a tap before the clouds close is answered | Wait for the clouds |
| pass | laptop, 1366 x 768: a whole play, saved on the right board, and clean for the next | 1016 points |
| pass | laptop, 1366 x 768: turned in the middle of a round, it is the same round and a call lands where it was aimed | round 3, the call 0.0 units from where it was aimed |
| pass | laptop, 1366 x 768: nothing cut off, nothing scrolls, every button at least 44 px | smallest 65 px |
| pass | laptop, 1366 x 768: no button is covered while the score lands |  |
| pass | laptop, 1366 x 768: a tap before the clouds close is answered | Wait for the clouds |
| pass | booth screen, 1920 x 1080: a whole play, saved on the right board, and clean for the next | 1268 points |
| pass | booth screen, 1920 x 1080: turned in the middle of a round, it is the same round and a call lands where it was aimed | round 3, the call 0.0 units from where it was aimed |
| pass | booth screen, 1920 x 1080: nothing cut off, nothing scrolls, every button at least 44 px | smallest 92 px |
| pass | booth screen, 1920 x 1080: no button is covered while the score lands |  |
| pass | booth screen, 1920 x 1080: a tap before the clouds close is answered | Wait for the clouds |
| pass | Two players, small phone, 360 x 640: all eight calls land, somebody wins, and it is clean for the next | 706 to 838 |
| pass | Two players, small phone, 360 x 640: turned while they change places, it is the same round and the next call lands where it was aimed | the call 0.0 units from where it was aimed |
| pass | Two players, small phone, 360 x 640: nothing cut off, nothing scrolls, no two texts collide, every button at least 44 px | smallest 78 px |
| pass | Two players, small phone with the browser's bars, 360 x 560: all eight calls land, somebody wins, and it is clean for the next | 710 to 837 |
| pass | Two players, small phone with the browser's bars, 360 x 560: turned while they change places, it is the same round and the next call lands where it was aimed | the call 0.0 units from where it was aimed |
| pass | Two players, small phone with the browser's bars, 360 x 560: nothing cut off, nothing scrolls, no two texts collide, every button at least 44 px | smallest 78 px |
| pass | Two players, phone, 375 x 812: all eight calls land, somebody wins, and it is clean for the next | 709 to 830 |
| pass | Two players, phone, 375 x 812: turned while they change places, it is the same round and the next call lands where it was aimed | the call 0.0 units from where it was aimed |
| pass | Two players, phone, 375 x 812: nothing cut off, nothing scrolls, no two texts collide, every button at least 44 px; the crowd screen too | smallest 81 px |
| pass | Two players, large phone, 412 x 915: all eight calls land, somebody wins, and it is clean for the next | 710 to 835 |
| pass | Two players, large phone, 412 x 915: turned while they change places, it is the same round and the next call lands where it was aimed | the call 0.0 units from where it was aimed |
| pass | Two players, large phone, 412 x 915: nothing cut off, nothing scrolls, no two texts collide, every button at least 44 px | smallest 89 px |
| pass | Two players, phone on its side, 812 x 375: all eight calls land, somebody wins, and it is clean for the next | 706 to 875 |
| pass | Two players, phone on its side, 812 x 375: turned while they change places, it is the same round and the next call lands where it was aimed | the call 0.0 units from where it was aimed |
| pass | Two players, phone on its side, 812 x 375: nothing cut off, nothing scrolls, no two texts collide, every button at least 44 px | smallest 72 px |
| pass | Two players, small phone on its side, 640 x 360: all eight calls land, somebody wins, and it is clean for the next | 705 to 875 |
| pass | Two players, small phone on its side, 640 x 360: turned while they change places, it is the same round and the next call lands where it was aimed | the call 0.0 units from where it was aimed |
| pass | Two players, small phone on its side, 640 x 360: nothing cut off, nothing scrolls, no two texts collide, every button at least 44 px | smallest 69 px |
| pass | Two players, upright tablet, 768 x 1024: all eight calls land, somebody wins, and it is clean for the next | 713 to 839 |
| pass | Two players, upright tablet, 768 x 1024: turned while they change places, it is the same round and the next call lands where it was aimed | the call 0.0 units from where it was aimed |
| pass | Two players, upright tablet, 768 x 1024: nothing cut off, nothing scrolls, no two texts collide, every button at least 44 px | smallest 166 px |
| pass | Two players, upright tablet with the browser's bars, 768 x 954: all eight calls land, somebody wins, and it is clean for the next | 709 to 839 |
| pass | Two players, upright tablet with the browser's bars, 768 x 954: turned while they change places, it is the same round and the next call lands where it was aimed | the call 0.0 units from where it was aimed |
| pass | Two players, upright tablet with the browser's bars, 768 x 954: nothing cut off, nothing scrolls, no two texts collide, every button at least 44 px | smallest 166 px |
| pass | Two players, tablet, 1180 x 820: all eight calls land, somebody wins, and it is clean for the next | 706 to 882 |
| pass | Two players, tablet, 1180 x 820: turned while they change places, it is the same round and the next call lands where it was aimed | the call 0.0 units from where it was aimed |
| pass | Two players, tablet, 1180 x 820: nothing cut off, nothing scrolls, no two texts collide, every button at least 44 px | smallest 102 px |
| pass | Two players, laptop, 1366 x 768: all eight calls land, somebody wins, and it is clean for the next | 706 to 863 |
| pass | Two players, laptop, 1366 x 768: turned while they change places, it is the same round and the next call lands where it was aimed | the call 0.0 units from where it was aimed |
| pass | Two players, laptop, 1366 x 768: nothing cut off, nothing scrolls, no two texts collide, every button at least 44 px; the crowd screen too | smallest 118 px |
| pass | Two players, booth screen, 1920 x 1080: all eight calls land, somebody wins, and it is clean for the next | 709 to 843 |
| pass | Two players, booth screen, 1920 x 1080: turned while they change places, it is the same round and the next call lands where it was aimed | the call 0.0 units from where it was aimed |
| pass | Two players, booth screen, 1920 x 1080: nothing cut off, nothing scrolls, no two texts collide, every button at least 44 px; the crowd screen too | smallest 166 px |
