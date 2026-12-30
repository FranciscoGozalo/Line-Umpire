// Which simulator to make on a Mac: `node tools/simulator.cjs iOS '^iPhone.*Pro$'` says the newest runtime that runs a device of that
// name, and the last kind of device whose name matches, for an iPhone the newest (for the simulator workflow). A Mac can have two runtimes
// of one version, iPhone Duo's and every other iPhone's (GitHub's xcode-27, iOS 27.2), and lists them in either order.
const { execFileSync } = require('child_process');

const [os, name] = process.argv.slice(2);
const list = (what) => JSON.parse(execFileSync('xcrun', ['simctl', 'list', '-j', what], { maxBuffer: 1 << 26 }))[what];
const kinds = list('devicetypes');
const can = (runtime) => (runtime.supportedDeviceTypes && runtime.supportedDeviceTypes.length ? runtime.supportedDeviceTypes : kinds);
const runtimes = list('runtimes').filter((x) => x.name.startsWith(os + ' ') && x.isAvailable !== false)
  .sort((a, b) => String(b.version).localeCompare(String(a.version), undefined, { numeric: true }));
if (os === 'iOS') for (const r of runtimes) console.error(`${r.name}: ${can(r).map((x) => x.name).filter((x) => /iPhone/.test(x)).join(', ')}`);
const named = (runtime) => can(runtime).filter((x) => new RegExp(name).test(x.name));
const newest = runtimes.find((r) => named(r).length);
if (!newest) { console.error(`None is named ${name}.`); process.exit(1); }
const found = named(newest);
if (os === 'iOS') found.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
console.log(newest.identifier, found.pop().identifier);
