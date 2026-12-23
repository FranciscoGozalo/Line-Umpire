/* Past matches, the latest first: each in a sentence, shared with a tap, deleted with a swipe. */
import React, { useState } from 'react';
import { Share } from 'react-native';
import { forget, useUmpire } from '../umpire';
import { useAsk } from '../ui/ask';
import { ShareIcon } from '../ui/icons';
import { Divider, Group, Row, Tx, useReduceMotion } from '../ui/kit';
import { Page } from '../ui/layout';
import { SwipeRow } from '../ui/swipeRow';
import { useColours, useType } from '../ui/theme';

// The day and the time as this iPhone writes them
function whenWords(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const day = d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  return `${day}, ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
}
const long = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);

export default function Matches({ go }) {
  const T = useType();
  const C = useColours();
  const reduce = useReduceMotion();
  const { results } = useUmpire();
  const [open, setOpen] = useState(null);
  const [full, setFull] = useState(null);
  const [gone, setGone] = useState(null);
  const [ask, sheet] = useAsk();

  const remove = (r) => ask({
    title: 'Delete This Match?', message: r.words, confirm: 'Delete',
    onConfirm: () => { setFull(null); setOpen(null); setGone(r.id); },
    onCancel: () => { setFull(null); setOpen(null); },
  });
  return (
    <>
      <Page title="Matches" onBack={() => go('home')}>
        {results.length ? (
          <Group footer="Kept on this iPhone. Swipe one left to delete it.">
            {results.map((r, i) => (
              <React.Fragment key={r.id}>
                {i ? <Divider /> : null}
                <SwipeRow
                  open={open === r.id}
                  full={full === r.id}
                  gone={gone === r.id}
                  reduce={reduce}
                  onSwipe={(how) => {
                    if (how === 'start') { if (open !== r.id) setOpen(null); return; }
                    if (how === 'delete') { setFull(r.id); remove(r); return; }
                    setOpen(how === 'open' ? r.id : null);
                  }}
                  onDelete={() => remove(r)}
                  onGone={() => { forget(r.id); setGone(null); }}
                >
                  <Row
                    title={r.words}
                    detail={`${whenWords(r.id)} · ${long(r.minutes)}`}
                    label={`${r.words}. ${whenWords(r.id)}. Share`}
                    right={<ShareIcon color={C.greenInk} />}
                    onPress={() => (open ? setOpen(null) : Share.share({ message: r.words }).catch(() => {}))}
                    actions={[{ name: 'delete', label: 'Delete' }]}
                    onAction={() => remove(r)}
                  />
                </SwipeRow>
              </React.Fragment>
            ))}
          </Group>
        ) : <Tx style={T.sub}>Matches you finish, here or on Apple Watch, are kept here.</Tx>}
      </Page>
      {sheet}
    </>
  );
}
