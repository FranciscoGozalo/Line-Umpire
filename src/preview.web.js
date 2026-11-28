/* The browser preview: open any screen in any state from the page's address, with the stand-in camera
   (modules/line-umpire-camera/index.web.js). Never in the iPhone's bundle: there Metro takes src/preview.js.

   ?screen=home|speaker|aim|mark|checks|calling|clips
   &camera=front|back|backWide &lines=singles|doubles &voice=0
   &speaker=JBL+Flip+6 (a Bluetooth speaker is connected) &roll=3 (degrees off level) &battery=22 &heat=serious
   &cal=1 (a court has been marked; checks and calling have one anyway) &cal=marks (marks only, no crossings found)
   &phase=result (Mark: what the phone found) &drag=0..3 (Mark: a circle being dragged) &marks=off (Mark: bad marks)
   &calls=8 &last=out|in|close (Calling: the latest call held on screen) &paused=1 &seeing=1
   &remembered=1 (the court is one remembered from an earlier opening)
   &mount=solid|wobbly|moved|testing (Checks) &clips=3 &recording=1 &note=Some+words
   &picture=landscape|portrait (which way the camera's picture is, whatever the window's shape) */
import { calibrateFromCorners, cornerPoints, intrinsics, predictKeypoints, refineCalibration } from './core/geometry';
import { pictureSize, project, sim } from '../modules/line-umpire-camera';

function trueMarks(w, h, off = 5) {
  const c = cornerPoints('singles');
  const jitter = [[off, -off], [-off, off], [off, off], [-off, -off]];
  return ['farLeft', 'farRight', 'nearRight', 'nearLeft'].map((k, i) => {
    const p = project([c[k][0], c[k][1], 0], w, h);
    return { u: p.u + jitter[i][0], v: p.v + jitter[i][1] };
  });
}

function makeCal(w, h, refine) {
  const cal0 = calibrateFromCorners(trueMarks(w, h), intrinsics(w, h, 72), 'singles');
  if (!refine) return { ...cal0, refined: false, found: 3, expected: 16 };
  const pred = predictKeypoints(cal0);
  const found = pred.map((p) => { const q = project([p.X, p.Y, 0], w, h); return { X: p.X, Y: p.Y, u: q.u, v: q.v, ok: true }; });
  const cal = refineCalibration(cal0, found);
  cal.expected = pred.length;
  cal.foundPoints = found;
  return cal;
}

const LINES = ['baseline', 'sideline'];

export function previewState() {
  if (typeof window === 'undefined') return null;
  const q = new URLSearchParams(window.location.search);
  if (!q.get('screen')) return null;

  // Inter stands in for San Francisco, so widths in the pictures are close to the iPhone's
  const style = document.createElement('style');
  style.textContent = 'html, body, #root { background: #000; } body, [dir], input, button { font-family: Inter, -apple-system, system-ui, sans-serif !important; }';
  document.head.appendChild(style);

  const screen = q.get('screen');
  if (q.get('speaker')) sim.route = { name: q.get('speaker'), type: 'BluetoothA2DPOutput' };
  if (q.get('roll')) sim.roll = +q.get('roll');
  if (q.get('battery')) sim.battery = { level: +q.get('battery') / 100, state: 'unplugged' };
  if (q.get('heat')) sim.heat = q.get('heat');
  if (q.get('picture')) sim.picture = q.get('picture');

  const { w, h } = pictureSize(window.innerWidth, window.innerHeight);
  const wantsCal = q.get('cal') || screen === 'checks' || screen === 'calling';
  const cal = wantsCal && q.get('cal') !== '0' ? makeCal(w, h, q.get('cal') !== 'marks') : null;

  const n = +(q.get('calls') || 0);
  const hold = q.get('last');
  const calls = [];
  for (let i = 0; i < n; i++) {
    const out = i === 0 && hold ? hold !== 'in' : i % 3 === 0;
    calls.push({
      type: 'call', out, close: (i === 0 && hold === 'close') || i === 3, margin: [0.042, 0.31, 0.008, 0.021, 0.66, 0.027][i % 6], line: LINES[i % 2], half: i % 2 ? 'near' : 'far',
      at: i === 0 && hold ? Date.now() + 1e9 : Date.now() - 60000 - i * 9000,
    });
  }
  // a ball on its way down the court, as the ball finder would report it
  const track = [];
  for (let i = 0; i < 30; i++) {
    const t = i / 29;
    const p = project([-2 + 3.4 * t, -9 + 17 * t, 0.9 + 5.2 * t * (1 - t)], w, h);
    track.push({ u: p.u, v: p.v });
  }
  const clips = q.get('clips') != null
    ? Array.from({ length: +q.get('clips') }, (_, i) => (i === 1
      ? { name: 'calls-2026-11-28T16-41-07Z.json', size: 18400, calls: true, file: { uri: 'file:///calls.json' } }
      : {
        name: `clip-2026-11-${28 - i}T1${7 - i}-0${4 + i}-11.mov`, size: (212 - i * 37) * 1e6,
        file: { uri: 'file:///clip.mov' }, note: { exists: i !== 2, uri: 'file:///clip.json' },
      }))
    : null;

  return {
    screen,
    settings: { camera: q.get('camera') || 'front', lines: q.get('lines') || 'singles', voice: q.get('voice') !== '0' },
    cal: cal && q.get('remembered') ? { ...cal, remembered: true } : cal,
    calls,
    paused: !!q.get('paused'),
    seeing: !!q.get('seeing'),
    track: q.get('seeing') ? track : [],
    cands: q.get('seeing') ? [track[track.length - 1]] : [],
    markPhase: q.get('phase'),
    markActive: q.get('drag') != null ? +q.get('drag') : null,
    marks: q.get('marks') === 'off'
      ? (pw, ph) => [{ u: 0.3 * pw, v: 0.3 * ph }, { u: 0.32 * pw, v: 0.31 * ph }, { u: 0.34 * pw, v: 0.3 * ph }, { u: 0.36 * pw, v: 0.31 * ph }]
      : q.get('phase') || q.get('drag') != null ? (pw, ph) => trueMarks(pw, ph, q.get('drag') != null ? 26 : 5) : null,
    shake: q.get('mount') ? { state: q.get('mount') } : null,
    clips,
    recording: q.get('recording') ? { until: Date.now() + 24000 } : null,
    note: q.get('note'),
  };
}
