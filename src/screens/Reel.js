/* A match's reel: it plays as it will be, with its colours, its sound and its sections to choose (Francisco, 25 December 2026: "See
   like the tennis broker where you can pick sections to build your own reel"). Making it has its
   story written, records the narrator and composes the song first, where they are asked for and there is a key for it, then films it on this iPhone in the time it takes to play.
   Then it is watched here, with its sound (26 December 2026: "once itself ready, allow me to watch it with sound on the app"),
   and handed to iOS's share sheet. The film itself is sent nowhere until then. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Share, StyleSheet, View } from 'react-native';
import { bytes, have } from '../../modules/umpire';
import { colourOf, lookOf, USUAL_HUE } from '../core/looks';
import { sideLabels } from '../core/match';
import { backgroundOf } from '../core/photographs';
import { statsFor } from '../core/players';
import { NAMES } from '../core/stream';
import { askedOf } from '../core/writers';
import { statsOf } from '../core/stats';
import { narrated, spokenIn } from '../core/narrator';
import { cuesOf, MUSIC, reelOf, sectionsOf, ticked } from '../core/reel';
import { OWN, songStyle, songToStart } from '../core/songs';
import { scoreOf } from '../core/soundtrack';
import { soundSeconds } from '../core/sound';
import { deliveryOf, named, plotOf } from '../core/story';
import { styleOf } from '../core/styles';
import { stayAwake } from '../awake';
import { keyNow } from '../elevenlabs';
import { choices, choose, forgetLines, recordedFor, recordingOf, recordLine, tidy, useStory } from '../narrator';
import { previewHearing, previewKeys, previewMade, previewMake, previewMaking, previewPane, previewScreen } from '../preview';
import { composeSong, composing, keepSong, keptSongs, songById, songData, songFor } from '../songs';
import { useMatch } from '../trial';
import { canSay, useUmpire } from '../umpire';
import { Studio } from '../ui/Studio';
import { Backgrounds } from '../ui/backgrounds';
import { Panel } from '../ui/card';
import { Colours } from '../ui/colours';
import { CloseIcon, ShareIcon } from '../ui/icons';
import { Go, Row, Rows, Section, SwitchRow, Tx, useReduceMotion } from '../ui/kit';
import { Making, reelGround } from '../ui/making';
import { useNamed } from '../ui/named';
import { Page, useShape } from '../ui/page';
import { useKinds } from '../ui/shared';
import { themed, useType } from '../ui/theme';
import { useConditions } from '../weather';
import { beganAt, dayOf, stampOf } from '../when';
import { Place, placeSaid } from './ReelPlace';
import { Log, Story, Teller, UNSUNG, unwritten, useSongs } from './ReelSound';

const there = (id) => have([id]).size === 1;
export const WRONG = {
  away: 'Umpire has to stay in front while the reel is made. Try again.',
  unsupported: 'This iPhone can’t make a reel. It needs iOS 16.4 or later.',
  full: 'The reel couldn’t be saved. Free some space on this iPhone, then try again.',
};
// what stopped the narrator (elevenlabs.js speech), and what to do about it
const UNSAID = {
  offline: 'The narrator couldn’t be recorded: ElevenLabs couldn’t be reached. Try again, or turn Read Aloud off.',
  busy_there: 'The narrator couldn’t be recorded: ElevenLabs is busy. Try again in a moment.',
  spent: 'The narrator couldn’t be recorded: your ElevenLabs account has no credits left. Turn Read Aloud off to make the reel without it.',
  refused: 'The narrator couldn’t be recorded: ElevenLabs didn’t accept your key. Paste it again in Settings, or turn Read Aloud off.',
  novoice: 'The narrator couldn’t be recorded: your ElevenLabs account has no voice called The Tennis Broker. Turn Read Aloud off to make the reel without it.',
  none: 'The narrator needs your ElevenLabs key. Add it in Settings, or turn Read Aloud off.',
  full: 'The narrator couldn’t be saved. Free some space on this iPhone, then try again.',
};
/* The umpire's calls as they are said in this reel: which recordings, one take each, and how long they last. They are read
   as the page opens, so that the reel shown is timed as the one made will be. */
