/* Where there is no iOS to list the speakers (the browser preview): a touch connects one, and another takes it away
   (picker.ios.js, which is what an iPhone has). */
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { connect } from '../../modules/umpire/index.web';

export const Picker = ({ label }) => <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={connect} style={StyleSheet.absoluteFill} />;
