// The light tick iPhone gives as something is picked, and the one for something that is done.
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

export const tick = () => { if (Platform.OS === 'ios') Haptics.selectionAsync().catch(() => {}); };
export const done = () => { if (Platform.OS === 'ios') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); };
