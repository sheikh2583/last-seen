import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addEntry, boardLines, createBoard, parseBoard, rankFor, removeEntry, rivalFor, startDay, toCsv, topEntries } from '../src/core/board.js';
import { checkName, cleanName } from '../src/core/names.js';

/**
 * @param {string} name
 * @param {number} score
 * @param {'mouse' | 'touch'} pointer
 */
const entry = (name, score, pointer = 'mouse') => ({
  name, score, pointer, averageMiss: 64, bestMiss: null, at: '2026-01-02T03:04:05.000Z',
});

/** @param {...ReturnType<typeof entry>} entries */
function boardOf(...entries) {
  return entries.reduce((board, item) => addEntry(board, item).board, createBoard('2026-01-02'));
}

test('mouse and touch are ranked apart', () => {
  const board = boardOf(entry('AAB', 500), entry('BEE', 900, 'touch'), entry('CAT', 700));
  assert.deepEqual(topEntries(board, 'mouse').map((e) => e.name), ['CAT', 'AAB']);
  assert.deepEqual(topEntries(board, 'touch').map((e) => e.name), ['BEE']);
  assert.equal(rankFor(board, 'mouse', 600), 2);
  assert.equal(rankFor(board, 'touch', 600), 2);
});

test('a board on screen always includes the score just saved', () => {
  const board = boardOf(...[900, 800, 700, 600, 500].map((score) => entry('ANY', score)), entry('LOW', 100));
  assert.deepEqual(boardLines(board, 'mouse', 3).map((line) => line.place), [1, 2, 3]);
  assert.deepEqual(boardLines(board, 'mouse', 3, 6).map((line) => [line.place, line.score]), [[1, 900], [2, 800], [6, 100]]);
  assert.deepEqual(boardLines(board, 'mouse', 3, 2).map((line) => line.place), [1, 2, 3]);
  assert.deepEqual(boardLines(board, 'touch', 3, 6), []);
});

test('on a tie the earlier score stays ahead, and the rank shown agrees', () => {
  const board = boardOf(entry('ONE', 500));
  assert.equal(rankFor(board, 'mouse', 500), 2);
  const after = addEntry(board, entry('TWO', 500)).board;
  assert.deepEqual(topEntries(after, 'mouse').map((e) => e.name), ['ONE', 'TWO']);
});

test('removing an entry leaves the rest, and ids are never used twice', () => {
  const board = boardOf(entry('ONE', 1), entry('TWO', 2));
  const removed = removeEntry(board, 2);
  assert.deepEqual(removed.today.entries.map((e) => e.name), ['ONE']);
  assert.equal(addEntry(removed, entry('NEW', 3)).id, 3);
});

test('a new day starts empty and keeps the old one', () => {
  const next = startDay(boardOf(entry('ONE', 1)), '2026-01-03');
  assert.equal(next.today.entries.length, 0);
  assert.equal(next.past[0].date, '2026-01-02');
  assert.equal(startDay(next, '2026-01-04').past.length, 1, 'an empty day is not kept');
});

test('damaged storage is refused, good storage survives a round trip', () => {
  const board = startDay(boardOf(entry('ONE', 1)), '2026-01-03');
  assert.deepEqual(parseBoard(JSON.stringify(board)), board);
  for (const bad of ['', '{', 'null', '[]', '{"version":2}', '{"version":1,"nextId":1,"today":{"date":"x","entries":[{}]},"past":[]}']) {
    assert.equal(parseBoard(bad), null, bad);
  }
});

test('the export has one line a score, past days included', () => {
  const lines = toCsv(addEntry(startDay(boardOf(entry('ONE', 11)), '2026-01-03'), entry('TWO', 22, 'touch')).board)
    .trim().split('\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[1], '2026-01-02,2026-01-02T03:04:05.000Z,ONE,11,mouse,3.2,');
});

test('names are three plain letters', () => {
  assert.equal(cleanName(' a1b-c d'), 'ABC');
  assert.equal(checkName('AB'), 'short');
  assert.equal(checkName('ZED'), 'ok');
});

test('blocked names are refused in any case and cannot be stored', () => {
  assert.equal(checkName('kkk'), 'blocked');
  assert.equal(checkName('FuK'), 'blocked');
  assert.throws(() => addEntry(createBoard('x'), entry('FUK', 1)));
});

test('ordinary initials are not caught by the blocklist', () => {
  for (const name of ['ANN', 'ASH', 'BEN', 'DAN', 'JON', 'KIM', 'LEE', 'NIK', 'SAM', 'TOM', 'ZOE', 'AAA']) {
    assert.equal(checkName(name), 'ok', name);
  }
});

test('a player chases the nearest score that still beats theirs', () => {
  const lines = [{ name: 'AAB', score: 900 }, { name: 'BEE', score: 700 }, { name: 'CAT', score: 400 }];
  assert.equal(rivalFor(lines, 0)?.name, 'CAT');
  assert.equal(rivalFor(lines, 400)?.name, 'CAT', 'a tie goes to the earlier score');
  assert.equal(rivalFor(lines, 401)?.name, 'BEE');
  assert.equal(rivalFor(lines, 901), null);
  assert.equal(rivalFor([], 0), null);
});
