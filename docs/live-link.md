# The live link: a second phone following the one on the fence

What it is for and how it looks are in the README ("Second phone"); the formats are set out once, in
`src/core/live.js`. This is why it is built the way it is, what it costs, and what happens when things go wrong.

## Why over the internet

The phone on the fence and the phone in the hand are a court's length apart or more, and the second phone may be a
friend's iPhone with only Safari. Safari can't use Bluetooth (no Web Bluetooth on iOS), and a local Wi-Fi link would
need both phones on one network, which a tennis court rarely has. Both phones having the internet is the one thing
that can be counted on, so the link goes through a small server, and the second phone needs nothing installed.

## Why the second phone asks, rather than being told

The second phone asks the server about once a second while its page is in front. A pushed stream (server-sent
events, a WebSocket) would reach it a little sooner, but Netlify Functions end each request within seconds and keep
nothing between them, so the server would have to hold a connection it can't hold; and a phone in the hand is looked
at now and then, put in a pocket and taken out again, which asking handles by itself (it stops in the background and
starts again in front, with whatever it missed). A call reaches the second phone a second or two after it is made:
the fence phone sends within about a second of the change (`Pacer`), and the second phone asks within the next.

## What it costs

- **The fence phone**, with a match on: a heartbeat every second (a point from the second phone may be waiting), of a
  few hundred bytes with its headers; a change sends the state (about 1.5 KB with a match's setup and points) and each
  call once (about 250 bytes). About 3 MB an hour. Without a match, a heartbeat every five seconds.
- **The second phone:** an ask a second, answered in a few hundred bytes when nothing has changed (the state comes only
  when it has: `seen`), about 2 MB an hour, more while calls are coming in.
- **The server:** each ask is one read of the link's record (and of the calls it doesn't have yet, fifty to a piece);
  each push writes the record only when something changed, or every five seconds for a heartbeat alone; a command is
  one blob, deleted as the fence phone takes it. Netlify Blobs, strongly consistent, in a store of its own for
  production (`live`) and another for any other deploy.

## When things go wrong

- **The fence phone loses the internet.** Calling carries on exactly as before: nothing on the camera's path waits for
  the network. Pushes are tried again after 1, 2, 4, 8 and then every 15 seconds; after two failures the share says
  Offline. When one gets through it carries the latest state and the calls the server hasn't had (a hundred a push,
  the rest straight after), so the second phone catches up. The second phone meanwhile says "Last heard from the
  phone 2 min ago" and stops offering points, which couldn't reach the fence in time.
- **The second phone loses the internet.** It says No connection, keeps what it has, and asks again after 2, 4, 8 and
  then every 10 seconds; a point it tries to give says nothing was sent.
- **A let given on the second phone** (`{ action: 'let' }`, beside Undo, shown only when the fence phone has Let: its
  state then says whether a let can be given now, `canLet`) changes no score there. It waits, with the other buttons,
  until the fence phone's state counts one more let (`lets`), then says what the chair said, "Let. Second service."
  (`second`). The fence phone takes it through the Watch's own handler and keeps it as `live`; refused (a rally on,
  the match over), the reason shows, as for a point. The server takes `let` only once the site is deployed with it
  (`LIVE_COMMANDS`): the page in Safari is the site's own, so it has no Let before that, and the app's Follow Another
  Phone, updated first, is told "Only points and Undo can be sent from here."
- **A point given on the second phone isn't taken.** It shows at once (worked out by the same scoring), and the fence
  phone answers it with its next push: taken, it stays and the fence phone's state confirms it; refused ("The match is
  over."), the score goes back and the reason shows; no answer within 20 seconds, the score goes back and the second
  phone says the score on the fence is the one that counts. The server lets go of a command the fence phone hasn't
  taken within 20 seconds, so a point never lands late.
- **The app on the fence is closed and opened again.** The share is remembered for half a day and carries on with the
  same link; the session's calls on the server start again with the next session, as the Watch's do.
- **Stop Sharing without the internet.** The link is ended on the server as soon as it can be (tried again after 2, 6
  and 20 seconds), and otherwise goes after 12 hours unheard; the second phone says the phone was last heard so long
  ago.
- **A session deleted on the fence phone** (Sessions) while it is the one shared: its calls go from the server with the
  next push, as the Watch lets go of them.

## What is tested

`test/live.test.mjs`: each call read back on the second phone exactly as the phone reads it; the state against the
Watch's; a point shown at once as the phone will score it; when the fence phone sends (`Pacer`, over a busy minute of
play); and the server, run against a store in memory, as Netlify Blobs would hold it: a link opened, pushed to and
read, a long session handed over a few hundred at a time and kept to its latest thousand, a point asked for, taken
and answered, the limits, Stop Sharing, the 12 hours, and the clean-up leaving nothing behind. `test/let.test.mjs`:
a let asked for by the second phone reaches the fence phone with its next push, and what the second phone shows of
it. `tools/live-local.mjs --app` runs it end to end in a browser: the app's own Calling sharing, a second phone giving a
point and taking it back, and the two scores agreeing, then a let given there, taken by the app's Calling ("Let.
First service." on the second phone, the score unchanged) and taken back with Undo; then calling stopping, and
sharing.
