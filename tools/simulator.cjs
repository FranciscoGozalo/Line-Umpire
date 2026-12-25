// Which simulator to make on a Mac: `node tools/simulator.cjs iOS '^iPhone.*Pro$'` says the newest runtime there is, and the
// last kind of device it runs whose name matches, for an iPhone the newest (for the simulator workflow).
const { execFileSync } = require('child_process');

const [os, name] = process.argv.slice(2);
const list = (what) => JSON.parse(execFileSync('xcrun', ['simctl', 'list', '-j', what], { maxBuffer: 1 << 26 }))[what];
const newest = list('runtimes').filter((x) => x.name.startsWith(os + ' ') && x.isAvailable !== false)
  .sort((a, b) => String(a.version).localeCompare(String(b.version), undefined, { numeric: true })).pop();
const can = newest.supportedDeviceTypes && newest.supportedDeviceTypes.length ? newest.supportedDeviceTypes : list('devicetypes');
const found = can.filter((x) => new RegExp(name).test(x.name));
if (os === 'iOS') {
  console.error(`${newest.name}: ${can.map((x) => x.name).filter((x) => /iPhone/.test(x)).join(', ')}`);
  found.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}
if (!found.length) { console.error(`None is named ${name}.`); process.exit(1); }
console.log(newest.identifier, found.pop().identifier);
