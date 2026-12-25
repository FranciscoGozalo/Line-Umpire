/* The reels' music, fetched before the app is built (package.json: eas-build-pre-install, and by hand npm run music): the
   tracks The Tennis Broker's reels already have, one for each length a reel can be (src/core/reel.js MUSIC). They are not
   kept in the repository. A track there already stays; one that can't be had stops the build, as a reel without it would
   be silent. */
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MUSIC } from '../src/core/reel.js';

const dir = join(new URL('..', import.meta.url).pathname, 'modules/umpire/ios/music');
// each by the name of the take The Tennis Broker's app has built in: its 40 seconds is an earlier one
const take = (seconds) => `${seconds === 40 ? 'v2' : 'v3'}-${seconds}`;
const from = (seconds) => `https://the-tennis-broker.netlify.app/.netlify/functions/reel-music?seconds=${seconds}&v=${take(seconds)}`;

mkdirSync(dir, { recursive: true });
for (const seconds of MUSIC) {
  const file = join(dir, `music_${seconds}.mp3`);
  if (existsSync(file) && statSync(file).size > 50000) continue;
  const res = await fetch(from(seconds));
  const type = res.headers.get('content-type') || '';
  const data = Buffer.from(await res.arrayBuffer());
  if (!res.ok || !type.startsWith('audio/') || data.length < 50000) throw new Error(`The ${seconds} second track couldn’t be had: ${res.status} ${type}`);
  writeFileSync(file, data);
  console.log(`music_${seconds}.mp3, ${Math.round(data.length / 1024)} KB`);
}
