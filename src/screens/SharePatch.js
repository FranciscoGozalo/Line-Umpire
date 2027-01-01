/* A patch to share (core/bag.js, studio/bag.js): on the tennis bag as a story or a post, or the patch alone as a sticker, made on this iPhone as a
   match's picture is (Picture.js) and handed to iOS's share sheet; or the whole bag (id 'bag'), as a story or a post (Francisco, 1 January 2027:
   "achievements should be shareable too as that's the player whole bag"). The bag's colour is the one it has in Achievements, and is changed there too. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { useAchievements, useBagColour } from '../achievements';
import { patchOf } from '../core/achievements';
import { BAG, saidOf, sharedOf, wholeOf } from '../core/bag';
import { resultOf } from '../core/match';
import { shapeOf, SHAPES } from '../core/picture';
import { choices, choose } from '../narrator';
import { previewScreen } from '../preview';
import { useShown } from '../shown';
import { Studio } from '../ui/Studio';
import { Soft } from '../ui/bag';
import { Panel } from '../ui/card';
import { Colours } from '../ui/colours';
import { ShareIcon } from '../ui/icons';
import { Choice, Go, Section, Tx } from '../ui/kit';
import { useNamed } from '../ui/named';
import { PatchPicture } from '../ui/patch';
import { Page, usePaneWidth, useShape } from '../ui/page';
import { themed, useType } from '../ui/theme';
import { fileDay, stampOf } from '../when';

export default function SharePatch({ back, id }) {
  const { all: matches } = useShown();
  const all = useAchievements();
  const on = useMemo(() => [...all.won, ...all.fun], [all]);
  const [today] = useState(() => new Date().toISOString());
  if (id === 'bag') return on.length ? <Of key="bag" {...{ back, on, won: all.won.length, at: today }} /> : null;
  const [which, from] = String(id).split('@');
  const patch = patchOf(which);
  const at = patch && (all.of[patch.id].matches.includes(from) ? from : all.of[patch.id].at);
  const match = (patch && !patch.gift && matches.find((m) => m.id === at)) || null; // one that is given is of no match
  return at && (match || patch.gift) ? <Of key={id} {...{ back, patch, match, at, on }} /> : null;
}
function Of({ back, patch = null, match = null, at, on, won }) {
  const T = useType();
  const s = useS();
  const { kind, h, mid, pad } = useShape();
  const room = usePaneWidth(true, false);
  const { colour, hue, look, paint } = useBagColour();
  const shapes = patch ? SHAPES : SHAPES.filter((x) => x.id !== 'sticker');
  const [shape, setShape] = useState(() => { const last = shapeOf(choices().shape || 'story'); return shapes.includes(last) ? last : shapeOf('story'); });
  const [note, setNote] = useState('');
  const studio = useRef(null);
  const busy = useRef(false);
  const [drawn, setDrawn] = useState(null);
  const { shown, row } = useNamed(match);
  const content = useMemo(() => {
    const as = { day: fileDay(at), look, shape: shape.id };
    return patch ? sharedOf(patch, { ...as, on, line: match ? (patch.many ? null : resultOf(shown).words) : patch.line }) : wholeOf(on, { ...as, won });
  }, [patch, on, shown, look, shape]);
  const share = async () => {
    if (busy.current) return;
    busy.current = true;
    setNote('');
    try {
      const { uri } = await studio.current.picture(`${patch ? patch.name : BAG} ${stampOf(at).slice(0, 10)}`);
      await Share.share({ url: uri }).catch(() => {});
    } catch (e) {
      setNote(e.message === 'full' ? 'The picture couldn’t be saved. Free some space on this iPhone, then try again.' : 'The picture couldn’t be made. Try again.');
    } finally {
      busy.current = false;
    }
  };
  useEffect(() => { if (previewScreen !== 'sharepatch') return undefined; const asked = setTimeout(share, 6000); return () => clearTimeout(asked); }, []);
  const sticker = shape.id === 'sticker';
  const tall = content.tall;
  const most = kind === 'open' ? h - pad.t - 60 - pad.b : kind === 'low' ? h - pad.t - 60 - pad.b - 96 : kind === 'tall' ? mid - pad.t - 60 - 12 : h * 0.5;
  const wide = Math.floor(Math.min(room, (most * 1080) / tall, 520));
  return (
    <Page
      onBack={back}
      bar="Share"
      over
      left={(
        <View style={[s.frame, sticker && s.bare, { width: wide, height: (wide * tall) / 1080 }]}>
          {/* a sticker is sewn as large as it is shared, which takes a moment: the patch is there until then */}
          {sticker && drawn !== content ? <PatchPicture id={patch.id} size={(wide * 1040) / 1080} style={{ position: 'absolute', left: (wide * 20) / 1080, top: (wide * 20) / 1080 }} /> : null}
          {sticker ? null : <Soft content={content} />}
          {/* in a place of its own, over what is there until then */}
          <View style={s.view}><Studio ref={studio} content={content} still onDrawn={() => setDrawn(content)} label={saidOf(content)} style={s.view} /></View>
        </View>
      )}
      foot={<Go title={patch ? 'Share Patch' : 'Share Bag'} icon={ShareIcon} onPress={share} />}
      right={(
        <View style={s.parts}>
          {note ? <Tx style={T.say} accessibilityLiveRegion="polite">{note}</Tx> : null}
          <Section title="Shape" footer={shape.about}>
            <Choice label="Shape" value={shape.id} onChange={(v) => { setShape(shapeOf(v)); choose({ shape: v }); }} options={shapes.map((x) => [x.id, x.title])} />
          </Section>
          {sticker ? null : <Section title="Colour"><Panel><Colours colour={colour} hue={hue} onChange={paint} /></Panel></Section>}
          {sticker || !match || patch.many ? null : row}
        </View>
      )}
    />
  );
}

const useS = themed((C) => StyleSheet.create({
  frame: { alignSelf: 'center', borderRadius: 22, overflow: 'hidden', backgroundColor: '#0F1512', borderWidth: C.dark ? 1 : 0, borderColor: C.line },
  bare: { backgroundColor: 'transparent', borderWidth: 0, borderRadius: 0 },
  view: { flex: 1 },
  parts: { gap: 30 },
}));
