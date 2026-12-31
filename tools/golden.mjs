/* Whole matches, point by point, played by the iPhone's rules (src/core), for the Apple Watch's (targets/watch, in
   Swift) to be held to: after every point the scoreboard, the umpire's words and the recordings that say them.

     node tools/golden.mjs                       writes test/golden.json (test/golden.test.mjs keeps it current)
     node tools/golden.mjs --matches 400 --seed 7 --out <file>    more of them, to try the Swift on */
import { longer, rulesLine } from '../src/core/rules.js';
import { writeFileSync } from 'node:fs';
import { board, isDecider, point, restAfter, turnNow, warmFor } from '../src/core/score.js';
import { tossWon, tossed, whoFor, words } from '../src/core/calls.js';
import { idsOf } from '../src/core/lines.js';
import { END, flick, lettersOf, pose } from '../src/core/coin.js';
import { answered, asks, asksCourt, canSettle, closing, receivedLast, takes, begin, endMatch, fault, give, isOver, letServe, playUnder, resultOf, sayAgain, serverOf, serves, setScore, settle, sideNames, startMatch, stateOf, takeBack, timeUp, warmed, warming, whyNot, winnerOf } from '../src/core/match.js';

const NAMES = [
  [['', ''], ['', '']], [['Ana', ''], ['Ben', '']], [['Morag', 'Ewan'], ['Priya', 'Sam']], [['', ''], ['Zoë', '']], [['Isla', 'Tom'], ['', '']],
  // whole names: each goes by the first in play, and two who share it by as little of the surname as tells them apart (core/naming.js)
  [['Maximiliano Augusto Ferreira Carvalho', ''], ['Sam Lennox', '']], [['Sam Lewis', 'Morag Isobel Dunbar'], ['Sam Lowe', 'Zoë Élodie Ó Briain']],
];

function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const last = (m) => { const before = stateOf({ ...m, won: m.won.slice(0, -1) }); const r = point(before, Number(m.won.slice(-1))); return restAfter(r.state, r.events); };
const said = (call) => [words(call), idsOf(call).map((ids) => ids.join('+')).join(' ')];
const shown = (m) => {
  const b = board(stateOf(m));
  return [b.points.join('/'), b.games ? b.games.join('-') : '', b.sets.map((x) => x.join('-')).join(' '), b.server, b.tiebreak || '', b.over ? b.winner : -1, serverOf(m) ?? '-', asks(m) ?? '-', turnNow(stateOf(m)).n, isDecider(stateOf(m)) ? 'decider' : '', m.won ? last(m) : 0].join('|');
};
// without the rest a point is followed by, which is the last point's own, where none has just been given
const still = (m) => shown(m).replace(/\|\d+$/, '');

// after the first two dozen, of sets to six: a match tie-break on its own, a pro set, and short sets, one and three
const LENGTHS = [{ sets: 1, games: 0 }, { sets: 1, games: 8 }, { sets: 1, games: 4 }, { sets: 3, games: 4 }];

