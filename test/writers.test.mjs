// Who writes a reel's story (src/core/writers.js), and Apple's model asked for it (src/core/brief.js writeWithApple).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SLOTS, TELL, good, plot } from './support/story.mjs';
import { writeWithApple } from '../src/core/brief.js';
import { NAMES, saidOf, stepped } from '../src/core/stream.js';
import { askedOf, writersOf } from '../src/core/writers.js';

const who = (state, key, asked) => writersOf({ apple: { state }, key, asked }).writer;
const JSONOF = (lines) => JSON.stringify({ story: 'One point decided it.', title: 'One Point Left', plan: SLOTS.map((slot) => ({ slot, adds: 'More.' })), lines });

test('Apple’s comes first where it can be had, then Claude with a key, then Umpire’s own; and who was chosen, as long as they can', () => {
  assert.deepEqual([who('ready', null), who('ready', 'k'), who('none', 'k'), who('none', null), who('limit', 'k'), who('wait', null)], ['apple', 'apple', 'claude', 'own', 'claude', 'own']);
  assert.deepEqual([who('ready', 'k', 'claude'), who('ready', 'k', 'own'), who('none', 'k', 'apple'), who('ready', null, 'claude')], ['claude', 'own', 'claude', 'apple']);
  // what was kept before there was a choice of who
  assert.deepEqual([askedOf({ claude: false }), askedOf({ claude: true }), askedOf({}), askedOf(), askedOf({ claude: false, writer: 'apple' })], ['own', null, null, null, 'apple']);
});

test('an iPhone that can’t have Apple’s model isn’t shown it, and one whose use is up is told so', () => {
  assert.deepEqual(writersOf({ apple: { state: 'none' } }).writers.map((w) => w.id), ['claude', 'own']);
  assert.deepEqual(writersOf({}).writers.map((w) => w.id), ['claude', 'own']);
  const { writers } = writersOf({ apple: { state: 'limit' }, key: 'k' });
  assert.deepEqual(writers.map((w) => [w.id, w.set]), [['apple', false], ['claude', true], ['own', true]]);
  assert.equal(writers[0].detail, 'Daily limit reached');
});

test('Apple’s model is given what Claude is, no name among it, and its story is checked the same', async () => {
  const bad = good(); bad[3] = { ...bad[3], line: 'Ninety-seven minutes of tennis.' };
  const asked = [];
  let steps = [];
  const answers = [JSONOF(bad), JSONOF(good())];
  const got = await writeWithApple(plot, TELL, {
    onStep: (s) => { steps = stepped(steps, s); },
    ask: async ({ onText, ...what }) => { asked.push(what); const text = answers.shift(); for (let i = 20; i < text.length; i += 199) onText(text.slice(0, i)); return { text }; },
  });
  assert.equal(got.state, 'ready');
  assert.equal(got.lines.length, SLOTS.length);
  assert.equal(asked.length, 2, 'sent back with what was wrong with it');
  assert.match(asked[1].content, /can’t be used yet/);
  for (const { rules, content, slots, tones } of asked) {
    assert.deepEqual(slots, TELL.slots);
    assert.ok(tones.length > 2);
    for (const name of ['Priya', 'Lewis', 'Callum', 'Rhona']) assert.ok(!`${rules}${content}`.includes(name), name);
  }
  const said = steps.map((s) => saidOf(s, true, NAMES.apple));
  assert.equal(said[0], 'Heard from Apple Intelligence');
  assert.ok(!said.some((x) => x.includes('Claude')), said.join(' | '));
  // about 32,000 tokens is all it takes: a story asked for a third time, everything in it, is a small part of that
  assert.ok((asked[1].rules.length + asked[1].content.length) / 3 < 8000);
});

test('what stops Apple’s model is told as it is', async () => {
  for (const state of ['limit', 'offline', 'busy', 'refused', 'failed']) assert.equal((await writeWithApple(plot, TELL, { ask: async () => ({ state }) })).state, state);
  assert.equal((await writeWithApple(plot, TELL, { ask: async () => ({ text: 'I can’t help with that.' }) })).state, 'unusable');
});

test('the shape Apple’s model answers in has every part Claude’s has', () => {
  const swift = readFileSync(new URL('../modules/umpire/ios/Teller.swift', import.meta.url), 'utf8');
  for (const part of ['story', 'title', 'plan', 'lines', 'slot', 'adds', 'line', 'tone']) assert.ok(swift.includes(`("${part}"`), part);
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
  // Apple's leave for its server model goes with the switch for it: a build with one alone would crash, or never ask it
  assert.equal(!!app.ios.entitlements['com.apple.developer.private-cloud-compute'], !!app.ios.infoPlist.UmpireServerModel);
});
