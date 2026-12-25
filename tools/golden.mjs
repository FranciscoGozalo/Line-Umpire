/* Whole matches, point by point, played by the iPhone's rules (src/core), for the Apple Watch's (targets/watch, in
   Swift) to be held to: after every point the scoreboard, the umpire's words and the recordings that say them.

     node tools/golden.mjs                       writes test/golden.json (test/golden.test.mjs keeps it current)
     node tools/golden.mjs --matches 400 --seed 7 --out <file>    more of them, to try the Swift on */
import { writeFileSync } from 'node:fs';
import { board } from '../src/core/score.js';
import { tossed, whoFor, words } from '../src/core/calls.js';
import { begin, fault, give, resultOf, sayAgain, sideNames, startMatch, stateOf, takeBack } from '../src/core/match.js';

const NAMES = [
  [['', ''], ['', '']], [['Ana', ''], ['Ben', '']], [['Morag', 'Ewan'], ['Priya', 'Sam']], [['', ''], ['Zoë', '']], [['Isla', 'Tom'], ['', '']],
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

const said = (call) => [words(call), call.map((l) => l.say.join('+')).join(' ')];
const shown = (m) => {
  const b = board(stateOf(m));
  return [b.points.join('/'), b.games ? b.games.join('-') : '', b.sets.map((x) => x.join('-')).join(' '), b.server, b.tiebreak || '', b.over ? b.winner : -1].join('|');
};

export function golden({ matches = 24, seed = 11 } = {}) {
  const out = [];
  for (let i = 0; i < matches; i++) {
    const rnd = random(seed * 1000 + i);
    const players = NAMES[i % NAMES.length];
    const setup = {
      kind: players[0][1] ? 'doubles' : 'singles',
      players,
      server: i % 2,
      format: { sets: i % 4 === 3 ? 1 : 3, final: i % 3 === 1 ? 'tiebreak' : 'set', deciding: i % 5 === 2 },
    };
    // whether each name is recorded, and how evenly the two sides are matched: close ones reach tie-breaks
    const recorded = [i % 6 !== 4, i % 7 !== 5];
    const ends = i % 8 !== 7;
    // serves that miss, tapped in three matches of four, and called out loud in some: chance of its own, so that the
    // matches are the same with them as without
    const net = random(seed * 1000 + 500 + i);
    const loud = i % 5 === 1;
    const p = 0.5 + (rnd() - 0.5) * (i % 3 === 0 ? 0.02 : 0.22);
    // a server's points are won more often than not, so sets go with serve and reach six all
    const hold = i % 2 ? 0.17 : 0;
    const at = Date.UTC(2026, 11, 24, 9, 0, 0) + i * 3600000;
    let m = startMatch(setup, at, { won: i % 2, serve: i % 3 !== 0 });
    const toss = [true, false].map((serve) => said(tossed(i % 2, serve, whoFor(sideNames(m.setup), recorded), i)));
    const steps = [];
    const start = said(begin(m, recorded).call);
    let n = 0;
    while (!stateOf(m).over && n < 900) {
      n++;
      const serving = board(stateOf(m)).server;
      const side = rnd() < p + (serving === 0 ? hold : -hold) ? 0 : 1;
      const missed = i % 4 === 2 || net() > 0.4 ? 0 : side !== serving && net() < 0.25 ? 2 : 1;
      const then = m.at + 30000;
      if (missed) m = fault(m, recorded, { ends, faults: loud }, then).match;
      const r = missed === 2 ? fault(m, recorded, { ends, faults: loud }, then) : give(m, side, recorded, { ends, faults: loud }, then);
      m = r.match;
      const step = [`${'f'.repeat(missed)}${side}`, shown(m), ...said(r.call)];
      // now and then: taken back, said again
      if (n % 9 === 0) step.push(...said(takeBack(m, recorded).call), ...said(sayAgain(m, recorded).call));
      steps.push(step);
    }
    out.push({ id: m.id, at, setup: m.setup, toss: m.toss, tossed: toss, recorded, ends, loud, start, steps, won: m.won, when: m.when, faults: m.faults, result: resultOf(m).words });
  }
  return out;
}

export const text = (list) => `[\n${list.map((m) => JSON.stringify(m)).join(',\n')}\n]\n`;

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
  const file = arg('--out') || new URL('../test/golden.json', import.meta.url).pathname;
  const list = golden({ matches: Number(arg('--matches')) || 24, seed: Number(arg('--seed')) || 11 });
  writeFileSync(file, text(list));
  console.log(`${list.length} matches, ${list.reduce((n, m) => n + m.steps.length, 0)} points: ${file}`);
}
