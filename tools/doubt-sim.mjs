/* If in doubt, it's in, on the simulator: how many good balls are called out (a serve, Fault), and how many outs go
   uncalled, at each strength of the doubt's growth with the ball's speed (calls.js SPEED_DOUBT, the umpire's
   params.speedDoubt; 0 is the spot's doubt alone, as before 30 November 2026). The tables in docs/calls.md, "The doubt
   grows with the ball's speed", were made with it.

     node tools/doubt-sim.mjs                      1,200 points a run, strengths 0 to 0.5
     node tools/doubt-sim.mjs --points 100 --strengths 0,0.25 --only serves      (or rallies)

   Each run plays the same points at every strength (the simulator's play doesn't depend on the umpire), through the
   real umpire (test/helpers/live.mjs runLive), and counts only the bounces the umpire judged: a serve's, against its
   box; a rally ball's, against its half (near: the phone's). Serves: the front camera at 120 frames a second, 2.6 m
   up and 5 m back, as in docs/calls.md, "Serves". Rallies: that, and the back camera at 240 frames a second, 2 m up
   and 6 m back. */
import { runLive } from '../test/helpers/live.mjs';

const args = process.argv.slice(2);
const opt = (name, d) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : d; };
const POINTS = Number(opt('points', 1200));
const STRENGTHS = String(opt('strengths', '0,0.2,0.25,0.3,0.35,0.4,0.5')).split(',').map(Number);
const ONLY = opt('only', null);

const FRONT = { lens: 'front', res: '1080', fps: 120, height: 2.6, back: 5, offsetX: 0.3, closeProb: 0.4, lines: 'singles', refine: true, refinePx: 0.3 };
const BACK = { ...FRONT, lens: '1', fps: 240, height: 2.0, back: 6, offsetX: -1 };

export const SERVE_RUNS = [
  ['In a match', { ...FRONT, match: true, play: { serverX: [0.2, 1.5] } }, 41],
  ['No match, singles', { ...FRONT, play: { serverX: [0.2, 1.5] } }, 41],
  ['No match, doubles', { ...FRONT, lines: 'doubles', play: { serverX: [1, 3] } }, 8],
  ['No match, balls sent to the server', { ...FRONT, play: { serverX: [0.2, 1.5], preServe: 2, retoss: true, feed: true } }, 19],
];
export const RALLY_RUNS = [
  ['Front camera, singles', { ...FRONT, match: true }, 31],
  ['Front camera, doubles', { ...FRONT, lines: 'doubles', match: true }, 32],
  ['Back camera, singles', { ...BACK, match: true }, 33],
  ['Back camera, doubles', { ...BACK, lines: 'doubles', match: true }, 34],
];

// What a set of judged bounces came to: good balls called out, outs missed by how far out, and too close to call.
export function tally(rows) {
  const called = ({ c }) => c.out && -c.margin > c.doubt;
  const good = rows.filter(({ b }) => !b.out);
  const outs = rows.filter(({ b }) => b.out);
  const by = (lo, hi) => outs.filter(({ b }) => -b.margin >= lo && -b.margin < hi);
  return {
    judged: rows.length,
    good: good.length,
    goodCalled: good.filter(called).length,
    outs: outs.length,
    out10: by(0.1, Infinity).length,
    missed10: by(0.1, Infinity).filter((r) => !called(r)).length,
    out3: by(0.03, 0.1).length,
    missed3: by(0.03, 0.1).filter((r) => !called(r)).length,
    close: rows.filter(({ c }) => c.out && !called({ c })).length,
  };
}

export function serveRun(cfg, seed, strength, points = POINTS) {
  const r = runLive(cfg, points, seed, { speedDoubt: strength });
  return { ...tally(r.serveRows), wrongBox: r.wrongBox, bounces: r.serveBounces };
}

export function rallyRun(cfg, seed, strength, points = POINTS) {
  const r = runLive(cfg, points, seed, { speedDoubt: strength });
  const rally = r.rows.filter(({ c, b }) => !c.serve && b.kind === 'shot');
  return { near: tally(rally.filter(({ b }) => b.y < 0)), far: tally(rally.filter(({ b }) => b.y > 0)) };
}

const line = (name, t) => `| ${name} | ${t.goodCalled} of ${t.good} | ${t.missed10} of ${t.out10} | ${t.missed3} of ${t.out3} | ${t.close} |`;

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(`${POINTS} points a run; strengths ${STRENGTHS.join(', ')}`);
  const head = '| | Good balls called out (serves: Fault) | Outs by 10 cm or more missed | Outs by 3 to 10 cm missed | Too close to call |\n| --- | --- | --- | --- | --- |';
  for (const k of STRENGTHS) {
    if (ONLY !== 'rallies') {
      console.log(`\nStrength ${k}: serves`);
      console.log(head);
      for (const [name, cfg, seed] of SERVE_RUNS) {
        const t = serveRun(cfg, seed, k);
        console.log(`${line(name, t)}${t.wrongBox ? ` (box wrong ${t.wrongBox})` : ''}`);
      }
    }
    if (ONLY !== 'serves') {
      console.log(`\nStrength ${k}: rallies`);
      console.log(head);
      for (const [name, cfg, seed] of RALLY_RUNS) {
        const t = rallyRun(cfg, seed, k);
        console.log(line(`${name}, near half`, t.near));
        console.log(line(`${name}, far half`, t.far));
      }
    }
  }
}
