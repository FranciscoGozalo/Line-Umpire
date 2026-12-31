/* Settings, behind the first page's gear: your account and iCloud, what the umpire calls besides the score, the players' names it can say (Names.js), what
   Umpire is connected to (Connect.js), and help; the version, which opens onto the update running and Check for Updates (src/updates.js);
   and last The Tennis Broker, from the same developer (ui/companion.js). */
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, AppState, Linking, Platform, StyleSheet, View } from 'react-native';
import { useAccount } from '../account';
import { answersText, summariesWritten } from '../answers';
import { useBackup } from '../backup';
import { useBroker } from '../broker';
import { ON_SALE, REVIEW, SITE } from '../core/brand';
import { isOver, sampleOf } from '../core/match';
import { keyNow } from '../elevenlabs';
import { hear, stopHearing, useHearing } from '../hearing';
import { writingAny } from '../narrator';
import { previewKeys, previewScreen, previewUpdate } from '../preview';
import { contactAddress } from '../problems';
import { copy } from '../paste';
import { insightsWritten } from '../reading';
import { closeSample, openSample, useSample } from '../sample';
import { composingAny } from '../songs';
import { largerOffered, largerOn, setLarger, writesState } from '../summary';
import { canServe, hasName, setSays, useUmpire } from '../umpire';
import { useUpdate, VERSION } from '../updates';
import { Companion } from '../ui/companion';
import { HearDisc } from '../ui/hear';
import { SparklesIcon } from '../ui/icons';
import { Row, Rows, Rule, Section, SwitchRow, Tx } from '../ui/kit';
import { Page } from '../ui/page';
import { useColours, useType } from '../ui/theme';
import { tick } from '../ui/touch';
import { Unfold } from '../ui/unfold';
import { clockOf, dayOf } from '../when';

const open = (address) => () => Linking.openURL(typeof address === 'function' ? address() : address).catch(() => {});
const STANDS = { ready: 'Ready', none: 'Not Set Up' };
// how a key stands, for its row
function useStands(now) {
  const [stands, set] = useState(previewKeys ? 'ready' : 'none');
  useEffect(() => { if (!previewScreen) now().then((k) => set(k.key ? k.state : 'none')).catch(() => {}); }, []);
  return STANDS[stands] || (stands === 'unchecked' ? 'Not Checked' : 'Not Working');
}

/* The matches in one's own iCloud (src/backup.js). */
function Backup() {
  const { on, can, sure, at, waiting, full, restore, set } = useBackup();
  const day = at ? dayOf(new Date(at).toISOString()) : '';
  const when = !at ? 'Your matches are backed up to iCloud after each one.' : `Last backup: ${day === dayOf(new Date().toISOString()) ? clockOf(at) : day}. What Apple Watch measures stays on this iPhone.`;
  const said = !can ? 'iCloud isn’t available to Umpire at the moment.' : on && full ? 'iCloud has your latest matches. There are too many to back up all of them.' : on && !sure ? 'To back up your matches, sign in to iCloud in the Settings app.' : on ? when : 'Your matches aren’t backed up to iCloud.';
  return (
    <Section footer={said}>
      <Rows>
        <SwitchRow title="iCloud Backup" value={on && can} onChange={set} disabled={!can} />
        {waiting ? <Row title={`Restore ${waiting} ${waiting === 1 ? 'Match' : 'Matches'}`} step onPress={restore} /> : null}
      </Rows>
    </Section>
  );
}

/* The version. Touched, it shows which update is running and has Check for Updates, until it is touched again. */
const CHECKING = { checking: 'Checking…', coming: 'Downloading…' };
const UNCHECKED = {
  offline: 'Umpire couldn’t check for updates. Make sure this iPhone is online, then try again.',
  none: 'This version doesn’t take updates.',
  stuck: 'Umpire couldn’t restart. Close it, then open it again, and the update is there.',
};
/* Whether Apple Intelligence writes a match's summary, and what a figure in Trends means, on this iPhone, said where it would be looked for (Francisco, 27 December 2026:
   "How can I tell if the apple ai model is working?"): its own words appear at once and Apple's take seconds, so the two were hard to
   tell apart but for the sparkles before a summary. Looked at again as the app comes back, since it is turned on in the Settings app. */
