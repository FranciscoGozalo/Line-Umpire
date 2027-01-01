/* What the browser's address asks to be shown (tools/preview.mjs, core/sample.js): ?screen=board&match=deuce, with the
   safe areas a phone has and a browser doesn't, inset=top,right,bottom,left. */
import { sampleFor } from './core/sample';

const sample = typeof window === 'undefined' ? null : sampleFor(window.location.search);
export const previewScreen = sample && sample.screen;
export const previewed = sample && sample.state;
export const previewSample = !!(sample && sample.sample); // the sample matches are open (sample.js)
export const previewMake = !!(sample && sample.make);
export const previewMade = !!(sample && sample.made);
export const previewMaking = (sample && sample.making) || null; // a reel or a report as it is while it is made: story, record, song or film
export const previewPane = (sample && sample.pane) || null;
export const previewApple = (sample && sample.apple) || null; // how Apple's model stands: ready, limit or wait
export const previewInsight = (sample && sample.insight) || null; // apple: what a figure means as Apple's model wrote it; writing: while it does (reading.js)
export const previewSummary = (sample && sample.summary) || null; // apple: the match's summary as Apple's model wrote it and it was kept (summary.js)
export const previewNotes = (sample && sample.notes) || null; // apple: Coach's Notes as Apple's model wrote them; writing: while it does (coached.js)
export const previewTold = !!(sample && sample.told); // the story as if Apple's model had written it
export const previewChoices = (sample && sample.choices) || {}; // what the last reel was made with
export const previewMenu = sample && sample.menu;
export const previewWon = sample && sample.won != null ? sample.won : null; // who wins a toss that is shown: the coin starts on the other side
export const previewLooks = { text: (sample && sample.text) || 0, contrast: !!(sample && sample.contrast) }; // Larger Text's scale and Increase Contrast, where nothing else has them
export const previewKeys = !!(sample && sample.keys);
export const previewUpdate = (sample && sample.update) || null; // how Check for Updates stands (updates.js)
export const previewNamed = (sample && sample.named) || []; // whose names are recorded
export const previewHearing = (sample && sample.hearing) || null; // what is being heard, as if it were
export const previewSpeaker = (sample && sample.speaker) || null; // the speaker connected, as if one were (ui/speaker.js)
export const previewPlace = (sample && sample.place) || null; // where the match was played, and in what (weather.js)
export const previewThen = (sample && sample.then) || null; // the page to open from the one shown, as the app opens it (App.js)
export const previewFade = (sample && sample.fade) || null; // how a page comes in, where a photograph asks: veil or opacity (App.js)
export const previewDraw = sample && sample.draw != null ? sample.draw : null; // how far a drawing has drawn itself in, 0 to 1 (ui/drawn.js)
export const previewEdge = !!(sample && sample.edge); // a page's top edge as it is once scrolled (ui/page.js)
export const previewEnd = (sample && sample.end) || 0; // a page scrolled to its foot, or so many points down it (ui/page.js)
export const previewGround = (sample && sample.ground) || null; // the light on the ground moving, where a photograph is not what is wanted: calm or lively (ui/ground.js)
const inset = ((sample && sample.inset) || '').split(',').map(Number);
export const previewInset = inset.length === 4 && inset.every(Number.isFinite) ? { top: inset[0], right: inset[1], bottom: inset[2], left: inset[3] } : null;
// a browser keeps nothing between openings: the app's first screen has been answered there, unless it is asked for (?first=1; tools/walk.mjs)
export const previewAnswered = !/[?&]first=1(&|$)/.test(typeof window === 'undefined' ? '' : window.location.search);
