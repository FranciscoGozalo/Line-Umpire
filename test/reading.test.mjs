/* What a figure in Trends means, written by Apple's model (src/core/reading.js): what it is given and never given, what of its writing is
   used, and which of Apple's models is asked. The slips below are ones small models really made, tried on 29 December 2026. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { INSIGHTS, insightOf, measuredOnly } from '../src/core/insights.js';
import { ASKED, askInsight, besideOf, insightBy, readInsight, TRIES } from '../src/core/reading.js';
import { pastMatches, trendMatches, yearOfMatches } from '../src/core/sample.js';
import { trendsOf } from '../src/core/trends.js';

const SETS = { trend: trendMatches(), few: trendMatches(true), year: yearOfMatches(), past: pastMatches() };
const each = (use) => { for (const [name, list] of Object.entries(SETS)) for (const kind of ['all', 'singles', 'doubles']) { const t = trendsOf(list, kind); if (t) use(t, `${name} ${kind}`); } };
const T = trendsOf(SETS.trend);
const given = (t, key) => askInsight(t, key).content.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2));

test('nothing Apple Watch measured is ever given to a model, nor asked about', () => {
  for (const key of INSIGHTS) if (measuredOnly(key)) { assert.ok(!ASKED.includes(key), key); assert.equal(askInsight(T, key), null, key); assert.equal(insightOf(T, key, { measured: false }), null, key); }
  assert.deepEqual(INSIGHTS.filter((k) => !measuredOnly(k) && !ASKED.includes(k)), ['gap'], 'what has no other figure to be read beside is Umpire’s own words');
  assert.ok(T.match.rows.some((r) => r.key === 'beat'), 'the sample has a heart rate set by set, so that this looks for something');
  each((t, where) => {
    for (const key of ASKED) {
      const what = askInsight(t, key);
      if (!what) continue;
      assert.doesNotMatch(`${what.rules} ${what.content}`, /heart|pulse|\bbeats?\b|calori|\bkm\b|kilomet|recover|breath/i, `${where} ${key}`);
      // the players of the sample, none of whom Trends knows
      assert.doesNotMatch(what.content, /Morag|Ewan|Priya|Callum|Sam\b|Fiona|Alder|Birch/, `${where} ${key}`);
      assert.doesNotMatch(what.content, /undefined|null|NaN|\bnight\b/, `${where} ${key}`);
      const says = given(t, key);
      assert.ok(says.length >= 3 && says.length <= 6 && says.every((s) => /^[A-Z].*\.$/.test(s)), `${where} ${key}: ${says.join(' ')}`);
    }
  });
});

test('one figure beside another says which way each went, whatever they come to', () => {
  const ways = [['better', 4], ['worse', -4], ['steady', 1], ['steady', 0]];
  for (const key of ASKED) for (const [m, dm] of ways) for (const [o, d] of ways) {
    const t = structuredClone(T);
    for (const f of Object.values(t.figures)) {
      const [way, by] = f.key === key ? [m, dm] : [o, d];
      const down = f.key === 'faults';
      const step = f.decimals ? 0.1 : 1;
      f.diff = Number((by * step * (down ? -1 : 1)).toFixed(1));
      f.way = f.way === 'changed' ? 'changed' : way;
      const now = Number.parseFloat(f.words);
      f.was = f.words.replace(/[\d.]+/, String(Number((now - f.diff).toFixed(1))));
    }
    for (const s of (besideOf(t, key) || '').split(/(?<=\.) (?=[A-Z])/).filter(Boolean)) {
      assert.match(s, /^(?:But (?=[a-z]))?(?:You |More of |Fewer of |About as many )/i, `${key}: ${s}`);
      assert.doesNotMatch(s, /undefined|null|NaN|, \.|,,/, `${key}: ${s}`);
      assert.equal(/\bmore of|more double/i.test(s.split(',')[0]), /double/.test(s.split(',')[0]) ? o === 'worse' : o === 'better', `${key} ${m} ${o}: ${s}`);
    }
    // and all of it, as Umpire puts it, is something a model could have written
    if (askInsight(t, key)) { const whole = given(t, key).join(' '); const { problems } = readInsight(whole, t, key); assert.deepEqual(problems.filter((p) => !/words: keep to/.test(p)), [], `${key} ${m} ${o}: ${whole}`); }
  }
});

// More first serves in, 66% against 56%; won behind it, 72 against 64; behind a second, 44 against 48; held, 73 against 70
const FINE = 'You’re getting more of your first serves in, 66% against 56% before, and you can rely on it. You hold more of your service games too, 73% against 70%, and the two usually go together, but you’re winning fewer of the points behind your second serve, 44% against 48% before.';
test('a true account of the figures is used', () => {
  assert.deepEqual([T.figures.firstIn, T.figures.onFirst, T.figures.onSecond, T.figures.held].map((f) => [f.words, f.was]), [['66%', '56%'], ['72%', '64%'], ['44%', '48%'], ['73%', '70%']], 'the sample these are written of');
  const got = readInsight(FINE, T, 'firstIn');
  assert.deepEqual([got.problems, got.stale], [[], []]);
  assert.deepEqual(readInsight(`**${FINE}**`, T, 'firstIn').problems, [], 'a mark that is only decoration is taken off');
});

test('each slip a small model made is caught, and said back in words it can use', () => {
  const swap = (from, to) => { assert.ok(FINE.includes(from), from); return FINE.replace(from, to); };
  const slips = [
    [swap('66%', '67%'), /67 isn’t a number/],
    [swap('getting more of your first serves in, 66%', 'winning more of your first serves, 66%'), /wrong thing\. Write it as it was given: “More of your first serves go in, 66%/],
    [swap('73% against 70%', '44% against 70%'), /wrong thing[\s\S]*44 against 70 isn’t what you were given/],
    [swap('winning fewer', 'winning more'), /isn’t so/],
    [swap('getting more', 'getting fewer'), /isn’t so/],
    [`${FINE} The coin favours a brave start.`, /“coin”, “favours”, “brave”, “start”: nothing you were given says so/],
    [`${FINE} You’re winning more points than you play.`, /“than you play” isn’t what you were given/],
    [`${FINE} That’s a positive trend.`, /opinion of your own/],
    [`${FINE} It’s crucial to get the first one in.`, /opinion of your own/],
    [`${FINE} Your toss is accurate.`, /nobody saw/],
    [`${FINE} You should work on your second serve.`, /advice/],
    [`${FINE} Your second serve has improved.`, /hasn’t got better/],
    [`${FINE} Your first serve has dropped.`, /hasn’t gone down/],
    [`${FINE} That’s because you trust it.`, /which nobody knows/],
    [`${FINE} The two are closely linked to each other.`, /which nobody knows/],
    [swap('and you can rely on it', 'so you hold more of your service games'), /weren’t said to follow/],
    [`${FINE} Every ten first serves in are worth about three points.`, /lost its “more”/],
    [swap('and the two usually go together, but', 'but').replace('before, and you can rely on it', 'before, and the two usually go together'), /“two usually go together” was said of service games held/],
    [`${FINE} You hold more of your service games, 73% against 70% before.`, /twice: say it once/],
    [`${FINE} At the net you’re steady at 41%.`, /“net”: nothing you were given says so/],
    [`${FINE} Your heart rate stays low.`, /heart/],
    [`${FINE} Great job!`, /exclamation[\s\S]*praise/],
    [`${FINE} I’m pleased with it.`, /is about you/],
    [`First serves: ${FINE}`, /no heading/],
    [`${FINE}\n\n- 66% in\n- 73% held`, /no list/],
    ['More go in.', /too short/],
    [`${FINE} ${FINE}`, /words: keep to/],
    [FINE.slice(0, -40), /end with a whole sentence/],
    [FINE.replace(/\byou(r|’re)?\b/gi, (w) => ({ you: 'they', your: 'their', 'you’re': 'they’re' })[w.toLowerCase()]), /somebody else/],
    ['', /too short/],
  ];
  for (const [text, why] of slips) assert.match(readInsight(text, T, 'firstIn').problems.join('\n'), why, text);
  // a figure that hasn't really moved isn't to be called better
  const steady = structuredClone(T);
  Object.assign(steady.figures.firstIn, { way: 'steady', diff: 1, was: '65%' });
  assert.match(readInsight('Your first serves in have improved, 66% against 65% before, and you win 72% of the points behind them. You can rely on that serve in most of your games.', steady, 'firstIn').problems.join(), /hasn’t got better/);
  // with nothing to compare, nothing has changed
  const few = trendsOf(SETS.few);
  const key = ASKED.find((k) => few.figures[k] && askInsight(few, k));
  assert.match(readInsight(`${given(few, key).join(' ')} Your serving has improved, and you can see it in every one of your matches so far.`, few, key).problems.join(), /nothing to compare it with/);
});

test('a comma after what came first doesn’t part a number from it', () => {
  for (const key of ['fault', 'ace', 'broken', 'broke', 'long']) {
    const whole = given(T, key).join(' ');
    const comma = whole.replace(/^(After [^,]*?) (you )/, '$1, $2');
    assert.notEqual(comma, whole, key);
    assert.deepEqual(readInsight(comma, T, key).problems, [], comma);
    // and what usually happens is still not what happens after it
    const [now, usual] = comma.match(/\d+%/g);
    if (now !== usual) assert.ok(readInsight(comma.replace(now, '#').replace(usual, now).replace('#', usual), T, key).problems.length, key);
  }
});

test('a true paragraph made wrong in one thing never gets by: two numbers changed over, more for fewer, or a word of its own', () => {
  const wrong = [' Your backhand is holding up.', ' Keep moving your feet.', ' It comes from serving wide.', ' You’re playing with more confidence.', ' You serve better under pressure.', ' Next time it will be higher.', ' You were tired by the end.'];
  let tried = 0;
  each((t, where) => {
    for (const key of ASKED) {
      if (!askInsight(t, key)) continue;
      const whole = given(t, key).join(' ');
      // its length is another matter: these are all of its sentences
      const refused = (text) => readInsight(text, t, key).problems.some((p) => !/words: keep to/.test(p));
      const never = (text) => { tried++; assert.ok(refused(text), `${where} ${key}: ${text}`); };
      assert.ok(!refused(whole), `${where} ${key}: ${readInsight(whole, t, key).problems.join(' ')} ${whole}`);
      const n = [...whole.matchAll(/\d+(?:\.\d+)?%/g)];
      for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) if (n[i][0] !== n[j][0]) never(whole.slice(0, n[i].index) + n[j][0] + whole.slice(n[i].index + n[i][0].length, n[j].index) + n[i][0] + whole.slice(n[j].index + n[j][0].length));
      for (const m of whole.matchAll(/\b(more|fewer|More|Fewer) (?=of )/g)) never(whole.slice(0, m.index) + { more: 'fewer', fewer: 'more', More: 'Fewer', Fewer: 'More' }[m[1]] + whole.slice(m.index + m[1].length));
      for (const s of wrong) never(whole + s);
    }
  });
  assert.ok(tried > 1000, `${tried} tried`);
});

test('Apple’s larger model is asked first where it is there, and the one on this iPhone wherever it doesn’t answer', async () => {
  const asked = [];
  const writer = (who, answers) => async (what) => { asked.push([who, what.content]); const next = answers.shift(); return next === undefined ? { state: 'failed' } : { text: next }; };
  const run = async (there, here, more) => { asked.length = 0; const got = await insightBy(T, 'firstIn', { there: there && writer('there', there), here: here && writer('here', here), ...more }); return [got && got.by, asked.map(([w]) => w).join(' ')]; };
  assert.deepEqual(await run([FINE], [FINE]), ['server', 'there']);
  assert.deepEqual(await run([], [FINE]), ['here', 'there here']);
  assert.deepEqual(await run(null, ['Great job!', FINE]), ['here', 'here here']);
  assert.match(asked[1][1], /You wrote this:\nGreat job![\s\S]*It can’t be used:\n- /);
  assert.deepEqual(await run(null, ['No.', 'No.', 'No.', FINE]), [null, 'here here here'], `${TRIES} times, and Umpire’s own words stand`);
  assert.deepEqual(await run(null, null), [null, '']);
  assert.deepEqual(await run(null, ['No.', FINE], { until: () => asked.length < 1 }), [null, 'here'], 'and not once there is no time left');
  // true, but not as well put as it might be: asked for once more, and used if nothing better comes
  const stale = FINE.replace(', but you’re winning', '. You hold on while winning');
  assert.deepEqual(readInsight(stale, T, 'firstIn').problems, []);
  assert.deepEqual(await run(null, [stale, FINE]), ['here', 'here here']);
  assert.deepEqual(await run(null, [stale, stale, FINE]), ['here', 'here here'], 'and no oftener');
  assert.deepEqual(await run(null, [stale, 'No.', 'No.']), ['here', 'here here here']);
  assert.equal(await insightBy(T, 'heart', { here: async () => ({ text: FINE }) }), null);
});

test('it is asked for here and nowhere else, and says whose words they are', () => {
  const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  for (const file of ['src/core/reading.js', 'src/reading.js']) assert.doesNotMatch(read(file), /fetch\(|XMLHttp|https?:/, file);
  // its sparkles, before the first word and nowhere under it (Francisco, 29 December 2026: "Go with 1")
  assert.match(read('src/ui/summary.js'), /mark=\{apple && !i \? \{ title: 'Written by Apple Intelligence', message: `\$\{apple === 'server' \? 'On Apple’s servers' : 'On your iPhone'\}, from \$\{from\}\. It can make mistakes\.` \} : null\}/);
  assert.match(read('src/ui/sparkles.js'), /accessibilityRole="button" accessibilityLabel=\{mark\.title\}/);
  assert.match(read('src/screens/Insight.js'), /<Written paragraphs=\{text \? \[text\] : own\} writing=\{writing\} apple=\{apple\}/);
});
