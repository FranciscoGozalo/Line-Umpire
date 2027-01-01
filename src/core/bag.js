/* The tennis bag the patches are sewn on (core/achievements.js), as it is shown and shared. What is on it is said here; studio/bag.js draws it.

     bagOf(patches, look)                the whole of it, for Achievements
     sewingOf(patch, patches, look)      near one patch, which is sewn on while one watches, the others round it there already
     sharedOf(patch, { line, day, look, shape })  one patch as a picture to share: a story or a post, with its name, what it is for and the match
                                         (line, or null), or the patch alone as a sticker
     giftOf(patch, taps)                 the patch that is given, by itself and only in its colours, tapped so many times (studio/gift.js)
     tallOf(content)                     how tall it is beside its width
   patches: those on it. Every one of them answers { of: 'bag', picture: true, scene, view, on: [{ id, at }], … }. Places and views are in the
   photograph's points, 768 across and 1,344 down. */
import { hueOf } from './looks.js';
import { shapeOf } from './picture.js';
import { NAME } from './brand.js';

export const PHOTO = { w: 768, h: 1344 };
export const ROOM = { x: 10, y: 515, w: 752, h: 560 };
const NEAR = { w: 320, h: 314 };
const within = (v, least, most) => Math.min(Math.max(v, least), most);
export const nearTo = ([x, y]) => ({ x: within(x - NEAR.w / 2, 14, 754 - NEAR.w), y: within(y - NEAR.h / 2, 610, 1030 - NEAR.h), ...NEAR });
const places = (patches) => patches.map(({ id, at }) => ({ id, at }));

const bag = (scene, view, more) => ({ of: 'bag', picture: true, scene, view, ...more });
export const bagOf = (patches, look) => bag('room', ROOM, { on: places(patches), look });
export const sewingOf = (patch, patches, look) => bag('near', nearTo(patch.at), { on: places(patches.filter((p) => p.id !== patch.id)), sew: { id: patch.id, at: patch.at }, look });
export const giftOf = ({ id }, taps) => ({ of: 'patch', id, taps });
export const tallOf = ({ view, tall }) => (tall ? tall / 1080 : view.h / view.w);
/* While the photograph gets ready there is the same one, small and soft (src/studio/soft.js, src/ui/bag.js): which of them is in a look's colour, and where the
   whole of it lies behind a view, in parts of the view's own size. */
export const softOf = (look) => (look.id === 'any' ? String((Math.round(hueOf(look.accent) / 30) * 30) % 360) : look.id);
export function behind(content) {
  const { view } = content;
  const h = view.w * tallOf(content);
  return { left: -view.x / view.w, top: -view.y / h, width: PHOTO.w / view.w, height: PHOTO.h / h };
}

// one by itself, where a single patch stands best
const ALONE = [168, 790, 122, -5];
const VIEWS = { story: { x: 14, y: 300, w: 480 }, post: { x: 14, y: 470, w: 480 } };
export function sharedOf(patch, { line, day, look, shape = 'story' }) {
  const { id, tall } = shapeOf(shape);
  return bag(id, VIEWS[id] || null, { on: [{ id: patch.id, at: ALONE }], tall: id === 'sticker' ? 1080 : tall, name: patch.name, means: patch.means, line, foot: `${NAME} · ${day}`, look });
}
export const saidOf = (patch, { means, line, scene }) => (scene === 'sticker' ? `The ${patch.name} patch.` : `The ${patch.name} patch on a tennis bag. ${means}.${line ? ` ${line.replace(/\.$/, '')}.` : ''}`);
