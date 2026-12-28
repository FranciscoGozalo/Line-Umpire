# Puts into the Xcode project a Mac has made (expo prebuild) a test that touches the Watch app as a finger does, Touch.swift beside
# this, and a scheme to run it by: ruby tools/watch-touch/add.rb ios/Umpire.xcodeproj, then
# xcodebuild test -project … -scheme WatchTouch -destination 'platform=watchOS Simulator,id=…' (.github/workflows/ios-simulator.yml).
require 'xcodeproj'

path = ARGV[0] or abort 'Which project?'
here = File.expand_path(__dir__)
project = Xcodeproj::Project.open(path)
app = project.targets.find { |t| t.name == 'UmpireWatch' } or abort 'The project has no UmpireWatch'
abort 'Already there' if project.targets.any? { |t| t.name == 'WatchTouch' }

tests = project.new_target(:ui_test_bundle, 'WatchTouch', :watchos, '10.0')
# XCTest links itself; the SDK's own path differs from one Xcode to the next
tests.frameworks_build_phase.clear
group = project.main_group.new_group('WatchTouch', here)
tests.add_file_references([group.new_file(File.join(here, 'Touch.swift'))])
tests.add_dependency(app)
tests.build_configurations.each do |config|
  config.build_settings.merge!(
    'TEST_TARGET_NAME' => 'UmpireWatch',
    'PRODUCT_BUNDLE_IDENTIFIER' => 'com.franciscogozalo.lineumpire.watchtouch',
    'PRODUCT_NAME' => '$(TARGET_NAME)',
    'GENERATE_INFOPLIST_FILE' => 'YES',
    'SWIFT_VERSION' => '5.0',
    'SDKROOT' => 'watchos',
    'TARGETED_DEVICE_FAMILY' => '4',
    'WATCHOS_DEPLOYMENT_TARGET' => '10.0',
    'CODE_SIGN_STYLE' => 'Automatic'
  )
end
project.save

scheme = Xcodeproj::XCScheme.new
scheme.add_build_target(app)
scheme.add_test_target(tests)
scheme.save_as(path, 'WatchTouch', true)
puts "WatchTouch is in #{path}"
