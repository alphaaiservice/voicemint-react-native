/**
 * The slice of `react-native` this package uses, for jest (no native runtime).
 * Tests drive the native module through `nativeMock` and `emitNative`.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Handler = (payload: any) => void; // as in react-native: (...args: any[]) => any

const handlers = new Map<string, Set<Handler>>();

export function emitNative(name: string, payload: unknown): void {
  handlers.get(name)?.forEach((h) => h(payload));
}

export function listenerCount(name: string): number {
  return handlers.get(name)?.size ?? 0;
}

export class NativeEventEmitter {
  constructor(_module?: unknown) {}

  addListener(name: string, handler: Handler): { remove(): void } {
    if (!handlers.has(name)) handlers.set(name, new Set());
    handlers.get(name)!.add(handler);
    return { remove: () => handlers.get(name)?.delete(handler) };
  }
}

export const NativeModules: Record<string, unknown> = {};

export const Platform = {
  OS: 'android' as 'android' | 'ios',
  select<T>(spec: { ios?: T; android?: T; default?: T }): T | undefined {
    return (spec as Record<string, T | undefined>)[this.OS] ?? spec.default;
  },
};

export const PermissionsAndroid = {
  PERMISSIONS: { RECORD_AUDIO: 'android.permission.RECORD_AUDIO' } as Record<string, string>,
  RESULTS: { GRANTED: 'granted', DENIED: 'denied' },
  request: async (_permission: string, _rationale?: unknown): Promise<string> => 'granted',
};
