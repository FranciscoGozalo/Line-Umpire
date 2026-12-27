/* A PDF as it is, page by page (modules/umpire/ios/PagesView.swift). */
import { requireNativeView } from 'expo';
import React from 'react';

const Native = requireNativeView('Umpire', 'PagesView');
export const Pages = ({ uri, label, style }) => <Native uri={uri} accessibilityLabel={label} style={style} />;
