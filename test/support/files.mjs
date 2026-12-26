/* Stands in for expo-file-system: files kept in memory. stop.at: the name of a file whose next write the app is stopped
   half way through. */
export const disk = new Map();
export const stop = { at: null };
export const Paths = { document: 'documents' };
export class File {
  constructor(folder, name) { this.path = `${folder}/${name}`; this.name = name; }
  get exists() { return disk.has(this.path); }
  create() { disk.set(this.path, ''); }
  textSync() { if (!this.exists) throw new Error('no such file'); return disk.get(this.path); }
  writeSync(text) {
    if (stop.at === this.name) { disk.set(this.path, text.slice(0, text.length / 2)); throw new Error('stopped'); }
    disk.set(this.path, text);
  }
}
