import test from 'node:test';
import assert from 'node:assert/strict';
import { factsIn, hoursOf, partOf, placeFrom, placeKey, readHours, sceneKey, sceneOf, untrue } from '../src/core/conditions.js';
import { askFor, askedPlainly, tellable } from '../src/core/brief.js';
import { inPages, reelOf, sectionsOf } from '../src/core/reel.js';
import { SKIES } from '../src/core/skies.js';
import { endMatch, give, playBegins, startMatch } from '../src/core/match.js';
import { pastMatches } from '../src/core/sample.js';
import { statsOf } from '../src/core/stats.js';
import { checked, plotOf } from '../src/core/story.js';
import { ownTelling } from '../src/core/telling.js';
import { STYLES } from '../src/core/styles.js';

const HOUR = 3600000;
const court = placeFrom({ name: 'Riverside Courts', line: 'Glasgow', lat: 55.87234, lon: -4.28765 });
const matches = pastMatches();
const at = (m, i) => Math.floor(Date.parse(m.id) / HOUR) * HOUR + i * HOUR;
const hours = (m, ...kinds) => readHours(kinds.map(([kind, c, kmh = 8, day = true], i) => ({ at: at(m, i), kind, c, kmh, day })));
const scene = (m, more) => sceneOf(m, statsOf(m).minutes, { time: '7:30pm', hour: 19, place: court, ...more });

test('a place is kept to about a kilometre, or is indoors, or is nothing', () => {
  assert.deepEqual(court, { name: 'Riverside Courts', line: 'Glasgow', lat: 55.87, lon: -4.29 });
  assert.deepEqual(placeFrom({ indoors: true, name: 'x' }), { indoors: true });
  for (const x of [null, {}, { name: 'x' }, { name: '', lat: 1, lon: 1 }, { name: 'x', lat: 91, lon: 0 }, { name: 'x', lat: 'a', lon: 0 }]) assert.equal(placeFrom(x), null);
  assert.notEqual(placeKey(court), placeKey({ indoors: true }));
});

test('the hours asked for hold the whole match, and what can’t be read is left out', () => {
  const m = matches[0];
  const { from, to } = hoursOf(m, statsOf(m).minutes);
  assert.ok(from <= Date.parse(m.id) && to > Date.parse(m.id) + statsOf(m).minutes * 60000 && (to - from) % HOUR === 0);
  assert.equal(readHours([{ at: 1, c: 2, kind: 'plague', kmh: 1 }]), null);
  assert.equal(readHours('x'), null);
  assert.deepEqual([4, 5, 11, 12, 16, 17, 23].map(partOf), [null, 'morning', 'morning', 'afternoon', 'afternoon', 'evening', 'evening']);
});

test('the weather is what it was as the match began, and what it had become by its end', () => {
  const m = matches[0];
  const s = scene(m, { hours: hours(m, ['partlyCloudy', 12.4, 14], ['rain', 10.6, 24], ['rain', 10, 24], ['rain', 10, 24]) });
  assert.equal(s.weather.temp, 12);
  assert.deepEqual(s.weather.later, { title: 'Rain', said: 'rain', temp: statsOf(m).minutes > 100 ? 10 : 11 });
  assert.ok(['sun', 'cloud', 'rain', 'wind'].every((x) => s.weather.is.includes(x)) && !s.weather.is.includes('cold'));
  const us = scene(m, { hours: hours(m, ['clear', 20, 16], ['clear', 20, 16], ['clear', 20, 16]), units: { f: true, mph: true } });
  assert.deepEqual([us.weather.temp, us.weather.wind, us.weather.unit, us.weather.later], [68, 10, 'mph', null]);
  // after dark there is no sun
  const dark = scene(m, { hours: hours(m, ['clear', 6, 5, false], ['clear', 6, 5, false], ['clear', 6, 5, false]) });
  assert.deepEqual([dark.weather.title, dark.weather.sky, dark.weather.is], ['Clear', 'moon', ['cold']]);
  // no weather indoors, for a place nobody gave, or for hours Apple didn't have
  for (const more of [{ place: { indoors: true }, hours: hours(m, ['rain', 5]) }, { place: null, hours: hours(m, ['rain', 5]) }, { hours: null }, { hours: [{ at: 0, c: 1, kind: 'rain', kmh: 1, day: true }] }]) assert.equal(scene(m, more).weather, null);
});

