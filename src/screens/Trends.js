/* Trends, in History: how somebody's tennis is changing (core/trends.js). Their last five matches beside the five before them, each
   figure under what it is doing, getting better, holding steady or something to work on, and four closer looks: the serve, the return
   and the points that matter, how a match goes on, and what it cost (Francisco, 29 December 2026: "Mock a full trends section and what
   we can get of it"; of the mock, "That looks great do all"). Before there are six matches nothing is compared: each figure is shown
   with its line so far. Nothing here is pressed but the way to a closer look; what the Watch measured stays on this iPhone. */
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { kindsIn } from '../core/history';
import { trendsOf } from '../core/trends';
import { useUmpire } from '../umpire';
import { Card, Panel } from '../ui/card';
import { Choice, Row, Rows, Rule, Section, SIDE, Tx } from '../ui/kit';
import { Page, useShape } from '../ui/page';
import { themed, useColours, useType } from '../ui/theme';
import { Bars, Change, changeSaid, Clock, Pair, Results, SetTable, Spark, Stretch, TrendRow } from '../ui/trend';
import { shortDay } from '../when';

const LOOKS = [['serve', 'Serve'], ['return', 'Return and pressure'], ['match', 'As the match goes on'], ['effort', 'Effort']];
const GROUPS = [['better', 'Getting better'], ['steady', 'Holding steady'], ['changed', 'Different'], ['worse', 'To work on']];
const DOUBLES = 'In doubles the serving is your own, where Apple Watch was told who served. The rest is your pair’s.';
let kindKept = 'all'; // which matches were looked at last

// rows on their panel, a hairline between them, each as wide as the panel
const Listed = ({ children }) => {
  const all = React.Children.toArray(children).filter(Boolean);
  return all.length ? <Panel>{all.map((child, i) => <React.Fragment key={child.key || i}>{i ? <Rule inset /> : null}{child}</React.Fragment>)}</Panel> : null;
};

/* How they have done lately, on the green card: matches won, each of the last ten, and the points won beside what they were. */
function Form({ t }) {
  const T = useType(); // the card's own: it is asked for within it
  const C = useColours();
  const s = useS();
  const { won, of, results, points } = t.form;
  return (
    <>
      <Tx style={[T.foot, s.small]}>Form</Tx>
      <Tx maxFontSizeMultiplier={1.3} style={[s.headline, { color: C.ink }]} accessibilityRole="header">{t.span ? `Won ${won} of your last ${of}.` : `Won ${won} of ${of}.`}</Tx>
      <Results results={results} />
      {t.span && points ? (
        <View style={[s.under, { borderColor: C.line }]} accessible accessibilityLabel={`Points won: ${points.words}${changeSaid(points)}`}>
          <View style={s.grow}>
            <Tx style={T.foot}>Points won</Tx>
            <Tx maxFontSizeMultiplier={1.3} style={[s.points, T.num, { color: C.ink }]}>{points.words}<Tx style={[T.soft, s.from]}>{points.diff ? `  ${points.diff > 0 ? 'up' : 'down'} from ${points.was}` : '  as it was'}</Tx></Tx>
          </View>
          <Spark values={points.line} colour={C.lime} w={96} h={34} />
        </View>
      ) : null}
      {t.more ? <Tx style={[T.soft, s.more, { borderColor: C.line }]}>{t.more}</Tx> : null}
    </>
  );
}

