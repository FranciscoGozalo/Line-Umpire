/* Trends, the third of the app's places (ui/tabs.js): how somebody's tennis is changing (core/trends.js). Their last five matches beside the five before them, each
   figure under what it is doing, getting better, holding steady or something to work on, and four closer looks: the serve, the return
   and the points that matter, how a match goes on, and what it cost (Francisco, 29 December 2026: "Mock a full trends section and what
   we can get of it"; of the mock, "That looks great do all"). Before there are six matches nothing is compared: each figure is shown
   with its line so far. A figure or a chart tapped says what it means, one thing to try and what usually moves it (Insight.js:
   "Yes, build the written insights into Trends"). What the Watch measured stays on this iPhone. */
import React, { memo, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { kindsIn } from '../core/history';
import { OVERVIEW, overviewOf } from '../core/reading';
import { trendsOf } from '../core/trends';
import { prepareInsights, useInsight } from '../reading';
import { useSeason } from '../seasons';
import { useShown } from '../shown';
import { Card, Panel } from '../ui/card';
import { Choice, Row, Rows, Rule, Section, SIDE, Tx } from '../ui/kit';
import { Chevron, GearIcon } from '../ui/icons';
import { Page, useShape } from '../ui/page';
import { TrySample } from '../ui/sampled';
import { SeasonChoice } from '../ui/season';
import { useSheet } from '../ui/sheet';
import { Written } from '../ui/summary';
import { themed, useColours, useType } from '../ui/theme';
import { Bars, Change, changeSaid, Clock, Means, Pair, Results, SetTable, Spark, Stretch, TrendRow } from '../ui/trend';
import { shortDay } from '../when';

export const LOOKS = [['serve', 'Serve'], ['return', 'Return and pressure'], ['match', 'As the match goes on'], ['effort', 'Effort']];
const GROUPS = [['better', 'Getting better'], ['steady', 'Holding steady'], ['changed', 'Different'], ['worse', 'To work on']];
const DOUBLES = 'In doubles the serving is your own, where Apple Watch was told who served. The rest is your pair’s.';
let kindKept = 'all'; // which matches were looked at last

// rows on their panel, a hairline between them, each as wide as the panel
const Listed = ({ children }) => {
  const all = React.Children.toArray(children).filter(Boolean);
  return all.length ? <Panel>{all.map((child, i) => <React.Fragment key={child.key || i}>{i ? <Rule inset /> : null}{child}</React.Fragment>)}</Panel> : null;
};

/* How they have done lately, on the green card: matches won, each of the last ten, and the points won beside what they were. */
function Form({ t, onPoints }) {
  const T = useType(); // the card's own: it is asked for within it
  const C = useColours();
  const s = useS();
  const { won, of, results, points } = t.form;
  return (
    <>
      <Tx style={[T.foot, s.small]}>Form</Tx>
      <Tx maxFontSizeMultiplier={1.3} style={[s.headline, { color: C.ink }]} accessibilityRole="header">{t.span ? `Won ${won} of your last\u00a0${of}.` : `Won ${won} of ${of}.`}</Tx>
      <Results results={results} />
      {t.span && points ? (
        <Pressable onPress={onPoints} accessibilityRole="button" accessibilityLabel={`Points won: ${points.words}${changeSaid(points)}`} accessibilityHint="Says what it means" style={({ pressed }) => [s.under, { borderColor: C.line, opacity: pressed ? 0.6 : 1 }]}>
          <View style={s.grow}>
            <Tx style={T.foot}>Points won</Tx>
            <Tx maxFontSizeMultiplier={1.3} style={[s.points, T.num, { color: C.ink }]}>{points.words}<Tx style={[T.soft, s.from]}>{points.diff ? `  ${points.diff > 0 ? 'up' : 'down'} from\u00a0${points.was}` : '  as it was'}</Tx></Tx>
          </View>
          <Spark values={points.line} colour={C.lime} w={96} h={34} />
          <Chevron dir="right" size={14} color={C.faint} />
        </Pressable>
      ) : null}
      {t.more ? <Tx style={[T.soft, s.more, { borderColor: C.line }]}>{t.more}</Tx> : null}
    </>
  );
}

/* What it all comes to, under how they have done: in a few sentences by Apple's model, its sparkles before them, or in Umpire's own words
   (Francisco, 31 December 2026: "I'm at the trends section, shouldn't it use AI?": until then it was asked only for what a figure tapped
   means, and nothing on this page said so). */
const LINES = [[1, 0.95, 0.98, 0.56]];
function Overview({ t, kind }) {
  const { text, writing, apple } = useInsight(t, kind, OVERVIEW);
  const own = useMemo(() => overviewOf(t), [t]);
  return <Written paragraphs={[text || own].filter(Boolean)} writing={writing} apple={apple} what="how your tennis is going" from="these figures" lines={LINES} />;
}

// id: which matches they are of, 'all', 'singles' or 'doubles'
export default function Trends({ go, back, tab, root, id }) {
  const T = useType();
  const s = useS();
  const { sample } = useShown();
  const { matches, every, at } = useSeason();
  const kinds = useMemo(() => kindsIn(matches), [matches]);
  const [kind_, setKind] = useState(id && id !== 'all' ? id : kindKept);
  const only = kinds.length ? kind_ : 'all';
  const t = useMemo(() => trendsOf(matches, only), [matches, only]);
  // what each figure means is written ahead of being tapped, while this page is the one looked at (reading.js)
  useEffect(() => {
    let on = true;
    const soon = setTimeout(() => prepareInsights(t, only, () => on), 1200);
    return () => { on = false; clearTimeout(soon); };
  }, [t, only]);
  const open = useShape().kind === 'open';
  const season = <SeasonChoice go={go} />;
  const choice = kinds.length ? <Choice label="Which matches" value={only} onChange={(v) => { kindKept = v; setKind(v); }} options={kinds} /> : null;
  const place = {
    title: 'Trends',
    near: true,
    onBack: root ? null : back,
    tabs: root ? { at: 'trends', pick: tab } : null,
    actions: root ? [{ icon: GearIcon, label: 'Settings', onPress: () => go('settings') }] : null,
  };
  if (!t) {
    // two matches played, and still nothing: a match that ended early says too little to count (core/trends.js)
    const words = only !== 'all' ? `Trends come with your second match of ${only}.` : matches.length < 2 ? (at && every.length > 1 ? `Trends come with your second match of ${at.name}.` : 'How your tennis is changing appears here from your second match.') : 'Trends need two matches with a result and at least 20 points each.';
    return <Page {...place} left={<View style={s.parts}>{season}{choice}<Tx style={T.say}>{words}</Tx>{sample || at || only !== 'all' ? null : <Rows><TrySample /></Rows>}</View>} />;
  }
  const looks = LOOKS.filter(([page]) => page !== 'effort' || t.effort.measured);
  const ask = (key) => () => go('insight', `${key}:${only}:trends`);
  const row = (key) => <TrendRow key={key} figure={t.figures[key]} onPress={ask(key)} />;
  const head = (
    <>
      <Tx style={[T.soft, s.sub]}>{t.words}</Tx>
      {season}
      {choice}
      <Card><Form t={t} onPoints={ask('points')} /></Card>
      <Overview key={only} t={t} kind={only} />
    </>
  );
  const groups = t.span
    ? GROUPS.map(([way, title]) => (t.groups[way].length ? <Section key={way} title={title}><Listed>{t.groups[way].map(row)}</Listed></Section> : null))
    : <Section title="So far" footer="Each line is your matches in order. Nothing is called better or worse until there is enough to compare."><Listed>{t.listed.map(row)}</Listed></Section>;
  const closer = (
    <Section title="Look closer" footer={[t.span && t.span < 5 ? `With fewer than ten matches, Trends compares what there is: your last ${t.span} against the ${t.span} before.` : null, t.doubles ? DOUBLES : null].filter(Boolean).join(' ') || null}>
      <Rows>{looks.map(([page, title]) => <Row key={page} title={title} opens onPress={() => go('trend', `${page}:${only}`)} />)}</Rows>
    </Section>
  );
  return (
    <Page
      {...place}
      left={<View style={s.parts}>{head}{open ? closer : groups}{open ? null : closer}</View>}
      right={open ? <View style={s.parts}>{groups}</View> : null}
    />
  );
}

/* A figure at the head of a closer look: what it is now, how it has moved, and its matches one by one. */
function Hero({ t, figure: f, soft, onPress }) {
  const T = useType();
  const s = useS();
  if (!f || f.points.length < 2) return null;
  const stretch = t.span ? `, last ${t.span}` : ', so far';
  const said = `${f.title}, match by match, the latest last: ${f.points.map((p) => (f.percent ? `${Math.round(p.value)}%` : p.value.toFixed(f.decimals))).join(', ')}.${t.span && f.was != null ? ` Your last ${t.span} come to ${f.words}, the ${t.span} before to ${f.was}.` : ''}`;
  return (
    <Panel style={s.hero}>
      <View>
        <View style={s.heroHead}>
          <Tx maxFontSizeMultiplier={1.3} style={[s.big, T.num]}>{f.words}</Tx>
          {f.change != null ? <Change figure={soft ? { ...f, way: 'steady' } : f} after={f.diff ? ` on the ${t.span} before` : ''} style={s.heroChange} /> : null}
        </View>
        <Tx style={T.foot}>{`${f.title}${stretch}`}</Tx>
      </View>
      <Stretch figure={f} span={t.span} over={t.over} days={t.days.map(shortDay)} label={said} />
      {onPress ? <View style={s.heroMeans}><Means of={f.title} onPress={onPress} /></View> : null}
    </Panel>
  );
}

// What is said under everything the Watch measured.
function Kept() {
  const T = useType();
  return <Tx style={[T.foot, sheet.kept]}>Measured by Apple Watch. Kept on this iPhone, never online, and in a reel only if you tick it.</Tx>;
}

// Everything on the closer looks but the figures: each drawn the same there and over what it means. ask: how to ask what one means, or none.
const first = (t) => (t.span ? `last ${t.span}` : 'so far');
const won = (x) => `${x.won} of ${x.of}`;
const tally = (title, t, x, onPress) => <Pair key={title} title={title} values={[won(x.now), x.was && x.was.of ? won(x.was) : null]} labels={[first(t), 'before']} onPress={onPress} />;
const rate = (t, title, now, was, write, onPress) => (now == null ? null : <Pair key={title} title={title} values={[write(now), was == null ? null : write(was)]} labels={[first(t), 'before']} lit={false} onPress={onPress} />);
const next = (n, onPress) => <Pair key={n.key} title={n.title} note={n.note} values={[n.value, n.usual]} labels={[n.label, 'usually']} lit={n.percent >= n.usually} onPress={onPress} />;
const thirds = (t, onPress) => t.effort.thirds.map((x) => <Pair key={x.title} title={x.title} note={x.note} values={x.values} labels={['lower', 'higher']} lit={Number.parseFloat(x.values[0]) > Number.parseFloat(x.values[1])} onPress={onPress} />);
const big = ({ effort: { big: x } }, onPress) => (x ? <Pair key="big" title="On big points" note="break points and deuce" values={[String(x.big), String(x.rest)]} labels={['big points', 'the rest']} lit={false} onPress={onPress} /> : null);
const work = (t, onPress) => {
  const { now, was } = t.effort.work;
  return now ? [rate(t, 'Calories an hour', now.kcal, was && was.kcal, String, onPress), rate(t, 'Distance an hour', now.km, was && was.km, (v) => `${v.toFixed(1)} km`, onPress)].filter(Boolean) : [];
};
const falls = ({ effort: { recovery: x } }, onPress) => (x ? [
  x.ends ? <Pair key="ends" title="Fall at a change of ends" note="beats in ninety seconds" values={x.ends.map(String)} labels={['first set', 'later sets']} lit={false} onPress={onPress} /> : null,
  x.points ? <Pair key="points" title="Fall between points" note="beats before the next serve" values={x.points.map(String)} labels={['first set', 'later sets']} lit={false} onPress={onPress} /> : null,
].filter(Boolean) : []);
const CHARTS = {
  courtServe: (t) => <Bars of={t.serve.court} />,
  courtRet: (t) => <Bars of={t.back.court} />,
  pair: (t) => <Bars of={t.back.pair} />,
  sets: (t) => <SetTable columns={t.match.columns} rows={t.match.rows} />,
  clock: (t) => <View style={sheet.clock}><Clock quarters={t.match.clock} label={`Points won by the minutes played: ${t.match.clock.map((q) => `${q.label.replace('–', ' to ')}, ${q.percent}%`).join('; ')}`} /></View>,
  lengths: (t) => <Bars of={t.match.lengths} />,
};
// a chart on its panel, and under it the way to what it means. of: what it is of, for VoiceOver
const Chart = ({ t, name, of, onPress }) => <Panel>{CHARTS[name](t)}{onPress ? <><Rule inset /><Means of={of} onPress={onPress} /></> : null}</Panel>;

/* What an insight is of, as it was where it was tapped (Insight.js): a figure with its matches, a chart, or a row or two. Kept as it is
   while what it means is written under it: it may be drawing itself in (ui/drawn.js). */
export const Shown = memo(function Shown({ t, of }) {
  const f = t.figures[of];
  if (f) return f.points.length > 1 ? <Hero t={t} figure={f} soft={of === 'heart'} /> : <Listed><TrendRow figure={f} /></Listed>;
  if (CHARTS[of]) return <Chart t={t} name={of} />;
  const n = t.back.next.find((x) => x.key === of);
  return (
    <Listed>
      {n ? next(n) : of === 'tiebreaks' ? tally('Tie-breaks', t, t.back.tiebreaks) : of === 'deciders' ? tally('Deciding sets', t, t.back.deciders) : of === 'big' ? big(t) : of === 'thirds' ? thirds(t) : of === 'work' ? work(t) : falls(t)}
    </Listed>
  );
});

const PAGES = {
  serve: {
    title: 'Serve',
    body: (t, ask) => {
      const hero = t.figures.firstIn || t.figures.held;
      const rest = ['onFirst', 'onSecond', 'faults', 'held'].filter((k) => t.figures[k] && t.figures[k] !== hero);
      return [
        <Hero key="hero" t={t} figure={hero} onPress={hero && ask(hero.key)} />,
        rest.length ? <Section key="rest" title="Behind it" footer={t.figures.firstIn ? 'Faults count only where they were tapped on Apple Watch.' : 'First and second serves come once faults are tapped on Apple Watch.'}><Listed>{rest.map((k) => <TrendRow key={k} figure={t.figures[k]} onPress={ask(k)} />)}</Listed></Section> : null,
        t.serve.court.length ? <Section key="court" title="Points won serving, by court"><Chart t={t} name="courtServe" of="Points won serving, by court" onPress={ask('courtServe')} /></Section> : null,
        t.back.court.length ? <Section key="back" title="Points won returning, by court" footer={`${t.overWords} The court is known from the score: a game’s first point is served to the deuce court.`}><Chart t={t} name="courtRet" of="Points won returning, by court" onPress={ask('courtRet')} /></Section> : null,
        t.back.pair.length ? <Section key="pair" title="Points won returning, in doubles" footer="Yours are the points served to the court you said you receive in, on Apple Watch."><Chart t={t} name="pair" of="Points won returning, in doubles" onPress={ask('pair')} /></Section> : null,
      ];
    },
  },
  return: {
    title: 'Return and pressure',
    body: (t, ask) => {
      const hero = t.figures.breaks || t.figures.ret;
      const matters = [
        ...['ret', 'breaks', 'saved', 'deuce'].filter((k) => t.figures[k] && t.figures[k] !== hero).map((k) => <TrendRow key={k} figure={t.figures[k]} onPress={ask(k)} />),
        t.back.tiebreaks && tally('Tie-breaks', t, t.back.tiebreaks, ask('tiebreaks')),
        t.back.deciders && tally('Deciding sets', t, t.back.deciders, ask('deciders')),
      ].filter(Boolean);
      return [
        <Hero key="hero" t={t} figure={hero} onPress={hero && ask(hero.key)} />,
        matters.length ? <Section key="matters" title="When it matters"><Listed>{matters}</Listed></Section> : null,
        t.back.next.length ? (
          <Section key="next" title="What happens next" footer={`${t.overWords} “Usually” is the same thing across every point or game of them.`}>
            <Listed>{t.back.next.map((n) => next(n, ask(n.key)))}</Listed>
          </Section>
        ) : null,
      ];
    },
  },
  match: {
    title: 'As the match goes on',
    say: (t) => t.match.say,
    body: (t, ask) => [
      t.match.rows.length ? <Section key="sets" title="Set by set" footer={`Your figures. ${t.overWords}${t.match.rows.some((r) => r.key === 'beat') ? ' Heart rate is measured by Apple Watch and stays on this iPhone.' : ''}`}><Chart t={t} name="sets" of="Set by set" onPress={ask('sets')} /></Section> : null,
      t.match.clock.length ? <Section key="clock" title="Points won, by the clock" footer="Minutes from the first point. The dotted line is half the points."><Chart t={t} name="clock" of="Points won, by the clock" onPress={ask('clock')} /></Section> : null,
      t.match.lengths.length ? <Section key="lengths" title="Games you won, by their length"><Chart t={t} name="lengths" of="Games you won, by their length" onPress={ask('lengths')} /></Section> : null,
    ],
  },
  effort: {
    title: 'Effort',
    say: (t) => t.effort.say,
    body: (t, ask) => {
      const cross = [...thirds(t, ask('thirds')), big(t, ask('big'))].filter(Boolean);
      const load = work(t, ask('work'));
      const fall = falls(t, ask('recovery'));
      return [
        <Hero key="hero" t={t} figure={t.figures.heart} soft onPress={ask('heart')} />,
        cross.length ? <Section key="cross" title="With your heart rate lower, and higher"><Listed>{cross}</Listed></Section> : null,
        load.length ? <Section key="load" title="Work rate"><Listed>{load}</Listed></Section> : null,
        fall.length ? <Section key="falls" title="Recovery" footer="How far your heart rate comes down while you wait."><Listed>{fall}</Listed></Section> : null,
        <Kept key="kept" />,
      ];
    },
  },
};

// id: the look and the matches it is of, "serve:singles"
export function Trend({ go, back, id }) {
  const T = useType();
  const s = useS();
  const [page, kind = 'all'] = String(id || '').split(':');
  const look = PAGES[page] || PAGES.serve;
  const { matches } = useSeason();
  const t = useMemo(() => trendsOf(matches, kind), [matches, kind]);
  const open = useShape().kind === 'open';
  const over = useSheet(); // opened from an insight, it is that sheet's next page
  const parts = t ? look.body(t, (key) => () => go('insight', `${key}:${kind}`)).filter(Boolean) : [];
  const say = t && look.say ? look.say(t) : null;
  const words = say ? <Tx key="say" style={s.say}>{say}</Tx> : null;
  const none = <Tx style={T.say}>There is too little here yet. It fills in as you play.</Tx>;
  // on two halves the figure and its chart stand beside what is behind them
  const cut = open && parts.length > 2 ? Math.ceil(parts.length / 2) : parts.length;
  return (
    <Page
      title={look.title}
      bar={over ? null : 'Trends'}
      onBack={back}
      near
      left={<View style={s.parts}>{words}{parts.length ? parts.slice(0, cut) : none}</View>}
      right={cut < parts.length ? <View style={s.parts}>{parts.slice(cut)}</View> : null}
    />
  );
}

const sheet = StyleSheet.create({ clock: { paddingHorizontal: SIDE, paddingTop: 16, paddingBottom: 12 }, kept: { marginHorizontal: SIDE } });
const useS = themed((C) => StyleSheet.create({
  parts: { gap: 18 },
  grow: { flex: 1, gap: 2 },
  sub: { marginHorizontal: 4, marginTop: -8 },
  small: { fontWeight: '600' },
  headline: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.6, marginTop: 4, marginBottom: 14 },
  under: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  points: { fontSize: 22, lineHeight: 27, fontWeight: '700', letterSpacing: -0.4 },
  from: { fontWeight: '400' },
  more: { marginTop: 16, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  hero: { paddingHorizontal: SIDE, paddingTop: 16, paddingBottom: 12, gap: 12 },
  heroHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 10 },
  heroChange: { paddingBottom: 7 },
  heroMeans: { marginHorizontal: -SIDE, marginBottom: -12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  big: { color: C.ink, fontSize: 34, lineHeight: 41, fontWeight: '700', letterSpacing: -0.8 },
  say: { color: C.ink, fontSize: 20, lineHeight: 26, fontWeight: '600', letterSpacing: -0.3, marginHorizontal: 4 },
}));
