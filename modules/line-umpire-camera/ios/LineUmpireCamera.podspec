Pod::Spec.new do |s|
  s.name           = 'LineUmpireCamera'
  s.version        = '0.1.0'
  s.summary        = 'Line Umpire: the camera, the ball finder, the line finder and the voice'
  s.description    = 'The native side of Line Umpire: fast camera frames, ball and line finding, test clips and spoken calls.'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.swift_version  = '5.9'
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'AVFoundation', 'AVKit', 'CoreImage', 'CoreMedia', 'CoreMotion', 'CoreVideo'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = "**/*.{h,m,mm,swift}"
end