function useCalls(match, plot) {
  const [calls, setCalls] = useState(() => new Map());
  useEffect(() => {
    if (!plot) return undefined;
    let open = true;
    Promise.all(plot.calls.map(async (c) => {
      const data = await Promise.all(c.say.filter(there).map((id) => bytes(id)));
      return [c.id, { seconds: data.reduce((n, d) => n + soundSeconds(d), 0) || null, data: data.filter(Boolean) }];
    })).then((all) => { if (open) setCalls(new Map(all)); });
    return () => { open = false; };
  }, [plot]);
  return calls;
}
/* The music this build has: 1.0.0 (5), which updates reach too, was made with three of the tracks. */
let known = null;
function useTracks() {
  const [tracks, setTracks] = useState(known || MUSIC);
  useEffect(() => {
    if (!known && !previewScreen) bytes('music_15').then((x) => { known = x ? MUSIC : [25, 30, 40]; setTracks(known); });
  }, []);
  return tracks;
}

export default function Reel({ go, back, id }) {
  const { match } = useMatch(id);
  return match ? <Of key={id} {...{ go, back, match }} /> : null;
}
function Of({ go, back, match }) {
  const { matches, recorded } = useUmpire();
  const minutes = useMemo(() => statsOf(match).minutes, [match]);
  const where = useConditions(match, minutes);
  const { shown, initials, row } = useNamed(match);
  // with initials, how they met before is still found by their names, and the umpire's calls are those that name nobody
  const plot = useMemo(() => {
    const full = plotOf(match, { matches, heard: initials ? () => false : canSay, scene: where.scene });
    return full && initials ? { ...full, sides: plotOf(shown).sides } : full;
  }, [match, shown, initials, recorded, where.scene]);
  return plot ? <Build {...{ go, back, match: shown, plot, where, names: row }} /> : null;
}

const headOf = (id) => [dayOf(id), beganAt(id).time].filter(Boolean).join(', '); // the reel's header
const mmss = (n) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;

