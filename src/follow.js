/* Following another phone: the second phone's side of the live link (src/core/live.js sets out the formats; the
   server is netlify/lib/live.mjs). It asks the server for the fence phone's state about once a second while the page
   is in front (a phone in the hand looks at it now and then; once a second keeps the latest call no more than a
   second or two behind, and each ask is small: only the calls it doesn't have yet come with it), less often after a
   failure, and not at all while it is in the background. It keeps every call of the session it has been sent (the
   latest LIMITS.callsKept), so they can all be looked at from above, and keeps them after the link ends.

   A point, Undo or a let from here shows at once, worked out by the same scoring as the phone's (src/core/live.js
   predicted), and the next state from the fence phone confirms it, or the fence phone's answer says why not, and the
   score goes back to the phone's own. One at a time, as on the Watch. A let taken shows what the chair on the fence
   says ("Let. Second service.": `said`), from the state that confirms it.

     useFollow(id, made) → { status, fresh, state, match, calls, ended, reached, busy, sending, note, said,
                             point(side), undo(), giveLet() }
   sending: what is on its way ('point', 'undo' or 'let'), while busy
   fresh: a point sent now reaches the fence phone in time (it is calling, and was heard from in the last 15 seconds)
   made: the browser preview's made-up answer ({ reached, ended, offline, age, state, calls: LIVE CALLs, note }), in
   place of the server. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { CHAIR_LINES } from './core/calls';
import { LIMITS, LIVE_ORIGIN, commandId, followStatus, mergeCalls, predicted } from './core/live';

// The site serves the page and the server alike; the app asks the site.
const API = Platform.OS === 'web' ? '/api/live' : `${LIVE_ORIGIN}/api/live`;
const EVERY = 1000;
const RETRY = [2000, 4000, 8000, 10000];
const TIMEOUT = 10000;
// a point that has been taken by the fence phone, but whose state hasn't come yet, shows as given this long at most
const CONFIRMING = 4000;

async function timed(url, options) {
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const id = ctl ? setTimeout(() => ctl.abort(), TIMEOUT) : null;
  try {
    return await fetch(url, ctl ? { ...options, signal: ctl.signal } : options);
  } finally {
    if (id) clearTimeout(id);
  }
}

// whether the page is in front: the browser tab shown, or the app active
function useInFront() {
  const [front, setFront] = useState(true);
  useEffect(() => {
    if (Platform.OS === 'web') {
      if (typeof document === 'undefined') return undefined;
      const look = () => setFront(document.visibilityState !== 'hidden');
      look();
      document.addEventListener('visibilitychange', look);
      return () => document.removeEventListener('visibilitychange', look);
    }
    const sub = AppState.addEventListener('change', (now) => setFront(now === 'active'));
    return () => sub.remove();
  }, []);
  return front;
}

const EMPTY = { reached: false, ended: null, offline: false, state: null, calls: [], session: null, have: 0, heardAt: 0, answers: [] };

// What a command waits to see change in the fence phone's match: who won each point, and how many lets it has had.
const keyOf = (m) => (m ? `${typeof m.won === 'string' ? m.won : ''}/${Number.isInteger(m.lets) ? m.lets : ''}` : null);

export function useFollow(id, made = null) {
  const [got, setGot] = useState(EMPTY);
  const [pending, setPending] = useState(null);
  const [note, setNote] = useState(null);
  const [said, setSaid] = useState(null);
  const [, tick] = useState(0);
  const front = useInFront();
  const latest = useRef(got);
  latest.current = got;

  // asking the server, again and again
  useEffect(() => {
    if (made || !id || !front) return undefined;
    let live = true;
    let timer = null;
    let fails = 0;
    const ask = async () => {
      timer = null;
      const now = latest.current;
      let wait = EVERY;
      try {
        const seen = now.state && Number(now.state.sentAt) > 0 ? now.state.sentAt : 0;
        const q = `after=${now.session != null ? now.have : 0}&session=${encodeURIComponent(now.session || '')}&seen=${seen}`;
        const res = await timed(`${API}/${id}?${q}`, { headers: { accept: 'application/json' } });
        const reply = await res.json().catch(() => null);
        if (!live) return;
        if (res.status === 404 || res.status === 410) {
          setGot((g) => ({ ...g, reached: true, offline: false, ended: reply && reply.stopped ? 'stopped' : 'gone' }));
          return;
        }
        if (!res.ok || !reply) throw new Error(String(res.status));
        fails = 0;
        setGot((g) => {
          const same = reply.session === g.session;
          const calls = mergeCalls(same ? g.calls : [], reply.calls);
          const have = calls.length ? calls[calls.length - 1].n : 0;
          return {
            reached: true,
            ended: null,
            offline: false,
            // the state as it was, where the server says it hasn't changed
            state: reply.same ? g.state : reply.state && typeof reply.state === 'object' ? reply.state : null,
            calls,
            session: typeof reply.session === 'string' ? reply.session : '',
            have: Math.max(same ? g.have : 0, have),
            // when the fence phone was last heard, on this phone's clock
            heardAt: Date.now() - Math.max(0, (Number(reply.now) || 0) - (Number(reply.heard) || 0)),
            answers: Array.isArray(reply.answers) ? reply.answers : [],
          };
        });
        if (reply.more) wait = 0;
      } catch (e) {
        if (!live) return;
        fails += 1;
        wait = RETRY[Math.min(fails, RETRY.length) - 1];
        if (fails >= 2) setGot((g) => ({ ...g, offline: true }));
      }
      if (live) timer = setTimeout(ask, wait);
    };
    ask();
    return () => { live = false; if (timer) clearTimeout(timer); };
  }, [id, made, front]);

  // "Last heard … ago" moves on while nothing new comes
  useEffect(() => {
    if (made) return undefined;
    const t = setInterval(() => tick((n) => n + 1), 5000);
    return () => clearInterval(t);
  }, [made]);

  // a point or Undo waiting: settled by the fence phone's next state, or its answer, or given up on
  useEffect(() => {
    if (!pending) return undefined;
    const m = got.state && got.state.match;
    if (keyOf(m) !== pending.from) {
      // a let the fence phone has taken: what its chair says, the serve to come as its state now has it
      if (pending.action === 'let' && m && Number.isInteger(m.lets) && m.lets > (pending.lets || 0)) setSaid(CHAIR_LINES[m.second ? 'letSecond' : 'letFirst']);
      setPending(null);
      return undefined;
    }
    const answer = got.answers.find((a) => a && a.id === pending.id);
    if (answer && !answer.ok) {
      setPending(null);
      setNote(answer.error || 'The phone on the fence didn’t take it.');
      return undefined;
    }
    if (answer && answer.ok && !pending.taken) setPending((p) => (p && p.id === pending.id ? { ...p, taken: Date.now() } : p));
    const until = pending.taken ? pending.taken + CONFIRMING : pending.sent + LIMITS.commandFresh;
    const t = setTimeout(() => {
      setPending((p) => (p && p.id === pending.id ? null : p));
      if (!pending.taken) setNote('The phone on the fence didn’t answer. The score there is the one that counts.');
    }, Math.max(0, until - Date.now()));
    return () => clearTimeout(t);
  }, [pending, got]);

  // words about a point, Undo or a let go after a while
  useEffect(() => {
    if (!note) return undefined;
    const t = setTimeout(() => setNote(null), 6000);
    return () => clearTimeout(t);
  }, [note]);
  useEffect(() => {
    if (!said) return undefined;
    const t = setTimeout(() => setSaid(null), 6000);
    return () => clearTimeout(t);
  }, [said]);

  const send = useCallback(async (command) => {
    const now = latest.current;
    const m = now.state && now.state.match;
    if (made || pending || !m || now.ended) return;
    const guess = predicted(m, command);
    if (!guess) return;
    const cid = commandId();
    setNote(null);
    setSaid(null);
    setPending({ id: cid, action: command.action, from: keyOf(m), lets: Number.isInteger(m.lets) ? m.lets : 0, guess, sent: Date.now(), taken: 0 });
    try {
      const res = await timed(`${API}/${id}/command`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: cid, ...command }),
      });
      if (res.ok) return;
      const reply = await res.json().catch(() => null);
      setPending((p) => (p && p.id === cid ? null : p));
      setNote((reply && reply.error) || 'That couldn’t be sent. Try again.');
    } catch (e) {
      setPending((p) => (p && p.id === cid ? null : p));
      setNote('This phone can’t reach the internet, so nothing was sent.');
    }
  }, [id, made, pending]);

  const point = useCallback((side) => send({ action: 'point', player: side }), [send]);
  const undo = useCallback(() => send({ action: 'undo' }), [send]);
  const giveLet = useCallback(() => send({ action: 'let' }), [send]);

  // the preview's made-up calls come as the server sends them, and are read as these are
  const madeCalls = useMemo(() => (made ? mergeCalls([], made.calls) : null), [made]);
  const now = made ? { ...EMPTY, ...made, calls: madeCalls, heardAt: Date.now() - (made.age || 0) } : got;
  const age = now.heardAt ? Date.now() - now.heardAt : 0;
  const status = followStatus({ reached: now.reached, ended: now.ended, offline: now.offline, age, state: now.state });
  const match = (pending && pending.guess) || (now.state && now.state.match) || null;
  // a point sent now would reach the fence phone in time: it is calling, and was heard from just now
  const fresh = !!(now.reached && !now.ended && !now.offline && now.state && now.state.calling && age <= LIMITS.liveWithin);
  return {
    status,
    fresh,
    state: now.state,
    match,
    calls: now.calls,
    ended: now.ended,
    reached: now.reached,
    busy: !!pending || !!(made && made.busy),
    sending: pending ? pending.action : made && made.busy ? (typeof made.busy === 'string' ? made.busy : 'point') : null,
    note: (made && made.note) || note,
    said: (made && made.said) || said,
    point,
    undo,
    giveLet,
  };
}
