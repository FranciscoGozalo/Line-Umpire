/* Glass, for what floats over a page: Apple's Liquid Glass where the iPhone draws it (iOS 26), which answers a finger and
   bends what is behind it by itself; elsewhere a frosted surface like it, and with Reduce Transparency a solid one. */
import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { useColours, useReduceTransparency } from './theme';

function glassView() {
  if (Platform.OS !== 'ios') return null;
  const native = requireOptionalNativeModule('ExpoGlassEffect');
  // some early iOS 26 versions lacked the system's glass, and drawing it there crashed (isGlassEffectAPIAvailable)
  if (!native || !native.isLiquidGlassAvailable || !native.isGlassEffectAPIAvailable) return null;
  try { return require('expo-glass-effect').GlassView || null; } catch (e) { return null; }
}
const GlassView = glassView();
export const liquidGlass = !!GlassView;
const WEB = Platform.OS === 'web';

// lime: the page's one main button. gone: it melts away, and comes back, as iOS's own controls do.
export function Glass({ style, lime, interactive = true, gone, children, ...rest }) {
  const C = useColours();
  const still = useReduceTransparency();
  const solid = still || C.plain;
  if (GlassView && !solid) {
    return <GlassView glassEffectStyle={gone == null ? 'regular' : { style: gone ? 'none' : 'regular', animate: true, animationDuration: 0.35 }} colorScheme={C.dark ? 'dark' : 'light'} isInteractive={interactive} tintColor={lime ? C.lime : undefined} style={style} {...rest}>{children}</GlassView>;
  }
  const [body, edge, shade] = C.glass || [];
  return (
    <View
      style={[
        solid ? { backgroundColor: lime ? C.lime : C.dark ? '#26302A' : '#FFFFFF', borderWidth: C.plain ? 1 : StyleSheet.hairlineWidth, borderColor: C.line }
          : { backgroundColor: lime ? 'rgba(217, 243, 84, 0.94)' : body, borderWidth: 1, borderColor: lime ? 'rgba(255, 255, 255, 0.6)' : edge, boxShadow: `0 8px 22px ${shade}`, ...(WEB ? { backdropFilter: 'blur(14px) saturate(1.8)' } : null) },
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}
