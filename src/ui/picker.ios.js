/* iPhone's own list of speakers, opened by what this lies over (modules/umpire/ios/Speaker.swift). Only where the build has it, which
   useSpeaker() says (speaker.js). picker.js is the same in a browser. */
import React from 'react';
import { StyleSheet } from 'react-native';
import { requireNativeView } from 'expo';
import { previewMenu } from '../preview';

let Native = null;
export function Picker({ label }) {
  if (!Native) Native = requireNativeView('Umpire', 'SpeakerPicker');
  return <Native accessible accessibilityRole="button" accessibilityLabel={label} opens={previewMenu === 'speaker'} style={StyleSheet.absoluteFill} />;
}
