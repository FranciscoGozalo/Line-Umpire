// The light tick iPhone gives as something is picked.
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

export const tick = () => { if (Platform.OS === 'ios') Haptics.selectionAsync().catch(() => {}); };
