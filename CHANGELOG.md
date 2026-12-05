# Changelog

This project follows [semantic versioning](https://semver.org). While the
major version is 0, a breaking change bumps the minor version.

## 0.1.0 — 2026-12-05

First release. Implements mobile protocol 1 through the native SDKs
(voicemint-android 0.1.0, voicemint-ios 0.1.0).

- `VoiceMintSession` (`start`, `stop`, `mute`, `sendText`) with typed listeners
  `onState`, `onTranscript`, `onAgentAudioLevel`, `onError`, `onEnd`.
- `requestMicrophonePermission()`.
- Native bridges: Android (Kotlin, `VoiceMintPackage`, autolinked) and iOS
  (Swift `RCTEventEmitter`, podspec `voicemint-react-native`).
- Jest tests for the JS layer against the shared protocol test vectors.
- Foreground only.
