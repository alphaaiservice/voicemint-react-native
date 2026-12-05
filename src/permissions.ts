import { NativeModules, PermissionsAndroid, Platform } from 'react-native';

/**
 * Ask for the microphone before `start()` (a session never prompts; without the
 * permission it ends with `mic-denied`). Android: the RECORD_AUDIO runtime
 * prompt. iOS: the AVAudioSession prompt — add `NSMicrophoneUsageDescription`
 * to Info.plist first. Resolves true when granted.
 */
export async function requestMicrophonePermission(rationale?: { title: string; message: string }): Promise<boolean> {
  if (Platform.OS === 'android') {
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO!,
      rationale ? { ...rationale, buttonPositive: 'OK' } : undefined,
    );
    return result === PermissionsAndroid.RESULTS.GRANTED;
  }
  const m = (NativeModules as Record<string, { requestMicrophone?: () => Promise<boolean> } | undefined>).VoiceMint;
  return m?.requestMicrophone ? m.requestMicrophone() : false;
}
