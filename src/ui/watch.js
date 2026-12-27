/* What stands in the way of keeping score on Apple Watch, or null: none paired, or Umpire not on it yet. Said on the first page, and where
   a match would be started. */
import React, { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { watch } from '../../modules/umpire';
import { previewScreen } from '../preview';
import { WatchIcon } from './icons';
import { Row } from './kit';

function trouble() {
  if (previewScreen) return null;
  const w = watch();
  if (!w.paired) return 'Pair an Apple Watch with this iPhone to keep score.';
  if (!w.installed) return 'Install Umpire on Apple Watch, in the Watch app.';
  return null;
}
export function useWatch() {
  const [now, setNow] = useState(trouble);
  useEffect(() => {
    const look = () => setNow(trouble());
    // paired or installed while the app was away, or a moment after it opened
    const later = setTimeout(look, 1500);
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') look(); });
    return () => { clearTimeout(later); sub.remove(); };
  }, []);
  return now;
}
export const WatchRow = ({ words }) => <Row left={<View style={{ width: 32, alignItems: 'center' }}><WatchIcon size={26} /></View>} title={words} />;
