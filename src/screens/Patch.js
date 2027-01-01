/* One patch (core/achievements.js): what it is for, how often it happens, the matches it was won in or how near you have come; and, once it is won,
   the way to share it. id: the patch's, or keyOf with the match it is opened from, whose it is then shared as. */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useAchievements } from '../achievements';
import { patchOf, timesOf } from '../core/achievements';
import { resultOf } from '../core/match';
import { useShown } from '../shown';
import { ShareIcon } from '../ui/icons';
import { Go, Row, Rows, Section, Tx } from '../ui/kit';
import { Page, useShape } from '../ui/page';
import { PatchPicture } from '../ui/patch';
import { whole } from '../ui/summary';
import Gift from './Gift';
import { useColours, useType } from '../ui/theme';
import { dayOf } from '../when';

const MOST = 20; // matches listed
const together = (words) => whole(words).replace(/ (\S+) (\S+)$/, '\u00a0$1\u00a0$2'); // its last three words on one line
export default function Patch({ go, back, id }) {
  const T = useType();
  const C = useColours();
  const { h } = useShape();
  const { all: matches } = useShown();
  const all = useAchievements();
  const [which, from] = String(id).split('@');
  const patch = patchOf(which);
  if (!patch) return null;
  if (patch.gift) return <Gift {...{ go, back, patch }} />;
  const { matches: won, so } = all.of[patch.id];
  const rows = won.slice(0, MOST).map((m) => matches.find((x) => x.id === m)).filter(Boolean);
  return (
    <Page
      onBack={back}
      bar={patch.fun ? 'Just for Fun' : 'Achievement'}
      left={(
        <View style={s.top}>
          <PatchPicture id={patch.id} size={h < 430 ? 120 : h < 520 ? 150 : 220} won={!!won.length} />
          <View style={s.words}>
            <Tx style={[T.title, s.middle]} accessibilityRole="header">{patch.name}</Tx>
            <Tx style={[T.say, s.middle]}>{whole(won.length ? patch.done : patch.what)}</Tx>
            <Tx style={[T.soft, s.middle, s.story, { color: C.ink }]}>{together(patch.story)}</Tx>
            {patch.odds ? <Tx style={[T.foot, s.middle]}>{patch.odds}</Tx> : null}
          </View>
        </View>
      )}
      right={(
        <View style={s.parts}>
          {rows.length ? (
            <Section title={timesOf(patch, won.length)}>
              <Rows>{rows.map((m) => { const { words } = resultOf(m); return <Row key={m.id} title={whole(words)} detail={dayOf(m.id)} label={`${words}. ${dayOf(m.id)}`} opens onPress={() => go('match', m.id)} />; })}</Rows>
            </Section>
          ) : so ? <Rows><Row title={so[0]} value={so[1]} /></Rows> : null}
          {patch.note ? <Tx style={[T.foot, s.middle]}>{patch.note}</Tx> : null}
        </View>
      )}
      near
      over={!!won.length}
      foot={won.length ? <Go title="Share Patch" icon={ShareIcon} onPress={() => go('sharepatch', from ? id : patch.id)} /> : null}
    />
  );
}

const s = StyleSheet.create({
  top: { alignItems: 'center', gap: 14, paddingTop: 4, paddingBottom: 6 },
  words: { gap: 6, paddingHorizontal: 8, alignItems: 'center' },
  middle: { textAlign: 'center' },
  story: { maxWidth: 340, marginVertical: 4 },
  parts: { gap: 18 },
});
