Pod::Spec.new do |s|
  s.name           = 'UmpireKit'
  s.version        = '1.0.0'
  s.summary        = 'Umpire: the voice on iPhone, and the link with the Apple Watch app'
  s.description    = 'Plays the umpire’s recordings one after another, and hears the match from Apple Watch through WatchConnectivity.'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.swift_version  = '5.9'
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'ActivityKit', 'AuthenticationServices', 'AVFoundation', 'AVKit', 'CoreLocation', 'HealthKit', 'MapKit', 'PDFKit', 'UIKit', 'WatchConnectivity', 'WeatherKit'
  s.weak_frameworks = 'FoundationModels'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES', 'SWIFT_COMPILATION_MODE' => 'wholemodule' }
  s.source_files = '*.swift'
  s.resource_bundles = { 'UmpireVoice' => ['voice/*.m4a', 'music/*.mp3'] }
end
