import { emitNative, listenerCount } from 'react-native';
import {
  END_REASONS,
  ERROR_KINDS,
  PROTOCOL_VERSION,
  SESSION_STATES,
  VoiceMintSession,
  isValidWsUrl,
  liveUrlForAgent,
  type NativeEvent,
  type VoiceMintNativeModule,
} from '../src';
import { load } from './vectors';

const WS_URL = 'wss://api.example.com/api/v1/agents/a1/live';

function fakeNative(): VoiceMintNativeModule & { calls: unknown[][] } {
  const calls: unknown[][] = [];
  const rec =
    (name: string, result: unknown = undefined) =>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async (...args: any[]): Promise<any> => {
      calls.push([name, ...args]);
      return result;
    };
  return {
    calls,
    create: rec('create'),
    start: rec('start'),
    stop: rec('stop'),
    mute: rec('mute'),
    sendText: rec('sendText', true) as VoiceMintNativeModule['sendText'],
    release: rec('release'),
    addListener: () => undefined,
    removeListeners: () => undefined,
  };
}

/** What the app sees, in the vectors' own shape. */
function record(session: VoiceMintSession): Record<string, unknown>[] {
  const seen: Record<string, unknown>[] = [];
  session.onState((state) => seen.push({ event: 'state', state }));
  session.onTranscript((role, text, final) => seen.push({ event: 'transcript', role, text, final }));
  session.onAgentAudioLevel((level) => seen.push({ event: 'level', level }));
  session.onError((e) => seen.push({ event: 'error', kind: e.kind, message: e.message, close_code: e.closeCode }));
  session.onEnd((reason) => seen.push({ event: 'end', reason }));
  return seen;
}

describe('protocol vectors', () => {
  test('manifest is protocol 1', () => {
    expect(load('manifest.json').protocol).toBe(PROTOCOL_VERSION);
    expect(PROTOCOL_VERSION).toBe(1);
  });

  test('every error kind of the close-code vectors is a known kind', () => {
    for (const c of load('close-codes.json').cases) {
      if (c.expect !== null) expect(ERROR_KINDS).toContain(c.expect);
    }
  });

  test('urls (rule C2)', () => {
    const v = load('urls.json');
    for (const c of v.cases) expect([c.base_url, liveUrlForAgent(c.base_url, c.agent_id)]).toEqual([c.base_url, c.expect]);
    for (const c of v.ws_urls) expect([c.ws_url, isValidWsUrl(c.ws_url)]).toEqual([c.ws_url, c.valid]);
  });

  test('scenario events use only known states, kinds and reasons', () => {
    for (const s of load('scenarios.json').scenarios) {
      for (const step of s.steps) {
        for (const e of step.expect) {
          if (e.event === 'state') expect(SESSION_STATES).toContain(e.state);
          if (e.event === 'error') expect(ERROR_KINDS).toContain(e.kind);
          if (e.event === 'end') expect(END_REASONS).toContain(e.reason);
        }
      }
    }
  });
});

describe('VoiceMintSession bridge', () => {
  test('replays every scenario: the app sees exactly the native events', async () => {
    const scenarios = load('scenarios.json').scenarios;
    expect(scenarios.length).toBeGreaterThanOrEqual(15);
    for (const s of scenarios) {
      const native = fakeNative();
      const session = new VoiceMintSession({ token: 'vm_lst_TESTTOKEN', wsUrl: WS_URL }, native);
      const seen = record(session);
      const before = listenerCount('VoiceMintEvent');
      await session.start();
      const expected: Record<string, unknown>[] = [];
      for (const step of s.steps) {
        for (const e of step.expect) {
          if (!('event' in e)) continue;
          const full = e.event === 'error' ? { message: null, close_code: null, ...e } : e;
          expected.push(full);
          emitNative('VoiceMintEvent', { ...full, id: session.id });
        }
      }
      // Missing optional error fields arrive as null from the bridges.
      expect([s.name, seen]).toEqual([s.name, expected]);
      if (expected.some((e) => e.event === 'end')) {
        expect(listenerCount('VoiceMintEvent')).toBe(before); // unsubscribed at the end
        expect(native.calls.at(-1)?.[0]).toBe('release');
      }
    }
  });

  test('events for another session are ignored', async () => {
    const a = new VoiceMintSession({ token: 'vm_lst_a', wsUrl: WS_URL }, fakeNative());
    const b = new VoiceMintSession({ token: 'vm_lst_b', wsUrl: WS_URL }, fakeNative());
    const seenA = record(a);
    const seenB = record(b);
    await a.start();
    await b.start();
    emitNative('VoiceMintEvent', { id: a.id, event: 'state', state: 'connecting' });
    expect(seenA).toEqual([{ event: 'state', state: 'connecting' }]);
    expect(seenB).toEqual([]);
    emitNative('VoiceMintEvent', { id: a.id, event: 'end', reason: 'user' });
    emitNative('VoiceMintEvent', { id: b.id, event: 'end', reason: 'user' });
  });

  test('calls the native module with the session id', async () => {
    const native = fakeNative();
    const session = new VoiceMintSession({ token: 'vm_lst_x', agentId: 'a1' }, native);
    await session.start();
    await session.mute(true);
    expect(await session.sendText('hi')).toBe(true);
    await session.stop();
    expect(native.calls).toEqual([
      ['create', session.id, 'vm_lst_x', 'wss://voicemint-api.alphaaiservice.com/api/v1/agents/a1/live', true],
      ['start', session.id],
      ['mute', session.id, true],
      ['sendText', session.id, 'hi'],
      ['stop', session.id],
    ]);
    emitNative('VoiceMintEvent', { id: session.id, event: 'end', reason: 'user' } satisfies NativeEvent & { id: string });
  });

  test('stop before start ends locally without touching native', async () => {
    const native = fakeNative();
    const session = new VoiceMintSession({ token: 'vm_lst_x', wsUrl: WS_URL }, native);
    const seen = record(session);
    await session.stop();
    expect(seen).toEqual([
      { event: 'state', state: 'ended' },
      { event: 'end', reason: 'user' },
    ]);
    expect(native.calls).toEqual([]);
    expect(await session.sendText('late')).toBe(false);
  });

  test('refuses an invalid URL at construction', () => {
    expect(() => new VoiceMintSession({ token: 'vm_lst_x', wsUrl: 'ws://example.com/x' }, fakeNative())).toThrow(/wss/);
    expect(() => new VoiceMintSession({ token: 'vm_lst_x', agentId: '' }, fakeNative())).toThrow();
    expect(() => new VoiceMintSession({ token: 'vm_lst_x', agentId: 'a', baseUrl: 'http://example.com' }, fakeNative())).toThrow();
  });

  test('throws a linking error without the native module', () => {
    expect(() => new VoiceMintSession({ token: 'vm_lst_x', wsUrl: WS_URL })).toThrow(/linked/);
  });
});
