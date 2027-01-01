import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, useColorScheme, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Speech from 'expo-speech';
import { ExpoSpeechRecognitionModule as Recognizer, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { askClaude, Msg } from './src/claude';
import { Action, prepare } from './src/actions';

export default function App() {
  const dark = useColorScheme() === 'dark';
  const color = { color: dark ? '#fff' : '#111' };
  const [key, setKey] = useState('');
  const [draftKey, setDraftKey] = useState('');
  const [status, setStatus] = useState<'idle' | 'listening' | 'thinking'>('idle');
  const [heard, setHeard] = useState('');
  const [reply, setReply] = useState('Tap the mic and ask me to call, text or schedule.');
  const [action, setAction] = useState<Action | null>(null);
  const history = useRef<Msg[]>([]);
  const pending = useRef<any>(null); // tool_result owed to Claude
  const transcript = useRef('');

  useEffect(() => { SecureStore.getItemAsync('apiKey').then(v => v && setKey(v)); }, []);

  const say = (text: string) => { setReply(text); Speech.speak(text); };
  const result = (id: string, content: string) => ({ type: 'tool_result', tool_use_id: id, content });

  async function handle(text: string) {
    setStatus('thinking');
    try {
      if (history.current.length > 20) { history.current = []; pending.current = null; }
      let content: any[] = [...(pending.current ? [pending.current] : []), { type: 'text', text }];
      const messages = [...history.current];
      for (let turn = 0; turn < 3; turn++) {
        messages.push({ role: 'user', content });
        const res = await askClaude(key, messages);
        messages.push({ role: 'assistant', content: res.content });
        const use = res.content.find((b: any) => b.type === 'tool_use');
        if (!use) {
          history.current = messages;
          pending.current = null;
          say(res.content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join(' '));
          return;
        }
        const next = await prepare(use.name, use.input);
        if (!('problem' in next)) {
          history.current = messages;
          pending.current = result(use.id, 'The user has not confirmed this.');
          setAction(next);
          say('Please check this and confirm.');
          return;
        }
        content = [result(use.id, next.problem)];
      }
      say('I could not work that out. Please try again.');
    } catch (e: any) {
      say(e.message);
    } finally {
      setStatus('idle');
    }
  }

  useSpeechRecognitionEvent('result', e => {
    transcript.current = e.results[0]?.transcript ?? '';
    setHeard(transcript.current);
  });
  useSpeechRecognitionEvent('error', e => { transcript.current = ''; setReply(`Didn’t catch that (${e.error}).`); });
  useSpeechRecognitionEvent('end', () => {
    const text = transcript.current.trim();
    transcript.current = '';
    if (text) handle(text); else setStatus('idle');
  });

  async function mic() {
    if (status === 'listening') return Recognizer.stop();
    Speech.stop();
    const { granted } = await Recognizer.requestPermissionsAsync();
    if (!granted) return setReply('Allow microphone access in Settings.');
    setAction(null);
    setHeard('');
    setStatus('listening');
    Recognizer.start({ lang: 'en-US', interimResults: true });
  }

  async function confirm(yes: boolean) {
    const current = action!;
    setAction(null);
    if (pending.current) {
      pending.current.content = yes ? 'Draft opened. Completion unknown.' : 'The user cancelled.';
    }
    if (!yes) return say('Cancelled.');
    try { await current.run(); setReply('Opened. Finish it there.'); }
    catch { say('I could not open that app.'); }
  }

  const button = (label: string, onPress: () => void, disabled = false) => (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={[s.button, disabled && { opacity: 0.4 }]}>
      <Text style={s.buttonText}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={[s.screen, { backgroundColor: dark ? '#101418' : '#fff' }]}>
      {!key ? (
        <>
          <TextInput style={[s.input, color]} secureTextEntry autoCapitalize="none"
            placeholder="Claude API key" placeholderTextColor="#888" onChangeText={setDraftKey} />
          {button('Save key', async () => {
            const v = draftKey.trim();
            if (v) { await SecureStore.setItemAsync('apiKey', v); setKey(v); }
          })}
        </>
      ) : (
        <>
          <Text style={[s.heard, color]}>{heard}</Text>
          <Text style={[s.reply, color]}>{reply}</Text>
          {action && (
            <View style={s.card}>
              <Text style={[s.reply, color]}>{action.summary}</Text>
              {button('Confirm', () => confirm(true))}
              {button('Cancel', () => confirm(false))}
            </View>
          )}
          {button(status === 'listening' ? 'Stop' : status === 'thinking' ? 'Thinking…' : '🎙 Speak',
            mic, status === 'thinking')}
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'flex-end', padding: 24, paddingBottom: 48, gap: 16 },
  heard: { fontSize: 16, opacity: 0.6 },
  reply: { fontSize: 22 },
  card: { borderWidth: 1, borderColor: '#888', borderRadius: 12, padding: 16, gap: 12 },
  input: { borderWidth: 1, borderColor: '#888', borderRadius: 8, padding: 12 },
  button: { backgroundColor: '#1d4ed8', borderRadius: 32, padding: 16, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 18 },
});
