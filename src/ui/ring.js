// The ring round the one chosen of several pictures (a reel's colours, its backgrounds): it closes on it as it is chosen, and leaves the one before.
import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet } from 'react-native';
import { useColours, useReduceMotion } from './theme';

const NATIVE = Platform.OS !== 'web';

export function Ring({ on, style }) {
  const C = useColours();
  const reduce = useReduceMotion();
  const p = useRef(new Animated.Value(on ? 1 : 0)).current;
  const was = useRef(on);
  useEffect(() => {
    if (was.current === on) return;
    was.current = on;
    (on && !reduce ? Animated.spring(p, { toValue: 1, speed: 20, bounciness: 7, useNativeDriver: NATIVE }) : Animated.timing(p, { toValue: on ? 1 : 0, duration: 140, useNativeDriver: NATIVE })).start();
  }, [on]);
  return <Animated.View style={[s.ring, style, { borderColor: C.you, opacity: p, transform: reduce ? [] : [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [1.16, 1] }) }] }]} />;
}

const s = StyleSheet.create({ ring: { position: 'absolute', borderWidth: 2.5, pointerEvents: 'none' } });
