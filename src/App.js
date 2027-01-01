/* Umpire on iPhone: one page at a time (the first page, New Match, the scoreboard, Matches, a match, its numbers, its reel, the way to put it
   right, a player, Settings, the players' names), over the state of src/umpire.js. Home is always the first, but for somebody who has
   neither an account nor said Not Now to one, whose first is Welcome.js; Back is to the page a page was opened from.
   No page is a dead end: one whose match has gone gives way to the one before it, and one that can't be drawn to Problem.js.

   Settings, a player, a patch, a match's share and what a figure in Trends means open as a sheet over the page they are opened from
   (ui/sheet.js), as The Tennis Broker's do, and what is opened from one of them is the same sheet's next page: one sheet whose pages change, never a sheet over a sheet. */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, BackHandler, Easing, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { previewed, previewFade, previewInset, previewScreen, previewThen } from './preview';
import { Opening } from './ui/drawn';
import { FloatHost } from './ui/float';
import { liquidGlass } from './ui/glass';
import { useGroundPace, Wash } from './ui/ground';
import { Sized, useShape } from './ui/page';
import { InSheet, Sheet } from './ui/sheet';
import { isTab } from './ui/tabs';
import { useColours, useReduceMotion } from './ui/theme';
import Account from './screens/Account';
import Achievements from './screens/Achievements';
import Archived from './screens/Archived';
import Board from './screens/Board';
import Choose from './screens/Choose';
import Connect from './screens/Connect';
import Home from './screens/Home';
import Join from './screens/Join';
import Insight from './screens/Insight';
import Link from './screens/Link';
import Match from './screens/Match';
import Edit from './screens/Edit';
import Matches from './screens/Matches';
import Names from './screens/Names';
import New from './screens/New';
import Numbers from './screens/Numbers';
import Overall from './screens/Overall';
import Patch from './screens/Patch';
import Picture from './screens/Picture';
import Player from './screens/Player';
import Players from './screens/Players';
import Problem from './screens/Problem';
import Report from './screens/Report';
import Records from './screens/Records';
import Reel from './screens/Reel';
import Rules from './screens/Rules';
import SharePatch from './screens/SharePatch';
import Seasons, { NewSeason, Season } from './screens/Seasons';
import Settings from './screens/Settings';
import Trends, { Trend } from './screens/Trends';
import Welcome from './screens/Welcome';
import Year from './screens/Year';
import { useNamesRecorded } from './names';
import { useAccount } from './account';
import './backup';
import './live';
import { wentWrong } from './problems';
import { useShown } from './shown';
import { isOver } from './core/match';
import { asksFor } from './core/welcome';

const SCREENS = { home: Home, welcome: () => null, join: Join, achievements: Achievements, patch: Patch, sharepatch: SharePatch, insight: Insight, new: New, board: Board, matches: Matches, archived: Archived, match: Match, numbers: Numbers, reel: Reel, picture: Picture, player: Player, players: Players, edit: Edit, records: Records, report: Report, account: Account, connect: Connect, link: Link, year: Year, settings: Settings, names: Names, trends: Trends, trend: Trend, choose: Choose, overall: Overall, rules: Rules, seasons: Seasons, season: Season, newseason: NewSeason };
const FIRST = [{ at: 'home' }];
// what opens as a sheet, and where in the pages opened a sheet starts (never the first: a sheet is over a page); -1 where there is none
const SHEETS = ['join', 'settings', 'player', 'reel', 'picture', 'report', 'insight', 'choose', 'overall', 'seasons', 'season', 'newseason', 'patch', 'sharepatch'];
const sheetFrom = (pages) => pages.findIndex((p, i) => i > 0 && SHEETS.includes(p.at));
const OF_A_MATCH = ['match', 'numbers', 'reel', 'picture', 'edit', 'report'];
const OF_THEM = [...OF_A_MATCH, 'rules', 'player', 'insight', 'trend', 'records', 'archived', 'year', 'choose', 'overall', 'seasons', 'season', 'newseason', 'achievements', 'patch', 'sharepatch']; // and of the matches together

// A page that fails says so in its own place, with a way on; the rest of the app is as it was.
class Guard extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { wentWrong(error, this.props.at); }
  render() {
    const { first, home, children } = this.props;
    return this.state.failed ? <Problem first={first} home={home} again={() => this.setState({ failed: false })} /> : children;
  }
}

// The light on the ground (ui/ground.js), as large as whatever it is in: the screen, or a sheet. It lies under every page, once, so
// that it is there before a page is and goes on as one page gives way to the next.
function Lit({ quiet }) {
  const { w, h } = useShape();
  return <Wash w={w} h={h} quiet={quiet} />;
}

