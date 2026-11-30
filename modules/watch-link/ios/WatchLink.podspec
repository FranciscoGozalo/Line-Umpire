Pod::Spec.new do |s|
  s.name           = 'WatchLink'
  s.version        = '0.3.0'
  s.summary        = 'Line Umpire: the iPhone side of the Apple Watch app'
  s.description    = 'What Line Umpire is doing, sent to its Apple Watch app, and what is tapped there, sent back, through WatchConnectivity.'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.swift_version  = '5.9'
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'AVFoundation', 'UIKit', 'WatchConnectivity'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES', 'SWIFT_COMPILATION_MODE' => 'wholemodule' }
  s.source_files = "**/*.{h,m,mm,swift}"
end
