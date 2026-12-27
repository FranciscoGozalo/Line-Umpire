/* The score on iPhone's Lock Screen and in the Dynamic Island: a Live Activity, which is a WidgetKit extension inside the iPhone app, with an
   App ID of its own (com.franciscogozalo.lineumpire.live). The app tells it of each point (modules/umpire/ios/Live.swift). */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = () => ({
  type: 'widget',
  name: 'UmpireLive',
  displayName: 'Umpire',
  bundleIdentifier: '.live',
  deploymentTarget: '16.4',
  frameworks: ['SwiftUI', 'WidgetKit', 'ActivityKit'],
  colors: { $accent: '#D7F24A' },
});
