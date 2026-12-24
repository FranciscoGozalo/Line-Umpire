/* How many seconds of film an MP4 holds, added up from its pieces: WebKit's recorder writes no length of its own (its
   header says 0). The shorter of the picture and the sound; null when it can't be told (WebM, or a file unlike these). */
export function secondsIn(buffer) {
  const v = new DataView(buffer);
  const u32 = (at) => v.getUint32(at);
  const u64 = (at) => u32(at) * 4294967296 + u32(at + 4);
  const flags = (at) => u32(at) & 0xffffff;
  const tracks = {}; // id → { scale, each (a sample's length unless it says), end }
  let last = null; // the track whose header is being read
  let part = null; // the track a piece belongs to, and where it has got to
  const read = {
    tkhd: (at) => { last = tracks[u32(at + (v.getUint8(at) ? 20 : 12))] = { scale: 0, each: 0, end: 0 }; },
    mdhd: (at) => { const long = v.getUint8(at); last.scale = u32(at + (long ? 20 : 12)); last.end = long ? u64(at + 24) : u32(at + 16); },
    trex: (at) => { if (tracks[u32(at + 4)]) tracks[u32(at + 4)].each = u32(at + 12); },
    tfhd: (at) => {
      const f = flags(at);
      const track = tracks[u32(at + 4)];
      part = { track, at: track.end, each: f & 8 ? u32(at + 8 + (f & 1 ? 8 : 0) + (f & 2 ? 4 : 0)) : track.each };
    },
    tfdt: (at) => { part.at = v.getUint8(at) ? u64(at + 4) : u32(at + 4); },
    trun: (at) => {
      const f = flags(at);
      const count = u32(at + 4);
      const step = [0x100, 0x200, 0x400, 0x800].filter((x) => f & x).length * 4;
      const first = at + 8 + (f & 1 ? 4 : 0) + (f & 4 ? 4 : 0);
      if (f & 0x100) for (let n = 0; n < count; n++) part.at += u32(first + n * step); else part.at += count * part.each;
      part.track.end = Math.max(part.track.end, part.at);
    },
  };
  const inside = ['moov', 'trak', 'mdia', 'mvex', 'moof', 'traf'];
  const walk = (from, to) => {
    for (let at = from; at + 8 <= to;) {
      const name = String.fromCharCode(...[4, 5, 6, 7].map((n) => v.getUint8(at + n)));
      let size = u32(at);
      const head = size === 1 ? 16 : 8;
      if (size === 1) size = u64(at + 8); else if (size === 0) size = to - at;
      if (size < head) throw new Error('not a box');
      if (inside.includes(name)) walk(at + head, Math.min(to, at + size)); else if (read[name]) read[name](at + head);
      at += size;
    }
  };
  try { walk(0, buffer.byteLength); } catch (e) { return null; }
  const ends = Object.values(tracks).filter((t) => t.scale && t.end).map((t) => t.end / t.scale);
  return ends.length && ends.length === Object.keys(tracks).length ? Math.min(...ends) : null;
}
