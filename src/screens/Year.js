/* Your Year (core/year.js, studio/year.js): a year of matches as a picture or as a reel with music, in the colour chosen for the reels.
   Both are made on this iPhone and handed to iOS's share sheet, and are sent nowhere until then. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { bytes } from '../../modules/umpire';
import { yearOf, yearsOf } from '../core/history';
import { colourOf, lookOf, USUAL_HUE } from '../core/looks';
import { backgroundOf } from '../core/photographs';
import { yearInWords, yearNamed, yearPicture, yearReel } from '../core/year';
import { stayAwake } from '../awake';
import { choices, choose } from '../narrator';
import { previewMade, previewMaking, previewPane } from '../preview';
import { useUmpire } from '../umpire';
import { Studio } from '../ui/Studio';
import { Backgrounds } from '../ui/backgrounds';
import { Panel } from '../ui/card';
import { Colours } from '../ui/colours';
import { CloseIcon, ShareIcon } from '../ui/icons';
import { Choice, Go, Row, Rows, Section, SwitchRow, Tx, useReduceMotion } from '../ui/kit';
import { Making, reelGround } from '../ui/making';
import { Names, namesChosen } from '../ui/named';
import { Page, usePaneWidth, useShape } from '../ui/page';
import { themed, useType } from '../ui/theme';
import { WRONG } from './Reel';

let kept = 'picture'; // which of the two was made last

export default function Year({ back, id }) {
  const T = useType();
  const s = useS();
  const still = useReduceMotion();
  const { kind, h, mid, pad } = useShape();
  const room = usePaneWidth(true, false);
  const { matches } = useUmpire();
  const years = useMemo(() => yearsOf(matches).filter((y) => yearOf(matches, y)), [matches]);
  const [picked, setPicked] = useState(Number(id) || null);
  const which = years.includes(picked) ? picked : years[0];
  const last = useMemo(choices, []);
  const [as, setAs] = useState(previewPane === 'reel' ? 'reel' : kept);
  const [paint, setPaint] = useState({ colour: colourOf(last.colour), hue: Number.isFinite(last.hue) ? last.hue : USUAL_HUE });
  const [photo, setPhoto] = useState(() => backgroundOf(last.photo));
  const [names, setNames] = useState(namesChosen);
  const [music, setMusic] = useState(true);
  const [making, setMaking] = useState(null); // how much of the reel is filmed, 0 to 1
  const [made, setMade] = useState(null); // { uri, film }
  const [note, setNote] = useState('');
  const studio = useRef(null);
  const busy = useRef(false);
  const year = useMemo(() => (which ? yearNamed(matches, which, names) : null), [matches, which, names]);
  const look = lookOf(paint.colour, paint.hue);
  const ground = useMemo(() => reelGround(look), [paint.colour, paint.hue]); // of the space the reel is made in
  const reel = as === 'reel';
  const picture = useMemo(() => (year ? yearPicture(year, { look }) : null), [year, look]);
  const film = useMemo(() => (year ? yearReel(year, { look, photo }) : null), [year, look, photo]);
  useEffect(() => { if (previewMade && film) setMade({ uri: null, film }); if (previewMaking) setMaking(0.42); return () => stayAwake(false); }, []);
  // once it is on the page, after the studio has been shown the same reel
  useEffect(() => { if (made && studio.current) studio.current.play(still); }, [made]);
  if (!year) return <Page title="Your Year" onBack={back} left={<Tx style={T.say}>Your year comes once you’ve played two matches in it.</Tx>} />;

  const name = `Umpire ${which}`;
  const share = async () => {
    if (busy.current) return;
    busy.current = true;
    setNote('');
    try {
      const { uri } = made ? made : await studio.current.picture(name);
      if (uri) await Share.share({ url: uri }).catch(() => {});
    } catch (e) {
      setNote(e.message === 'full' ? 'The picture couldn’t be saved. Free some space on this iPhone, then try again.' : 'The picture couldn’t be made. Try again.');
    } finally {
      busy.current = false;
    }
  };
  const make = async () => {
    setNote('');
    stayAwake(true);
    setMaking(0);
    try {
      const done = await studio.current.make({ content: film, name, music: music ? await bytes(`music_${film.music}`) : null, cues: [], onProgress: setMaking });
      if (done.silent && music) setNote('The sound couldn’t be played, so this reel has none.');
      setMade({ uri: done.uri, film });
    } catch (e) {
      if (e.message !== 'cancelled') setNote(WRONG[e.message] || 'The reel couldn’t be made. Try again.');
    } finally {
      stayAwake(false);
      setMaking(null);
    }
  };
  const change = (set) => (v) => { setMade(null); setNote(''); set(v); };

  const filming = making != null;
  const most = kind === 'open' ? h - pad.t - 60 - pad.b : kind === 'low' ? h - pad.t - 60 - pad.b - 72 : kind === 'tall' ? mid - pad.t - 60 - 12 : h * 0.5;
  // the same height for both, so that nothing under them moves as one gives way to the other
  const tall = Math.floor(Math.min(most, 520, room * 1.25));
  const foot = filming ? <Go title="Cancel" icon={CloseIcon} onPress={() => studio.current.cancel()} /> : reel && !made ? <Go title="Make the Reel" onPress={make} /> : <Go title="Share" icon={ShareIcon} onPress={share} />;
  const seconds = Math.round(film.ms / 1000);
  return (
    <Page
      onBack={() => { if (filming) studio.current.cancel(); back(); }}
      bar="Your Year"
      over
      within={filming ? 'making' : made ? 'made' : null}
      left={<View style={[s.frame, { height: tall, width: Math.floor(tall * (reel ? 9 / 16 : 0.8)) }]}><Studio key={as} ref={studio} content={reel ? (made ? made.film : film) : picture} still={!reel || (still && !filming)} label={reel ? (made ? 'Your reel' : null) : yearInWords(picture)} style={s.view} /><Making show={filming} colours={ground} accent={look.accent} /></View>}
      foot={foot}
      right={filming ? (
        <View style={s.making} accessible accessibilityRole="progressbar" accessibilityLabel="Making the reel" accessibilityValue={{ min: 0, max: 100, now: Math.round(making * 100) }}>
          <Tx style={T.name}>Making the reel…</Tx>
          <Tx style={[T.say, T.num]}>{`${Math.max(0, Math.ceil(seconds * (1 - making)))} seconds left. Keep Umpire open.`}</Tx>
          <View style={s.track}><View style={[s.done, { width: `${making * 100}%` }]} /></View>
        </View>
      ) : (
        <View style={s.parts}>
          <View style={s.top}>
            <Choice label="What to make" value={as} onChange={change((v) => { kept = v; setAs(v); })} options={[['picture', 'Picture'], ['reel', 'Reel']]} />
            {years.length > 1 ? <Choice label="Which year" value={String(which)} onChange={change((v) => setPicked(Number(v)))} options={years.slice(0, 4).map((y) => [String(y), String(y)])} /> : null}
          </View>
          {made ? <Tx style={T.name} accessibilityLiveRegion="polite">Your reel is ready.</Tx> : null}
          {note ? <Tx style={T.say} accessibilityLiveRegion="polite">{note}</Tx> : null}
          {made ? <Rows><Row title="Edit Reel" step onPress={() => { setMade(null); setNote(''); }} /></Rows> : (
            <>
              <Section title="Colour"><Panel><Colours {...paint} onChange={(p) => { setPaint((was) => ({ ...was, ...p })); choose(p); }} /></Panel></Section>
              {reel ? <Section title="Background"><Panel><Backgrounds value={photo} look={look} onChange={(v) => { setPhoto(v); choose({ photo: v }); }} /></Panel></Section> : null}
              <Names value={names} onChange={(v) => { setNames(v); choose({ names: v, initials: v === 'initials' }); }} footer={reel ? null : 'What Apple Watch measures is never included.'} />
              {reel ? <Section footer="What Apple Watch measures is never included."><Rows><SwitchRow title="Music" value={music} onChange={setMusic} /></Rows></Section> : null}
            </>
          )}
        </View>
      )}
    />
  );
}

const useS = themed((C) => StyleSheet.create({
  frame: { alignSelf: 'center', borderRadius: 22, overflow: 'hidden', backgroundColor: '#0F1512', borderWidth: C.dark ? 1 : 0, borderColor: C.line },
  view: { flex: 1 },
  parts: { gap: 30 },
  top: { gap: 12 },
  making: { gap: 14, paddingTop: 8 },
  track: { height: 6, borderRadius: 3, backgroundColor: C.fill, overflow: 'hidden' },
  done: { height: 6, borderRadius: 3, backgroundColor: C.you },
}));
