# Makes an Xcode project of its own for a test that touches the iPhone app as a finger does, PhoneTouch.swift beside this: the app is on the
# simulator already, and the test finds it by its name there. ruby tools/phone-touch/add.rb build-phone-touch/PhoneTouch.xcodeproj, then
# xcodebuild test -project … -scheme PhoneTouch -destination 'platform=iOS Simulator,id=…' (.github/workflows/ios-simulator.yml).
require 'fileutils'
require 'xcodeproj'

path = ARGV[0] or abort 'Where?'
abort 'Already there' if File.exist?(path)
here = File.expand_path(__dir__)
FileUtils.mkdir_p(File.dirname(path))
project = Xcodeproj::Project.new(path)
tests = project.new_target(:ui_test_bundle, 'PhoneTouch', :ios, '17.0')
# XCTest links itself; the SDK's own path differs from one Xcode to the next
tests.frameworks_build_phase.clear
group = project.main_group.new_group('PhoneTouch', here)
tests.add_file_references([group.new_file(File.join(here, 'PhoneTouch.swift'))])
tests.build_configurations.each do |config|
  config.build_settings.merge!(
    'PRODUCT_BUNDLE_IDENTIFIER' => 'com.franciscogozalo.lineumpire.phonetouch',
    'PRODUCT_NAME' => '$(TARGET_NAME)',
    'GENERATE_INFOPLIST_FILE' => 'YES',
    'SWIFT_VERSION' => '5.0',
    'SDKROOT' => 'iphoneos',
    'TARGETED_DEVICE_FAMILY' => '1',
    'IPHONEOS_DEPLOYMENT_TARGET' => '17.0',
    'CODE_SIGN_STYLE' => 'Automatic'
  )
end
project.save

scheme = Xcodeproj::XCScheme.new
scheme.add_build_target(tests)
scheme.add_test_target(tests)
scheme.save_as(path, 'PhoneTouch', true)
puts "PhoneTouch is in #{path}"
