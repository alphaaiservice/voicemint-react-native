require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "voicemint-react-native"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = package["homepage"]
  s.license      = { :type => "MIT", :file => "LICENSE" }
  s.author       = { "Alpha AI Service Pvt Ltd" => "https://github.com/alphaaiservice" }
  s.platforms    = { :ios => "15.0" }
  s.source       = { :git => "https://github.com/alphaaiservice/voicemint-react-native.git", :tag => s.version.to_s }
  s.source_files = "ios/**/*.{h,m,mm,swift}"
  s.swift_version = "5.9"

  s.dependency "React-Core"
  # The native SDK (https://github.com/alphaaiservice/voicemint-ios). Until it is
  # on CocoaPods trunk, add to your app's Podfile:
  #   pod 'VoiceMintCore', :git => 'https://github.com/alphaaiservice/voicemint-ios.git', :tag => '0.1.0'
  #   pod 'VoiceMint',     :git => 'https://github.com/alphaaiservice/voicemint-ios.git', :tag => '0.1.0'
  s.dependency "VoiceMint", "~> 0.1.0"
end
