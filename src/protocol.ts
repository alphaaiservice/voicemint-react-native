/**
 * The vocabulary of the mobile protocol (protocol/MOBILE-PROTOCOL.md) as the
 * JS layer sees it. The protocol itself runs in the native SDKs
 * (voicemint-android, voicemint-ios); these are the values they report.
 */

/** The mobile protocol version this package expects (protocol/test-vectors/manifest.json). */
export const PROTOCOL_VERSION = 1;

export const DEFAULT_BASE_URL = 'https://voicemint-api.alphaaiservice.com';

export type SessionState = 'connecting' | 'listening' | 'speaking' | 'ended' | 'error';
export type Speaker = 'user' | 'agent';
export type EndReason = 'user' | 'server' | 'error' | 'audio-interrupted';
export type ErrorKind =
  | 'invalid-token'
  | 'mic-denied'
  | 'audio'
  | 'unauthenticated'
  | 'no-credits'
  | 'forbidden'
  | 'not-found'
  | 'busy'
  | 'connection-lost'
  | 'connect-failed'
  | 'server';

export const SESSION_STATES: readonly SessionState[] = ['connecting', 'listening', 'speaking', 'ended', 'error'];
export const END_REASONS: readonly EndReason[] = ['user', 'server', 'error', 'audio-interrupted'];
export const ERROR_KINDS: readonly ErrorKind[] = [
  'invalid-token',
  'mic-denied',
  'audio',
  'unauthenticated',
  'no-credits',
  'forbidden',
  'not-found',
  'busy',
  'connection-lost',
  'connect-failed',
  'server',
];

export interface VoiceMintError {
  kind: ErrorKind;
  /** The server's own explanation when it sent one. */
  message: string | null;
  /** The WebSocket close code, when the error came from a close. */
  closeCode: number | null;
}

/**
 * One event as the native module emits it: the `event` entries of
 * protocol/test-vectors/scenarios.json, plus the session id.
 */
export type NativeEvent =
  | { event: 'state'; state: SessionState }
  | { event: 'transcript'; role: Speaker; text: string; final: boolean }
  | { event: 'level'; level: number }
  | { event: 'error'; kind: ErrorKind; message: string | null; close_code: number | null }
  | { event: 'end'; reason: EndReason };

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '10.0.2.2']);

/** Rule C2: `https://host[/prefix]` + agent id → the socket URL, or null when refused. */
export function liveUrlForAgent(baseUrl: string, agentId: string): string | null {
  if (!agentId) return null;
  const m = /^([a-zA-Z][a-zA-Z0-9+.-]*):\/\/([^/?#\s]+)([^?#\s]*)$/.exec(baseUrl.trim() === baseUrl ? baseUrl : '');
  if (!m) return null;
  const scheme = m[1]!.toLowerCase();
  const authority = m[2]!;
  const host = hostOf(authority);
  if (!host) return null;
  let wsScheme: string;
  if (scheme === 'https' || scheme === 'wss') wsScheme = 'wss';
  else if ((scheme === 'http' || scheme === 'ws') && LOCAL_HOSTS.has(host.toLowerCase())) wsScheme = 'ws';
  else return null;
  const path = m[3]!.replace(/\/+$/, '');
  return `${wsScheme}://${authority}${path}/api/v1/agents/${encodeSegment(agentId)}/live`;
}

/** A `ws_url` from the mint response is usable when wss:// (or ws:// to a local host). */
export function isValidWsUrl(wsUrl: string): boolean {
  const m = /^([a-zA-Z][a-zA-Z0-9+.-]*):\/\/([^/?#\s]+)/.exec(wsUrl);
  if (!m) return false;
  const host = hostOf(m[2]!);
  if (!host) return false;
  const scheme = m[1]!.toLowerCase();
  return scheme === 'wss' || (scheme === 'ws' && LOCAL_HOSTS.has(host.toLowerCase()));
}

function hostOf(authority: string): string {
  const noUser = authority.slice(authority.lastIndexOf('@') + 1);
  if (noUser.startsWith('[')) {
    const end = noUser.indexOf(']');
    return end > 0 ? noUser.slice(0, end + 1) : '';
  }
  return noUser.split(':')[0] ?? '';
}

/** Percent-encode everything but RFC 3986 unreserved characters. */
export function encodeSegment(segment: string): string {
  return encodeURIComponent(segment).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}
