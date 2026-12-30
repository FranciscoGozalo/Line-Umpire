// A reel's songs (src/core/songs.js): what is asked of ElevenLabs, what its refusals mean, a fault in what it sends back, and what a
// new reel starts with.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MODERN, OWN, SONGS, SONG_WAYS, mp3Length, silenceIn, songRequest, songRetry, songStyle, songToStart, songTrouble } from '../src/core/songs.js';

test('six styles, each asked for as an instrumental of the reel’s own length', () => {
  assert.equal(new Set(SONGS.map((s) => s.id)).size, 6);
  for (const s of SONGS) {
    // with nothing known of the reel it is for, the style alone; in the model's own format first, then as songs were always asked for
    const { url, body } = songRequest(s.id, 47.36);
    assert.equal(url, 'https://api.elevenlabs.io/v1/music');
    assert.deepEqual([body.music_length_ms, body.force_instrumental, body.model_id], [47360, true, 'music_v2_5']);
    for (const must of [s.sound, 'no vocals', 'from the very first beat', 'resolved final chord exactly at the end', 'no fade-out']) assert.ok(body.prompt.includes(must), must);
    assert.ok(s.line.length <= 30, s.line);
    for (const way of [1, 2]) {
      const later = songRequest(s.id, 47.36, null, way);
      assert.equal(later.url, 'https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128');
      assert.deepEqual(later.body, body);
    }
  }
  assert.equal(SONG_WAYS, 3);
  assert.equal(songStyle('own'), OWN);
  assert.equal(songStyle('gone'), null);
});

test('every style is a genre of now, with its tempo and its key, and none is asked for as an orchestra or a band', () => {
  assert.equal(new Set(SONGS.map((s) => s.title)).size, 6);
  assert.equal(new Set(SONGS.map((s) => s.sound.match(/(\d+) BPM/)[1])).size, 6, 'six tempos');
  for (const s of SONGS) {
    assert.match(s.sound, /^(Modern|Contemporary) [^,]+, \d{3} BPM/, s.id);
    assert.match(s.sound, /\b[A-G] (minor|major)\b/, s.id);
    // what plays in it is electronic: the old ones were strings, Spanish guitar, seventies funk
    assert.ok(!/string|orchestr|guitar|brass stabs|upright|seventies|cinematic|horn|live band/i.test(s.sound), s.sound);
    assert.ok(songRequest(s.id, 30).body.prompt.endsWith(MODERN));
  }
  // a song kept in one of the styles there were is still called by its name, and none of them is offered
  for (const id of ['grass', 'clay', 'hard', 'carpet', 'park', 'show']) {
    assert.ok(songStyle(id).title);
    assert.ok(!SONGS.some((s) => s.id === id));
    assert.equal(songToStart(id, null, []), 'own');
  }
});

test('a refusal says what to do about it', () => {
  const said = (status, what) => songTrouble(status, JSON.stringify({ detail: what }));
  assert.equal(said(401, { status: 'invalid_api_key', message: 'Invalid API key' }), 'refused');
  assert.equal(said(401, { status: 'missing_permissions', message: 'The API key you used is missing the permission music_generation' }), 'closed');
  assert.equal(said(401, { status: 'quota_exceeded', message: 'You have 3 credits remaining' }), 'spent');
  assert.equal(said(402, { message: 'Payment required' }), 'spent');
  assert.equal(said(402, { status: 'paid_plan_required', message: 'Upgrade your plan' }), 'plan');
  assert.equal(said(403, { status: 'limited_access', message: 'The music API is only available to paid users' }), 'plan');
  assert.equal(songTrouble(429), 'busy_there');
  assert.equal(songTrouble(500), 'failed');
  assert.equal(said(422, { status: 'bad_prompt' }), 'failed');
});

test('a silence in a song is found, but for a rest and its own end', () => {
  const loud = Array(60).fill(0.2);
  const with_ = (from, n) => loud.map((v, i) => (i >= from && i < from + n ? 0.001 : v));
  assert.equal(silenceIn(loud), null);
  assert.equal(silenceIn(with_(20, 2)), null, 'a second is a rest');
  assert.equal(silenceIn(with_(20, 3)), 10);
  assert.equal(silenceIn(with_(0, 5)), 0, 'at its start');
  assert.equal(silenceIn(with_(56, 4)), null, 'dying away at its end');
  assert.equal(silenceIn(with_(50, 10)), 25);
});

test('a new reel starts with music that is here, and never with a song to pay for', () => {
  const kept = [{ id: '9', style: 'garage' }, { id: '7', style: 'trap' }];
  assert.equal(songToStart(undefined), 'own');
  assert.equal(songToStart(true), 'own', 'as it was kept when there was one track');
  assert.equal(songToStart(false), 'none');
  assert.equal(songToStart('none', null, kept), 'none');
  assert.equal(songToStart('garage', { id: '1' }, kept), 'garage', 'composed for this match');
  assert.equal(songToStart('garage', null, kept), 'song:9', 'kept from another');
  assert.equal(songToStart('techhouse', null, kept), 'own');
  assert.equal(songToStart('song:7', null, kept), 'song:7');
  assert.equal(songToStart('song:8', null, kept), 'own', 'deleted since');
});

// Francisco, 27 December 2026: "The music prompts should use the text output to support the story"
test('asked another way only where ElevenLabs couldn’t take the first as it was written', () => {
  const said = (what) => JSON.stringify({ detail: what });
  assert.equal(songRetry(422, said({ status: 'invalid_prompt', message: 'The prompt could not be read.' })), true);
  assert.equal(songRetry(400, ''), true);
  // never one refused for the key, the credits or the plan, nor one the servers failed at
  assert.equal(songRetry(401, said({ status: 'invalid_api_key' })), false);
  assert.equal(songRetry(400, said({ status: 'quota_exceeded' })), false);
  assert.equal(songRetry(422, said({ status: 'limited_access', message: 'Upgrade your subscription' })), false);
  assert.equal(songRetry(429), false);
  assert.equal(songRetry(500), false);
  assert.equal(songRetry(200), false);
});

test('a song’s length is read from the song itself, whatever its bit rate', () => {
  // a frame's first four bytes: MPEG 1 layer III at so many kbit/s and 48 or 44.1 kHz, then nothing that matters
  const mp3 = (kbit, seconds, { tag = 0, hz = 48000 } = {}) => {
    const rates = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
    const body = new Uint8Array(Math.round((kbit * 1000 * seconds) / 8));
    body.set([0xff, 0xfb, (rates.indexOf(kbit) << 4) | (hz === 48000 ? 4 : 0), 0x64]);
    if (!tag) return body;
    const all = new Uint8Array(10 + tag + body.length);
    all.set([0x49, 0x44, 0x33, 4, 0, 0, (tag >> 21) & 127, (tag >> 14) & 127, (tag >> 7) & 127, tag & 127]);
    all.set(body, 10 + tag);
    return all;
  };
  assert.equal(Math.round(mp3Length(mp3(192, 40))), 40);
  assert.equal(Math.round(mp3Length(mp3(128, 40, { hz: 44100 }))), 40);
  assert.equal(Math.round(mp3Length(mp3(192, 30, { tag: 300 }))), 30);
  assert.equal(Math.round(mp3Length(mp3(320, 15))), 15);
  // what isn't one
  assert.equal(mp3Length(new Uint8Array(4000)), 0);
  assert.equal(mp3Length(null), 0);
  assert.equal(mp3Length(new TextEncoder().encode('{"detail":"no"}'.repeat(40))), 0);
});
