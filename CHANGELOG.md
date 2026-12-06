# Changelog

This project follows [semantic versioning](https://semver.org). While the
major version is 0, a breaking change bumps the minor version.

## 0.1.1 — 2026-12-06

- The default `baseUrl` is now `https://api.voicemint.io`, the VoiceMint
  developer API address. The previous default,
  `https://voicemint-api.alphaaiservice.com`, still works: it serves the same
  API, so apps that pass it explicitly keep working.
- `protocol/` re-synced with the canonical copy: the example host in
  MOBILE-PROTOCOL.md and `test-vectors/urls.json` is now `api.voicemint.io`
  (still protocol 1; no wire change).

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
