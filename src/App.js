/* Umpire on iPhone: one page at a time (Home, the scoreboard, Matches, a match, its reel, Players, a player, Names), over
   the state of src/umpire.js. Back is to the page it was opened from: a match from Matches or from a player's page. */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { previewed, previewInset, previewScreen } from './preview';
import { Sized } from './ui/layout';
import { useColours, useReduceMotion } from './ui/theme';
import Board from './screens/Board';
import Home from './screens/Home';
import Match from './screens/Match';
import Matches from './screens/Matches';
import Names from './screens/Names';
import Player from './screens/Player';
import Players from './screens/Players';
import Reel from './screens/Reel';
import { useUmpire } from './umpire';
import { isOver } from './core/match';

const SCREENS = { home: Home, board: Board, matches: Matches, match: Match, reel: Reel, players: Players, player: Player, names: Names };

function Pages() {
  const C = useColours();
  const reduce = useReduceMotion();
  const { match } = useUmpire();
  // a match being played is what the app opens on
  const [pages, setPages] = useState(() => {
    const at = previewScreen || (match && !isOver(match) ? 'board' : 'home');
    return at === 'home' ? [{ at }] : [{ at: 'home' }, { at, id: previewed ? previewed.about : null }];
  });
  const { at, id: about } = pages[pages.length - 1];
  const fade = useRef(new Animated.Value(1)).current;
  const show = (next) => {
    setPages(next);
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: reduce ? 120 : 220, useNativeDriver: Platform.OS !== 'web' }).start();
  };
  // id: the match a page is for, or the player's name. Home is always the first page.
  const go = (to, id = null) => { if (SCREENS[to]) show(to === 'home' ? [{ at: 'home' }] : [...pages, { at: to, id }]); };
  const back = () => { if (pages.length > 1) show(pages.slice(0, -1)); };
  // a match started on Apple Watch opens here
  const id = match && !isOver(match) ? match.id : null;
  const seen = useRef(id);
  useEffect(() => {
    if (id && id !== seen.current && at === 'home') go('board');
    seen.current = id;
  }, [id]);
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (pages.length > 1) { back(); return true; } return false; });
    return () => sub.remove();
  }, [pages]);
  const Screen = SCREENS[at];
  return (
    <View style={[s.fill, { backgroundColor: at === 'board' ? '#0B100D' : C.bg }]}>
      <StatusBar style={C.dark ? 'light' : 'dark'} />
      <Animated.View style={[s.fill, { opacity: previewScreen ? 1 : fade }]}><Screen key={`${pages.length} ${at}`} go={go} back={back} id={about} /></Animated.View>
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