test('a match left and finished another day has the weather of the hour it began, and of the hour it ended', () => {
  const day = 24 * HOUR;
  const t = Date.UTC(2026, 11, 20, 18, 10);
  let m = startMatch(matches[0].setup, t);
  for (let i = 0; i < 40; i++) m = give(m, i % 3 ? 0 : 1, {}, m.at + 30000).match;
  for (let i = 0; i < 8; i++) m = give(m, 0, {}, m.at + (i ? 30000 : 3 * day)).match;
  m = endMatch(m, m.at).match;
  const { minutes } = statsOf(m);
  assert.ok(minutes < 60 && m.from === t + 3 * day);
  const asked = hoursOf(m, minutes);
  assert.deepEqual(asked, { from: Date.UTC(2026, 11, 20, 18), to: Date.UTC(2026, 11, 23, 19) });
  // rain that evening, and clear three days on
  const over = Array.from({ length: 74 }, (_, i) => ({ at: asked.from + i * HOUR, kind: i < 5 ? 'rain' : 'clear', c: i < 5 ? 4 : 9, kmh: 8, day: false }));
  const s = sceneOf(m, minutes, { time: '6:10pm', place: court, hours: readHours(over) });
  assert.deepEqual([s.weather.title, s.weather.temp, s.weather.later && s.weather.later.title, s.weather.later && s.weather.later.temp], ['Rain', 4, 'Clear', 9]);
  assert.equal(s.part, partOf(new Date(t).getHours()));
});

test('hours kept from the start of play, as an earlier build kept them, still have the weather of a match whose warm-up ran over the hour', () => {
  let m = playBegins(startMatch(matches[0].setup, Date.UTC(2026, 11, 20, 17, 50)), Date.UTC(2026, 11, 20, 18, 5));
  for (let i = 0; i < 40; i++) m = give(m, 0, {}, m.at + 30000).match;
  const { minutes } = statsOf(m);
  const kept = [18, 19, 20].map((h) => ({ at: Date.UTC(2026, 11, 20, h), kind: 'rain', c: 7, kmh: 8, day: false }));
  const s = sceneOf(m, minutes, { time: '5:50pm', place: court, hours: readHours(kept) });
  assert.deepEqual([s.weather.title, s.weather.temp], ['Rain', 7]);
});

test('nothing is said of the weather or the time of day but what is known', () => {
  const m = matches[0];
  const wet = scene(m, { hours: hours(m, ['rain', 5, 30], ['rain', 5, 30], ['rain', 5, 30]) });
  const inside = scene(m, { place: { indoors: true } });
  for (const line of ['Rain, and they played anyway.', 'A cold, wet evening.', 'Five degrees, and a wind.', 'The weather was no help.']) assert.equal(untrue(line, wet), null, line);
  assert.match(untrue('The sun was out.', wet).why, /it was rain, at 5 degrees/);
  assert.match(untrue('A morning in the rain.', wet).why, /the evening/);
  for (const line of ['It rained.', 'A windy one.', 'Whatever the weather.', 'Thirteen degrees.']) for (const s of [inside, null]) assert.ok(untrue(line, s), line);
  assert.ok(untrue('One evening.', null) && !untrue('One evening.', inside));
  // words that only look like it
  for (const line of ['They were still in it.', 'Morag served well.', 'It went on and on.', 'That one was theirs.']) assert.equal(untrue(line, null), null, line);
});

