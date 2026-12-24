/* Umpire on iPhone: one page at a time (Home, the scoreboard, Matches, a match, its reel, Names), over the state of
   src/umpire.js. */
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
import Reel from './screens/Reel';
import { useUmpire } from './umpire';
import { isOver } from './core/match';

const SCREENS = { home: Home, board: Board, matches: Matches, match: Match, reel: Reel, names: Names };
const BACK = { board: 'home', matches: 'home', match: 'matches', reel: 'match', names: 'home' };

function Pages() {
  const C = useColours();
  const reduce = useReduceMotion();
  const { match } = useUmpire();
  // a match being played is what the app opens on
  const [{ at, about }, setAt] = useState({ at: previewScreen || (match && !isOver(match) ? 'board' : 'home'), about: previewed ? previewed.about : null });
  const fade = useRef(new Animated.Value(1)).current;
  // about: the id of the match a page is for, kept on the way back
  const go = (to, id) => {
    if (to === at || !SCREENS[to]) return;
    setAt({ at: to, about: id || about });
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: reduce ? 120 : 220, useNativeDriver: Platform.OS !== 'web' }).start();
  };
  // a match started on Apple Watch opens here
  const id = match && !isOver(match) ? match.id : null;
  const seen = useRef(id);
  useEffect(() => {
    if (id && id !== seen.current && at === 'home') go('board');
    seen.current = id;
  }, [id]);
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (BACK[at]) { go(BACK[at]); return true; } return false; });
    return () => sub.remove();
  }, [at]);
  const Screen = SCREENS[at];
  return (
    <View style={[s.fill, { backgroundColor: at === 'board' ? '#0B100D' : C.bg }]}>
      <StatusBar style={C.dark ? 'light' : 'dark'} />
      <Animated.View style={[s.fill, { opacity: previewScreen ? 1 : fade }]}><Screen key={at} go={go} id={about} /></Animated.View>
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
