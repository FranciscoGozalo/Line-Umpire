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
  s.frameworks     = 'AVFoundation', 'AVKit', 'CoreImage', 'CoreMedia', 'CoreML', 'CoreMotion', 'CoreVideo'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = "**/*.{h,m,mm,swift}"
  # The ball network (BallNet.swift, docs/ball-net.md) and its licence, in a bundle of their own that CocoaPods builds
  # and copies into the app as LineUmpireBallNet.bundle (beside the app's own files, or inside this pod's framework
  # where pods are frameworks): BallNet.swift looks for it there. The package goes in as a folder, as it is; if Xcode
  # compiles it on the way (BallNet.mlmodelc), that is used instead, else the phone compiles it once at first use.
  s.resource_bundles = { 'LineUmpireBallNet' => ['BallNet/BallNet.mlpackage', 'BallNet/LICENSE-WASB.txt'] }
end
