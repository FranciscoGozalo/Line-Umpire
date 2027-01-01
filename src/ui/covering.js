/* A report's cover and the choices made of it, wherever a report is made (screens/Report.js, one match's; screens/Overall.js, several matches'):
   its colour, which is the reel's and the picture's too, and what it stands on, plain or one of the reel's photographs. Kept from one report to
   the next.

     useCovering()   { look, ground: the photograph as it is drawn for the cover, or null, laid: whether it is
                     there yet, of: what the choices come to, in so many words, choices: the two sections they are made in, unseen: what draws
                     the photograph, to be put somewhere on the page }
     useMaking(make, waits, of)   Share Report: { sharing, failed, share }. make(): the file, made only once it is asked for and nothing is waited
                     for, and made again where a choice (of) changes meanwhile
     useSheetOf(over)   the cover's place: as large as the page's room lets it be. over: how much else stands over it
     Leaf            the cover on the page, or that the report couldn't be made
     Making          the button at its foot */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { colourOf, lookOf, USUAL_HUE } from '../core/looks';
import { BACKGROUNDS, PLAIN } from '../core/photographs';
import { INK, PAGE, PAPER } from '../core/paper';
import { choices, choose } from '../narrator';
import { previewMake } from '../preview';
import { Backgrounds } from './backgrounds';
import { Panel } from './card';
import { Colours } from './colours';
import { Cover } from './cover';
import { ShareIcon } from './icons';
import { Go, Section, Tx } from './kit';
import { usePaneWidth, useShape } from './page';
import { Studio } from './Studio';
import { themed, useType } from './theme';

const SETTLES = 220; // a colour slid along has its photograph drawn once, where it stops
const DRAWN = 8000; // how long a cover's photograph is waited for: without it the cover is plain, and the report is still made

export function useCovering() {
  const last = useMemo(choices, []);
  const [paint, setPaint] = useState({ colour: colourOf(last.colour), hue: Number.isFinite(last.hue) ? last.hue : USUAL_HUE });
  const [photo, setPhoto] = useState(() => (BACKGROUNDS.some((b) => b.id === last.cover) ? last.cover : PLAIN.id));
  const look = useMemo(() => lookOf(paint.colour, paint.hue), [paint]);
  // a photograph, under its layer and in the colour: drawn by the studio as a reel's is, once it and the colour are settled
  const studio = useRef(null);
  const standsOn = photo === PLAIN.id ? null : `${photo} ${look.id} ${look.accent}`;
  const [ground, setGround] = useState(null); // { of, data }: data null where it couldn't be drawn, and the cover is then plain
  useEffect(() => {
    if (!standsOn) return undefined;
    let open = true;
    const lay = (data) => { if (open) { open = false; setGround({ of: standsOn, data }); } };
    const asked = setTimeout(() => {
      if (!studio.current) { lay(null); return; }
      studio.current.cover({ photo, look }).then(({ data }) => lay(data)).catch(() => lay(null));
    }, SETTLES);
    const late = setTimeout(() => lay(null), DRAWN);
    return () => { open = false; clearTimeout(asked); clearTimeout(late); };
  }, [standsOn]);
  const laid = !standsOn || (!!ground && ground.of === standsOn);
  return {
    look, laid, ground: standsOn && laid ? ground.data : null, of: [paint.colour, paint.hue, standsOn, laid].join('|'),
    choices: (
      <>
        <Section title="Colour" footer="Used for the cover, and for your side on every page.">
          <Panel><Colours {...paint} onChange={(p) => { setPaint((was) => ({ ...was, ...p })); choose(p); }} /></Panel>
        </Section>
        <Section title="Cover background">
          <Panel><Backgrounds value={photo} look={look} onChange={(v) => { setPhoto(v); choose({ cover: v }); }} /></Panel>
        </Section>
      </>
    ),
    unseen: standsOn ? <View style={own.unseen} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Studio ref={studio} content={null} /></View> : null,
  };
}

/* What is made is handed to iOS to send, save or print. Made of the same things again, it is the same file. */
export function useMaking(make, waits, of) {
  const [sharing, setSharing] = useState(previewMake); // Share Report was tapped, and it is being made
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!sharing || waits) return undefined;
    let open = true;
    make()
      .then(({ uri }) => { if (!open) return; setSharing(false); if (uri) Share.share({ url: uri }).catch(() => {}); })
      .catch(() => { if (open) { setSharing(false); setFailed(true); } });
    return () => { open = false; };
  }, [sharing, waits, of]);
  return { sharing, failed, share: () => { setFailed(false); setSharing(true); } };
}

/* The cover whole, as large as its room lets it be: its choices are made with all of it in view, the code at its foot too. */
export function useSheetOf(over = 0) {
  const { kind, h, mid, pad } = useShape();
  const across = usePaneWidth(true, false);
  const room = kind === 'open' ? h - pad.t - 60 - pad.b : kind === 'low' ? h - pad.t - 60 - pad.b - 92 : kind === 'tall' ? mid - pad.t - 60 - 12 : h - pad.t - 60 - pad.b - 152 - over; // low: clear of where the page fades under its button
  const tall = Math.round(Math.min(room, (across * PAPER.h) / PAPER.w));
  return { height: tall, width: Math.round((tall * PAPER.w) / PAPER.h), alignSelf: 'center' };
}

export function Leaf({ html, label, sized, failed, children }) {
  const T = useType();
  const s = useS();
  return (
    <View style={[s.frame, sized]}>
      {failed ? <View style={s.wait}><Tx style={[T.say, s.words]} accessibilityLiveRegion="polite">The report couldn’t be made. Free some space on this iPhone, then try again.</Tx></View>
        : <Cover html={html} label={label} style={s.pages} />}
      {children}
    </View>
  );
}
// notes: how far Coach's Notes are, { n, of }, while they are written (coached.js): what is waited for says what it is and how much of it is done
export const Making = ({ sharing, failed, share, notes }) => (failed ? <Go title="Try Again" onPress={share} /> : <Go title={!sharing ? 'Share Report' : notes ? (notes.n ? `Writing the Notes, ${notes.n} of ${notes.of - 1}…` : 'Reading the Figures…') : 'Making the Report…'} icon={ShareIcon} disabled={sharing} onPress={share} />);

// the studio draws the cover's photograph: nothing of it is to be seen
const own = StyleSheet.create({ unseen: { position: 'absolute', left: 0, top: 0, width: 2, height: 2, opacity: 0.01 } });
const useS = themed((C) => StyleSheet.create({
  // a sheet of paper on the page, in light and in dark: a line at its edge in light, where the page is nearly as white
  frame: { borderRadius: 14, overflow: 'hidden', backgroundColor: PAGE, borderWidth: C.dark ? 0 : StyleSheet.hairlineWidth, borderColor: 'rgba(15,21,18,.18)' },
  pages: { flex: 1 },
  wait: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  words: { textAlign: 'center', color: INK },
}));
