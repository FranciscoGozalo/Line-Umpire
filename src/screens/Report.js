/* A match's report (core/report.js): made as the page opens, looked through here, then shared. */
import React, { useEffect, useMemo, useState } from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';
import { previewScreen } from '../preview';
import { makeReport, pagesOf } from '../report';
import { useSummary } from '../summary';
import { useMatch } from '../trial';
import { ShareIcon } from '../ui/icons';
import { Go, Tx } from '../ui/kit';
import { useNamed } from '../ui/named';
import { Page, useShape } from '../ui/page';
import { Pages } from '../ui/pages';
import { themed, useType } from '../ui/theme';

export default function Report({ back, id }) {
  const { match } = useMatch(id);
  return match ? <Of key={id} {...{ back, match }} /> : null;
}
function Of({ back, match }) {
  const T = useType();
  const s = useS();
  const { kind, h, mid, pad } = useShape();
  const { shown, initials, row } = useNamed(match);
  const { paragraphs, writing } = useSummary(shown);
  const [made, setMade] = useState(null); // { uri, of }
  const [failed, setFailed] = useState(false);
  const of = useMemo(() => ({}), [shown, writing, paragraphs]);
  const make = () => {
    if (previewScreen && Platform.OS === 'web') { setMade({ html: pagesOf(shown, paragraphs), of }); return () => {}; }
    let open = true;
    setFailed(false);
    makeReport(shown, paragraphs).then(({ uri }) => { if (open) setMade({ uri, of }); }).catch(() => { if (open) setFailed(true); });
    return () => { open = false; };
  };
  // what is written of it is waited for: it is the first thing in it
  useEffect(() => (writing ? undefined : make()), [of]);
  const ready = made && made.of === of;
  const tall = Math.round(kind === 'open' ? h - pad.t - 60 - pad.b : kind === 'low' ? h - pad.t - 60 - pad.b - 72 : kind === 'tall' ? mid - pad.t - 60 - 12 : h - pad.t - 60 - pad.b - (row ? 152 : 76));
  return (
    <Page
      onBack={back}
      bar="Match Report"
      over
      left={(
        <View style={[s.frame, { height: tall }]}>
          {ready ? <Pages uri={made.uri} html={made.html} label={`Match report${initials ? ', with initials' : ''}`} style={s.pages} />
            : <View style={s.wait}><Tx style={[T.say, s.words]} accessibilityLiveRegion="polite">{failed ? 'The report couldn’t be made. Free some space on this iPhone, then try again.' : 'Making the report…'}</Tx></View>}
        </View>
      )}
      foot={failed ? <Go title="Try Again" onPress={make} /> : <Go title="Share" icon={ShareIcon} disabled={!ready} onPress={() => { if (made.uri) Share.share({ url: made.uri }).catch(() => {}); }} />}
      right={row}
    />
  );
}

const useS = themed((C) => StyleSheet.create({
  frame: { borderRadius: 22, overflow: 'hidden', backgroundColor: C.dark ? '#2A2F2B' : '#E4E7DF' },
  pages: { flex: 1 },
  wait: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  words: { textAlign: 'center' },
}));
