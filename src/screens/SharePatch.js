/* A patch to share (core/bag.js, studio/bag.js): on the tennis bag as a story or a post, or the patch alone as a sticker, made on this iPhone as a
   match's picture is (Picture.js) and handed to iOS's share sheet; or the whole bag (id 'bag'), as a story or a post (Francisco, 1 January 2027:
   "achievements should be shareable too as that's the player whole bag"). A story can be a video as well, with a ball (core/bag.js filmOf), made and watched
   here as a reel is. The bag's colour is the one it has in Achievements, and is changed there too. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { bytes } from '../../modules/umpire';
import { useAchievements, useBagColour } from '../achievements';
import { patchOf } from '../core/achievements';
import { stayAwake } from '../awake';
import { BAG, filmOf, heardIn, saidOf, sharedOf, wholeOf } from '../core/bag';
import { resultOf } from '../core/match';
import { shapeOf, SHAPES } from '../core/picture';
import { choices, choose } from '../narrator';
import { previewMade, previewMake, previewMaking, previewScreen } from '../preview';
import { useShown } from '../shown';
import { Studio } from '../ui/Studio';
import { Soft } from '../ui/bag';
import { Panel } from '../ui/card';
import { Colours } from '../ui/colours';
import { Filming } from '../ui/filming';
import { CloseIcon, ShareIcon } from '../ui/icons';
import { Choice, Go, Row, Rows, Section, SwitchRow, Tx, useReduceMotion } from '../ui/kit';
import { useNamed } from '../ui/named';
import { PatchPicture } from '../ui/patch';
import { Page, usePaneWidth, useShape } from '../ui/page';
import { themed, useType } from '../ui/theme';
import { fileDay, stampOf } from '../when';

const WRONG = {
  away: 'Umpire has to stay in front while the video is made. Try again.',
  unsupported: 'This iPhone can’t make a video. It needs iOS 16.4 or later. You can still share a picture.',
  full: 'The video couldn’t be saved. Free some space on this iPhone, then try again.',
};
const ABOUT = { stay: 'Five seconds. A ball bounces in and comes to rest beside your bag.', past: 'Five seconds. A ball bounces past, then the picture moves in on your patch.' };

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
  const [as, setAs] = useState(() => (choices().bagAs === 'video' ? 'video' : 'picture'));
  const [voice, setVoice] = useState(() => choices().bagVoice !== false); // the umpire's call over a video
  const [music, setMusic] = useState(() => !!choices().bagMusic); // and the app's own track: none until asked for, as people have songs of their own to add
  const [making, setMaking] = useState(null); // how much of the video is filmed, 0 to 1
  const [made, setMade] = useState(null); // { uri }: the video just made of what is shown
  const [note, setNote] = useState('');
  const still = useReduceMotion();
  const studio = useRef(null);
  const busy = useRef(false);
  const [drawn, setDrawn] = useState(null);
  const { shown, row } = useNamed(match);
  const video = as === 'video' && shape.id === 'story';
  const content = useMemo(() => {
    const as = { day: fileDay(at), look, shape: shape.id };
    const picture = patch ? sharedOf(patch, { ...as, on, line: match ? (patch.many ? null : resultOf(shown).words) : patch.line }) : wholeOf(on, { ...as, won });
    return video ? filmOf(picture) : picture;
  }, [patch, on, shown, look, shape, video]);
  const name = `${patch ? patch.name : BAG} ${stampOf(at).slice(0, 10)}`;
  const share = async () => {
    if (busy.current) return;
    busy.current = true;
    setNote('');
    try {
      const { uri } = made || await studio.current.picture(name);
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
      const cues = heardIn(content, { ball: require('../studio/ball').default, calls: voice ? require('../studio/called').default : null });
      const done = await studio.current.make({ content, name, music: music ? await bytes('music_15') : null, cues, onProgress: setMaking });
      if (done.silent) setNote('The sound couldn’t be played, so this video has none.');
      setMade({ uri: done.uri });
    } catch (e) {
      if (e.message !== 'cancelled') setNote((WRONG[e.message] || 'The video couldn’t be made. Try again.') + (previewMake ? ` (${e.message}${e.more ? `: ${e.more}` : ''})` : '')); // a simulator's picture says why
    } finally {
      stayAwake(false);
      setMaking(null);
    }
  };
  const filming = making != null;
  // what is made is of what was chosen: anything else chosen, and it is to be made again
  useEffect(() => { setMade(null); setNote(''); }, [content]);
  useEffect(() => { if (made && studio.current) studio.current.play(still); }, [made]);
  useEffect(() => {
    if (previewMade) setMade({ uri: null });
    if (previewMaking) setMaking(0.42);
    const asked = previewScreen === 'sharepatch' && !previewMade && !previewMaking && (!video || previewMake) ? setTimeout(video ? make : share, 6000) : null;
    return () => { clearTimeout(asked); stayAwake(false); };
  }, []);
  const sticker = shape.id === 'sticker';
  const tall = content.tall;
  const most = kind === 'open' ? h - pad.t - 60 - pad.b : kind === 'low' ? h - pad.t - 60 - pad.b - 96 : kind === 'tall' ? mid - pad.t - 60 - 12 : h * (h < 720 ? 0.4 : 0.5); // (on a folded iPhone Duo, so that what can be made of it is in view)
  // the frame's own edge is round the picture: within it the picture wouldn't fit, and the photograph under it would show along its top and its foot
  const edge = sticker ? 0 : 2 * (StyleSheet.flatten(s.frame).borderWidth ?? 0);
  const wide = Math.floor(Math.min(room - edge, (most * 1080) / tall, 520));
  return (
    <Page
      onBack={() => { if (filming) studio.current.cancel(); back(); }}
      bar="Share"
      over
      within={filming ? 'making' : made ? 'made' : null}
      left={(
        <View style={[s.frame, sticker && s.bare, { width: wide + edge, height: (wide * tall) / 1080 + edge }]}>
          {/* a sticker is sewn as large as it is shared, which takes a moment: the patch is there until then */}
          {sticker && drawn !== content ? <PatchPicture id={patch.id} size={(wide * 1040) / 1080} style={{ position: 'absolute', left: (wide * 20) / 1080, top: (wide * 20) / 1080 }} /> : null}
          {sticker ? null : <Soft content={content} inside={1} />}
          {/* in a place of its own, over what is there until then */}
          <View style={s.view}><Studio ref={studio} content={content} still={!video || (still && !filming)} onDrawn={() => setDrawn(content)} label={made ? 'Your video' : saidOf(content)} style={s.view} /></View>
        </View>
      )}
      foot={filming ? <Go title="Cancel" icon={CloseIcon} onPress={() => studio.current.cancel()} /> : video && !made ? <Go title="Make the Video" onPress={make} /> : <Go title={video ? 'Share Video' : patch ? 'Share Patch' : 'Share Bag'} icon={ShareIcon} onPress={share} />}
      right={filming ? <Filming what="Making the video" seconds={Math.round(content.ms / 1000)} at={making} /> : made ? (
        <View style={s.parts}>
          <View style={s.ready}>
            <Tx style={T.name} accessibilityRole="header" accessibilityLiveRegion="polite">Your video is ready.</Tx>
            <Tx style={T.say}>{note || 'Watch it here, then share it.'}</Tx>
          </View>
          <Rows><Row title="Edit Video" step onPress={() => { setMade(null); setNote(''); studio.current.show(); }} /></Rows>
        </View>
      ) : (
        <View style={s.parts}>
          {note ? <Tx style={T.say} accessibilityLiveRegion="polite">{note}</Tx> : null}
          <Section title="Shape" footer={video ? ABOUT[content.film] : shape.about}>
            <View style={s.choices}>
              <Choice label="Shape" value={shape.id} onChange={(v) => { setShape(shapeOf(v)); choose({ shape: v }); }} options={shapes.map((x) => [x.id, x.title])} />
              {shape.id === 'story' ? <Choice label="What to make" value={as} onChange={(v) => { setAs(v); choose({ bagAs: v }); }} options={[['picture', 'Picture'], ['video', 'Video']]} /> : null}
            </View>
          </Section>
          {video ? (
            <Section title="Sound" footer={voice || music ? null : 'You hear only the ball, so there’s room for a song of your own.'}>
              <Rows>
                <SwitchRow title="Umpire’s Voice" value={voice} onChange={(v) => { setVoice(v); choose({ bagVoice: v }); }} />
                <SwitchRow title="Music" value={music} onChange={(v) => { setMusic(v); choose({ bagMusic: v }); }} />
              </Rows>
            </Section>
          ) : null}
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
  choices: { gap: 12 },
  ready: { gap: 8 },
}));
