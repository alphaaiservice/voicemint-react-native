# VoiceMint for React Native

Let your React Native app talk to a [VoiceMint](https://voicemint.alphaaiservice.com)
agent by voice: microphone in, the agent's voice out, live transcripts, barge-in.

The audio and the protocol run in the native VoiceMint SDKs
([voicemint-android](https://github.com/alphaaiservice/voicemint-android),
[voicemint-ios](https://github.com/alphaaiservice/voicemint-ios)): platform echo
cancellation, barge-in, phone-call interruptions. This package is a thin,
typed JS layer over them, with the same API as every VoiceMint mobile SDK
([mobile protocol 1](protocol/MOBILE-PROTOCOL.md)).

> **Never put a VoiceMint secret key (`vm_sk_…`) in an app.** Your backend
> mints a single-use live-session token (`vm_lst_…`, valid 60 s) and gives it
> to the app. The SDK refuses anything else. See [SECURITY.md](SECURITY.md).

## Install

```bash
npm install @voicemint/react-native
cd ios && pod install
```

React Native ≥ 0.71 (old or new architecture through the interop layer).
Expo: use a [development build](https://docs.expo.dev/develop/development-builds/introduction/),
not Expo Go.

Until `@voicemint/react-native` is on npm, install it from the git tag:
`npm install github:alphaaiservice/voicemint-react-native#v0.1.1`.

### Android

Nothing to add: the package depends on
`com.alphaaiservice.voicemint:voicemint-android:0.1.1` from Maven Central.
(To try an unreleased native SDK: `./gradlew publishToMavenLocal` in
voicemint-android, then `voicemintUseMavenLocal=true` in your app's
`android/gradle.properties`.)

### iOS

The native SDK, [voicemint-ios](https://github.com/alphaaiservice/voicemint-ios),
is distributed through **Swift Package Manager** only. It is not on CocoaPods
trunk, which has been read-only since 2 December 2026.

- **React Native ≥ 0.75**: nothing to add. The podspec declares the Swift
  package with React Native's `spm_dependency`
  (`https://github.com/alphaaiservice/voicemint-ios`, up to the next minor
  version from 0.1.1, product `VoiceMint`), and `pod install` adds it to the
  Pods project. Do **not** also add the pods below. React Native may warn that
  a Swift package with static linking "might cause linker errors"; if you get
  any, build with `USE_FRAMEWORKS=dynamic` as that warning suggests.
- **React Native < 0.75** (no `spm_dependency`): the podspec falls back to a
  CocoaPods dependency on `VoiceMint ~> 0.1.1`, which you take from the git tag.
  Add to your app's `ios/Podfile`, inside the app target, then `pod install`:

  ```ruby
  pod 'VoiceMintCore', :git => 'https://github.com/alphaaiservice/voicemint-ios.git', :tag => 'v0.1.1'
  pod 'VoiceMint',     :git => 'https://github.com/alphaaiservice/voicemint-ios.git', :tag => 'v0.1.1'
  ```

  Without these lines `pod install` fails with "Unable to find a specification
  for `VoiceMint`".

## Permissions

- **Android**: `RECORD_AUDIO`, `INTERNET` and `MODIFY_AUDIO_SETTINGS` are merged
  from voicemint-android's manifest. Ask at runtime with `requestMicrophonePermission()`.
- **iOS**: add to `Info.plist`:

  ```xml
  <key>NSMicrophoneUsageDescription</key>
  <string>Talk to our assistant by voice.</string>
  ```

`start()` never prompts: without the permission the session ends with `mic-denied`.

## 1. Mint a token on your backend

```ts
// Node (@voicemint/sdk)
app.post("/voicemint-token", requireUser, async (req, res) => {
  const s = await voicemint.liveSessions.create(req.body.agent_id, {
    variables: { name: req.user.firstName },   // optional: fills {name} in the agent's prompt
  });
  res.json({ ws_url: s.ws_url, token: s.token });
});
```

```python
# Python (voicemint)
@app.post("/voicemint-token")
def voicemint_token(body: dict, user=Depends(current_user)):
    s = client.live_sessions.create(body["agent_id"], variables={"name": user.first_name})
    return {"ws_url": s["ws_url"], "token": s["token"]}
```

Or plain HTTP: `POST https://api.voicemint.io/api/v1/agents/{agent_id}/live-sessions`
with `Authorization: Bearer $VOICEMINT_API_KEY` (a key with `agents.write`).
Authenticate *your* user on that endpoint: each token spends your credits.

## 2. Talk

```tsx
import { VoiceMintSession, requestMicrophonePermission } from '@voicemint/react-native';

if (!(await requestMicrophonePermission())) return;
const { ws_url, token } = await myApi.voicemintToken(agentId);   // right before start: 60 s, one session

const session = new VoiceMintSession({ token, wsUrl: ws_url });
// or: new VoiceMintSession({ token, agentId })                  // default production URL
session.onState((state) => setState(state));                      // connecting | listening | speaking | ended | error
session.onTranscript((role, text, isFinal) => …);                  // role: 'user' | 'agent'
session.onAgentAudioLevel((level) => …);                           // 0..1
session.onError((e) => …);                                         // { kind, message, closeCode }
session.onEnd((reason) => …);                                      // 'user' | 'server' | 'error' | 'audio-interrupted'
await session.start();

await session.mute(true);
await session.sendText('I would like to book a table');
await session.stop();
```

A complete screen: [`example/TalkButton.tsx`](example/TalkButton.tsx).

Every `on…` returns an unsubscribe function (also `session.on('state', fn)`).

## API

| | |
|---|---|
| `new VoiceMintSession({ token, wsUrl })` | the mint response's `ws_url` (must be `wss://`) |
| `new VoiceMintSession({ token, agentId, baseUrl?, speakerphone? })` | socket `wss://…/api/v1/agents/{agentId}/live`; `baseUrl` default `https://api.voicemint.io` |
| `start(): Promise<void>` | connect and talk; once per session |
| `stop(): Promise<void>` | hang up; safe any time, any number of times |
| `mute(muted): Promise<void>` | stop sending the microphone (the session stays open) |
| `sendText(text): Promise<boolean>` | typed input while live; false if not sent |
| `onState`, `onTranscript`, `onAgentAudioLevel`, `onError`, `onEnd` | listeners |
| `state` | the last state reported |
| `requestMicrophonePermission()` | the platform prompt; true when granted |

Error kinds: `invalid-token`, `mic-denied`, `audio`, `unauthenticated` (4401:
stale or used token — mint a new one), `no-credits` (4402), `forbidden` (4403),
`not-found` (4404), `busy` (4429 / 1013: retry shortly), `connection-lost`,
`connect-failed`, `server`. There is no automatic reconnect; a session is
single-use — create a new one with a new token.

`speakerphone` applies on Android (loudspeaker unless a headset is connected);
iOS always uses the loudspeaker (`.defaultToSpeaker`) or the connected headset.

## Background

Foreground only (v1): stop the session when the app goes to the background
(`AppState` → `background`). An incoming phone call ends it with
`audio-interrupted`. Sessions are billed per started minute while open
(under 5 s free, 30-minute cap).

## Tests

```bash
npm install && npm run typecheck && npm test
```

Jest runs the JS layer with the native module mocked: the URL rules and the
`event` entries of every scenario in [`protocol/test-vectors`](protocol/test-vectors/README.md)
replayed through the bridge. The protocol and audio themselves are tested in
voicemint-android / voicemint-ios. The Android bridge (`android/`) has been
compiled against `react-android` 0.74.5 and voicemint-android 0.1.1; the iOS
bridge (`ios/`) needs Xcode inside an app; both need a device to verify audio.

## License

[MIT](LICENSE)
