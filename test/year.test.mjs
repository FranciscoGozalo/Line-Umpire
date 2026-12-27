/* Your Year (src/core/year.js): what its picture and its reel say, worked out from a year of matches. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { yearOf } from '../src/core/history.js';
import { winnerOf } from '../src/core/match.js';
import { MUSIC } from '../src/core/reel.js';
import { yearOfMatches } from '../src/core/sample.js';
import { statsFor } from '../src/core/players.js';
import { yearInWords, yearNamed, yearPicture, yearReel } from '../src/core/year.js';

const all = yearOfMatches();
const its = all.filter((m) => m.id.startsWith('2026'));

test('a year counts its own matches and nobody else’s', () => {
  const y = yearOf(all, 2026);
  assert.equal(y.matches, its.length);
  assert.equal(y.won, its.filter((m) => winnerOf(m) === 0).length);
  assert.equal(y.months.reduce((n, x) => n + x, 0), its.length);
  assert.equal(y.points, its.reduce((n, m) => n + statsFor(m).played, 0));
  assert.equal(y.rival.name, 'Sam');
  assert.equal(yearOf(all, 2025).matches, 2);
  assert.equal(yearOf(all, 2024), null);
});
test('its picture says the figures, and never what Apple Watch measured', () => {
  const p = yearPicture(yearNamed(all, 2026, false));
  assert.equal(p.who, 'Morag’s Year');
  assert.equal(p.tops[0].value, String(its.length));
  assert.equal(p.figures.length, 3);
  assert.match(yearInWords(p), /^Morag’s Year, 2026\. Matches 20, Won \d+, On court /);
  const said = JSON.stringify([p, yearReel(yearNamed(all, 2026, false))]);
  assert.doesNotMatch(said, /bpm|kcal|heart|calorie|undefined|null|NaN/i);
});
test('with initials, no name is left anywhere in it', () => {
  const y = yearNamed(all, 2026, true);
  const said = JSON.stringify([yearPicture(y), yearReel(y)]);
  assert.doesNotMatch(said, /Morag|Sam|Fiona|Priya/);
  assert.match(said, /M’s Year/);
});
test('its reel is one of the music’s lengths, its pages one after another, and as long whatever is missing', () => {
  for (const [matches, year] of [[all, 2026], [all, 2025], [its.slice(0, 2).map((m) => ({ ...m, setup: { ...m.setup, players: [['', ''], ['', '']] } })), 2026]]) {
    const r = yearReel(yearNamed(matches, year, false));
    assert.ok(MUSIC.includes(r.music));
    assert.equal(r.ms, r.music * 1000);
    let at = 400;
    for (const s of r.scenes) { assert.ok(Math.abs(s.at - at) <= 2, `${s.id} at ${s.at}, not ${at}`); at = s.at + s.ms; assert.ok(s.ms > 3000); }
    assert.ok(Math.abs(at - r.end) <= 3);
    assert.equal(r.scenes[0].id, 'open');
  }
});
