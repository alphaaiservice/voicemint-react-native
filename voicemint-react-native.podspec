require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "voicemint-react-native"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = package["homepage"]
  s.license      = { :type => "MIT", :file => "LICENSE" }
  s.author       = { "Alpha AI Service Pvt Ltd" => "developers@alphaaiservice.com" }
  s.platforms    = { :ios => "15.0" }
  s.source       = { :git => "https://github.com/alphaaiservice/voicemint-react-native.git", :tag => "v#{s.version}" }
  s.source_files = "ios/**/*.{h,m,mm,swift}"
  s.swift_version = "5.9"

  s.dependency "React-Core"
  # The native SDK (https://github.com/alphaaiservice/voicemint-ios), pinned to a
  # version released on CocoaPods trunk. Keep it in step with
  # voicemintAndroidVersion in android/build.gradle; release.yml fails if either
  # is not published. To test an unreleased SDK, add to your app's Podfile:
  #   pod 'VoiceMintCore', :git => 'https://github.com/alphaaiservice/voicemint-ios.git', :tag => 'v0.1.0'
  #   pod 'VoiceMint',     :git => 'https://github.com/alphaaiservice/voicemint-ios.git', :tag => 'v0.1.0'
  s.dependency "VoiceMint", "~> 0.1.0"
end