// id: which matches they are of, 'all', 'singles' or 'doubles'
export default function Trends({ go, back, id }) {
  const T = useType();
  const s = useS();
  const { matches } = useUmpire();
  const kinds = useMemo(() => kindsIn(matches), [matches]);
  const [kind_, setKind] = useState(id && id !== 'all' ? id : kindKept);
  const only = kinds.length ? kind_ : 'all';
  const t = useMemo(() => trendsOf(matches, only), [matches, only]);
  const open = useShape().kind === 'open';
  const choice = kinds.length ? <Choice label="Which matches" value={only} onChange={(v) => { kindKept = v; setKind(v); }} options={kinds} /> : null;
  if (!t) {
    return <Page title="Trends" bar="History" onBack={back} near left={<View style={s.parts}>{choice}<Tx style={T.say}>{only === 'all' ? 'Trends come with your second match.' : `Trends come with your second match of ${only}.`}</Tx></View>} />;
  }
  const looks = LOOKS.filter(([page]) => page !== 'effort' || t.effort.measured);
  const row = (key) => <TrendRow key={key} figure={t.figures[key]} onPress={t.figures[key].page ? () => go('trend', `${t.figures[key].page}:${only}`) : null} />;
  const head = (
    <>
      <Tx style={[T.soft, s.sub]}>{t.words}</Tx>
      {choice}
      <Card><Form t={t} /></Card>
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
      title="Trends"
      bar="History"
      onBack={back}
      near
      left={<View style={s.parts}>{head}{open ? closer : groups}{open ? null : closer}</View>}
      right={open ? <View style={s.parts}>{groups}</View> : null}
    />
  );
}

/* A figure at the head of a closer look: what it is now, how it has moved, and its matches one by one. */
function Hero({ t, figure: f, soft }) {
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
    </Panel>
  );
}

// What is said under everything the Watch measured.
function Kept() {
  const T = useType();
  return <Tx style={[T.foot, sheet.kept]}>Measured by Apple Watch. Kept on this iPhone, never online, and in a reel or report only if you tick it.</Tx>;
}

