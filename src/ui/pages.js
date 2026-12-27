/* A PDF as it is, page by page: iOS's own, in a web view. */
import React from 'react';
import { WebView } from 'react-native-webview';

export const Pages = ({ uri, label, style }) => <WebView source={{ uri }} originWhitelist={['*']} accessibilityLabel={label} allowsLinkPreview={false} setSupportMultipleWindows={false} style={[{ flex: 1, backgroundColor: 'transparent' }, style]} />;
