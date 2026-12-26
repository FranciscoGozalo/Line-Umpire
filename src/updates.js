/* Which update Umpire is running, and fetching a newer one when asked, behind the version in Settings (Francisco, 26 December 2026:
   "something like the tennis broker where you click the version to show a hidden update submenu"). Updates otherwise come by
   themselves as the app opens, and are what it opens with the next time.
   useUpdate() answers { version, since (when what is running was sent; '' as installed), state, far (0 to 1 while one downloads),
   check, restart }. state: '' | 'checking' | 'coming' | 'latest' | 'offline' | 'none' (a version that takes no updates) | 'ready' | 'stuck'. */
import { useState } from 'react';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { previewUpdate } from './preview';
import { whenWords } from './when';

const { version = '' } = Constants.expoConfig || {};
const build = (Constants.platform && Constants.platform.ios && Constants.platform.ios.buildNumber) || (previewUpdate ? '9' : null);
export const VERSION = version;

export function useUpdate() {
  const { isUpdatePending, isDownloading, downloadProgress } = Updates.useUpdates();
  const [state, setState] = useState(previewUpdate || '');
  const check = async () => {
    if (!Updates.isEnabled) { setState('none'); return; }
    setState('checking');
    try {
      const found = await Updates.checkForUpdateAsync();
      if (!found.isAvailable && !found.isRollBackToEmbedded) { setState('latest'); return; }
      setState('coming');
      await Updates.fetchUpdateAsync();
      setState('ready');
    } catch (e) {
      setState('offline');
    }
  };
  const since = previewUpdate ? new Date(2026, 11, 26, 14, 12) : Updates.isEnabled && !Updates.isEmbeddedLaunch && Updates.createdAt;
  return {
    version: build ? `${version} (${build})` : version,
    since: since ? whenWords(since.toISOString()) : '',
    state: isDownloading ? 'coming' : isUpdatePending && state !== 'stuck' ? 'ready' : state,
    far: isDownloading && downloadProgress ? Math.min(1, downloadProgress) : 0,
    check,
    restart: () => Updates.reloadAsync().catch(() => setState('stuck')),
  };
}
