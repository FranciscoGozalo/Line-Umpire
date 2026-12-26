// A name's recording, kept on this iPhone under its id (modules/umpire keepName). data: an MP3's bytes. Answers false for one that is silent.
import { Directory, File, Paths } from 'expo-file-system';
import { keepName } from '../modules/umpire';

export async function keepBytes(id, data) {
  const folder = new Directory(Paths.cache, 'names');
  if (!folder.exists) folder.create();
  const file = new File(folder, `${id}.mp3`);
  if (file.exists) file.delete();
  file.create();
  file.writeSync(data);
  const ok = await keepName(id, file.uri);
  file.delete();
  return ok;
}
