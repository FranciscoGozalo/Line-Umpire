/* New Match, the app's first page: who is playing (Who.js asks, from the players kept here), who serves and what kind of
   match, each tapped to change it, and one button. Their names are where their score will be, theirs above or on the left and yours below or on the
   right. The match is begun on Apple Watch, which keeps its score; while one is being played there, this is the way to
   its scoreboard. */
import React, { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { watch } from '../../modules/umpire';
import { boardOf, formatWords, isOver } from '../core/match';
import { formatItems, formatPicked, lengthWords, nobody, seats, seatWords, serveItems, serveIn, servePicked, serveWords } from '../core/setup';
import { previewMenu, previewScreen } from '../preview';
import { begin, setUp, useUmpire } from '../umpire';
import { Ground } from '../ui/ground';
import { ClockIcon, VoiceIcon, WatchIcon } from '../ui/icons';
import { Go, Round, Rule, Tx } from '../ui/kit';
import { MenuCapsule } from '../ui/menu';
import { Corner, useShape } from '../ui/page';
import { sizeFor } from '../ui/shape';
import { themed, useColours, useType } from '../ui/theme';
import Toss from './Toss';

const LARGEST = { phone: 50, closed: 46, tall: 76, open: 70, low: 40 };

// what stands in the way of the Watch, or null
function watchTrouble() {
  if (previewScreen) return null;
  const w = watch();
  if (!w.paired) return 'Pair an Apple Watch with this iPhone to keep score.';
  if (!w.installed) return 'Install Umpire on Apple Watch, in the Watch app.';
  return null;
}
function useWatch() {
  const [trouble, setTrouble] = useState(watchTrouble);
  useEffect(() => {
    const look = () => setTrouble(watchTrouble());
    // paired or installed while the app was away, or a moment after it opened
    const later = setTimeout(look, 1500);
    const sub = AppState.addEventListener('change', (now) => { if (now === 'active') look(); });
    return () => { clearTimeout(later); sub.remove(); };
  }, []);
  return trouble;
}

let asked = false; // who is playing, since the app opened: a match can be played without names

export default function New({ go }) {
  const T = useType();
  const C = useColours();
  const s = useS();
  const sh = useShape();
  const { match, setup } = useUmpire();
  const trouble = useWatch();
  const [toss, setToss] = useState(null);
  const [coin, setCoin] = useState(previewMenu === 'coin');
  const live = match && !isOver(match) ? match : null;
  const now = live ? live.setup : setup;
  const { kind, pad, w, h, mid, inset } = sh;
  const two = sh.side;

  const change = (next) => setUp({ ...setup, ...next });
  const choose = (at = null) => { asked = true; go('who', at); };
  const pickServe = (id) => { const x = servePicked(id); if (!x) { setCoin(true); return; } setToss(null); change(x); };
  const start = () => { begin(setup, toss); setToss(null); go('board'); };

  /* ---- the names, theirs and yours, one size for all four ---- */
  const lines = (side) => seats(now).map((i) => ({ side, i, name: now.players[side][i], words: now.players[side][i] || seatWords(now, side, i) }));
  const room = two ? Math.min(mid - pad.l - (kind === 'open' ? 24 : 15), w - mid - 36 - pad.r) : w - pad.l - pad.r;
  const across = kind === 'low' ? mid - pad.l - 15 : room;
  const size = Math.min(...[...lines(0), ...lines(1)].map((x) => sizeFor(x.words, across, LARGEST[kind], 22)));
  const b = live && boardOf(live);
  const names = (side) => (
    <View style={s.names}>
      {lines(side).map(({ i, name, words }) => {
        const text = <Tx maxFontSizeMultiplier={1} numberOfLines={1} style={[s.name, { fontSize: size, lineHeight: Math.round(size * 1.22), color: name || live ? (side ? C.ink : C.you) : C.faint }]}>{words}</Tx>; // grey: somebody to choose
        return live ? <View key={i}>{text}</View>
          : <Pressable key={i} accessibilityRole="button" accessibilityLabel={name ? `${name}, ${side ? 'the other side' : 'your side'}` : words} accessibilityHint="Chooses who is playing." onPress={() => choose(`${side}${i}`)} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}>{text}</Pressable>;
      })}
      {live ? <Tx style={[T.name, T.num, { color: side ? C.ink : C.you }]}>{[...b.sets.map((x) => x[side]), ...(b.games ? [b.games[side]] : [])].join('  ')}</Tx> : null}
    </View>
  );
  const serve = serveWords(setup, setup.first);
  // half the width there is, or in two columns all of the second
  const half = kind === 'low' ? w - pad.r - mid - 15 : ((kind === 'open' ? mid - pad.l - 34 : w - pad.l - pad.r) - 10) / 2;
  const chooses = (column) => (live ? <Tx style={T.soft}>{formatWords(live.setup.format)}</Tx> : (
    <View style={column ? s.under : s.beside}>
      <MenuCapsule name="serve" title={serveIn(setup, setup.first, half - 52)} ball items={serveItems(setup, setup.first)} onPick={pickServe} label={`${serve} first`} style={column ? null : s.half} />
      <MenuCapsule name="format" title={lengthWords(setup)} arrows items={formatItems(setup)} onPick={(id) => change(formatPicked(setup, id))} label={`The match: ${formatWords(setup.format)}`} style={column ? null : s.half} />
    </View>
  ));
  const button = live ? <Go title="Scoreboard" onPress={() => go('board')} />
    : nobody(setup) && !asked ? <Go title="Choose Players" onPress={() => choose()} />
    : <Go title={kind === 'low' ? 'Start on Watch' : 'Start on Apple Watch'} icon={WatchIcon} onPress={start} disabled={!!trouble} />;
  const title = (
    <View style={{ paddingRight: sh.column || kind === 'low' ? 0 : 108 }}>
      <Tx style={T.title} accessibilityRole="header">{live ? 'Playing Now' : 'New Match'}</Tx>
      {trouble && !live ? <Tx style={T.soft}>{trouble}</Tx> : null}
      {live || (nobody(setup) && !asked) ? null : (
        <Pressable accessibilityRole="button" onPress={() => choose()} hitSlop={8} style={({ pressed }) => [s.change, { opacity: pressed ? 0.5 : 1 }]}>
          <Tx style={[T.body, { color: C.you, fontWeight: '500' }]}>{nobody(setup) ? 'Choose Players' : 'Change Players'}</Tx>
        </Pressable>
      )}
    </View>
  );

  let inside;
  if (kind === 'open') {
    inside = (
      <>
        <View style={[s.at, { left: pad.l, top: pad.t }]}>{title}</View>
        <View style={[s.at, s.middle, { left: pad.l, width: room, top: 0, bottom: 30 }]}>{names(1)}</View>
        <View style={[s.at, s.middle, { left: mid + 36, width: room, top: 0, bottom: 30 }]}>{names(0)}</View>
        <View style={[s.at, { left: pad.l, width: mid - pad.l - 34, bottom: pad.b, height: 56, justifyContent: 'center' }]}>{chooses(false)}</View>
        <View style={[s.at, { left: mid + 36, right: pad.r, bottom: pad.b }]}>{button}</View>
      </>
    );
  } else if (kind === 'low') {
    inside = (
      <>
        <View style={[s.at, { left: pad.l, top: pad.t }]}>{title}</View>
        <View style={[s.at, s.middle, { left: pad.l, width: across, top: pad.t + 44, bottom: pad.b }]}>{names(1)}<View style={s.apart}><Rule /></View>{names(0)}</View>
        <View style={[s.at, { left: mid + 15, right: pad.r, bottom: pad.b, gap: 12 }]}>{chooses(true)}{button}</View>
      </>
    );
  } else if (kind === 'tall') {
    inside = (
      <>
        <View style={[s.at, { left: pad.l, right: pad.r, top: pad.t }]}>{title}</View>
        <View style={[s.at, { left: pad.l, width: room, bottom: h - mid + 18 }]}>{names(1)}</View>
        <View style={[s.at, { left: pad.l, width: room, top: mid + 18 }]}>{names(0)}</View>
        <View style={[s.at, { left: pad.l, right: pad.r, bottom: pad.b + 4, gap: 14 }]}>{chooses(false)}{button}</View>
      </>
    );
  } else {
    inside = (
      <View style={{ flex: 1, paddingLeft: pad.l, paddingRight: pad.r, paddingTop: pad.t, paddingBottom: pad.b }}>
        {title}
        <View style={s.who}>{names(1)}<View style={s.apart}><Rule /></View>{names(0)}</View>
        <View style={s.under}>{chooses(false)}{button}</View>
      </View>
    );
  }
  return (
    <View style={s.fill}>
      <Ground w={w} h={h} />
      {inside}
      <Corner shape={sh}>
        <Round icon={VoiceIcon} label="Voice" onPress={() => go('voice')} />
        <Round icon={ClockIcon} label="Matches" onPress={() => go('matches')} />
      </Corner>
      {coin ? <Toss setup={setup} onClose={() => setCoin(false)} onChosen={(won, does) => { setCoin(false); setToss({ won, serve: does }); change({ server: does ? won : 1 - won, first: null }); }} /> : null}
    </View>
  );
}

const useS = themed(() => StyleSheet.create({
  fill: { flex: 1 },
  at: { position: 'absolute' },
  middle: { justifyContent: 'center' },
  who: { flex: 1, justifyContent: 'center' },
  names: { alignItems: 'flex-start' },
  name: { fontWeight: '600', letterSpacing: -1.6, paddingRight: 3 }, // the last letter's own edge, which the tracking takes
  apart: { marginVertical: 20 },
  beside: { flexDirection: 'row', gap: 10 },
  under: { gap: 12 },
  change: { alignSelf: 'flex-start', marginTop: 4 },
  half: { flex: 1 },
}));
