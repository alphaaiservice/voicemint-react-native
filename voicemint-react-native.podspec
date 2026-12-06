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

  # The native SDK, https://github.com/alphaaiservice/voicemint-ios. It is not
  # on CocoaPods trunk (read-only since 2 December 2026), so it comes from the
  # git tag. Keep the version in step with voicemintAndroidVersion in
  # android/build.gradle; release.yml checks that both are published.
  voicemint_ios_url = "https://github.com/alphaaiservice/voicemint-ios.git"
  voicemint_ios_version = "0.1.1"
  if defined?(spm_dependency)
    # React Native >= 0.75: Swift Package Manager, linked into this pod by
    # React Native's post_install.
    spm_dependency(s,
      url: voicemint_ios_url,
      requirement: { kind: "upToNextMinorVersion", minimumVersion: voicemint_ios_version },
      products: ["VoiceMint"]
    )
  else
    # Older React Native: CocoaPods. The app's Podfile must take the pods from
    # the git tag (see README "iOS on React Native < 0.75"):
    #   pod 'VoiceMintCore', :git => 'https://github.com/alphaaiservice/voicemint-ios.git', :tag => 'v0.1.1'
    #   pod 'VoiceMint',     :git => 'https://github.com/alphaaiservice/voicemint-ios.git', :tag => 'v0.1.1'
    s.dependency "VoiceMint", "~> #{voicemint_ios_version}"
  end
end