const PAGES = {
  serve: {
    title: 'Serve',
    body: (t) => {
      const hero = t.figures.firstIn || t.figures.held;
      const rest = ['onFirst', 'onSecond', 'faults', 'held'].filter((k) => t.figures[k] && t.figures[k] !== hero);
      return [
        <Hero key="hero" t={t} figure={hero} />,
        rest.length ? <Section key="rest" title="Behind it" footer={t.figures.firstIn ? 'Faults count only where they were tapped on Apple Watch.' : 'First and second serves come once faults are tapped on Apple Watch.'}><Listed>{rest.map((k) => <TrendRow key={k} figure={t.figures[k]} />)}</Listed></Section> : null,
        t.serve.court.length ? <Section key="court" title="Points won serving, by court"><Panel><Bars of={t.serve.court} /></Panel></Section> : null,
        t.back.court.length ? <Section key="back" title="Points won returning, by court" footer={`${t.overWords} The court is known from the score: a game’s first point is served to the deuce court.`}><Panel><Bars of={t.back.court} /></Panel></Section> : null,
        t.back.pair.length ? <Section key="pair" title="Points won returning, in doubles" footer="Yours are the points served to the court you said you receive in, on Apple Watch."><Panel><Bars of={t.back.pair} /></Panel></Section> : null,
      ];
    },
  },
  return: {
    title: 'Return and pressure',
    body: (t) => {
      const hero = t.figures.breaks || t.figures.ret;
      const of = (x) => `${x.won} of ${x.of}`;
      const lately = (title, x) => (x ? <Pair key={title} title={title} values={[of(x.now), x.was && x.was.of ? of(x.was) : null]} labels={[t.span ? `last ${t.span}` : 'so far', 'before']} /> : null);
      const matters = [
        ...['ret', 'breaks', 'saved', 'deuce'].filter((k) => t.figures[k] && t.figures[k] !== hero).map((k) => <TrendRow key={k} figure={t.figures[k]} />),
        lately('Tie-breaks', t.back.tiebreaks),
        lately('Deciding sets', t.back.deciders),
      ].filter(Boolean);
      return [
        <Hero key="hero" t={t} figure={hero} />,
        matters.length ? <Section key="matters" title="When it matters"><Listed>{matters}</Listed></Section> : null,
        t.back.next.length ? (
          <Section key="next" title="What happens next" footer={`${t.overWords} “Usually” is the same thing across every point or game of them.`}>
            <Listed>{t.back.next.map((n) => <Pair key={n.key} title={n.title} note={n.note} values={[n.value, n.usual]} labels={[n.label, 'usually']} lit={n.percent >= n.usually} />)}</Listed>
          </Section>
        ) : null,
      ];
    },
  },
  match: {
    title: 'As the match goes on',
    say: (t) => t.match.say,
    body: (t) => [
      t.match.rows.length ? <Section key="sets" title="Set by set" footer={`Your figures. ${t.overWords}${t.match.rows.some((r) => r.key === 'beat') ? ' Heart rate is measured by Apple Watch and stays on this iPhone.' : ''}`}><Panel><SetTable columns={t.match.columns} rows={t.match.rows} /></Panel></Section> : null,
      t.match.clock.length ? (
        <Section key="clock" title="Points won, by the clock" footer="Minutes from the first point. The dotted line is half the points.">
          <Panel style={sheet.clock}><Clock quarters={t.match.clock} label={`Points won by the minutes played: ${t.match.clock.map((q) => `${q.label.replace('–', ' to ')}, ${q.percent}%`).join('; ')}`} /></Panel>
        </Section>
      ) : null,
      t.match.lengths.length ? <Section key="lengths" title="Games you won, by their length"><Panel><Bars of={t.match.lengths} /></Panel></Section> : null,
    ],
  },
  effort: {
    title: 'Effort',
    say: (t) => t.effort.say,
    body: (t) => {
      const { thirds, big, work, recovery } = t.effort;
      const cross = [
        ...thirds.map((x) => <Pair key={x.title} title={x.title} note={x.note} values={x.values} labels={['lower', 'higher']} lit={Number.parseFloat(x.values[0]) > Number.parseFloat(x.values[1])} />),
        big ? <Pair key="big" title="On big points" note="break points and deuce" values={[String(big.big), String(big.rest)]} labels={['big points', 'the rest']} lit={false} /> : null,
      ].filter(Boolean);
      const rate = (title, now, was, write) => (now == null ? null : <Pair key={title} title={title} values={[write(now), was == null ? null : write(was)]} labels={[t.span ? `last ${t.span}` : 'so far', 'before']} lit={false} />);
      const load = work.now ? [rate('Calories an hour', work.now.kcal, work.was && work.was.kcal, String), rate('Distance an hour', work.now.km, work.was && work.was.km, (v) => `${v.toFixed(1)} km`)].filter(Boolean) : [];
      const falls = recovery ? [
        recovery.ends ? <Pair key="ends" title="Fall at a change of ends" note="beats in ninety seconds" values={recovery.ends.map(String)} labels={['first set', 'later sets']} lit={false} /> : null,
        recovery.points ? <Pair key="points" title="Fall between points" note="beats before the next serve" values={recovery.points.map(String)} labels={['first set', 'later sets']} lit={false} /> : null,
      ].filter(Boolean) : [];
      return [
        <Hero key="hero" t={t} figure={t.figures.heart} soft />,
        cross.length ? <Section key="cross" title="With your heart rate lower, and higher"><Listed>{cross}</Listed></Section> : null,
        load.length ? <Section key="load" title="Work rate"><Listed>{load}</Listed></Section> : null,
        falls.length ? <Section key="falls" title="Recovery" footer="How far your heart rate comes down while you wait."><Listed>{falls}</Listed></Section> : null,
        <Kept key="kept" />,
      ];
    },
  },
};

// id: the look and the matches it is of, "serve:singles"
export function Trend({ back, id }) {
  const T = useType();
  const s = useS();
  const [page, kind = 'all'] = String(id || '').split(':');
  const look = PAGES[page] || PAGES.serve;
  const { matches } = useUmpire();
  const t = useMemo(() => trendsOf(matches, kind), [matches, kind]);
  const open = useShape().kind === 'open';
  const parts = t ? look.body(t).filter(Boolean) : [];
  const say = t && look.say ? look.say(t) : null;
  const words = say ? <Tx key="say" style={s.say}>{say}</Tx> : null;
  const none = <Tx style={T.say}>There is too little here yet. It fills in as you play.</Tx>;
  // on two halves the figure and its chart stand beside what is behind them
  const cut = open && parts.length > 2 ? Math.ceil(parts.length / 2) : parts.length;
  return (
    <Page
      title={look.title}
      bar="Trends"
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
  big: { color: C.ink, fontSize: 34, lineHeight: 41, fontWeight: '700', letterSpacing: -0.8 },
  say: { color: C.ink, fontSize: 20, lineHeight: 26, fontWeight: '600', letterSpacing: -0.3, marginHorizontal: 4 },
}));
