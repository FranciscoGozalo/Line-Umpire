/* Where test clips live: the app's Documents folder, under clips/ (the camera module writes them there too). */
import { Directory, Paths } from 'expo-file-system';

export function clipsDirectory() {
  return new Directory(Paths.document, 'clips');
}
