/* A match's reel: it plays as it will be, with its sections to tick (Francisco, 25 December 2026: "See like the tennis broker
   where you can pick sections to build your own reel") and what is heard to choose. Making it records the narrator first,
   where there is a key to record with, then films it on this iPhone in the time it takes to play, and hands it to iOS's share
   sheet. The film itself is sent nowhere until then. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Share, StyleSheet, View } from 'react-native';
import { bytes, have } from '../../modules/umpire';
import { sayable, takes } from '../core/calls';
import { spokenNames } from '../core/match';
import { recordingsOf } from '../core/names';
import { narrated, spokenIn, wavSeconds } from '../core/narrator';
import { allSlots, cuesOf, MUSIC, reelOf, sectionsOf, USUAL } from '../core/reel';
import { deliveryOf, plotOf } from '../core/story';
import { stayAwake } from '../awake';
import { keyNow } from '../elevenlabs';
import { choices, choose, recordedFor, recordingOf, recordLine, tidy, useNarrator } from '../narrator';
import { pasted } from '../paste';
import { previewMake, previewScreen } from '../preview';
import { hasName, useUmpire } from '../umpire';
import { Studio } from '../ui/Studio';
import { useAsk } from '../ui/ask';
import { CloseIcon } from '../ui/icons';
import { Go, Row, Rows, Section, SwitchRow, Tx, useReduceMotion } from '../ui/kit';
import { Page, useShape } from '../ui/page';
import { themed, useType } from '../ui/theme';
import { dayOf, stampOf } from '../when';

const KEYS = 'https://platform.claude.com/settings/keys'; // where a Claude key is made
const there = (id) => have([id]).size === 1;
const WRONG = {
  away: 'Umpire has to stay in front while the reel is made. Try again.',
  unsupported: 'This iPhone can’t make a reel. It needs iOS 16.4 or later.',
  full: 'The reel couldn’t be saved. Free some space on this iPhone, then try again.',
};
// what stopped the narrator (elevenlabs.js speech), and what to do about it
const UNSAID = {
  offline: 'The narrator couldn’t be recorded: ElevenLabs couldn’t be reached. Try again, or turn Narrator off.',
  busy_there: 'The narrator couldn’t be recorded: ElevenLabs is busy. Try again in a moment.',
  spent: 'The narrator couldn’t be recorded: your ElevenLabs account has no credits left. Turn Narrator off to make the reel without it.',
  refused: 'The narrator couldn’t be recorded: ElevenLabs didn’t accept your key. Paste it again in Voice, or turn Narrator off.',
  novoice: 'The narrator couldn’t be recorded: your ElevenLabs account has no voice called The Tennis Broker. Turn Narrator off to make the reel without it.',
  none: 'The narrator needs your ElevenLabs key. Paste it in Voice, or turn Narrator off.',
  full: 'The narrator couldn’t be saved. Free some space on this iPhone, then try again.',
};
// what came of asking Claude (core/brief.js)
const UNWRITTEN = {
  bad: 'What was copied isn’t a Claude key. Copy the key itself, then try again.',
  refused: 'Claude didn’t accept the key. Remove it, then paste it again.',
  spent: 'Your Claude account has no credit. Add some on Claude’s website, then tap Write Another.',
  busy: 'Claude is busy. Try again in a moment.',
  failed: 'Something went wrong at Claude. Try again later.',
  offline: 'Claude couldn’t be reached. Try again in a moment.',
  unusable: 'Nothing Claude wrote was right for this match. Try again.',
};

/* The umpire's calls as they are said in this reel: which recordings, one take each, and how long they last. They are read
   as the page opens, so that the reel shown is timed as the one made will be. */
