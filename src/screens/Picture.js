/* A match's result as a picture to share (core/picture.js, studio/picture.js), in the reel's look: its colours, and the one chosen is
   the reel's too; as a sticker, a post or a story. It is made on this iPhone and handed to iOS's share sheet, and is sent nowhere until
   then. One of the three things a match is shared as (ui/shared.js). */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { colourOf, lookOf, USUAL_HUE } from '../core/looks';
import { resultOf } from '../core/match';
import { pictureOf, saidOf, shapeOf, SHAPES } from '../core/picture';
import { statsFor } from '../core/players';
import { choices, choose } from '../narrator';
import { previewScreen } from '../preview';
import { useMatch } from '../trial';
import { Studio } from '../ui/Studio';
import { Panel } from '../ui/card';
import { Colours } from '../ui/colours';
import { ShareIcon } from '../ui/icons';
import { Choice, Go, Row, Rows, Section, Tx } from '../ui/kit';
import { useNamed } from '../ui/named';
import { Page, usePaneWidth, useShape } from '../ui/page';
import { useKinds } from '../ui/shared';
import { themed, useType } from '../ui/theme';
import { dayOf, stampOf } from '../when';

export default function Picture({ go, back, id }) {
  const { match } = useMatch(id);
  return match ? <Of key={id} {...{ go, back, match }} /> : null;
}
function Of({ go, back, match }) {
  const T = useType();
  const s = useS();
  const { kind, h, mid, pad } = useShape();
  const room = usePaneWidth(true, false);
  const last = useMemo(choices, []);
  const [paint, setPaint] = useState({ colour: colourOf(last.colour), hue: Number.isFinite(last.hue) ? last.hue : USUAL_HUE });
  const [shape, setShape] = useState(() => shapeOf(last.shape));
  const [note, setNote] = useState('');
  const studio = useRef(null);
  const busy = useRef(false);
  const { shown, row } = useNamed(match);
  const stats = useMemo(() => statsFor(match), [match]);
  const picture = useMemo(() => pictureOf(shown, stats, { day: dayOf(match.id), look: lookOf(paint.colour, paint.hue), shape: shape.id }), [shown, stats, paint, shape]);
  const share = async () => {
    if (busy.current) return;
    busy.current = true;
    setNote('');
    try {
      const { uri } = await studio.current.picture(`Umpire ${stampOf(match.id)}`);
      await Share.share({ url: uri }).catch(() => {});
    } catch (e) {
      setNote(e.message === 'full' ? 'The picture couldn’t be saved. Free some space on this iPhone, then try again.' : 'The picture couldn’t be made. Try again.');
    } finally {
      busy.current = false;
    }
  };
  // a simulator asked to make one as it opens (preview.js)
  useEffect(() => { if (previewScreen !== 'picture') return undefined; const asked = setTimeout(share, 6000); return () => clearTimeout(asked); }, []);
  const kinds = useKinds('picture', go, match.id);
  const most = kind === 'open' ? h - pad.t - 60 - pad.b : kind === 'low' ? h - pad.t - 60 - pad.b - 96 : kind === 'tall' ? mid - pad.t - 60 - 12 : h * 0.5;
  // as wide as the page lets it be, and no taller than the room for it: a story is the narrowest
  const wide = Math.floor(Math.min(room, (most * 1080) / shape.tall, 520));
  const sticker = shape.id === 'sticker';
  return (
    <Page
      onBack={back}
      bar="Share"
      over
      left={(
        <>
          {kinds.above}
          <View style={[s.frame, sticker && s.bare, { width: wide, height: (wide * shape.tall) / 1080, borderRadius: sticker ? (wide * 84) / 1080 : 22 }]}><Studio ref={studio} content={picture} still label={saidOf(picture)} style={s.view} /></View>
        </>
      )}
      foot={<Go title="Share Picture" icon={ShareIcon} onPress={share} />}
      right={(
        <View style={s.parts}>
          {kinds.first}
          {note ? <Tx style={T.say} accessibilityLiveRegion="polite">{note}</Tx> : null}
          <Section title="Shape" footer={shape.about}>
            <Choice label="Shape" value={shape.id} onChange={(v) => { setShape(shapeOf(v)); choose({ shape: v }); }} options={SHAPES.map((x) => [x.id, x.title])} />
          </Section>
          <Section title="Colour" footer="Used for your side. The other side stays white.">
            <Panel><Colours {...paint} onChange={(p) => { setPaint((was) => ({ ...was, ...p })); choose(p); }} /></Panel>
          </Section>
          {row}
          <Rows><Row title="Send as Text" step onPress={() => Share.share({ message: resultOf(shown).words }).catch(() => {})} /></Rows>
        </View>
      )}
    />
  );
}

const useS = themed((C) => StyleSheet.create({
  frame: { alignSelf: 'center', borderRadius: 22, overflow: 'hidden', backgroundColor: '#0F1512', borderWidth: C.dark ? 1 : 0, borderColor: C.line },
  // a sticker has an edge of its own, and nothing behind it
  bare: { backgroundColor: 'transparent', borderWidth: 0 },
  view: { flex: 1 },
  parts: { gap: 30 },
}));
