/* A patch as a picture (assets/patches, drawn by tools/patches.mjs): in its colours once it is won, and undyed until then. */
import React from 'react';
import { Animated, Image, View } from 'react-native';
import { timesOf } from '../core/achievements';
import { Row } from './kit';
import { whole } from './summary';
import { useColours } from './theme';

const PICTURES = {
  golden: [require('../../assets/patches/golden.webp'), require('../../assets/patches/golden-plain.webp')],
  love: [require('../../assets/patches/love.webp'), require('../../assets/patches/love-plain.webp')],
  climb: [require('../../assets/patches/climb.webp'), require('../../assets/patches/climb-plain.webp')],
  ten: [require('../../assets/patches/ten.webp'), require('../../assets/patches/ten-plain.webp')],
  sweep: [require('../../assets/patches/sweep.webp'), require('../../assets/patches/sweep-plain.webp')],
  giant: [require('../../assets/patches/giant.webp'), require('../../assets/patches/giant-plain.webp')],
  aces: [require('../../assets/patches/aces.webp'), require('../../assets/patches/aces-plain.webp')],
  year: [require('../../assets/patches/year.webp'), require('../../assets/patches/year-plain.webp')],
  untouched: [require('../../assets/patches/untouched.webp'), require('../../assets/patches/untouched-plain.webp')],
  escape: [require('../../assets/patches/escape.webp'), require('../../assets/patches/escape-plain.webp')],
  marathon: [require('../../assets/patches/marathon.webp'), require('../../assets/patches/marathon-plain.webp')],
  clean: [require('../../assets/patches/clean.webp'), require('../../assets/patches/clean-plain.webp')],
  bagel: [require('../../assets/patches/bagel.webp'), require('../../assets/patches/bagel-plain.webp')],
  doughnut: [require('../../assets/patches/doughnut.webp'), require('../../assets/patches/doughnut-plain.webp')],
  baguette: [require('../../assets/patches/baguette.webp'), require('../../assets/patches/baguette-plain.webp')],
  bakery: [require('../../assets/patches/bakery.webp'), require('../../assets/patches/bakery-plain.webp')],
  choke: [require('../../assets/patches/choke.webp'), require('../../assets/patches/choke-plain.webp')],
  nauseam: [require('../../assets/patches/nauseam.webp'), require('../../assets/patches/nauseam-plain.webp')],
  smash: [require('../../assets/patches/smash.webp'), require('../../assets/patches/smash-plain.webp')],
  pride: [require('../../assets/patches/pride.webp'), require('../../assets/patches/pride-plain.webp')],
};
const GLOWS = { pride: [require('../../assets/patches/pride-glow.webp'), 1.5] }; // a patch's own colours, out of focus, so many times as wide as it is

export function PatchPicture({ id, size, won = true, style }) {
  const C = useColours();
  return <Image source={PICTURES[id][won ? 0 : 1]} accessible={false} fadeDuration={0} style={[{ width: size, height: size, opacity: won ? 1 : C.dark ? 0.34 : 0.56 }, style]} />;
}

// The light of its colours behind it. style: how strong, which may be Animated's.
export function PatchGlow({ id, size, style }) {
  const [source, wide] = GLOWS[id];
  const n = size * wide;
  return <Animated.Image source={source} accessible={false} fadeDuration={0} style={[{ position: 'absolute', left: (size - n) / 2, top: (size - n) / 2, width: n, height: n }, style]} />;
}

// As a row: the patch, its name, and what it was for.
export function PatchRow({ patch, n, onPress }) {
  return <Row title={patch.name} detail={whole(patch.done)} left={<View style={{ marginVertical: -3 }}><PatchPicture id={patch.id} size={52} /></View>} opens onPress={onPress} label={`${patch.name} patch. ${patch.done}${n ? ` ${timesOf(patch, n)}.` : ''}`} />;
}
