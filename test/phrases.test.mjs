/* Sentences made in The Tennis Broker voice (src/core/phrases.js): kept by their exact words, the voice found by its
   name, the key as pasted and as shown, and what is asked of ElevenLabs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BROKER_VOICE, keyFrom, keyShown, mp3Seconds, phraseClip, phraseFile, pickBrokerVoice, speechRequest, wordsHash } from '../src/core/phrases.js';

test('a sentence is kept under its exact words: a comma or a capital makes another file', () => {
  const a = phraseFile('Game, Francisco.');
  assert.match(a, /^game-francisco-[0-9a-f]{16}\.mp3$/);
  assert.equal(phraseFile('Game, Francisco.'), a, 'the same words, the same file');
  const others = ['Game Francisco.', 'game, Francisco.', 'Game, Francisco', 'Game, Francisca.'].map(phraseFile);
  assert.equal(new Set([a, ...others]).size, 5);
  assert.match(phraseClip('Advantage Sam.'), /^phrase_[0-9a-f]{16}$/);
  assert.match(phraseFile('Game, María José.'), /^game-mar[a-z-]*jos[a-z-]*-[0-9a-f]{16}\.mp3$/);
  assert.match(phraseFile('—'), /^phrase-[0-9a-f]{16}\.mp3$/);
  // no two of a match's sentences share a name in the player
  const many = [];
  for (const n of ['Ana', 'Ben', 'Cat', 'Dan', 'Francisco', 'Sam', 'Morag']) {
    for (const w of ['Game, %.', 'Advantage %.', '% to serve.', 'Game, set and match, %.', '% leads three games to two.']) many.push(w.replace('%', n));
  }
  assert.equal(new Set(many.map(wordsHash)).size, many.length);
});

test('a kept sentence’s length from its size: 128 kilobits a second', () => {
  assert.equal(mp3Seconds(16000), 1);
  assert.equal(mp3Seconds(24000), 1.5);
  assert.equal(mp3Seconds(0), 0);
});

test('The Tennis Broker is found among the account’s voices by its name', () => {
  const voices = [
    { voice_id: 'f', name: 'The Tennis Broker (female)' },
    { voice_id: 'r', name: 'Rachel' },
    { voice_id: 'm', name: 'The Tennis Broker' },
  ];
  assert.equal(pickBrokerVoice({ voices }), 'm');
  assert.equal(pickBrokerVoice({ voices: [{ voice_id: 'x', name: '  the tennis broker ' }] }), 'x');
  assert.equal(pickBrokerVoice({ voices: [voices[0], voices[1]] }), null, 'never another version of it');
  assert.equal(pickBrokerVoice({ voices: [{ voice_id: 'y', name: 'The Tennis Broker v2' }] }), 'y');
  assert.equal(pickBrokerVoice(null), null);
  assert.equal(pickBrokerVoice({ detail: 'invalid key' }), null);
  assert.equal(BROKER_VOICE, 'The Tennis Broker');
});

test('a key as pasted, and as shown', () => {
  const key = 'sk_3f9a0c2e8b7d4a1f9e6c5b4a3d2e1f0a9b8c7d6e5f4a3b2c';
  assert.equal(keyFrom(`  ${key}\n`), key);
  assert.equal(keyFrom(''), null);
  assert.equal(keyFrom('hello'), null);
  assert.equal(keyFrom('Copy this key: sk_3f9a0c2e8b7d4a1f9e6c'), null, 'words around it are not a key');
  assert.equal(keyShown(key), 'sk_…3b2c');
  assert.equal(keyShown(''), '…');
});

test('what ElevenLabs is asked for: the voice, model eleven_v4, an MP3 at 44.1 kHz and 128 kilobits', () => {
  const r = speechRequest('abc123', 'Game, Francisco.');
  assert.equal(r.url, 'https://api.elevenlabs.io/v1/text-to-speech/abc123?output_format=mp3_44100_128');
  assert.deepEqual(r.body, { text: 'Game, Francisco.', model_id: 'eleven_v4' });
});

test('the key is only ever sent to ElevenLabs, and never kept with a session’s notes', () => {
  const broker = readFileSync(new URL('../src/broker.js', import.meta.url), 'utf8');
  const hosts = [...broker.matchAll(/https?:\/\/([^/'"`]+)/g)].map((m) => m[1]);
  assert.ok(hosts.length > 0);
  assert.ok(hosts.every((h) => h === 'api.elevenlabs.io'), hosts.join(', '));
  for (const file of ['src/App.js', 'src/screens/Calling.js', 'src/store.js']) {
    const text = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    assert.ok(!/getSecret|elevenlabs'/.test(text), `${file} reads no secret`);
  }
});
