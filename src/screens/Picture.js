/* A match's result as a picture to share (core/picture.js, studio/picture.js), in the reel's look: its colours, and the one chosen is
   the reel's too. It is made on this iPhone and handed to iOS's share sheet, and is sent nowhere until then. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { colourOf, lookOf, USUAL_HUE } from '../core/looks';
import { resultOf } from '../core/match';
import { pictureOf, saidOf } from '../core/picture';
import { statsFor } from '../core/players';
import { choices, choose } from '../narrator';
import { previewScreen } from '../preview';
import { useMatch } from '../trial';
import { Studio } from '../ui/Studio';
import { Panel } from '../ui/card';
import { Colours } from '../ui/colours';
import { ShareIcon } from '../ui/icons';
import { Go, Row, Rows, Section, Tx } from '../ui/kit';
import { useNamed } from '../ui/named';
import { Page, usePaneWidth, useShape } from '../ui/page';
import { themed, useType } from '../ui/theme';
import { dayOf, stampOf } from '../when';

export default function Picture({ back, id }) {
  const { match } = useMatch(id);
  return match ? <Of key={id} {...{ back, match }} /> : null;
}
function Of({ back, match }) {
  const T = useType();
  const s = useS();
  const { kind, h, mid, pad } = useShape();
  const room = usePaneWidth(true, false);
  const last = useMemo(choices, []);
  const [paint, setPaint] = useState({ colour: colourOf(last.colour), hue: Number.isFinite(last.hue) ? last.hue : USUAL_HUE });
  const [note, setNote] = useState('');
  const studio = useRef(null);
  const busy = useRef(false);
  const { shown, row } = useNamed(match);
  const stats = useMemo(() => statsFor(match), [match]);
  const picture = useMemo(() => pictureOf(shown, stats, { day: dayOf(match.id), look: lookOf(paint.colour, paint.hue) }), [shown, stats, paint]);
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
  const most = kind === 'open' ? h - pad.t - 60 - pad.b : kind === 'low' ? h - pad.t - 60 - pad.b - 96 : kind === 'tall' ? mid - pad.t - 60 - 12 : h * 0.58;
  const wide = Math.floor(Math.min(room, most * 0.8, 520));
  return (
    <Page
      onBack={back}
      bar="The Result"
      over
      left={<View style={[s.frame, { width: wide, height: wide * 1.25 }]}><Studio ref={studio} content={picture} still label={saidOf(picture)} style={s.view} /></View>}
      foot={<Go title="Share" icon={ShareIcon} onPress={share} />}
      right={(
        <View style={s.parts}>
          {note ? <Tx style={T.say} accessibilityLiveRegion="polite">{note}</Tx> : null}
          <Section title="Colour" footer="Your side wears it. The other stays white.">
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
  view: { flex: 1 },
  parts: { gap: 30 },
}));
