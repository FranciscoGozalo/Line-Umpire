/* Umpire on iPhone: one page at a time (New Match, the scoreboard, Matches, a match, its numbers, its reel, a player,
   Settings, the players' names, Who's Playing?), over the state of src/umpire.js. New Match is always the first; Back is to the page a page was opened from. */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { previewed, previewInset, previewScreen } from './preview';
import { Sized } from './ui/page';
import { useColours, useReduceMotion } from './ui/theme';
import Board from './screens/Board';
import Match from './screens/Match';
import Matches from './screens/Matches';
import Names from './screens/Names';
import New from './screens/New';
import Numbers from './screens/Numbers';
import Player from './screens/Player';
import Reel from './screens/Reel';
import Settings from './screens/Settings';
import Who from './screens/Who';
import { useUmpire } from './umpire';
import { isOver } from './core/match';

const SCREENS = { new: New, board: Board, matches: Matches, match: Match, numbers: Numbers, reel: Reel, player: Player, settings: Settings, names: Names, who: Who };
const FIRST = [{ at: 'new' }];

function Pages() {
  const C = useColours();
  const reduce = useReduceMotion();
  const { match, start } = useUmpire();
  // a match being played, or on its way to the Watch, is what the app opens on
  const [pages, setPages] = useState(() => {
    const at = previewScreen || (start || (match && !isOver(match)) ? 'board' : 'new');
    return at === 'new' ? FIRST : [...FIRST, { at, id: previewed ? previewed.about : null }];
  });
  const { at, id: about } = pages[pages.length - 1];
  const come = useRef(new Animated.Value(1)).current;
  const show = (next) => {
    setPages(next);
    come.setValue(0);
    Animated.timing(come, { toValue: 1, duration: reduce ? 140 : 320, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start();
  };
  // id: the match a page is for, or the player's name; instead: it takes the place of the page it is opened from
  const go = (to, id = null, instead = false) => { if (SCREENS[to]) show([...(instead ? pages.slice(0, -1) : pages), { at: to, id }]); };
  const back = () => { if (pages.length > 1) show(pages.slice(0, -1)); };
  // to New Match, or to the page `to` where that is among those opened on the way
  const home = (to) => { const i = pages.findIndex((p) => p.at === to); show(i > 0 ? pages.slice(0, i + 1) : FIRST); };
  // a match started on Apple Watch opens here
  const id = match && !isOver(match) ? match.id : null;
  const seen = useRef(id);
  useEffect(() => {
    if (id && id !== seen.current && at === 'new') go('board');
    seen.current = id;
  }, [id]);
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (pages.length > 1) { back(); return true; } return false; });
    return () => sub.remove();
  }, [pages]);
  const Screen = SCREENS[at];
  const moved = { opacity: come, transform: [{ translateY: come.interpolate({ inputRange: [0, 1], outputRange: [reduce ? 0 : 10, 0] }) }] };
  return (
    <View style={[s.fill, { backgroundColor: C.bg }]}>
      <StatusBar style={C.dark ? 'light' : 'dark'} />
      <Animated.View style={[s.fill, previewScreen ? null : moved]}><Screen key={`${pages.length} ${at} ${about}`} go={go} back={back} home={home} id={about} /></Animated.View>
    </View>
  );
}

export default function App() {
  const pages = <Sized><Pages /></Sized>;
  return (
    <SafeAreaProvider style={s.fill}>
      {previewInset ? <SafeAreaInsetsContext.Provider value={previewInset}>{pages}</SafeAreaInsetsContext.Provider> : pages}
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({ fill: { flex: 1 } });
