// A sentence recorded for the players, kept on this iPhone under its id (modules/umpire keepLine). data: a WAV's bytes (core/passage.js). Answers false for one that is silent.
import { Directory, File, Paths } from 'expo-file-system';
import { keepLine } from '../modules/umpire';

export async function keepBytes(id, data) {
  const folder = new Directory(Paths.cache, 'lines');
  if (!folder.exists) folder.create();
  const file = new File(folder, `${id}.wav`);
  if (file.exists) file.delete();
  file.create();
  file.writeSync(data);
  const ok = await keepLine(id, file.uri);
  file.delete();
  return ok;
}
