/* A match as the app keeps it (src/core/match.js): its setup, its format in plain words, points given and taken
   back, points from "Out" calls, what is kept, and the scoreboard the Apple Watch is to show. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  SETUP, aheadPhrases, choiceOf, cleanName, endMatch, formatOf, formatWords, give, nextSentences, pointFromOut,
  resultOf, scoreboard, setupOf, setupReady, sideNames, standingWords, startMatch, stateOf, takeBack,
} from '../src/core/match.js';
import { DEFAULT_FORMAT, announce, newMatch, point, scoreLine } from '../src/core/score.js';
import { calibrateFromCorners, cornerPoints, intrinsics } from '../src/core/geometry.js';
import { doubtAt, lineCall } from '../src/core/calls.js';
import { LiveUmpire } from '../src/core/umpire.js';

const SIM = createRequire(import.meta.url)('./helpers/sim.cjs');
const T0 = Date.parse('2026-11-30T14:00:00Z');
const singles = (more = {}) => setupOf({ kind: 'singles', players: [['Francisco'], ['Sam']], ...more });
const playAll = (m, seq, by = 'tap') => [...seq].reduce((x, ch, i) => give(x, Number(ch), by, T0 + (i + 1) * 30000).match, m);

test('the setup: names cleaned, each side named, and ready only with every name', () => {
  assert.equal(cleanName('  Ana   María  '), 'Ana María');
  assert.equal(cleanName('x'.repeat(40)).length, 20);
  const s = setupOf({ kind: 'doubles', players: [[' Ana ', 'Ben'], ['Cat', '']], server: 1, near: 1, fromOuts: false });
  assert.deepEqual(sideNames(s), ['Ana & Ben', 'Cat']);
  assert.equal(setupReady(s), false);
  assert.equal(setupReady({ ...s, players: [['Ana', 'Ben'], ['Cat', 'Dan']] }), true);
  assert.equal(setupReady({ ...s, kind: 'singles' }), true, 'singles needs one name a side');
  assert.deepEqual([s.server, s.near, s.fromOuts], [1, 1, false]);
  // nothing kept, or something odd kept: the defaults
  const d = setupOf(null);
  assert.deepEqual(d, { ...SETUP, players: [['', ''], ['', '']], format: { ...DEFAULT_FORMAT } });
  assert.equal(d.fromOuts, true, 'points from Out calls are on by default');
  assert.equal(setupOf({ kind: 'mixed', server: 7, players: 'x' }).kind, 'singles');
});

test('the format in plain choices, and in plain words', () => {
  assert.deepEqual(choiceOf(DEFAULT_FORMAT), { sets: 3, tiebreak: true, matchTiebreak: false, noAd: false });
  assert.deepEqual(formatOf(choiceOf(DEFAULT_FORMAT)), DEFAULT_FORMAT);
  const all = formatOf({ sets: 3, tiebreak: true, matchTiebreak: true, noAd: true });
  assert.equal(all.finalSet, 'matchTiebreak');
  assert.equal(all.noAd, true);
  assert.deepEqual(choiceOf(all), { sets: 3, tiebreak: true, matchTiebreak: true, noAd: true });
  // a match tie-break is only ever in place of a third set
  assert.equal(formatOf({ sets: 1, matchTiebreak: true }).finalSet, 'tiebreak');
  assert.equal(formatOf({ tiebreak: false }).tiebreakAt, null);
  assert.equal(formatWords(DEFAULT_FORMAT), 'Best of three sets with a tie-break at 6–6.');
  assert.equal(formatWords(all), 'Best of three sets with a tie-break at 6–6, and a match tie-break to ten in place of a final set. No-ad: one deciding point at deuce.');
  assert.equal(formatWords(formatOf({ sets: 1, tiebreak: false })), 'One set, played on at 6–6 until one side is two games ahead.');
});

test('points given: the score worked out from them, and what the chair says', () => {
  let m = startMatch(singles(), T0);
  assert.deepEqual(m.points, []);
  assert.equal(m.started, '2026-11-30T14:00:00.000Z');
  const r = give(m, 0, 'tap', T0 + 12340);
  assert.deepEqual(r.match.points, [{ to: 0, by: 'tap', t: 12.3 }]);
  assert.deepEqual(r.said, ['Fifteen–love.']);
  m = playAll(r.match, '000');
  assert.deepEqual(stateOf(m).games, [1, 0]);
  const g = give(playAll(startMatch(singles(), T0), '000'), 0, 'out');
  assert.deepEqual(g.said, ['Game, Francisco.', 'First game.', 'Change ends.']);
  assert.equal(g.match.points[3].by, 'out');
  // the same as playing the points straight through the score
  let s = newMatch({ names: ['Francisco', 'Sam'] });
  for (const ch of '0101100111000') s = point(s, Number(ch)).state;
  assert.equal(scoreLine(stateOf(playAll(startMatch(singles(), T0), '0101100111000'))), scoreLine(s));
  // the match read back from a file (or sent to the Watch and back) is the same match
  const back = JSON.parse(JSON.stringify(m));
  assert.equal(scoreLine(stateOf(back)), scoreLine(stateOf(m)));
  assert.equal(stateOf(back).prev, null, 'no chain of earlier states is kept');
});

test('a match that is won takes no more points', () => {
  const m = playAll(startMatch(singles({ format: formatOf({ sets: 1 }) }), T0), '0'.repeat(24));
  assert.equal(stateOf(m).over, true);
  const r = give(m, 1);
  assert.equal(r.match, m);
  assert.deepEqual(r.said, []);
  assert.equal(give(startMatch(singles()), 2).match.points.length, 0, 'only side 0 or 1');
});

test('Undo takes the last point back, however it was given, and the chair corrects the score', () => {
  const m = playAll(playAll(startMatch(singles(), T0), '00'), '1', 'out');
  const r = takeBack(m);
  assert.deepEqual(r.taken, { to: 1, by: 'out', t: 30 });
  assert.equal(r.match.points.length, 2);
  assert.deepEqual(r.said, ['Correction.', 'Thirty–love.']);
  assert.deepEqual(takeBack(takeBack(r.match).match).said, ['Correction.', 'Love–all.']);
  assert.equal(takeBack(startMatch(singles())).taken, null);
  // a game taken back gives the game score back
  const game = playAll(startMatch(singles(), T0), '0000');
  assert.deepEqual(takeBack(game).said, ['Correction.', 'Forty–love.']);
  // in a tie-break, zero
  const tb = { ...newMatch({ names: ['A', 'B'] }), tiebreak: { to: 7, first: 0, nearAtStart: 0, match: false } };
  assert.equal(standingWords(tb), 'Zero–all');
});

test('an "Out" on one half gives the point to the side at that end, and the ends change', () => {
  let m = startMatch(singles({ near: 1 }), T0);
  assert.equal(pointFromOut(stateOf(m), 'near'), 1, 'out at the phone’s end: hit out by the far side');
  assert.equal(pointFromOut(stateOf(m), 'far'), 0);
  m = playAll(m, '0000'); // a game: one game played, so they change ends
  assert.equal(pointFromOut(stateOf(m), 'near'), 0);
  assert.equal(pointFromOut(stateOf(m), 'far'), 1);
});

test('points from Out calls, through the real umpire: each out rally ball is a point to the side at that end', () => {
  const mount = { lens: 'front', fps: 120, height: 2.6, back: 4, offsetX: 0.3 };
  const rand = SIM.makeRand(11);
  const cam = SIM.makeCamera(mount);
  const K = intrinsics(cam.W, cam.H, cam.hfov);
  const marks = Object.values(cornerPoints('singles')).map(([X, Y]) => { const p = SIM.project(cam, [X, Y, 0]); return { u: p.u, v: p.v }; });
  const cal = { ...calibrateFromCorners(marks, K, 'singles'), refined: true };
  const ump = new LiveUmpire(cal, mount.fps, { lines: 'singles' });
  const rally = new SIM.Match(23, { closeProb: 0.3, lines: 'singles' });
  let m = startMatch(singles(), T0);
  let outs = 0;
  let t0 = 1;
  for (let i = 0; i < 60; i++) {
    const pt = rally.next(t0);
    for (let k = Math.ceil(pt.t0 * mount.fps); k <= Math.floor((pt.end + 0.1) * mount.fps); k++) {
      const t = k / mount.fps;
      const cands = SIM.detectFrame(cam, SIM.ballAt(pt, t), SIM.ballAt(pt, t - 1 / mount.fps), rand, 0.01).map((c) => ({ u: c.u, v: c.v, d: c.D }));
      const ev = ump.frame(t, cands);
      if (!ev || ev.type !== 'call') continue;
      const call = lineCall(ev, { doubt: doubtAt(cal, ev.x, ev.y) });
      if (!(call && call.said)) continue;
      // as Calling does it
      const before = stateOf(m);
      const to = pointFromOut(before, ev.half);
      const near = before.nearEnd;
      m = give(m, to, 'out').match;
      outs++;
      assert.equal(to, ev.half === 'near' ? near : 1 - near);
    }
    t0 = pt.end + 2.4;
  }
  assert.ok(outs >= 5, `${outs} outs were called`);
  assert.equal(m.points.length, outs);
  assert.ok(m.points.every((p) => p.by === 'out'));
});

test('the sentences to have ready: the likely ones as the match starts, and those the next point could bring', () => {
  const st = singles();
  const ahead = aheadPhrases(st);
  for (const t of ['Game, Francisco.', 'Advantage Sam.', 'Sam to serve.', 'Game and first set, Francisco.', 'Game, set and match, Sam.', 'Change ends.', 'Correction.']) {
    assert.ok(ahead.includes(t), t);
  }
  assert.equal(new Set(ahead).size, ahead.length);
  assert.ok(!aheadPhrases(singles({ format: formatOf({ noAd: true }) })).some((t) => t.startsWith('Advantage')), 'no-ad has no advantage');
  assert.ok(!aheadPhrases(singles({ format: formatOf({ sets: 1 }) })).some((t) => t.includes('first set')), 'one set has no first set to win');
  // 40–30, Francisco serving: the game, or deuce
  const m = playAll(startMatch(st, T0), '00011');
  assert.deepEqual(nextSentences(stateOf(m)).sort(), ['Deuce.', 'First game.', 'Game, Francisco.', 'Change ends.'].sort());
  // every sentence of the point after, whichever way it went, was among them
  for (const to of [0, 1]) {
    const r = give(m, to);
    for (const t of r.said) assert.ok(nextSentences(stateOf(m)).includes(t), t);
  }
  assert.deepEqual(nextSentences(stateOf(playAll(startMatch(singles({ format: formatOf({ sets: 1 }) }), T0), '0'.repeat(24)))), []);
});

test('what is kept of a match: who won and by what, or how it stood when it was ended', () => {
  const won = playAll(startMatch(singles(), T0), '0000'.repeat(6) + '1111'.repeat(6) + '0000'.repeat(6));
  const r = resultOf(won);
  assert.equal(r.winner, 0);
  assert.equal(r.words, 'Francisco beat Sam 6–0 0–6 6–0');
  assert.deepEqual(r.sets, [[6, 0], [0, 6], [6, 0]]);
  assert.equal(r.points, 72);
  const ended = endMatch(playAll(startMatch(singles(), T0), '0000'.repeat(6) + '1111' + '00'), T0 + 3600000);
  assert.equal(ended.ended, '2026-11-30T15:00:00.000Z');
  assert.equal(endMatch(ended, T0).ended, ended.ended, 'ended once');
  const er = resultOf(ended);
  assert.equal(er.winner, null);
  assert.equal(er.words, 'Francisco v Sam 6–0 0–1, not finished');
  // the result names the winner first, whichever side
  assert.equal(resultOf(playAll(startMatch(singles({ format: formatOf({ sets: 1 }) }), T0), '1111'.repeat(6))).words, 'Sam beat Francisco 6–0');
});

test('the scoreboard: plain values, each side in its own place, as the Watch is to show them', () => {
  const at = (seq, more) => scoreboard(stateOf(playAll(startMatch(singles(more), T0), seq)));
  const b = at('0000' + '1111' + '001');
  assert.deepEqual(b, {
    names: ['Francisco', 'Sam'],
    server: 0,
    court: 'ad',
    near: 1,
    points: ['30', '15'],
    games: [1, 1],
    sets: [],
    tiebreak: null,
    over: false,
    winner: null,
    line: '1–1 · 30–15',
  });
  assert.deepEqual(JSON.parse(JSON.stringify(b)), b, 'only plain values');
  assert.deepEqual(at('000111').points, ['40', '40']);
  assert.deepEqual(at('0001110').points, ['Ad', '40']);
  assert.deepEqual(at('0001111').points, ['40', 'Ad']);
  // a tie-break's points, and a finished set
  const tb = at('00001111'.repeat(6) + '0011');
  assert.equal(tb.tiebreak, 'set');
  assert.deepEqual(tb.points, ['2', '2']);
  const over = at('0000'.repeat(12));
  assert.deepEqual([over.over, over.winner, over.points, over.sets], [true, 0, ['', ''], [[6, 0], [6, 0]]]);
  // the server's points first in the line, each side's in its place on the board
  const sam = at('0000' + '0');
  assert.equal(sam.server, 1);
  assert.deepEqual(sam.points, ['15', '0']);
  assert.equal(sam.line, '1–0 · 0–15');
});

test('the chair after each point, as Calling announces it', () => {
  const m = playAll(startMatch(singles(), T0), '000');
  const r = give(m, 0);
  assert.deepEqual(r.said, announce(r.state, r.events));
});
