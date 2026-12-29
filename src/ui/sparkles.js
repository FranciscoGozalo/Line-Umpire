/* The mark on words an AI wrote: sparkles, as apps have them, before the first of the words and in place of a sentence under them saying whose
   they are (Francisco, 29 December 2026: "use an icon that denotes AI, like you see all apps"; of three places for it, "Go with 1"). Touched,
   it says who wrote them, where, and that they can be wrong, as Apple asks of an app that shows them; VoiceOver hears who as its name.
   Umpire's own words have none.

     <Marked mark={{ title, message }} style selectable>words</Marked>   the words, marked where there is a mark
     <Sparkling style />                                                  where they will be, while they are written */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SparklesIcon } from './icons';
import { grows, Tx } from './kit';
import { usePrompt } from './prompt';
import { useColours, useLarger, useReduceMotion } from './theme';

const ROOM = '\u2003\u2002'; // the first line begins an em and a half in, so that the mark's room grows with its words
const TOUCH = 44;

// how large it is beside words of this style, and where: in the middle of their first line
function usePlace(style) {
  const { fontSize, lineHeight } = StyleSheet.flatten(style);
  const by = Math.min(useLarger(), grows(fontSize));
  const size = Math.round(fontSize * 1.16 * by);
  return { size, line: lineHeight * by, top: (lineHeight * by - size) / 2 };
}

export function Marked({ mark, style, children, ...rest }) {
  const C = useColours();
  const { size, line } = usePlace(style);
  const [, box, tell] = usePrompt();
  if (!mark) return <Tx {...rest} style={style}>{children}</Tx>;
  return (
    <View>
      <Tx {...rest} style={style}>{ROOM}{children}</Tx>
      <Pressable accessibilityRole="button" accessibilityLabel={mark.title} onPress={() => tell(mark)} style={({ pressed }) => [s.touch, { left: (size - TOUCH) / 2 - 1, top: (line - TOUCH) / 2, opacity: pressed ? 0.5 : 1 }]}>
        <SparklesIcon size={size} color={C.you} />
      </Pressable>
      {box}
    </View>
  );
}

export function Sparkling({ style }) {
  const C = useColours();
  const { size, top } = usePlace(style);
  return <View style={[s.at, { left: -1, top }]}><SparklesIcon size={size} color={C.you} twinkling={!useReduceMotion()} /></View>;
}

const s = StyleSheet.create({
  at: { position: 'absolute' },
  touch: { position: 'absolute', width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
});
