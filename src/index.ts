export { VoiceMintSession, NATIVE_EVENT } from './session';
export type { VoiceMintSessionOptions, VoiceMintEventName, VoiceMintNativeModule } from './session';
export {
  PROTOCOL_VERSION,
  DEFAULT_BASE_URL,
  SESSION_STATES,
  END_REASONS,
  ERROR_KINDS,
  liveUrlForAgent,
  isValidWsUrl,
} from './protocol';
export type { SessionState, Speaker, EndReason, ErrorKind, VoiceMintError, NativeEvent } from './protocol';
export { requestMicrophonePermission } from './permissions';

export const VERSION = '0.1.1';
