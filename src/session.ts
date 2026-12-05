import { NativeEventEmitter, NativeModules, Platform } from 'react-native';
import {
  DEFAULT_BASE_URL,
  type EndReason,
  type NativeEvent,
  type SessionState,
  type Speaker,
  type VoiceMintError,
  isValidWsUrl,
  liveUrlForAgent,
} from './protocol';

/** The native bridge (android/ and ios/ in this package). */
export interface VoiceMintNativeModule {
  create(id: string, token: string, wsUrl: string, speakerphone: boolean): Promise<void>;
  start(id: string): Promise<void>;
  stop(id: string): Promise<void>;
  mute(id: string, muted: boolean): Promise<void>;
  sendText(id: string, text: string): Promise<boolean>;
  release(id: string): Promise<void>;
  /** NativeEventEmitter bookkeeping. */
  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

/** The native event name; payload: a NativeEvent plus `id`. */
export const NATIVE_EVENT = 'VoiceMintEvent';

const LINKING_ERROR =
  `The package '@voicemint/react-native' doesn't seem to be linked. Make sure:\n\n` +
  Platform.select({ ios: "- You have run 'pod install'\n", default: '' }) +
  '- You rebuilt the app after installing the package\n' +
  '- You are not using Expo Go (use a development build)\n';

function nativeModule(): VoiceMintNativeModule {
  const m = (NativeModules as Record<string, unknown>).VoiceMint as VoiceMintNativeModule | undefined;
  if (!m) throw new Error(LINKING_ERROR);
  return m;
}

export interface VoiceMintSessionOptions {
  /** A single-use `vm_lst_…` live-session token your backend minted less than 60 s ago. Never a `vm_sk_` key. */
  token: string;
  /** The mint response's `ws_url` (preferred) … */
  wsUrl?: string;
  /** … or the agent id, with `baseUrl` (default production). */
  agentId?: string;
  baseUrl?: string;
  /** Loudspeaker unless a headset is connected (default true; Android; iOS always uses the speaker). */
  speakerphone?: boolean;
}

type Listeners = {
  state: (state: SessionState) => void;
  transcript: (role: Speaker, text: string, isFinal: boolean) => void;
  agentAudioLevel: (level: number) => void;
  error: (error: VoiceMintError) => void;
  end: (reason: EndReason) => void;
};
export type VoiceMintEventName = keyof Listeners;

let counter = 0;

/**
 * One voice conversation with a VoiceMint agent; the audio and the protocol run
 * in the native VoiceMint SDKs (echo cancellation, barge-in, interruptions).
 *
 * ```ts
 * const session = new VoiceMintSession({ token, wsUrl });
 * session.onState((s) => setState(s));
 * session.onTranscript((role, text, isFinal) => …);
 * await session.start();
 * …
 * await session.stop();
 * ```
 */
export class VoiceMintSession {
  readonly id: string;
  private readonly wsUrl: string;
  private readonly listeners: { [K in VoiceMintEventName]: Set<Listeners[K]> } = {
    state: new Set(),
    transcript: new Set(),
    agentAudioLevel: new Set(),
    error: new Set(),
    end: new Set(),
  };
  private readonly native: VoiceMintNativeModule;
  private subscription: { remove(): void } | null = null;
  private created: Promise<void> | null = null;
  private _state: SessionState | null = null;
  private ended = false;

  constructor(private readonly options: VoiceMintSessionOptions, native?: VoiceMintNativeModule) {
    const url = options.wsUrl
      ? isValidWsUrl(options.wsUrl) ? options.wsUrl : null
      : liveUrlForAgent(options.baseUrl ?? DEFAULT_BASE_URL, options.agentId ?? '');
    if (!url) {
      throw new Error(
        options.wsUrl
          ? 'wsUrl must be wss:// (ws:// only for localhost or 10.0.2.2).'
          : 'Give wsUrl, or agentId with an https:// baseUrl (http:// only for localhost or 10.0.2.2).',
      );
    }
    this.wsUrl = url;
    this.native = native ?? nativeModule();
    this.id = `vm-${Date.now().toString(36)}-${(counter++).toString(36)}`;
  }

  /** The last state reported; null before start(). */
  get state(): SessionState | null {
    return this._state;
  }

  /** Connect and start talking. Resolves once the native session is starting; follow the events. */
  async start(): Promise<void> {
    this.subscribe();
    await this.ensureCreated();
    await this.native.start(this.id);
  }

  /** Hang up; safe any time, any number of times. */
  async stop(): Promise<void> {
    if (!this.created) {
      // Never started: end locally, as the native session would.
      if (!this.ended) {
        this.dispatch({ event: 'state', state: 'ended' });
        this.dispatch({ event: 'end', reason: 'user' });
      }
      return;
    }
    await this.created;
    await this.native.stop(this.id);
  }

  /** Stop sending the microphone; the session stays open. */
  async mute(muted: boolean): Promise<void> {
    await this.ensureCreated();
    await this.native.mute(this.id, muted);
  }

  /** Typed input while live; false when not sent (not live yet, or blank). */
  async sendText(text: string): Promise<boolean> {
    if (!this.created || this.ended) return false;
    await this.created;
    return this.native.sendText(this.id, text);
  }

  on<K extends VoiceMintEventName>(name: K, listener: Listeners[K]): () => void {
    this.listeners[name].add(listener);
    return () => this.listeners[name].delete(listener);
  }

  onState(listener: Listeners['state']) {
    return this.on('state', listener);
  }
  onTranscript(listener: Listeners['transcript']) {
    return this.on('transcript', listener);
  }
  onAgentAudioLevel(listener: Listeners['agentAudioLevel']) {
    return this.on('agentAudioLevel', listener);
  }
  onError(listener: Listeners['error']) {
    return this.on('error', listener);
  }
  onEnd(listener: Listeners['end']) {
    return this.on('end', listener);
  }

  /** @internal Deliver one native event (exported for tests). */
  dispatch(e: NativeEvent): void {
    if (this.ended) return;
    switch (e.event) {
      case 'state':
        this._state = e.state;
        this.listeners.state.forEach((l) => l(e.state));
        break;
      case 'transcript':
        this.listeners.transcript.forEach((l) => l(e.role, e.text, e.final));
        break;
      case 'level':
        this.listeners.agentAudioLevel.forEach((l) => l(e.level));
        break;
      case 'error': {
        const error: VoiceMintError = { kind: e.kind, message: e.message ?? null, closeCode: e.close_code ?? null };
        this.listeners.error.forEach((l) => l(error));
        break;
      }
      case 'end':
        this.ended = true;
        this.listeners.end.forEach((l) => l(e.reason));
        this.cleanup();
        break;
      default:
        break;
    }
  }

  private ensureCreated(): Promise<void> {
    if (!this.created) {
      this.created = this.native.create(this.id, this.options.token, this.wsUrl, this.options.speakerphone ?? true);
    }
    return this.created;
  }

  private subscribe(): void {
    if (this.subscription || this.ended) return;
    const emitter = new NativeEventEmitter(this.native as never);
    this.subscription = emitter.addListener(NATIVE_EVENT, (payload: NativeEvent & { id: string }) => {
      if (payload && payload.id === this.id) this.dispatch(payload);
    });
  }

  private cleanup(): void {
    this.subscription?.remove();
    this.subscription = null;
    if (this.created) void this.native.release(this.id).catch(() => undefined);
  }
}