function useCalls(match, plot) {
  const [calls, setCalls] = useState(() => new Map());
  useEffect(() => {
    if (!plot) return undefined;
    let open = true;
    const names = spokenNames(match.setup);
    const pick = takes(there);
    Promise.all(plot.calls.map(async (c) => {
      if (!sayable([c], there).length) return [c.id, { seconds: null, data: [] }];
      const data = await Promise.all(recordingsOf([c], names)[0].map((id) => bytes(pick(id))));
      return [c.id, { seconds: data.reduce((n, d) => n + wavSeconds(d), 0) || null, data: data.filter(Boolean) }];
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
  const { matches, recorded } = useUmpire();
  const match = matches.find((m) => m.id === id);
  const plot = useMemo(() => (match ? plotOf(match, { matches, said: spokenNames(match.setup).slice(0, 2).map(hasName) }) : null), [match, recorded]);
  return plot ? <Build key={plot.id} {...{ go, back, match, plot }} /> : null;
}

function Build({ go, back, match, plot }) {
  const T = useType();
  const s = useS();
  const still = useReduceMotion();
  const shape = useShape();
  const { h } = shape;
  const [ask, sheet] = useAsk();
  const last = useMemo(choices, []);
  // the Watch's own figures are asked for each time: a reel never shows them because the one before did
  const [chosen, setChosen] = useState(() => (Array.isArray(last.chosen) ? last.chosen : USUAL));
  const [music, setMusic] = useState(last.music !== false);
  const [umpire, setUmpire] = useState(last.umpire !== false);
  const [narrator, setNarrator] = useState(last.narrator !== false);
  const [voiced, setVoiced] = useState(false); // there is an ElevenLabs key
  const [making, setMaking] = useState(null); // { recording: done, of } or { at: 0 to 1 }
  const [note, setNote] = useState('');
  const [heard, setHeard] = useState(0); // lines recorded since the page opened
  const studio = useRef(null);
  const stopped = useRef(false);
  const calls = useCalls(match, plot);
  const tracks = useTracks();
  const slots = useMemo(() => allSlots(match, plot), [match, plot]);
  const words = useNarrator(plot, slots);

  useEffect(() => { if (!previewScreen) keyNow().then((k) => setVoiced(!!k.key)).catch(() => {}); }, []);
  const speaks = narrator && voiced;
  const textOf = (part) => deliveryOf(part, plot);
  const options = {
    lines: words.lines, umpire, narrator: speaks, tracks,
    seconds: (part) => (part.who === 'umpire' ? (calls.get(part.call) || {}).seconds : part.who === 'narrator' ? recordedFor(textOf(part)) : null),
  };
  const reelNow = () => reelOf(match, plot, { chosen, day: dayOf(match.id), ...options });
  const on = [words.lines, umpire, speaks, tracks, calls, chosen, heard];
  const reel = useMemo(reelNow, on);
  const sections = useMemo(() => sectionsOf(match, plot, options).filter((x) => x.there), on);
  useEffect(() => {
    // a simulator asked to make one as it opens (preview.js)
    const asked = previewMake ? setTimeout(make, 4000) : null;
    return () => { clearTimeout(asked); stopped.current = true; stayAwake(false); };
  }, []);
  const seconds = Math.round(reel.ms / 1000);

  const pick = (x) => {
    const next = chosen.includes(x) ? chosen.filter((y) => y !== x) : [...chosen, x];
    setChosen(next);
    choose({ chosen: next.filter((y) => y !== 'body') });
  };
  const set = (what, to) => (v) => { to(v); choose({ [what]: v }); };

  async function make() {
    setNote('');
    stopped.current = false;
    stayAwake(true);
    try {
      let film = reelNow();
      if (speaks) {
        const got = await narrated({ reelNow, textOf, there: (t) => recordedFor(t) != null, record: recordLine, onProgress: (done, of) => setMaking({ recording: done, of }), cancelled: () => stopped.current });
        setHeard((n) => n + 1);
        if (got.state !== 'ready') { if (got.state !== 'cancelled') setNote(UNSAID[got.state] || UNSAID.offline); return; }
        film = got.reel;
      }
      setMaking({ at: 0 });
      const track = music ? await bytes(`music_${film.music}`) : null;
      const cues = cuesOf(film, (part) => {
        if (part.who === 'umpire') return (calls.get(part.call) || {}).data;
        const mine = recordingOf(textOf(part));
        return mine ? [mine] : [];
      });
      const made = await studio.current.make({ content: film, name: `Umpire ${stampOf(match.id)}`, music: track, cues, onProgress: (at) => setMaking({ at }) });
      if (made.silent) setNote('The sound couldn’t be played, so this reel has none.');
      Share.share({ url: made.uri }).catch(() => {});
      tidy();
    } catch (e) {
      if (e.message !== 'cancelled') setNote((WRONG[e.message] || 'The reel couldn’t be made. Try again.') + (previewMake ? ` (${e.message}${e.more ? `: ${e.more}` : ''})` : '')); // a simulator's picture says why
    } finally {
      stayAwake(false);
      setMaking(null);
    }
  }
  const stop = () => { stopped.current = true; if (making && making.at != null) studio.current.cancel(); };
  const lines = spokenIn(reelOf(match, plot, { chosen, day: '', ...options, narrator: true })).length;
  const far = making ? (making.at != null ? making.at : making.of ? making.recording / making.of : 0) : 0;
  const doing = making && (making.at != null ? `${Math.max(0, Math.ceil(seconds * (1 - making.at)))} seconds left. Umpire has to stay in front.` : `${making.recording} of ${making.of}`);
  const { kind, mid, pad } = shape;
  // whole on its half of an open Duo, or beside its button; first in a column, with the list started under it
  const tall = Math.round(kind === 'open' ? h - pad.t - 60 - pad.b : kind === 'low' ? h - pad.t - 60 - pad.b - 72 : kind === 'tall' ? mid - pad.t - 60 - 12 : Math.min(460, h * 0.5));
  return (
    <>
      <Page
        onBack={() => { if (making) stop(); back(); }}
        bar={`${seconds} seconds`}
        over
        left={<View style={[s.film, { height: tall }]}><Studio ref={studio} content={reel} still={still && !(making && making.at != null)} style={s.view} /></View>}
        foot={making ? <Go title="Cancel" icon={CloseIcon} onPress={stop} /> : <Go title="Make the Reel" onPress={make} disabled={words.writing} />}
        right={making ? (
          <View style={s.making} accessible accessibilityRole="progressbar" accessibilityLabel={making.at != null ? 'Making the reel' : 'Recording the narrator'} accessibilityValue={{ min: 0, max: 100, now: Math.round(far * 100) }}>
            <Tx style={T.name}>{making.at != null ? 'Making the reel…' : 'Recording the narrator…'}</Tx>
            <View style={s.track}><View style={[s.done, { width: `${far * 100}%` }]} /></View>
            <Tx style={[T.say, T.num]}>{doing}</Tx>
          </View>
        ) : (
          <View style={s.parts}>
            {note ? <Tx style={T.say} accessibilityLiveRegion="polite">{note}</Tx> : null}
            <Section title="In the reel" footer={sections.some((x) => x.id === 'body') ? 'Your Effort shows what Apple Watch measured on your wrist, and is ticked afresh for each reel.' : 'It always ends on the result.'}>
              <Rows>
                {sections.map((x) => <Row key={x.id} title={x.title} value={`${Math.round(x.ms / 1000)} sec`} onPress={() => pick(x.id)} label={`${x.title}, ${Math.round(x.ms / 1000)} seconds`} ticked={chosen.includes(x.id)} />)}
              </Rows>
            </Section>
            <Section title="Sound" footer={voiced ? `The narrator is recorded in The Tennis Broker voice with your ElevenLabs credits, each line once. This reel has ${lines}, with the players’ names in some.` : 'With your ElevenLabs key, The Tennis Broker reads the words on screen.'}>
              <Rows>
                <SwitchRow title="Music" value={music} onChange={set('music', setMusic)} />
                <SwitchRow title="The Umpire’s Calls" value={umpire} onChange={set('umpire', setUmpire)} />
                {voiced ? <SwitchRow title="Narrator" value={narrator} onChange={set('narrator', setNarrator)} /> : <Row title="Narrator" value="Add Your Key" opens onPress={() => go('voice')} label="Narrator, add your ElevenLabs key" />}
              </Rows>
            </Section>
            <Section title="Words" footer={words.key ? 'Written by Claude for this match. It is sent the score, never a name.' : 'These are Umpire’s own. To have Claude write them for each match, make a key on its website, copy it, then paste it here. Claude is sent the score, never a name.'}>
              <Rows>
                <Row title={words.writing ? 'Writing…' : 'Write Another'} step disabled={words.writing} onPress={words.another} />
                {words.key ? null : <Row title="Get a Claude Key" step onPress={() => Linking.openURL(KEYS).catch(() => {})} label="Get a Claude key, on Claude’s website" />}
                {words.key
                  ? <Row title="Claude Key" value={words.key} opens onPress={() => ask({ title: 'Remove Your Claude Key?', message: 'Reels go back to Umpire’s own words. Those already written are kept.', confirm: 'Remove Key', onConfirm: words.forgetKey })} />
                  : <Row title="Paste Your Key" step onPress={async () => words.setKey(await pasted())} label="Paste your Claude key" />}
              </Rows>
              {words.state && UNWRITTEN[words.state] ? <Tx style={[T.foot, s.under]} accessibilityLiveRegion="polite">{UNWRITTEN[words.state]}</Tx> : null}
            </Section>
          </View>
        )}
      />
      {sheet}
    </>
  );
}

const useS = themed((C) => StyleSheet.create({
  film: { alignSelf: 'center', aspectRatio: 9 / 16, borderRadius: 26, overflow: 'hidden', backgroundColor: '#0F1512', borderWidth: C.dark ? 1 : 0, borderColor: C.line },
  view: { flex: 1 },
  parts: { gap: 34 },
  making: { gap: 14, paddingTop: 8 },
  track: { height: 6, borderRadius: 3, backgroundColor: C.fill, overflow: 'hidden' },
  done: { height: 6, borderRadius: 3, backgroundColor: C.you },
  under: { marginTop: 10 },
}));