function Build({ go, back, match, plot, where, names }) {
  const T = useType();
  const s = useS();
  const still = useReduceMotion();
  const shape = useShape();
  const { h } = shape;
  const last = useMemo(choices, []);
  // the Watch's own figures are asked for each time: a reel never shows them because the one before did
  const [chosen, setChosen] = useState(() => ticked(last, statsFor(match)));
  const [paint, setPaint] = useState({ colour: colourOf(last.colour), hue: Number.isFinite(last.hue) ? last.hue : USUAL_HUE });
  const [photo, setPhoto] = useState(() => backgroundOf(last.photo));
  const [style, setStyle] = useState(() => styleOf(last.style).id);
  const [music, setMusic] = useState(() => (previewScreen ? last.music || OWN.id : songToStart(last.music, songFor(match.id, last.music), keptSongs()))); // core/songs.js
  const [asked, setAsked] = useState(() => askedOf(last));
  const [umpire, setUmpire] = useState(last.umpire !== false);
  const [narrator, setNarrator] = useState(last.narrator !== false);
  const [voiced, setVoiced] = useState(previewKeys); // there is an ElevenLabs key
  const [pane, setPane] = useState(previewPane); // 'story', 'narrator', 'music' or 'place', open in the place of the rows
  const [hearing, setHearing] = useState(previewHearing ? { id: previewHearing, ms: 30000 } : null); // the song playing by itself, { id, ms }
  const [making, setMaking] = useState(null); // { story: true }, { recording: done, of }, { song: its title } or { at: 0 to 1 }
  const [made, setMade] = useState(null); // { uri, film (the reel it is of), gap, song (composed for it) }
  const [note, setNote] = useState('');
  const [heard, setHeard] = useState(0); // lines recorded since the page opened
  const studio = useRef(null);
  const stopped = useRef(false);
  const stopWaiting = useRef(() => {});
  const calls = useCalls(match, plot);
  const tracks = useTracks();
  const story = useStory({ match, plot, chosen, umpire, style, asked });

  const speaks = narrator && voiced;
  const textOf = (part) => deliveryOf(part, plot, style);
  const look = lookOf(paint.colour, paint.hue);
  const ground = useMemo(() => reelGround(look), [paint.colour, paint.hue]); // of the space it is made in
  const options = {
    lines: story.lines, title: story.title, umpire, narrator: speaks, tracks, look, photo,
    seconds: (part) => (part.who === 'umpire' ? (calls.get(part.call) || {}).seconds : part.who === 'narrator' ? recordedFor(textOf(part)) : null),
  };
  const reelNow = (told) => reelOf(match, plot, { chosen, day: headOf(match.id), ...options, ...told });
  const on = [story.lines, umpire, speaks, tracks, calls, chosen, heard, look, photo];
  const reel = useMemo(() => reelNow(), on);
  const sections = useMemo(() => sectionsOf(match, plot, options).filter((x) => x.there), on);
  const film = made ? made.film : reel;
  const seconds = Math.round(film.ms / 1000);
  const about = { match: match.id, label: `${sideLabels(match.setup).join(' v ')}, ${dayOf(match.id)}` };
  // the song this reel is set to, where it is here: null for the app's own track, none, or one still to be composed
  const songOf = (id) => (id.startsWith('song:') ? songById(id.slice(5)) : id === OWN.id || id === 'none' ? null : songFor(match.id, id));
  const toCompose = music !== OWN.id && music !== 'none' && !songOf(music);
  const musicTitle = music === 'none' ? 'None' : (songStyle(music.startsWith('song:') ? (songOf(music) || {}).style : music) || OWN).title;

  useEffect(() => { if (!previewScreen) keyNow().then((k) => setVoiced(!!k.key)).catch(() => {}); }, []);
  useEffect(() => {
    // a simulator asked to make one as it opens, or shown it as it is once made (preview.js)
    if (previewMade) setMade({ uri: null, film: reel, gap: null, song: null });
    if (previewMaking) setMaking(previewMaking === 'story' ? { story: true } : previewMaking === 'record' ? { recording: 3, of: 8 } : previewMaking === 'song' ? { song: 'Grass Court' } : { at: 0.42 });
    const asked = previewMake ? setTimeout(make, 4000) : null;
    return () => { clearTimeout(asked); stopped.current = true; stopWaiting.current(); stayAwake(false); };
  }, []);
  // once it is on the page, after the studio has been shown the same reel
  useEffect(() => { if (made && studio.current) studio.current.play(still); }, [made && made.film]);

  const pick = (x) => {
    const next = chosen.includes(x) ? chosen.filter((y) => y !== x) : [...chosen, x];
    setChosen(next);
    choose({ chosen: next.filter((y) => y !== 'body'), ...(x === 'serve' ? { serve: next.includes(x) } : null) });
  };
  const set = (what, to) => (v) => { to(v); choose({ [what]: v }); };
  const hush = () => { if (hearing) { setHearing(null); studio.current.hear(null); } };
  const songs = useSongs({
    music, setMusic: (v) => { hush(); set('music', setMusic)(v); }, voiced, ...about, seconds: reel.ms / 1000, score: () => scoreOf(reel, plot, style), hearing, go,
    hear: async (id) => {
      if (hearing && hearing.id === id) { hush(); return; }
      const own = id === OWN.id;
      const data = own ? await bytes(`music_${reel.music}`) : songData(songOf(id));
      if (!data) return;
      setHearing({ id, ms: (own ? reel.music : songOf(id).seconds) * 1000 });
      studio.current.hear(data);
    },
  });
  const close = () => { hush(); setPane(null); };

  async function make() {
    hush();
    setPane(null);
    setMade(null);
    setNote('');
    stopped.current = false;
    stayAwake(true);
    try {
      // whoever stops it doesn't wait for what they stopped
      const orStopped = (asked) => Promise.race([asked, new Promise((ok) => { stopWaiting.current = () => ok({ state: 'cancelled' }); })]);
      let told = null; // the story as it is once it has been written: what is on the page is still the one before
      if (story.due) {
        setMaking({ story: true });
        const got = await orStopped(story.write());
        if (got.state !== 'ready') { if (got.state !== 'cancelled') setNote(unwritten(got)); return; }
        told = { lines: got.lines, title: got.title };
      }
      let next = reelNow(told);
      if (speaks) {
        const got = await narrated({ reelNow: () => reelNow(told), textOf, there: (t) => recordedFor(t) != null, record: recordLine, onProgress: (done, of) => setMaking({ recording: done, of }), cancelled: () => stopped.current });
        setHeard((n) => n + 1);
        if (got.state !== 'ready') { if (got.state !== 'cancelled') setNote(UNSAID[got.state] || UNSAID.offline); return; }
        next = got.reel;
      }
      let song = songOf(music);
      if (toCompose || composing(match.id, music)) {
        setMaking({ song: musicTitle });
        const got = await orStopped(composeSong(music, next.ms / 1000, about, scoreOf(next, plot, style)));
        if (got.state !== 'ready') { if (got.state !== 'cancelled') setNote(UNSUNG[got.state] || UNSUNG.failed); return; }
        song = got.song;
      }
      setMaking({ at: 0 });
      const track = song ? songData(song) : music === 'none' ? null : await bytes(`music_${next.music}`);
      const cues = cuesOf(next, (part) => {
        if (part.who === 'umpire') return (calls.get(part.call) || {}).data;
        const mine = recordingOf(textOf(part));
        return mine ? [mine] : [];
      });
      const done = await studio.current.make({ content: next, name: `Umpire ${stampOf(match.id)}`, music: track, cues, onProgress: (at) => setMaking({ at }) });
      if (done.silent) setNote('The sound couldn’t be played, so this reel has none.');
      else if (song && done.gap != null) setNote(`The song falls quiet for a moment at ${mmss(done.gap)}. Compose another if you’d rather it didn’t.`);
      setMade({ uri: done.uri, film: next, song: song && song.match === match.id ? song : null });
      tidy();
    } catch (e) {
      if (e.message !== 'cancelled') setNote((WRONG[e.message] || 'The reel couldn’t be made. Try again.') + (previewMake ? ` (${e.message}${e.more ? `: ${e.more}` : ''})` : '')); // a simulator's picture says why
    } finally {
      stayAwake(false);
      setMaking(null);
    }
  }
  const stop = () => { stopped.current = true; stopWaiting.current(); if (making && making.at != null) studio.current.cancel(); };
  const share = () => { if (made.uri) Share.share({ url: made.uri }).catch(() => {}); };
  const again = () => { forgetLines(spokenIn(made.film).map(textOf)); make(); };
  // what making it will spend, where it spends anything
  const lines = speaks ? spokenIn(reel).filter((p) => story.due || recordedFor(textOf(p)) == null).length : 0;
  const spends = [lines && `${lines} ${lines === 1 ? 'line' : 'lines'} to record`, toCompose && 'a song to compose'].filter(Boolean).join(' and ');
  const costs = [story.due && `${NAMES[story.writer]} writes the story as you make the reel.`, spends && `This uses your ElevenLabs credits: ${spends}.`].filter(Boolean).join(' ');

  const { kind, mid, pad } = shape;
  // whole on its half of an open Duo, or beside its button; first in a column, with the list started under it, and less of it
  // while something is chosen from a long one
  const tall = Math.round(kind === 'open' ? h - pad.t - 60 - pad.b : kind === 'low' ? h - pad.t - 60 - pad.b - 72 : kind === 'tall' ? mid - pad.t - 60 - 12 : pane && !making && !made ? h * 0.36 : Math.min(460, h * 0.5, making ? h - pad.t - 386 : h)); // while it's made, what is happening shows under it
  const said = note ? <Tx style={T.say} accessibilityLiveRegion="polite">{note}</Tx> : null;
  // one of the three things a match is shared as, until this one is being made or looked into
  const kinds = useKinds('reel', go, match.id, !making && !made && !pane);
  let foot = <Go title="Make the Reel" onPress={make} />;
  let right = (
    <View style={s.parts}>
      {kinds.first}
      {said}
      <Section title="Colour" footer="Used for your side and the background. The other side stays white.">
        <Panel><Colours {...paint} onChange={(p) => { setPaint((was) => ({ ...was, ...p })); choose(p); }} /></Panel>
      </Section>
      <Section title="Background">
        <Panel><Backgrounds value={photo} look={look} onChange={set('photo', setPhoto)} /></Panel>
      </Section>
      {names}
      <Section title="Story and sound" footer={costs || null}>
        <Rows>
          <Row title="Story" value={story.pasted ? 'By Your AI' : story.theirs ? `By ${NAMES[story.theirs]}` : story.due ? 'To Be Written' : 'Umpire’s Own'} opens onPress={() => setPane('story')} label={`Story, ${story.pasted ? 'written by your own AI' : story.theirs ? `written by ${NAMES[story.theirs]}` : story.due ? `to be written by ${NAMES[story.writer]}` : 'Umpire’s own'}`} />
          <Row title="Narrator" detail={speaks ? null : 'On screen, not read aloud'} value={styleOf(style).title} opens onPress={() => setPane('narrator')} />
          <Row title="Music" value={musicTitle} opens onPress={() => setPane('music')} />
          <SwitchRow title="The Umpire’s Calls" value={umpire} onChange={set('umpire', setUmpire)} />
        </Rows>
      </Section>
      {where.can ? (
        <Section title="The match" footer={where.place ? null : 'Add the venue to show the weather in the reel.'}>
          <Rows><Row title="Venue" value={placeSaid(where)} opens onPress={() => setPane('place')} label={`Venue, ${placeSaid(where)}`} /></Rows>
        </Section>
      ) : null}
      <Section title="In the reel" footer={sections.some((x) => x.id === 'body') ? 'Your Effort shows your heart rate and calories. It’s left out unless you choose it for each reel.' : 'Every reel ends on the result.'}>
        <Rows>
          {sections.map((x) => <Row key={x.id} title={x.title} value={`${Math.round(x.ms / 1000)} sec`} onPress={() => pick(x.id)} label={`${x.title}, ${Math.round(x.ms / 1000)} seconds`} ticked={chosen.includes(x.id)} />)}
        </Rows>
      </Section>
    </View>
  );
  if (making) {
    const log = making.story ? story.writing : null; // what Claude is at, as it happens
    const line = log && log.steps[log.steps.length - 1].at === 'lines' ? log.steps[log.steps.length - 1] : null;
    const far = line ? (line.n - 0.5) / line.of : making.at != null ? making.at : making.of ? making.recording / making.of : null;
    const slow = making.song || (making.story && !line); // nothing says how far along it is
    const what = making.at != null ? 'Making the reel' : making.story ? 'Writing the story' : making.song ? `Composing ${making.song}` : 'Recording the narrator';
    foot = <Go title="Cancel" icon={CloseIcon} onPress={stop} />;
    right = (
      <View style={s.making} accessible={!log} accessibilityRole="progressbar" accessibilityLabel={what} accessibilityValue={slow ? undefined : { min: 0, max: 100, now: Math.round(far * 100) }}>
        <Tx style={T.name}>{`${what}…`}</Tx>
        <Tx style={[T.say, T.num]}>{making.at != null ? `${Math.max(0, Math.ceil(seconds * (1 - making.at)))} seconds left. Keep Umpire open.` : making.story ? 'Keep Umpire open.' : slow ? 'This takes a minute or two. Keep Umpire open.' : `${making.recording} of ${making.of}`}</Tx>
        <View style={s.track}>{slow ? <Working still={still} style={s.done} /> : <View style={[s.done, { width: `${far * 100}%` }]} />}</View>
        {log ? <Log {...log} /> : null}
      </View>
    );
  } else if (made) {
    const kept = made.song && songById(made.song.id);
    foot = <Go title="Share" icon={ShareIcon} onPress={share} />;
    right = (
      <View style={s.parts}>
        <View style={s.ready}>
          <Tx style={T.name} accessibilityRole="header">Your reel is ready.</Tx>
          {said || <Tx style={T.say}>Watch it here, then share it.</Tx>}
        </View>
        <Section footer={speaks ? 'If a line didn’t come out right, record the narrator again. This uses your ElevenLabs credits.' : null}>
          <Rows>
            <Row title="Edit Reel" step onPress={() => { setMade(null); setNote(''); }} />
            {speaks ? <Row title="Record the Narrator Again" step onPress={again} /> : null}
            {kept ? <SwitchRow title="Keep the Song" detail={`${songStyle(kept.style).title}, for other reels`} value={kept.kept} onChange={(v) => { keepSong(kept.id, v); setMade({ ...made }); }} /> : null}
          </Rows>
        </Section>
      </View>
    );
  } else if (pane) {
    foot = <Go title="Done" onPress={close} />;
    right = pane === 'music' ? songs.list : pane === 'place' ? <Place where={where} /> : pane === 'story' ? <Story {...{ story: { ...story, lines: story.lines.map((l) => ({ ...l, words: named(l.line, plot) })) }, go }} setWriter={set('writer', setAsked)} />
      : <Teller {...{ style, narrator, voiced, go }} setStyle={set('style', setStyle)} setNarrator={set('narrator', setNarrator)} />;
  }
  // a place is typed: where the page is one column the film gives way to it, or the keyboard would lie over what is found
  const alone = pane === 'place' && !making && !made && !shape.side;
  return (
    <>
      <Page
        onBack={() => { if (making) stop(); if (pane) close(); else back(); }}
        bar={`${seconds} seconds`}
        over
        within={making ? 'making' : made ? 'made' : pane}
        left={<>{kinds.above}<View style={[s.film, { height: tall }, alone && s.away]}><Studio ref={studio} content={film} still={still && !(making && making.at != null)} label={made ? 'Your reel' : null} onHeard={() => setHearing(null)} style={s.view} /><Making show={!!making} colours={ground} accent={look.accent} /></View>{alone ? right : null}</>}
        foot={foot}
        right={alone ? null : right}
      />
      {songs.asked}
    </>
  );
}

