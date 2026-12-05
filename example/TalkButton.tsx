/**
 * A minimal "talk to the agent" screen. Drop into an app that has
 * @voicemint/react-native installed (see the README) and a backend endpoint
 * that mints live-session tokens.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Button, Text, TextInput, View } from 'react-native';
import { VoiceMintSession, requestMicrophonePermission, type SessionState } from '@voicemint/react-native';

const TOKEN_ENDPOINT = 'https://your-backend.example.com/voicemint-token'; // yours, not VoiceMint's

async function mintToken(agentId: string): Promise<{ ws_url: string; token: string }> {
  const res = await fetch(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' /* + your user's auth */ },
    body: JSON.stringify({ agent_id: agentId }),
  });
  if (!res.ok) throw new Error(`token endpoint answered ${res.status}`);
  return res.json();
}

export function TalkButton({ agentId }: { agentId: string }) {
  const session = useRef<VoiceMintSession | null>(null);
  const [state, setState] = useState<SessionState | 'idle'>('idle');
  const [lines, setLines] = useState<string[]>([]);
  const [level, setLevel] = useState(0);
  const [text, setText] = useState('');

  useEffect(() => () => void session.current?.stop(), []); // hang up on unmount

  async function talk() {
    if (!(await requestMicrophonePermission())) return setLines((l) => [...l, 'Microphone permission is needed.']);
    const minted = await mintToken(agentId); // right before start: valid 60 s, one session
    const s = new VoiceMintSession({ token: minted.token, wsUrl: minted.ws_url });
    s.onState(setState);
    s.onTranscript((role, t, isFinal) => isFinal && setLines((l) => [...l, `${role}: ${t}`]));
    s.onAgentAudioLevel(setLevel);
    s.onError((e) => setLines((l) => [...l, `error: ${e.kind}${e.message ? ` (${e.message})` : ''}`]));
    s.onEnd(() => (session.current = null));
    session.current = s;
    await s.start();
  }

  const live = state === 'connecting' || state === 'listening' || state === 'speaking';
  return (
    <View style={{ padding: 16, gap: 8 }}>
      <Text>
        {state} {state === 'speaking' ? '•'.repeat(1 + Math.round(level * 10)) : ''}
      </Text>
      <Button title={live ? 'Hang up' : 'Talk'} onPress={() => (live ? session.current?.stop() : talk())} />
      {live && <Button title="Mute" onPress={() => session.current?.mute(true)} />}
      <TextInput value={text} onChangeText={setText} placeholder="or type…" />
      <Button title="Send" onPress={() => session.current?.sendText(text).then((ok) => ok && setText(''))} />
      {lines.map((l, i) => (
        <Text key={i}>{l}</Text>
      ))}
    </View>
  );
}