export function golden({ matches = 40, seed = 11 } = {}) {
  const out = [];
  for (let i = 0; i < matches; i++) {
    const rnd = random(seed * 1000 + i);
    const players = NAMES[i % NAMES.length];
    const setup = {
      kind: players[0][1] ? 'doubles' : 'singles',
      players,
      server: i % 2,
      format: { sets: i % 4 === 3 ? 1 : 3, final: i % 3 === 1 ? 'tiebreak' : 'set', deciding: i % 5 === 2 || i % 7 === 3, timed: i % 2 === 0, ...(i < 24 ? null : LENGTHS[i % 4]), warm: i % 3 > 0, warmFor: 1 + i % 20 },
    };
    // how evenly the two sides are matched: close ones reach tie-breaks
    const ends = i % 8 !== 7;
    // serves that miss, tapped in three matches of four, and called out loud in some: chance of its own, so that the
    // matches are the same with them as without
    const net = random(seed * 1000 + 500 + i);
    // how some points were won, held for in one match of two, and a heart rate in three of four
    const held = random(seed * 1000 + 700 + i);
    const mend = random(seed * 1000 + 900 + i);
    const loud = i % 5 === 1 || i % 5 === 2;
    // who serves, said as each game begins, in two matches of three
    const names = i % 3 !== 2;
    const how = { ends, faults: loud, server: names };
    const p = 0.5 + (rnd() - 0.5) * (i % 3 === 0 ? 0.02 : 0.22);
    // a server's points are won more often than not, so sets go with serve and reach six all
    const hold = i % 2 ? 0.17 : 0;
    const at = Date.UTC(2026, 11, 24, 9, 0, 0) + i * 3600000;
    let m = startMatch(setup, at, { won: i % 2, serve: i % 3 !== 0 });
    const began = m.setup;
    const who = whoFor(sideNames(m.setup));
    const toss = [...[true, false].map((serve) => said(tossed(i % 2, serve, who, i))), said(tossWon(i % 2, who, i, setup.kind === 'doubles'))];
    // its warm-up: as it starts, once it is over, and how long it is
    const warm = [said(warming(m)), said(warmed(m)), [String(began.format.warm), String(warmFor(began.format))]];
    const steps = [];
    // in doubles whoever serves is asked for by name, as each pair's first game begins; once, it is put right later on
    const answer = () => {
      const side = asks(m);
      if (side == null) return null;
      const player = net() < 0.5 ? 0 : 1;
      m = serves(m, side, player, m.at + 2000).match;
      return [String(side), String(player), ...said(answered(m, how).call), shown(m)];
    };
    // in doubles, the court they receive in: asked as their pair receives for the first time in a set, answered with either, and in one
    // match of four never answered, so that it goes on being asked while they receive
    const stand = random(seed * 1000 + 300 + i);
    const court = () => {
      if (setup.kind !== 'doubles') return null;
      const had = receivedLast(m) || '-', asked = asksCourt(m);
      if (!asked || i % 4 === 3) return [asked ? '1' : '0', had];
      const to = stand() < 0.5 ? 'D' : 'A';
      m = takes(m, to, m.at); // at once, so that the times of the points stay as they were
      return ['1', had, to, m.receives, receivedLast(m)];
    };
    const first = answer();
    const side = court();
    const start = said(begin(m).call);
    let n = 0;
    while (!stateOf(m).over && n < 900) {
      n++;
      const serving = board(stateOf(m)).server;
      const side = rnd() < p + (serving === 0 ? hold : -hold) ? 0 : 1;
      const missed = i % 4 === 2 || net() > 0.4 ? 0 : side !== serving && net() < 0.25 ? 2 : 1;
      // twice in a match nobody taps for a while: for a shower, and until another day
      const wait = n === 25 ? 20 * 60000 : n === 43 ? 8 * 86400000 : 0;
      const then = m.at + 30000 + wait;
      // f a fault, l a let on whichever serve it is, and a side's own tap, unless the second fault has given the point
      let taps = 'f'.repeat(missed) + (missed === 2 ? '' : side);
      if (missed && net() < 0.2) taps = taps.replace('f', 'fl');
      if (missed === 2 && net() < 0.3) taps = `l${taps}`;
      const shot = i % 2 && held() < 0.4 ? (held() < 0.5 ? 2 : 1) : 0;
      const beat = i % 4 === 3 ? 0 : n % 11 ? 95 + ((n * 7) % 80) : 0;
      const told = { ...how, shot, pulse: beat };
      let r;
      const heard = [];
      for (const tap of taps) {
        r = tap === 'f' ? fault(m, told, then) : tap === 'l' ? letServe(m, how) : give(m, side, told, then);
        m = r.match;
        heard.push(said(r.call).join(' = '));
      }
      const step = { taps, ...(wait ? { wait } : null), ...(shot ? { shot } : null), ...(beat ? { beat } : null), heard, shown: shown(m) };
      if (n % 9 === 0) Object.assign(step, { back: said(takeBack(m).call), again: said(sayAgain(m).call), time: said(timeUp(m, how).call) });
      const asked = answer();
      if (asked) step.asked = asked;
      const where = court();
      if (where) step.court = where;
      // once: it was the other of the two, or the other side altogether
      if (n === 40 && !stateOf(m).over) {
        const to = [i % 4 < 2 ? 0 : 1, i % 2];
        m = serves(m, ...to, m.at + 2000).match;
        step.put = [...to, shown(m)];
      }
      // the score put right, now and then, to somewhere near where it stands; once for good
      if (n % 11 === 0 && !stateOf(m).over) {
        const s = stateOf(m);
        const { games: to } = s.format;
        const near = (x) => Math.max(0, x + Math.floor(mend() * 4) - 1);
        const games = s.tiebreak || mend() < 0.3 ? s.games.slice() : mend() < 0.2 ? [[to, to - 2], [to - 1, to + 1], [to, to]][Math.floor(mend() * 3)] : s.games.map(near);
        const points = mend() < 0.4 ? null : s.tiebreak && !s.tiebreak.match === (games[0] === to) ? s.points.map((x) => Math.min(near(x), 5)) : [[3, 3], [4, 3], [3, 4], [0, 1], [2, 3], [1, 0]][Math.floor(mend() * (s.format.deciding ? 1 : 6))];
        // at once, or after games nobody tapped, or after so long that it isn't those
        const late = [5000, 40 * 60000, 3 * 3600000][(n / 11) % 3];
        const put = setScore(m, games, points, m.at + late);
        step.set = [games, points, still(put), put.won, put.filled, put.when.join(','), late, put.from];
        if (n === 66) { m = put; step.kept = true; }
      }
      // ended by hand, now and then: left where it stands, and with either side unable to go on
      if (n % 7 === 0 && !stateOf(m).over) step.closed = [null, 0, 1].map((side) => said(closing(m, side, m.at + 60000)));
      // at one set all: the match tie-break in place of the set, or the set after all, and back again; in two matches of three it stays so
      if (canSettle(m)) {
        const now = m.setup.format.final;
        const a = settle(m, now === 'set' ? 'tiebreak' : 'set', how, m.at + 2000);
        const b = settle(a.match, now, how, a.match.at + 2000);
        step.settled = [...said(a.call), still(a.match), ...said(b.call), still(b.match)];
        if (i % 3) { m = a.match; step.stays = true; }
      }
      steps.push(step);
    }
    out.push({ id: m.id, at, setup: began, toss: m.toss, tossed: toss, warm, ends, loud, names, first, ...(side ? { side } : null), start, steps, order: m.order, ...(m.receives ? { receives: m.receives } : null), from: m.from, final: m.setup.format.final, won: m.won, filled: m.filled, when: m.when, faults: m.faults, shots: m.shots, pulse: m.pulse, result: resultOf(m).words });
  }
  return out;
}