const WRITES = {
  ready: ['Ready', 'Apple Intelligence writes each match’s summary on this iPhone, and what your figures in Trends mean. It also writes for whoever follows a match live, and only those words are sent. Sparkles mark its words.'],
  wait: ['Getting Ready', 'Apple Intelligence is still getting ready on this iPhone. Until it is, Umpire writes each match’s summary and what your figures in Trends mean.'],
  none: ['Not Available', 'Umpire writes each match’s summary and what your figures in Trends mean. Apple Intelligence writes them where iPhone has it turned on, with iOS 26 or later.'],
};
function Writes() {
  const C = useColours();
  const [state, setState] = useState(writesState);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (now) => { if (now === 'active') setState(writesState()); });
    return () => sub.remove();
  }, []);
  const [value, footer] = WRITES[state] || WRITES.none;
  // where Apple's larger model may write it too, the section after this one says what is sent
  const said = state === 'ready' && largerOffered() ? footer.replace(', and only those words are sent', '') : footer;
  return <Section title="Summaries and Trends" footer={said}><Rows><Row title="Apple Intelligence" left={<SparklesIcon size={22} color={C.you} />} value={value} /></Rows></Section>;
}
/* Apple's larger model, on its servers, for a match's summary and Trends' figures: only in a build that has Apple's leave for it, on an iPhone that has it
   (summary.js). On until it is turned off. */
function Larger() {
  const offered = largerOffered();
  const [on, setOn] = useState(() => offered && largerOn());
  if (!offered) return null;
  return (
    <Section title="Apple Intelligence" footer="Apple’s larger model writes each match’s summary, the words in your reports and what your figures in Trends mean, on Apple’s servers. It’s sent the score and those figures, never a name or anything Apple Watch measured. When this is off, they’re written on this iPhone.">
      <Rows><SwitchRow title="Private Cloud Compute" value={on} onChange={(v) => { setLarger(v); setOn(v); }} /></Rows>
    </Section>
  );
}

/* Sample matches (sample.js), for whoever has matches of their own as well as for somebody new, who is offered them on the first page. Not
   while one of one's own is being played, or is on its way to the Watch: that is what the app shows then. */
function Sample({ home }) {
  const { match, start } = useUmpire();
  const open = !!useSample();
  if ((match && !isOver(match)) || start) return null;
  const turn = () => { tick(); if (open) closeSample(); else openSample(); home(); };
  return (
    <Section footer={open ? 'You’re looking at made-up matches. Your own are just as you left them.' : 'Ten weeks of made-up matches, to see Trends, Records and a reel before you have enough of your own. Yours are kept just as they are.'}>
      <Rows><Row title={open ? 'Close Sample Matches' : 'Try Sample Matches'} step onPress={turn} /></Rows>
    </Section>
  );
}

function Version() {
  const C = useColours();
  const T = useType();
  const [open, setOpen] = useState(!!previewUpdate);
  const { version, since, state, far, check, restart } = useUpdate();
  const ready = state === 'ready';
  const busy = CHECKING[state];
  // what restarting would lose, and has been paid for
  const doing = ready && (composingAny() ? 'a song is being composed' : writingAny() ? 'a story is being written' : null);
  // nothing says when that is done
  const [, look] = useState(0);
  useEffect(() => {
    if (!doing) return undefined;
    const each = setInterval(() => look((n) => n + 1), 1000);
    return () => clearInterval(each);
  }, [!!doing]);
  const foot = doing ? `Restart once it’s done: ${doing}. Or it’s installed the next time you open Umpire.` : ready ? 'Or it’s installed the next time you open Umpire.' : 'Updates arrive by themselves, and are installed the next time you open Umpire.';
  const trouble = UNCHECKED[state];
  const wrote = open ? [['Summaries', summariesWritten()], ['Trends', insightsWritten()]].filter(([, x]) => x) : [];
  const [copied, setCopied] = useState(false);
  const answers = open ? answersText(`${version || VERSION}, iOS ${Platform.Version}, Apple Intelligence: ${writesState()}`) : null;
  const said = ready ? 'Update ready' : state === 'latest' ? 'Umpire is up to date' : trouble || '';
  useEffect(() => { if (open && said) AccessibilityInfo.announceForAccessibility(said); }, [said]);
  return (
    <Section title="About" footer={open && !trouble ? foot : null}>
      <Rows>
        <Row title="Privacy Policy" opens onPress={site('privacy')} />
        <Row title="Terms of Service" opens onPress={site('terms')} />
        <View>
          <Row title="Version" value={open ? version : ready ? 'Update ready' : VERSION} onPress={() => { tick(); setOpen(!open); }} label={`Version ${VERSION}${ready && !open ? ', update ready' : ''}`} />
          <Unfold open={open}>
            {since ? <><Rule inset /><Row title="Last Updated" value={since} /></> : null}
            <Rule inset />
            {ready ? <Row title="Restart to Update" step disabled={!!doing} onPress={restart} />
              : <Row title={busy || 'Check for Updates'} step disabled={!!busy} value={far ? `${Math.round(far * 100)}%` : state === 'latest' ? 'Up to Date' : null} onPress={check} />}
            {wrote.map(([what, x]) => <React.Fragment key={what}><Rule inset /><Row title={`${what} by Apple Intelligence`} value={`${x.wrote} of ${x.of}`} label={`${what}: Apple Intelligence wrote ${x.wrote} of ${x.of}`} /></React.Fragment>)}
            {answers ? <><Rule inset /><Row title="Copy Its Latest Answers" step value={copied ? 'Copied' : null} onPress={() => { if (copy(answers)) { tick(); setCopied(true); AccessibilityInfo.announceForAccessibility('Copied'); } }} /></> : null}
          </Unfold>
        </View>
      </Rows>
      {open && trouble ? <Tx style={[T.foot, s.trouble, state === 'offline' && { color: C.danger }]}>{trouble}</Tx> : null}
    </Section>
  );
}

