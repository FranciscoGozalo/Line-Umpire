// The narrator's styles (src/core/styles.js): each tells any match truly and in its own way, and none is asked for in a way that
// makes the voice a whisper.
import test from 'node:test';
import assert from 'node:assert/strict';
import { playedOut } from '../src/core/sample.js';
import { endMatch } from '../src/core/match.js';
import { TONES, checked, deliveryOf, plotOf } from '../src/core/story.js';
import { STYLES, styleOf } from '../src/core/styles.js';
import { ownTelling } from '../src/core/telling.js';
import { askFor, requestFor, tellable } from '../src/core/brief.js';
import { SECTIONS } from '../src/core/reel.js';

const ALL = SECTIONS.map((x) => x.id);

const FOUR = [['Priya', 'Lewis'], ['Callum', 'Rhona']];
const kinds = [];
for (let seed = 1; seed <= 260; seed++) {
  const players = [FOUR, [['Priya'], ['Callum']], [['Priya'], []], [[], []]][seed % 4];
  const one = (n, day, edge) => playedOut({ at: `2026-12-${day}T10:30:00.000Z`, players, seed: n, edge, final: seed % 3 ? 'tiebreak' : 'set', order: '00', faults: seed % 5 > 0, body: seed % 2 ? { kcal: 486, heart: 139, peak: 172, metres: 3420 } : null });
  let m = one(seed, 20, (seed % 7) * 0.012);
  if (seed % 9 === 0) { const n = 20 + (seed % 60); m = endMatch({ ...m, won: m.won.slice(0, n), when: m.when.slice(0, n), faults: (m.faults || []).slice(0, n) }, Date.parse(m.id) + m.when[n - 1] * 1000).match; }
  const plot = plotOf(m, { said: [true, true], matches: seed % 3 ? [] : [one(seed + 900, 13, -0.06), one(seed + 901, 14, -0.06)] });
  kinds.push({ seed, m, plot, tell: tellable(m, plot, ALL) });
}

test('six ways to be told, each with its own name and a delivery for every tone', () => {
  assert.equal(new Set(STYLES.map((s) => s.title)).size, 6);
  for (const s of STYLES) {
    assert.deepEqual(Object.keys(s.how), TONES, s.id);
    assert.ok(s.line.split(' ').length <= 9 && s.ways.length >= 5, s.id);
  }
  assert.equal(styleOf('gone').id, 'trailer', 'one no longer there is the usual one');
});

test('no delivery asks for a whisper', () => {
  for (const s of STYLES) for (const [tone, how] of Object.entries(s.how)) {
    assert.match(how, /^\[[a-z]+\]( \[[a-z]+\])*$/, `${s.id} ${tone}: each direction in brackets of its own`);
    assert.doesNotMatch(how, /whisper|hush|\blow\b|soft|quiet|close|breath|cinematic|intimate|gentle|murmur|sleep/, `${s.id} ${tone}`);
  }
  assert.equal(deliveryOf({ tone: 'still', line: 'Wait for it.' }, kinds[0].plot, 'wild'), '[calm] [unhurried] Wait for it.');
});

test('every style tells any match truly, in words of its own', () => {
  for (const { seed, m, plot, tell } of kinds) {
    const tellings = STYLES.map(({ id }) => {
      for (const turn of [0, 1]) {
        const { lines, title } = ownTelling(m, plot, ALL, { turn, style: id });
        assert.deepEqual(lines.map((l) => l.slot), tell.slots);
        assert.deepEqual(checked({ lines }, plot, tell.slots, tell.known).problems, [], `${id} ${seed}: ${lines.map((l) => l.line).join(' / ')}`);
        assert.equal(title, plot.title);
      }
      return ownTelling(m, plot, ALL, { style: id }).lines;
    });
    // it opens and closes in its own way, and what happened in between is the same whoever tells it
    for (const slot of ['after', ...(plot.lost >= 2 ? [] : ['meet']), ...(plot.turn ? ['turn'] : [])]) assert.equal(new Set(tellings.map((l) => l.find((x) => x.slot === slot).line)).size, 6, `${seed} ${slot}`);
    assert.equal(new Set(tellings.map((l) => l.find((x) => x.slot === 'numbers').line)).size, 1);
  }
});

test('Claude is told which style, and nothing else about it changes', () => {
  const { plot, tell } = kinds[0];
  const systems = STYLES.map((s) => requestFor(askFor(plot, tell, { style: s.id }), tell.slots, 'k', s.id).body);
  assert.equal(new Set(systems.map((b) => b.system)).size, 6);
  systems.forEach((b, i) => {
    assert.ok(b.system.includes(STYLES[i].title) && b.messages[0].content.includes(STYLES[i].title));
    for (const rule of ['It has to be true', 'Be generous to whoever lost', 'never he or she']) assert.ok(b.system.includes(rule), rule);
  });
});
