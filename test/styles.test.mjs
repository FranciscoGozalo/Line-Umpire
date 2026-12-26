// The narrator's styles (src/core/styles.js): each has something true to say on every page of every match, and none is asked for
// in a way that makes the voice a whisper.
import test from 'node:test';
import assert from 'node:assert/strict';
import { playedOut } from '../src/core/sample.js';
import { endMatch } from '../src/core/match.js';
import { TONES, checked, deliveryOf, plotOf } from '../src/core/story.js';
import { STYLES, styleOf } from '../src/core/styles.js';
import { ownLines } from '../src/core/lines.js';
import { TOLD } from '../src/core/tellings.js';
import { askFor, requestFor } from '../src/core/brief.js';
import { allSlots, slotsOf, SECTIONS } from '../src/core/reel.js';

const FOUR = [['Priya', 'Lewis'], ['Callum', 'Rhona']];
const kinds = [];
for (let seed = 1; seed <= 260; seed++) {
  const players = [FOUR, [['Priya'], ['Callum']], [['Priya'], []], [[], []]][seed % 4];
  const one = (n, day, edge) => playedOut({ at: `2026-12-${day}T10:30:00.000Z`, players, seed: n, edge, final: seed % 3 ? 'tiebreak' : 'set', order: '00', faults: seed % 5 > 0, body: seed % 2 ? { kcal: 486, heart: 139, peak: 172, metres: 3420 } : null });
  let m = one(seed, 20, (seed % 7) * 0.012);
  if (seed % 9 === 0) { const n = 20 + (seed % 60); m = endMatch({ ...m, won: m.won.slice(0, n), when: m.when.slice(0, n), faults: (m.faults || []).slice(0, n) }, Date.parse(m.id) + m.when[n - 1] * 1000).match; }
  const plot = plotOf(m, { said: [true, true], matches: seed % 3 ? [] : [one(seed + 900, 13, -0.06), one(seed + 901, 14, -0.06)] });
  kinds.push({ seed, m, plot, slots: allSlots(m, plot) });
}

test('six ways to be told, each with its own name and a delivery for every tone', () => {
  assert.equal(new Set(STYLES.map((s) => s.title)).size, 6);
  assert.deepEqual(Object.keys(TOLD), STYLES.slice(1).map((s) => s.id));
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

test('every style has three tellings of any match, each true, and the first is as it was', () => {
  for (const { seed, plot, slots } of kinds) for (const { id } of STYLES) {
    const seen = new Set();
    for (let turn = 0; turn < 3; turn++) {
      const lines = ownLines(plot, slots, turn, id);
      assert.deepEqual(lines.map((l) => l.slot), slots);
      assert.deepEqual(checked({ lines }, plot, slots).problems, [], `${id} ${seed}: ${lines.map((l) => l.line).join(' / ')}`);
      seen.add(lines.map((l) => l.line).join('|'));
    }
    assert.equal(seen.size, 3, `${id}: Write Another says the same for ${seed}`);
  }
  assert.deepEqual(ownLines(kinds[0].plot, kinds[0].slots), ownLines(kinds[0].plot, kinds[0].slots, 0, 'trailer'));
});

/* A line that never passes the check would be left out without anyone knowing: each is heard on some match. */
test('none of the lines written is one that can never be said', () => {
  const all = slotsOf(SECTIONS.map((x) => x.id));
  for (const { id } of STYLES.slice(1)) {
    const heard = new Set();
    for (const { plot, slots } of kinds) for (let turn = 0; turn < 7; turn++) ownLines(plot, slots, turn, id).forEach((l) => heard.add(`${l.slot}: ${l.line.replace(/\{\w+\}|\b(Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|Eleven|Twelve|Thirteen|Fourteen|Fifteen|Sixteen|Seventeen|Eighteen|Nineteen|Twenty|Thirty|Forty|Fifty|Sixty|Seventy|Eighty|Ninety|One)\b.*/g, '…')}`));
    const source = TOLD[id];
    assert.deepEqual(Object.keys(source).sort(), [...all].sort(), id);
    const written = new Set();
    for (const { plot, slots } of kinds) {
      const facts = new Map(plot.facts.map((f) => [f.id, f]));
      const k = { plot, over: plot.over, gap: plot.gap, changes: plot.changes, W: () => 'Ten', w: () => 'ten', sides: plot.doubles ? 'Two pairs' : 'Two players', has: (x) => facts.has(x), n: (x) => (facts.get(x) || { numbers: [] }).numbers, arc: (...x) => x.includes(plot.arc), A: '{A}', B: '{B}', b: '{B}' };
      for (const slot of slots) source[slot](k).filter((x) => x && x.line).forEach((x) => { if (!/\{|\b(Two|Ten)\b/.test(x.line)) written.add(`${slot}: ${x.line}`); });
    }
    const never = [...written].filter((x) => !heard.has(x) && ![...heard].some((h) => h.endsWith('…') && x.startsWith(h.slice(0, -1))));
    assert.deepEqual(never, [], id);
  }
});

test('Claude is told which style, and nothing else about it changes', () => {
  const { plot, slots } = kinds[0];
  const systems = STYLES.map((s) => requestFor([{ role: 'user', content: askFor(plot, slots, { style: s.id }) }], slots, 'k', s.id).body);
  assert.equal(new Set(systems.map((b) => b.system)).size, 6);
  systems.forEach((b, i) => {
    assert.ok(b.system.includes(STYLES[i].title) && b.messages[0].content.includes(STYLES[i].title));
    for (const rule of ['It has to be true', 'Be generous to whoever lost', 'never he or she']) assert.ok(b.system.includes(rule), rule);
  });
});