const site = (path) => open(`${SITE}/${path}`);

export default function Settings({ go, back, home }) {
  const { people, says } = useUmpire();
  const { signedIn, name } = useAccount();
  const broker = useBroker();
  const voice = useStands(keyNow);
  const known = people.filter(hasName).length;
  const hearing = useHearing();
  useEffect(() => stopHearing, []);
  return (
    <Page
      title="Settings"
      onBack={back}
      left={(
        <View style={s.parts}>
          <Rows><Row title="Your Account" value={signedIn ? name || 'Signed In' : 'Sign In'} opens onPress={() => go('account')} /></Rows>
          <Backup />
          <Section title="The umpire also calls" footer="iPhone calls the score from when you open the scoreboard until the match is over, even while it’s locked. Closing Umpire in the App Switcher stops the calls.">
            <Rows>
              <SwitchRow title="Change of Ends" value={says.ends} onChange={(ends) => setSays({ ends })} />
              <SwitchRow title="Who Serves" value={says.server} onChange={(server) => setSays({ server })} />
              <SwitchRow title="Faults and Lets" value={says.faults} onChange={(faults) => setSays({ faults })} />
              <Row title="Hear the Umpire" right={<HearDisc of={hearing} />} onPress={() => { tick(); hear('umpire', sampleOf(says, people.find(canServe)).recordings); }} label={hearing ? 'Stop the umpire' : 'Hear the umpire'} />
            </Rows>
          </Section>
        </View>
      )}
      right={(
        <View style={s.parts}>
          <Section title="Players" footer="Once a player’s name is recorded, the umpire uses it in the calls.">
            <Rows>
              <Row title="Players’ Names" value={people.length ? `${known} of ${people.length}` : 'None yet'} opens onPress={() => go('names')} label={`Players’ names, ${people.length ? `${known} of ${people.length} recorded` : 'none yet'}`} />
              <Row title="ElevenLabs" value={voice} opens onPress={() => go('connect', 'elevenlabs')} />
              <Row title="The Tennis Broker" value={broker.signedIn ? broker.name || 'Signed In' : 'Sign In'} opens onPress={() => go('connect', 'broker')} />
            </Rows>
          </Section>
          <Writes />
          <Larger />
          <Sample home={home} />
          <Section>
            <Rows>
              <Row title="Help" opens onPress={site('help')} />
              <Row title="Contact Us" opens onPress={open(contactAddress)} />
              <Row title="Accessibility" opens onPress={site('accessibility')} />
              {ON_SALE ? <Row title="Rate Umpire" opens onPress={open(REVIEW)} /> : null}
            </Rows>
          </Section>
          <Version />
          <Companion />
        </View>
      )}
    />
  );
}

const s = StyleSheet.create({ parts: { gap: 30 }, trouble: { marginTop: 8, marginHorizontal: 18 } });
