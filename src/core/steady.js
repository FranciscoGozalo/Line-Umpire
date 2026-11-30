/* Has the phone moved, or only shaken? A ball into the fence rocks the phone for a second and leaves it where it was;
   a mount that slips, or a phone that is lifted off, leaves it somewhere else. Gravity is read a few times a second:
   while it wobbles, calls are held (the picture is moving); once it has been still for a second, where it came to
   rest is compared with where it was when calling started. Only a phone that rests somewhere else, is turned right
   round, or never settles is "moved". */
import { turnedBy } from './guide.js';

export const STEADY = {
  wobble: 0.35, // degrees from where it was at which it counts as shaking
  settle: 1.0, // seconds of stillness before it is judged again
  spread: 0.2, // degrees the readings of that second may differ by and still be "still"
  moved: 0.5, // degrees from where it was, at rest, at which it has moved
  gone: 6, // degrees at which it has plainly been lifted or knocked round...
  goneFor: 0.6, // ...once it has been that far for this many seconds
  giveUp: 8, // seconds of unbroken shaking after which something is wrong
};

export class Steady {
  constructor(ref, options = {}) {
    this.ref = ref;
    this.o = { ...STEADY, ...options };
    this.state = 'steady';
    this.recent = [];
    this.since = null;
    this.goneSince = null;
  }

  // t in seconds, g a gravity reading ({ gx, gy, gz }). Answers 'steady', 'shaking' or 'moved' (which is final).
  read(t, g) {
    if (this.state === 'moved') return 'moved';
    if (!this.ref || !g || g.gx == null) return this.state;
    const off = turnedBy(this.ref, g);
    this.recent.push({ t, g });
    while (this.recent.length && t - this.recent[0].t > this.o.settle) this.recent.shift();
    if (off > this.o.gone) {
      if (this.goneSince == null) this.goneSince = t;
      if (t - this.goneSince >= this.o.goneFor) { this.state = 'moved'; return 'moved'; }
    } else this.goneSince = null;
    if (this.state === 'steady') {
      if (off > this.o.wobble) { this.state = 'shaking'; this.since = t; }
      return this.state;
    }
    // shaking: once a whole second of readings agree with each other, see where it has come to rest
    const first = this.recent[0];
    if (this.recent.length >= 3 && t - first.t >= this.o.settle * 0.75) {
      const n = this.recent.length;
      const mean = { gx: 0, gy: 0, gz: 0 };
      for (const r of this.recent) { mean.gx += r.g.gx / n; mean.gy += r.g.gy / n; mean.gz += r.g.gz / n; }
      const spread = Math.max(...this.recent.map((r) => turnedBy(mean, r.g)));
      if (spread <= this.o.spread) {
        this.state = turnedBy(this.ref, mean) > this.o.moved ? 'moved' : 'steady';
        return this.state;
      }
    }
    if (t - this.since > this.o.giveUp) { this.state = 'moved'; return 'moved'; }
    return 'shaking';
  }
}

/* Whether the phone is held still, for setting up: Aim looks for the court once it has been still for a second, and
   starts calling once a court found has been still for three more. Readings that all lie within `within` degrees of
   their mean, over the last `span` seconds, are still; `since` is when that began (null while it moves). */
export class StillWatch {
  constructor(options = {}) {
    this.o = { within: 0.25, span: 0.8, ...options };
    this.recent = [];
    this.since = null;
  }

  // t in seconds, g a gravity reading. Answers how long it has been still, in seconds (0 while it moves).
  read(t, g) {
    if (!g || g.gx == null) return this.still(t);
    this.recent.push({ t, g });
    while (this.recent.length && t - this.recent[0].t > this.o.span) this.recent.shift();
    const n = this.recent.length;
    const mean = { gx: 0, gy: 0, gz: 0 };
    for (const r of this.recent) { mean.gx += r.g.gx / n; mean.gy += r.g.gy / n; mean.gz += r.g.gz / n; }
    const steadyNow = n >= 3 && t - this.recent[0].t >= this.o.span * 0.75 && this.recent.every((r) => turnedBy(mean, r.g) <= this.o.within);
    if (!steadyNow) this.since = null;
    else if (this.since == null) this.since = this.recent[0].t;
    return this.still(t);
  }

  still(t) {
    return this.since == null ? 0 : Math.max(0, t - this.since);
  }
}
