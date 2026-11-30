/* Glass, for what floats over content (the controls over the camera's picture, the way back, the strip's discs):
   Apple's Liquid Glass where the iPhone draws it (iOS 26, on a build with expo-glass-effect: 0.3.0 and later), and
   otherwise the translucent look the app has always had, which the caller gives as `fallback` (its own colours stay
   in its own file). Content itself (cards, the step's words, the picture) stays opaque, as Apple asks.

   On 0.2.0, which JavaScript updates also reach, there is no glass module: nothing of expo-glass-effect is loaded
   there, and the fallback is drawn. Neither is it loaded in the browser preview. */
import React from 'react';
import { Platform, View } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

function glassView() {
  if (Platform.OS !== 'ios') return null;
  const native = requireOptionalNativeModule('ExpoGlassEffect');
  // Liquid Glass on this iPhone (iOS 26, the app not asking for the older look), and the system's glass there to be
  // drawn (some early iOS 26 versions lacked it, and drawing it crashed: expo-glass-effect's isGlassEffectAPIAvailable)
  if (!native || !native.isLiquidGlassAvailable || !native.isGlassEffectAPIAvailable) return null;
  try {
    return require('expo-glass-effect').GlassView || null;
  } catch (e) {
    return null;
  }
}

const GlassView = glassView();

// Whether glass here is Apple's own (it swells under a finger, so a control needn't dim as it is pressed).
export const liquidGlass = !!GlassView;

/* A glass surface holding its children. style: its shape and layout (size, radius, padding); fallback: the look
   where there is no Liquid Glass (a translucent fill and a hairline edge). interactive: it responds to a finger, as
   the system's own glass controls do. */
export function Glass({ style, fallback, interactive = true, children, ...rest }) {
  if (GlassView) {
    return (
      <GlassView glassEffectStyle="regular" colorScheme="dark" isInteractive={interactive} style={style} {...rest}>
        {children}
      </GlassView>
    );
  }
  return <View style={[fallback, style]} {...rest}>{children}</View>;
}