/* Matches whose rules are changed as they go, taken up again once they are over, and all that is done besides (match.js playUnder): each a list of
   what is done, and how it then stands. */
const LONG = [{ sets: 3, games: 6 }, { sets: 3, games: 4 }, { sets: 1, games: 6 }, { sets: 1, games: 4 }, { sets: 1, games: 8 }, { sets: 1, games: 0 }];
const spans = (m) => (m.earlier || []).map(({ to, format: f }) => `${to}:${f.sets}/${f.games}/${f.final}/${f.deciding ? 1 : 0}`).join(' ');
const stands = (m) => [still(m), m.won, m.filled, spans(m), m.rev, m.from ?? '-', isOver(m) ? winnerOf(m) ?? 'ended' : 'on', m.second ? 2 : 1, resultOf(m) ? resultOf(m).words : ''].join(';');
export function goldenRules({ matches = 45, seed = 3 } = {}) {
  const out = [];
  for (let i = 0; i < matches; i++) {
    const rnd = random(seed * 1000 + i);
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const format = (few) => ({ ...pick(few ? LONG : LONG.slice(0, 5)), final: pick(['set', 'tiebreak']), deciding: rnd() < 0.5, timed: rnd() < 0.5 });
    const setup = { kind: i % 3 ? 'singles' : 'doubles', players: i % 3 ? [['Morag', ''], ['Sam', '']] : [['Morag', 'Ewan'], ['Priya', 'Sam']], server: i % 2, format: format(true) };
    const at = Date.UTC(2026, 11, 31, 9, 0, 0) + i * 3600000;
    let m = startMatch(setup, at);
    const began = m.setup;
    const steps = [];
    const lean = 0.5 + (rnd() - 0.5) * 0.2;
    const step = (what, ...with_) => steps.push([what, ...with_, stands(m)]);
    for (let n = 0; n < 60; n++) {
      const r = rnd();
      if (isOver(m) ? r < 0.85 : r < 0.3) {
        const to = isOver(m) && !stateOf(m).over && rnd() < 0.5 ? m.setup.format : format(rnd() < 0.1);
        const why = whyNot(m, to);
        const best = longer(m);
        const offered = [best ? [best.sets, best.games, best.final].join('/') : '', rulesLine(m, to).words, String(rulesLine(m, to).can)];
        const late = pick([5000, 5000, 3 * 86400000]);
        const next = playUnder(m, to, { server: i % 4 > 0 }, m.at + late);
        m = next.match;
        step('rules', to, late, why || '', ...said(next.call), offered);
      } else if (isOver(m)) break;
      else if (r < 0.36) { m = takeBack(m, m.at + 1000).match; step('undo'); }
      else if (r < 0.42) { m = fault(m, {}, m.at + 1000).match; step('fault'); }
      else if (r < 0.46) { const side = pick([null, 0, 1]); m = endMatch(m, m.at + 1000, side).match; step('end', side); }
      else if (r < 0.56) {
        const s = stateOf(m);
        const games = rnd() < 0.3 ? s.games.slice() : s.games.map((x) => Math.max(0, x + Math.floor(rnd() * 4) - 1));
        const points = rnd() < 0.5 ? null : [Math.floor(rnd() * 4), Math.floor(rnd() * 4)];
        m = setScore(m, games, points, m.at + 5000);
        step('put', games, points);
      } else {
        let list = '';
        for (let k = 0, most = 1 + Math.floor(rnd() * 22); k < most && !isOver(m); k++) { const side = rnd() < lean ? 0 : 1; list += side; m = give(m, side, {}, m.at + 30000).match; }
        step('points', list);
      }
    }
    out.push({ id: m.id, at, setup: began, server: i % 4 > 0, steps });
  }
  return out;
}

