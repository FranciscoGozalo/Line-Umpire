/* Umpire on iPhone: one page at a time (the first page, New Match, the scoreboard, Matches, a match, its numbers, its reel, the way to put it
   right, a player, Settings, the players' names), over the state of src/umpire.js. Home is always the first; Back is to the page a page was opened from.
   No page is a dead end: one whose match has gone gives way to the one before it, and one that can't be drawn to Problem.js. */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { previewed, previewFade, previewInset, previewScreen, previewThen } from './preview';
import { FloatHost } from './ui/float';
import { liquidGlass } from './ui/glass';
import { Sized } from './ui/page';
import { isTab } from './ui/tabs';
import { useColours, useReduceMotion } from './ui/theme';
import Account from './screens/Account';
import Board from './screens/Board';
import Connect from './screens/Connect';
import Home from './screens/Home';
import Link from './screens/Link';
import Match from './screens/Match';
import Edit from './screens/Edit';
import Matches from './screens/Matches';
import Names from './screens/Names';
import New from './screens/New';
import Numbers from './screens/Numbers';
import Picture from './screens/Picture';
import Player from './screens/Player';
import Players from './screens/Players';
import Problem from './screens/Problem';
import Report from './screens/Report';
import Records from './screens/Records';
import Reel from './screens/Reel';
import Settings from './screens/Settings';
import Year from './screens/Year';
import { useNamesRecorded } from './names';
import './account';
import './backup';
import './live';
import { wentWrong } from './problems';
import { TRIAL } from './trial';
import { useUmpire } from './umpire';
import { isOver } from './core/match';

const SCREENS = { home: Home, new: New, board: Board, matches: Matches, match: Match, numbers: Numbers, reel: Reel, picture: Picture, player: Player, players: Players, edit: Edit, records: Records, report: Report, account: Account, connect: Connect, link: Link, year: Year, settings: Settings, names: Names };
const FIRST = [{ at: 'home' }];
const OF_A_MATCH = ['match', 'numbers', 'reel', 'picture', 'edit', 'report'];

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

function Pages() {
  const C = useColours();
  const reduce = useReduceMotion();
  const { match, matches, start } = useUmpire();
  // a match being played, or on its way to the Watch, is what the app opens on
  const [pages, setPages] = useState(() => {
    const at = previewScreen || (start || (match && !isOver(match)) ? 'board' : 'home');
    return isTab(at) ? [{ at }] : [...FIRST, { at, id: previewed ? previewed.about : null }];
  });
  const { at, id: about } = pages[pages.length - 1];
  useNamesRecorded(at);
  const come = useRef(new Animated.Value(1)).current;
  const show = (next, still = false) => {
    setPages(next);
    if (still) return;
    come.setValue(0);
    Animated.timing(come, { toValue: 1, duration: reduce ? 140 : 320, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start();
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
  const seen = useRef(id);
  useEffect(() => {
    if (id && id !== seen.current && ['home', 'new'].includes(at)) show([...FIRST, { at: 'board' }]);
    seen.current = id;
  }, [id]);
  // its last point taken back on the Watch, a match is being played again and has no page: on to its scoreboard
  const lost = OF_A_MATCH.includes(at) && about !== TRIAL && !matches.some((m) => m.id === about);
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
  const Screen = SCREENS[at];
  /* A page comes up a little as it comes into view. Where iPhone draws Liquid Glass it never fades itself: iOS leaves glass out of
     anything nearly unseen and never puts it in again (expo-glass-effect's GlassView.swift says so, and waits for a page to be a fiftieth
     seen before it asks, a number "chosen through trial and error"), so now and then a page that faded in kept none of its glass
     (Francisco's Duo, 28 December 2026: New Match with no glass under its Close button, its group's menu or Continue, whose dark words
     were left on the dark ground). So there the ground's colour lies over the page and fades away instead, and the page is whole from
     the start. */
  // fade=veil: the veil where there is no Liquid Glass, so that a browser can be shown it (tools/walk.mjs); fade=opacity: the old way
  const veiled = (liquidGlass || previewFade === 'veil') && previewFade !== 'opacity';
  const rise = { transform: [{ translateY: come.interpolate({ inputRange: [0, 1], outputRange: [reduce ? 0 : 10, 0] }) }] };
  const moved = veiled ? rise : { opacity: come, ...rise };
  // shown for a photograph, a page is as it is at rest: unless it is to open another, which then comes in as it does in use
  const posed = previewScreen && !previewThen;
  const walk = useRef(go);
  walk.current = go;
  useEffect(() => {
    if (!previewThen) return undefined;
    const soon = setTimeout(() => walk.current(previewThen), 1500);
    return () => clearTimeout(soon);
  }, []);
  return (
    <View style={[s.fill, { backgroundColor: C.bg }]}>
      <StatusBar style={C.dark ? 'light' : 'dark'} />
      <Animated.View style={[s.fill, posed ? null : moved]}><Guard key={`${pages.length} ${at} ${about}`} at={at} first={at === 'home'} home={() => home()}><Screen go={go} back={back} home={home} tab={tab} root={pages.length === 1} id={about} /></Guard></Animated.View>
      {veiled && !posed ? <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg, pointerEvents: 'none', opacity: come.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]} /> : null}
    </View>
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
