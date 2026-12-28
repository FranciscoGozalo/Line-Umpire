/* A match's report (core/report.js): made as the page opens, looked through here, then shared. Its cover has the reel's own choices
   (Francisco, 27 December 2026: "The report should have options for the cover… and offer a QR code to see it online on the web"): the
   colour, which is the reel's and the picture's too, and what it stands on, plain or one of the reel's photographs; and, where the
   match has a link or can have one, that link as a code to scan. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';
import { addressOf, linkTo, useAccount } from '../account';
import { colourOf, lookOf, USUAL_HUE } from '../core/looks';
import { BACKGROUNDS, PLAIN } from '../core/photographs';
import { choices, choose } from '../narrator';
import { previewMaking, previewScreen } from '../preview';
import { codeOf } from '../qr';
import { PAPER, coverColours } from '../core/report';
import { makeReport, pagesOf } from '../report';
import { useSummary } from '../summary';
import { useMatch } from '../trial';
import { Studio } from '../ui/Studio';
import { Backgrounds } from '../ui/backgrounds';
import { Panel } from '../ui/card';
import { Colours } from '../ui/colours';
import { ShareIcon } from '../ui/icons';
import { Go, Row, Rows, Section, SwitchRow, Tx } from '../ui/kit';
import { Making } from '../ui/making';
import { useNamed } from '../ui/named';
import { Page, usePaneWidth, useShape } from '../ui/page';
import { Pages } from '../ui/pages';
import { useKinds } from '../ui/shared';
import { themed, useType } from '../ui/theme';

const SETTLES = 220; // a colour slid along is made once, where it stops
const DRAWN = 8000; // how long a cover's photograph is waited for: without it the cover is plain, and the report is still made

export default function Report({ go, back, id }) {
  const { match } = useMatch(id);
  return match ? <Of key={id} {...{ go, back, match }} /> : null;
}
function Of({ go, back, match }) {
  const T = useType();
  const s = useS();
  const { kind, h, mid, pad } = useShape();
  const across = usePaneWidth(true, false);
  const { shown, names, initials, row } = useNamed(match);
  const { paragraphs, writing } = useSummary(shown);
  const { signedIn, links, busy, trouble } = useAccount();
  const last = useMemo(choices, []);
  const [paint, setPaint] = useState({ colour: colourOf(last.colour), hue: Number.isFinite(last.hue) ? last.hue : USUAL_HUE });
  const [photo, setPhoto] = useState(() => (BACKGROUNDS.some((b) => b.id === last.cover) ? last.cover : PLAIN.id));
  const [coded, setCoded] = useState(last.code !== false); // on the cover wherever the match has a link, until it is turned off
  const look = useMemo(() => lookOf(paint.colour, paint.hue), [paint]);
  const tint = useMemo(() => coverColours(look), [look]);

  // the match's link, as a code: only one that is already there, or that was asked for here
  const token = links[match.id];
  const code = useMemo(() => (coded && token ? { ...codeOf(addressOf(token)), address: addressOf(token) } : null), [coded, token]);
  const [asked, setAsked] = useState(false); // for a link, here: what stopped it is then said under it
  const link = async (on) => {
    choose({ code: on });
    setCoded(on);
    setAsked(on);
    if (on && !token && !previewScreen) await linkTo(match.id, names);
  };
  // chosen after the link was made, how they are named changes what it shows
  useEffect(() => { if (code && signedIn && !previewScreen) linkTo(match.id, names); }, [names]);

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

  const [made, setMade] = useState(null); // { uri, of }
  const [failed, setFailed] = useState(false);
  const cover = useMemo(() => ({ look, ground: standsOn && laid ? ground.data : null, code }), [look, standsOn, laid, ground, code]);
  const of = useMemo(() => ({}), [shown, writing, paragraphs, cover]);
  const make = () => {
    if (previewMaking) return () => {}; // shown as it is while it is made
    if (previewScreen && Platform.OS === 'web') { setMade({ html: pagesOf(shown, paragraphs, cover), of }); return () => {}; }
    let open = true;
    setFailed(false);
    const asked = setTimeout(() => {
      makeReport(shown, paragraphs, cover).then(({ uri }) => { if (open) setMade({ uri, of }); }).catch(() => { if (open) setFailed(true); });
    }, made ? SETTLES : 0);
    return () => { open = false; clearTimeout(asked); };
  };
  // what is written of it is waited for: it is the first thing in it; and so is the photograph its cover stands on
  useEffect(() => (writing || !laid ? undefined : make()), [of, laid]);
  const ready = !!made && made.of === of;
  /* A whole page, as large as its room lets it be: the cover's choices are made with all of it in view, the code at its foot too.
     Low and wide, a whole page would be too small to read: there it is as wide as its room, and is scrolled. */
  const kinds = useKinds('report', go, match.id);
  const room = kind === 'open' ? h - pad.t - 60 - pad.b : kind === 'low' ? h - pad.t - 60 - pad.b - 72 : kind === 'tall' ? mid - pad.t - 60 - 12 : h - pad.t - 60 - pad.b - 152 - kinds.tall;
  const whole = kind !== 'low';
  const tall = Math.round(whole ? Math.min(room, (across * PAPER.h) / PAPER.w) : room);
  const sized = whole ? { height: tall, width: Math.round((tall * PAPER.w) / PAPER.h), alignSelf: 'center' } : { height: tall };
  const can = signedIn || !!token;
  return (
    <Page
      onBack={back}
      bar="Share"
      over
      left={(
        <>
        {kinds.above}
        <View style={[s.frame, sized]}>
          {/* the one made before stays to be looked at while the next is made */}
          {failed ? <View style={s.wait}><Tx style={[T.say, s.words]} accessibilityLiveRegion="polite">The report couldn’t be made. Free some space on this iPhone, then try again.</Tx></View>
            : made ? <Pages uri={made.uri} html={made.html} label={`Match report${initials ? ', with initials' : ''}`} style={s.pages} /> : null}
          {/* until the first is there, a rally on the ground its cover will have */}
          <Making show={!made && !failed} words="Making the report…" colours={[tint.top, tint.foot]} accent={tint.accent} />
          {standsOn ? <View style={s.unseen} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Studio ref={studio} content={null} /></View> : null}
        </View>
        </>
      )}
      foot={failed ? <Go title="Try Again" onPress={make} /> : <Go title="Share Report" icon={ShareIcon} disabled={!ready} onPress={() => { if (made.uri) Share.share({ url: made.uri }).catch(() => {}); }} />}
      right={(
        <View style={s.parts}>
          {kinds.first}
          <Section title="Cover colour" footer="Used for your side and the cover. The other side stays white.">
            <Panel><Colours {...paint} onChange={(p) => { setPaint((was) => ({ ...was, ...p })); choose(p); }} /></Panel>
          </Section>
          <Section title="Cover background">
            <Panel><Backgrounds value={photo} look={look} onChange={(v) => { setPhoto(v); choose({ cover: v }); }} /></Panel>
          </Section>
          {row}
          <Section footer={trouble && asked && !token ? trouble : can ? 'Puts a code on the cover that opens this match on the web. Anyone who scans it can see the match and its numbers, without an account.' : 'With an account, the cover can have a code that opens this match on the web.'}>
            <Rows>
              {can
                ? <SwitchRow title="QR Code" value={coded && (!!token || busy === 'link')} disabled={busy === 'link'} onChange={link} />
                : <Row title="QR Code" value="Sign In" opens onPress={() => go('account')} />}
            </Rows>
          </Section>
        </View>
      )}
    />
  );
}

const useS = themed((C) => StyleSheet.create({
  frame: { borderRadius: 22, overflow: 'hidden', backgroundColor: C.dark ? '#2A2F2B' : '#E4E7DF' },
  pages: { flex: 1 },
  wait: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  words: { textAlign: 'center' },
  // the studio draws the cover's photograph: nothing of it is to be seen
  unseen: { position: 'absolute', left: 0, top: 0, width: 2, height: 2, opacity: 0.01 },
  parts: { gap: 30 },
}));