/* The coin (src/core/coin.js), for the Watch's to be held to: letters, and where it is through three tosses. */
export function goldenCoin() {
  const letters = [[['Morag', ''], ['Sam', '']], [['Morag Duff', ''], ['Sam', '']], [['Mo', ''], ['Ma', '']], [['Priya', 'Lewis'], ['Callum', 'Rhona']], [['Priya', 'Lewis'], ['Paul', 'Lea']], [['Ana', ''], ['', '']],
    [['', ''], ['Bo', 'Jo']], [['élan', ''], ['小', '']], [['Ana Shaw', ''], ['A', '']], [['Sam', ''], ['Sally', '']], [['', ''], ['', '']], [['Mary Jo Bell', ''], ['Bo', '']]]
    .map((players) => { const kind = players.some((p) => p[1]) ? 'doubles' : 'singles'; return { players, doubles: kind === 'doubles', letters: lettersOf({ kind, players }) }; });
  const near = (n) => Math.round(n * 1e6) / 1e6 + 0;
  const flight = [];
  for (const [from, to] of [[0, 0], [0, 1], [1, 0]]) {
    for (let t = 0; t <= END + 0.05; t += 0.0437) {
      const o = flick(t, from, to);
      const p = pose(o.turned, o.lean, from);
      flight.push({ t: near(t), from, to, at: [o.up, o.dip, o.hop, o.turned, o.lean, o.speed, o.air, o.hit, o.glint, o.squash].map(near), pose: [...p.u, ...p.v, ...p.n].map(near) });
    }
  }
  return `{"letters":[\n${letters.map((x) => JSON.stringify(x)).join(',\n')}\n],"flight":[\n${flight.map((x) => JSON.stringify(x)).join(',\n')}\n]}\n`;
}

export const text = (list) => `[\n${list.map((m) => JSON.stringify(m)).join(',\n')}\n]\n`;

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
  const file = arg('--out') || new URL('../test/golden.json', import.meta.url).pathname;
  const list = golden({ matches: Number(arg('--matches')) || 40, seed: Number(arg('--seed')) || 11 });
  writeFileSync(file, text(list));
  if (!arg('--out')) writeFileSync(new URL('../test/coin.json', import.meta.url).pathname, goldenCoin());
  writeFileSync(arg('--out') ? `${file}.rules` : new URL('../test/rules.json', import.meta.url).pathname, text(goldenRules({ matches: Number(arg('--matches')) || undefined, seed: Number(arg('--seed')) || undefined })));
  console.log(`${list.length} matches, ${list.reduce((n, m) => n + m.steps.length, 0)} points: ${file}`);
}