test('the story is asked for with the conditions, and is held to them', () => {
  const m = matches[0];
  const s = scene(m, { hours: hours(m, ['rain', 9, 22], ['rain', 9, 22], ['rain', 9, 22]) });
  const plot = plotOf(m, { matches, scene: s });
  const chosen = ['meet', 'sets', 'turn'];
  const tell = tellable(m, plot, chosen);
  const content = askFor(plot, tell);
  assert.match(content, /it was played outdoors, in rain, at 9 degrees/i);
  // the part of the day and never the clock, which an AI reads out ("At thirteen eighteen indoors…")
  assert.match(content, /it was played in the evening\n/i);
  assert.ok(!/7:30|began at/.test(content));
  assert.ok(tell.known.has(9) && tell.known.has(22));
  // the place's name is on this iPhone alone
  const whole = askedPlainly(content, tell.slots, 'trailer', plot.scene);
  assert.ok(!/Riverside|Glasgow|55\.87|4\.29/.test(whole));
  assert.match(whole, /Let them in/);
  const plain = plotOf(m, { matches, scene: scene(m, { place: { indoors: true } }) });
  assert.match(askedPlainly('x', tell.slots, 'trailer', plain.scene), /that it was indoors/);
  assert.match(askedPlainly('x', tell.slots, 'trailer', null), /no time of day/);
  const line = (slot, words) => ({ lines: [{ slot, line: words, tone: 'plain' }] });
  assert.ok(!checked(line('meet', 'It rained all evening. Nobody went home.'), plot, tell.slots, tell.known).wrong.length);
  assert.deepEqual(checked(line('meet', 'It rained all evening. Nobody went home.'), plain, tell.slots, tell.known).wrong, ['meet']);
  assert.deepEqual(checked(line('meet', 'What a night for it.'), plot, tell.slots, tell.known).wrong, ['meet']);
  assert.notEqual(sceneKey(plot.scene), sceneKey(plain.scene));
});

test('the weather is one line on the reel’s opening, and in the telling where it was anything to speak of', () => {
  const heard = new Set();
  for (const m of matches) {
    const places = [['rain', 9, 22], ['clear', 27, 5], ['cloudy', 12, 5], ['clear', 2, 5, false], ['foggy', 9, 2], ['snow', 0, 10], ['windy', 14, 40], ['frigid', -4, 3], ['thunderstorms', 18, 20], null, 'indoors'];
    for (const kind of places) {
      const s = scene(m, kind === 'indoors' ? { place: { indoors: true } } : kind ? { hours: hours(m, kind, kind, kind, kind) } : {});
      const plot = plotOf(m, { matches, scene: s });
      const all = sectionsOf(m, plot).filter((x) => x.there).map((x) => x.id);
      const { weather } = reelOf(m, plot, { chosen: all }).scenes.find((x) => x.id === 'meet').data;
      assert.equal(!!weather, Array.isArray(kind));
      if (weather) {
        assert.ok(SKIES[weather.icon] && /^−?\d+°, [a-z ]+$/.test(weather.text), JSON.stringify(weather));
        assert.ok(inPages(m, plot, all)[0].shows.includes(weather.text));
      }
      const tell = tellable(m, plot, all);
      // the app's own telling is true too, in every style and every way of it
      for (const { id: style } of STYLES) {
        for (let turn = 0; turn < 4; turn++) {
          const { lines } = ownTelling(m, plot, all, { turn, style });
          assert.deepEqual(checked({ lines }, plot, tell.slots, tell.known).problems, [], `${m.id} ${kind} ${style} ${turn}`);
          const on = lines[0].line.match(/ on a (\w+) evening/);
          if (on) heard.add(on[1]);
          assert.ok(!on || Array.isArray(kind));
          assert.ok(!/sunny/.test(lines[0].line) || !plot.scene.weather.is.includes('cloud'));
        }
      }
    }
  }
  assert.deepEqual([...heard].sort(), ['cold', 'foggy', 'hot', 'snowy', 'stormy', 'wet', 'windy']);
  assert.ok(factsIn(null).length === 0);
});
