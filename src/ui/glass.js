/* Glass, for what floats over content (the controls over the camera's picture, the way back, the strip's discs, a
   sheet's Close): Apple's Liquid Glass where the iPhone draws it (iOS 26, on a build with expo-glass-effect: 0.3.0 and
   later), in the light or dark of where it is drawn (ui/theme.js); otherwise a frosted, translucent surface that reads
   the same, as The Tennis Broker's is. With Reduce Transparency, solid. Content itself (cards, the step's words, the
   picture) stays opaque, as Apple asks.

   On 0.2.0, which JavaScript updates also reach, there is no glass module: nothing of expo-glass-effect is loaded
   there, and the frosted surface is drawn. Neither is it loaded in the browser preview. */
import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { useColours, useReduceTransparency } from './theme';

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

const WEB = Platform.OS === 'web';

/* A glass surface holding its children. style: its shape and layout (size, radius, padding); interactive: it responds
   to a finger, as the system's own glass controls do; tint: a coloured glass (a main step: the app's green). fallback
   adds to the look where there is no Liquid Glass. */
export function Glass({ style, fallback, interactive = true, tint, children, ...rest }) {
  const C = useColours();
  const solid = useReduceTransparency();
  if (GlassView && !solid) {
    return (
      <GlassView glassEffectStyle="regular" colorScheme={C.dark ? 'dark' : 'light'} isInteractive={interactive} tintColor={tint} style={style} {...rest}>
        {children}
      </GlassView>
    );
  }
  const look = solid
    ? { backgroundColor: tint || C.glassSolid, borderWidth: StyleSheet.hairlineWidth, borderColor: C.edge }
    : {
      backgroundColor: tint || C.glass,
      borderWidth: 1,
      borderColor: tint ? 'rgba(255, 255, 255, 0.18)' : C.glassLine,
      boxShadow: `0 8px 18px ${C.shadow}`,
      ...(WEB ? { backdropFilter: 'blur(22px) saturate(1.7)' } : null),
    };
  return <View style={[look, fallback, style]} {...rest}>{children}</View>;
}
