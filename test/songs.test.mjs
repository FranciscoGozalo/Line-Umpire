// A reel's songs (src/core/songs.js): what is asked of ElevenLabs, what its refusals mean, a fault in what it sends back, and what a
// new reel starts with.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OWN, SONGS, silenceIn, songRequest, songStyle, songToStart, songTrouble } from '../src/core/songs.js';

test('six styles, each asked for as an instrumental of the reel’s own length', () => {
  assert.equal(new Set(SONGS.map((s) => s.id)).size, 6);
  for (const s of SONGS) {
    const { url, body } = songRequest(s.id, 47.36);
    assert.equal(url, 'https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128');
    assert.deepEqual([body.music_length_ms, body.force_instrumental, body.model_id], [47360, true, 'music_v2_5']);
    for (const must of [s.sound, 'no vocals', 'from the very first beat', 'resolved final chord exactly at the end', 'no fade-out']) assert.ok(body.prompt.includes(must), must);
    assert.ok(s.line.length <= 30, s.line);
  }
  assert.equal(songStyle('own'), OWN);
  assert.equal(songStyle('gone'), null);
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
  const kept = [{ id: '9', style: 'clay' }, { id: '7', style: 'park' }];
  assert.equal(songToStart(undefined), 'own');
  assert.equal(songToStart(true), 'own', 'as it was kept when there was one track');
  assert.equal(songToStart(false), 'none');
  assert.equal(songToStart('none', null, kept), 'none');
  assert.equal(songToStart('clay', { id: '1' }, kept), 'clay', 'composed for this match');
  assert.equal(songToStart('clay', null, kept), 'song:9', 'kept from another');
  assert.equal(songToStart('hard', null, kept), 'own');
  assert.equal(songToStart('song:7', null, kept), 'song:7');
  assert.equal(songToStart('song:8', null, kept), 'own', 'deleted since');
});
