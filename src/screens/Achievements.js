/* Achievements (Francisco, 1 January 2027: "instead of calling it the trophy room change to something else, like achievements or something that fits
   with the app"; core/achievements.js): the tennis bag with the patches won sewn on it, each in its own place and the way to it; the bag's colour;
   and on shelves under it those still to win and those just for fun. On an open iPhone Duo the bag is one half and the shelves the other. */
import React, { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAchievements, useBagColour, useSeen } from '../achievements';
import { freshIn, PATCHES, standsOf, TO_WIN } from '../core/achievements';
import { bagOf, ROOM } from '../core/bag';
import { Bag } from '../ui/bag';
import { Panel } from '../ui/card';
import { Colours } from '../ui/colours';
import { ShareIcon } from '../ui/icons';
import { Section, Tx } from '../ui/kit';
import { Page, Wide } from '../ui/page';
import { PatchPicture } from '../ui/patch';
import { useBig, useType } from '../ui/theme';

const LEAST = 44; // to press

// As many across as each has room for its name.
function Shelf({ patches, all, go }) {
  const T = useType();
  const big = useBig();
  return (
    <Wide>
      {(w) => {
        const across = big ? 2 : Math.max(3, Math.floor(w / 118));
        const cell = Math.floor(w / across);
        const size = Math.min(104, cell - 22);
        return (
          <View style={s.shelf}>
            {patches.map((p) => {
              return (
                <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`${p.name}. ${standsOf(p, all.of[p.id])}`} onPress={() => go('patch', p.id)} style={({ pressed }) => [s.cell, { width: cell, opacity: pressed ? 0.6 : 1 }]}>
                  <PatchPicture id={p.id} size={size} won={!!all.of[p.id].at} />
                  <Tx style={[T.foot, s.name]}>{p.name}</Tx>
                </Pressable>
              );
            })}
          </View>
        );
      }}
    </Wide>
  );
}

export default function Achievements({ go, back }) {
  const T = useType();
  const all = useAchievements();
  const { seen, see } = useSeen();
  const { colour, hue, look, paint } = useBagColour();
  useEffect(() => see(freshIn(all, seen)), [all]);
  const on = useMemo(() => [...all.won, ...all.fun], [all]);
  const content = useMemo(() => bagOf(on, look), [on, look]);
  const left = PATCHES.filter((p) => !p.fun && !all.won.includes(p));
  return (
    <Page
      title="Achievements"
      bar={undefined}
      actions={on.length ? [{ icon: ShareIcon, label: 'Share Bag', short: 'Share', onPress: () => go('sharepatch', 'bag') }] : undefined}
      onBack={back}
      near
      left={(
        <View style={s.parts}>
          <Tx style={[T.say, s.count]}>{all.won.length ? `${all.won.length} of ${TO_WIN} won` : 'Each patch you win is sewn on your bag.'}</Tx>
          <Wide>
            {(w) => {
              const k = w / ROOM.w;
              return (
                <Bag content={content} label={on.length ? undefined : 'A tennis bag with no patches on it yet'}>
                  {on.map((p) => {
                    const [x, y, wide] = p.at;
                    const z = Math.max(LEAST, wide * k);
                    return <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`${p.name}. ${standsOf(p, all.of[p.id])}`} onPress={() => go('patch', p.id)} style={{ position: 'absolute', left: (x - ROOM.x) * k - z / 2, top: (y - ROOM.y) * k - z / 2, width: z, height: z }} />;
                  })}
                </Bag>
              );
            }}
          </Wide>
          <Panel><Colours colour={colour} hue={hue} onChange={paint} /></Panel>
        </View>
      )}
      right={(
        <View style={s.parts}>
          {left.length ? <Section title="Still to win"><Shelf patches={left} all={all} go={go} /></Section> : null}
          <Section title="Just for fun"><Shelf patches={PATCHES.filter((p) => p.fun)} all={all} go={go} /></Section>
        </View>
      )}
    />
  );
}

const s = StyleSheet.create({
  parts: { gap: 18 },
  count: { marginTop: -10 },
  shelf: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 },
  cell: { alignItems: 'center', gap: 7 },
  name: { textAlign: 'center', paddingHorizontal: 2 },
});