function Pages() {
  const C = useColours();
  const reduce = useReduceMotion();
  const { match, all: matches, start, sample } = useShown();
  const account = useAccount();
  const playing = !!(start || (match && !isOver(match)));
  // a match being played, or on its way to the Watch, is what the app opens on
  const [pages, setPages] = useState(() => {
    const at = previewScreen || (playing ? 'board' : asksFor(account) ? 'welcome' : 'home');
    return isTab(at) || at === 'welcome' ? [{ at, id: previewed ? previewed.about : null }] : [...FIRST, { at, id: previewed ? previewed.about : null }];
  });
  const { at, id: about } = pages[pages.length - 1];
  useNamesRecorded(at);
  const come = useRef(new Animated.Value(1)).current;
  const comeIn = useRef(new Animated.Value(1)).current; // a sheet's own pages
  const opening = useRef('up'); // how the page shown now got there: one come back to has been drawn before (ui/drawn.js)
  const [parting, setParting] = useState(false);
  const show = (next, still = false) => {
    // the first screen goes away over the page that is there next, which is whole from the start
    if (pages[0].at === 'welcome' && next[0].at !== 'welcome') { opening.current = 'up'; setPages(next); setParting(true); return; }
    const was = sheetFrom(pages);
    const is = sheetFrom(next);
    opening.current = still || next.length < pages.length ? null : 'up';
    setPages(next);
    // a sheet coming up or put away moves by itself, and nothing else does
    if ((was < 0) !== (is < 0)) { comeIn.setValue(1); return; }
    if (!still) rise(is < 0 ? come : comeIn);
  };
  const rise = (it) => {
    it.setValue(0);
    Animated.timing(it, { toValue: 1, duration: reduce ? 140 : 320, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start();
  };
  // id: the match a page is for, or the player's name; instead: it takes the place of the page it is opened from; still: with nothing
  // moving, as one of several things side by side on a page does (ui/shared.js)
  const go = (to, id = null, instead = false, still = false) => { if (SCREENS[to]) show([...(instead ? pages.slice(0, -1) : pages), { at: to, id }], still); };
  const back = () => { if (pages.length > 1) show(pages.slice(0, -1)); };
  // to the first page, or to the page `to` where that is among those opened on the way, or one of the app's places (ui/tabs.js)
  const home = (to) => { const i = pages.findIndex((p) => p.at === to); show(i >= 0 ? pages.slice(0, i + 1) : isTab(to) ? [{ at: to }] : FIRST); };
  // another of the app's places, in the place of this one: nothing moves, as nothing does between a tab bar's
  const tab = (to) => { if (isTab(to)) show([{ at: to }], true); };
  // a match started on Apple Watch opens here
  const id = match && !isOver(match) ? match.id : null;
  // the light on the ground is livelier while a match is on
  useGroundPace(!!id);
  const seen = useRef(id);
  useEffect(() => {
    if (id && id !== seen.current && ['home', 'new', 'welcome'].includes(at)) show([...FIRST, { at: 'board' }]);
    seen.current = id;
  }, [id]);
  // answered, the first screen gives way to the app; signed out of, or the account deleted, the app to it: but never over a match being played
  const answered = !asksFor(account);
  const was = useRef(answered);
  useEffect(() => {
    if (previewed || was.current === answered) return;
    was.current = answered;
    if (answered && pages[0].at === 'welcome') show(FIRST);
    if (!answered && !playing) show([{ at: 'welcome' }]);
  }, [answered]);
  /* The sample matches opened or closed (sample.js): the app's places stay where they are, with the others on them, and a page opened from
     one gives way to it. Which of them there are now is said to VoiceOver, unless a match beginning has closed them. */
  const had = useRef(sample);
  const turned = had.current !== sample;
  useLayoutEffect(() => {
    if (!turned) return;
    had.current = sample;
    const from = pages.findIndex((p) => OF_THEM.includes(p.at));
    if (from > 0) show(pages.slice(0, from)); else rise(come);
    if (!id) AccessibilityInfo.announceForAccessibility(sample ? 'Showing the sample matches' : 'Showing your own matches');
  }, [sample]);
  // its last point taken back on the Watch, a match is being played again and has no page: on to its scoreboard
  const lost = !turned && OF_A_MATCH.includes(at) && !matches.some((m) => m.id === about);
  useEffect(() => {
    if (!lost) return;
    const rest = pages.filter((p) => !(OF_A_MATCH.includes(p.at) && p.id === about));
    show(about === id ? [...FIRST, { at: 'board' }] : rest.length ? rest : FIRST);
  }, [lost]);
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (pages.length > 1) { back(); return true; } return false; });
    return () => sub.remove();
  }, [pages]);
  // the page, and the sheet over it: what a sheet showed last is kept while it goes away
  const cut = sheetFrom(pages);
  const under = cut < 0 ? pages : pages.slice(0, cut);
  const page = under[under.length - 1];
  const Screen = SCREENS[page.at];
  const kept = useRef(null);
  if (cut >= 0) kept.current = { at, id: about, deep: pages.length, first: pages.length - 1 === cut };
  const over = kept.current;
  // and let go of once it has gone, so that no page is left living where nobody sees it
  const [, gone] = useState(0);
  useEffect(() => {
    if (cut >= 0 || !kept.current) return undefined;
    const soon = setTimeout(() => { kept.current = null; gone((n) => n + 1); }, 700);
    return () => clearTimeout(soon);
  }, [cut]);
  const Over = over ? SCREENS[over.at] : null;
  const away = () => { const from = sheetFrom(pages); if (from >= 0) show(pages.slice(0, from)); };
  /* A page comes up a little as it comes into view. Where iPhone draws Liquid Glass it never fades itself: iOS leaves glass out of
     anything nearly unseen and never puts it in again (expo-glass-effect's GlassView.swift says so, and waits for a page to be a fiftieth
     seen before it asks, a number "chosen through trial and error"), so now and then a page that faded in kept none of its glass
     (Francisco's Duo, 28 December 2026: New Match with no glass under its Close button, its group's menu or Continue, whose dark words
     were left on the dark ground). So there the ground itself, its light too, lies over the page and fades away instead, and the page
     is whole from the start. */
  // fade=veil: the veil where there is no Liquid Glass, so that a browser can be shown it (tools/walk.mjs); fade=opacity: the old way
  const veiled = (liquidGlass || previewFade === 'veil') && previewFade !== 'opacity';
  const comes = (it) => {
    const rise = { transform: [{ translateY: it.interpolate({ inputRange: [0, 1], outputRange: [reduce ? 0 : 10, 0] }) }] };
    return veiled ? rise : { opacity: it, ...rise };
  };
  const veil = (it, quiet) => (veiled && !posed ? <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg, pointerEvents: 'none', opacity: it.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}><Lit quiet={quiet} /></Animated.View> : null);
  // shown for a photograph, a page is as it is at rest: unless it is to open another, which then comes in as it does in use
  const posed = previewScreen && !previewThen;
  const walk = useRef(go);
  walk.current = go;
  useEffect(() => {
    if (!previewThen) return undefined;
    const [to, of] = previewThen.split('@');
    const soon = setTimeout(() => walk.current(to, of), 1500);
    return () => clearTimeout(soon);
  }, []);
  return (
    <Opening.Provider value={opening.current}>
    <View style={[s.fill, { backgroundColor: C.bg }]}>
      <StatusBar style={C.dark || page.at === 'welcome' ? 'light' : 'dark'} />
      <Lit quiet={page.at === 'board'} />
      <Animated.View style={[s.fill, posed ? null : comes(come)]}><Guard key={`${under.length} ${page.at} ${page.id}`} at={page.at} first={page.at === 'home'} home={() => home()}><Screen go={go} back={back} home={home} tab={tab} root={under.length === 1} id={page.id} /></Guard></Animated.View>
      {veil(come, page.at === 'board')}
      {page.at === 'welcome' || parting ? <Guard at="welcome" first home={() => home()}><Welcome go={go} leaving={parting} onGone={() => setParting(false)} /></Guard> : null}
      <Sheet visible={cut >= 0} onClose={away} still={!!posed}>
        {over ? (
          <Sized sheet>
            <InSheet value={over}>
              <Lit />
              <Animated.View style={[s.fill, posed ? null : comes(comeIn)]}><Guard key={`${over.deep} ${over.at} ${over.id}`} at={over.at} home={() => home()}><Over go={go} back={back} home={home} tab={tab} root={false} fresh={pages[0].at === 'welcome'} id={over.id} /></Guard></Animated.View>
              {veil(comeIn)}
            </InSheet>
            <FloatHost on={cut >= 0} />
          </Sized>
        ) : null}
      </Sheet>
    </View>
    </Opening.Provider>
  );
}

export default function App() {
  // over the pages, the layer a group of actions grows in while a finger is on it (float.js)
  const pages = <Sized><Pages /><FloatHost /></Sized>;
  return (
    <SafeAreaProvider style={s.fill}>
      {previewInset ? <SafeAreaInsetsContext.Provider value={previewInset}>{pages}</SafeAreaInsetsContext.Provider> : pages}
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({ fill: { flex: 1 } });