// Something that takes a while, with nothing to say how far along it is: a light going to and fro (Reduce Motion: a bar half full).
function Working({ still, style }) {
  const at = useRef(new Animated.Value(0)).current;
  const [w, setW] = useState(0);
  useEffect(() => {
    if (still || !w) return undefined;
    const run = Animated.loop(Animated.timing(at, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== 'web' }));
    run.start();
    return () => run.stop();
  }, [still, w]);
  const x = at.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, w * 0.65, 0] });
  return <View onLayout={(e) => setW(e.nativeEvent.layout.width)}><Animated.View style={[style, { width: still ? '50%' : '35%', transform: still ? [] : [{ translateX: x }] }]} /></View>;
}

const useS = themed((C) => StyleSheet.create({
  film: { alignSelf: 'center', aspectRatio: 9 / 16, borderRadius: 26, overflow: 'hidden', backgroundColor: '#0F1512', borderWidth: C.dark ? 1 : 0, borderColor: C.line },
  away: { display: 'none' },
  view: { flex: 1 },
  parts: { gap: 30 },
  ready: { gap: 8 },
  making: { gap: 14, paddingTop: 8 },
  track: { height: 6, borderRadius: 3, backgroundColor: C.fill, overflow: 'hidden' },
  done: { height: 6, borderRadius: 3, backgroundColor: C.you },
}));
