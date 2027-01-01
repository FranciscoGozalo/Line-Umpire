/* What a simulator was asked to show as it opened the app (.github/workflows/ios-simulator.yml), as an address's query:
   xcrun simctl launch <device> <app> -umpireShow "screen=board&match=deuce". On anyone's iPhone there is nothing asked. */
import { Settings } from 'react-native';
import { sampleFor } from './core/sample';

let asked = null;
try { asked = Settings.get('umpireShow'); } catch (e) { asked = null; }
const sample = typeof asked === 'string' ? sampleFor(asked) : null;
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
export const previewMenu = sample && sample.menu; // the menu to open: serve, format or a name's (name00)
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
export const previewGround = (sample && sample.ground) || null; // the light on the ground moving, where a photograph is not what is wanted: calm or lively (ui/ground.js)
export const previewDraw = sample && sample.draw != null ? sample.draw : null; // how far a drawing has drawn itself in, 0 to 1 (ui/drawn.js)
export const previewEdge = !!(sample && sample.edge); // a page's top edge as it is once scrolled (ui/page.js)
export const previewEnd = (sample && sample.end) || 0; // a page scrolled to its foot, or so many points down it (ui/page.js)
export const previewInset = null;
export const previewAnswered = false; // an iPhone remembers whether the app's first screen has been answered (account.js); a browser doesn't, and is asked with first=1
