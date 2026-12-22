# Changelog

This project follows [semantic versioning](https://semver.org). While the
major version is 0, a breaking change bumps the minor version.

## 0.1.3 — 2026-12-22

- iOS: uses voicemint-ios 0.1.2 (was 0.1.1), which carries its audio fix.
  The Swift package requirement is now "up to the next minor version from
  0.1.2"; on React Native < 0.75 take the pods from the tag `v0.1.2` (README
  "iOS" updated).
- README: install from npm; link to voicemint.io.

## 0.1.2 — 2026-12-06

- Published from GitHub Actions through npm trusted publishing (OIDC), with
  provenance; no stored npm token. No code changes.

## 0.1.1 — 2026-12-06

- The default `baseUrl` is now `https://api.voicemint.io`, the VoiceMint
  developer API address. The previous default,
  `https://voicemint-api.alphaaiservice.com`, still works: it serves the same
  API, so apps that pass it explicitly keep working.
- `protocol/` re-synced with the canonical copy: the example host in
  MOBILE-PROTOCOL.md and `test-vectors/urls.json` is now `api.voicemint.io`
  (still protocol 1; no wire change).
- iOS: the native SDK (voicemint-ios) now comes from its GitHub repository,
  not CocoaPods trunk, which has been read-only since 2 December 2026 (the
  `VoiceMint` pod was never published there). On React Native ≥ 0.75 the
  podspec adds it as a Swift package with `spm_dependency` (up to the next
  minor version from 0.1.1, product `VoiceMint`); on older React Native it
  falls back to `VoiceMint ~> 0.1.1`, which the app's Podfile takes from the
  tag `v0.1.1` (see README "iOS").
- Native SDKs: voicemint-android 0.1.1 (Maven Central) and voicemint-ios
  0.1.1, the first published native releases.
- The release check verifies the voicemint-ios tag instead of CocoaPods trunk.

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
