import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import * as Speech from 'expo-speech';
import { askGemini, Msg, Part } from './src/gemini';
import { Action, MessagingApp, prepare, TaskPriority } from './src/actions';
import { CalendarItem, CommsLogItem, glow, TabId, TaskItem } from './src/theme';
import { HomeScreen } from './src/screens/HomeScreen';
import { CommsScreen } from './src/screens/CommsScreen';
import { TasksScreen } from './src/screens/TasksScreen';
import { CalendarScreen } from './src/screens/CalendarScreen';

const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

let speechMod: typeof import('expo-speech-recognition') | null = null;
if (!isExpoGo) {
  try {
    speechMod = require('expo-speech-recognition');
  } catch {
    speechMod = null;
  }
}

const Recognizer = speechMod?.ExpoSpeechRecognitionModule ?? null;
const useSpeechEvent: (event: any, listener: (e: any) => void) => void =
  speechMod?.useSpeechRecognitionEvent ?? (() => {});

export default function App() {
  const [key, setKey] = useState('');
  const [draftKey, setDraftKey] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [tab, setTab] = useState<TabId>('home');
  const [draftPrompt, setDraftPrompt] = useState('');
  const [status, setStatus] = useState<'idle' | 'listening' | 'thinking'>('idle');
  const [heard, setHeard] = useState('');
  const [reply, setReply] = useState(
    Recognizer
      ? 'Tap Speak or type a command below.'
      : 'Expo Go demo: type a command below or pick a quick card.'
  );
  const [action, setAction] = useState<Action | null>(null);
  const [messagingApp, setMessagingApp] = useState<MessagingApp>('sms');
  const [autoRun, setAutoRun] = useState(true);

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [events, setEvents] = useState<CalendarItem[]>([]);
  const [commsLogs, setCommsLogs] = useState<CommsLogItem[]>([]);

  const history = useRef<Msg[]>([]);
  const pending = useRef<Extract<Part, { functionResponse: any }> | null>(null);
  const transcript = useRef('');

  useEffect(() => {
    SecureStore.getItemAsync('geminiApiKey').then(v => v && setKey(v));
    SecureStore.getItemAsync('vaTasks').then(raw => {
      if (!raw) return;
      try {
        setTasks(JSON.parse(raw));
      } catch {}
    });
  }, []);

  const persistTasks = (next: TaskItem[]) => {
    setTasks(next);
    SecureStore.setItemAsync('vaTasks', JSON.stringify(next)).catch(() => {});
  };

  const addTask = (title: string, priority: TaskPriority = 'normal') => {
    const item: TaskItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      priority,
      done: false,
      createdAt: Date.now(),
    };
    persistTasks([item, ...tasks]);
  };

  const toggleTask = (id: string) =>
    persistTasks(tasks.map(t => (t.id === id ? { ...t, done: !t.done } : t)));

  const deleteTask = (id: string) =>
    persistTasks(tasks.filter(t => t.id !== id));

  const addEvent = (title: string, startDate: Date, minutes: number) => {
    setEvents(prev => [
      { id: `${Date.now()}`, title, startIso: startDate.toISOString(), minutes },
      ...prev,
    ]);
  };

  const addCommsLog = (kind: 'call' | 'sms' | 'whatsapp', target: string, detail?: string) => {
    setCommsLogs(prev => [
      { id: `${Date.now()}`, kind, target, detail, at: Date.now() },
      ...prev,
    ]);
  };

  const say = (text: string) => {
    setReply(text);
    Speech.speak(text);
  };
  const fnResult = (name: string, result: string): Extract<Part, { functionResponse: any }> => ({
    functionResponse: { name, response: { result } },
  });

  async function handle(text: string) {
    setStatus('thinking');
    try {
      if (history.current.length > 20) {
        history.current = [];
        pending.current = null;
      }
      let parts: Part[] = [...(pending.current ? [pending.current] : []), { text }];
      const messages = [...history.current];
      for (let turn = 0; turn < 3; turn++) {
        messages.push({ role: 'user', parts });
        const res = await askGemini(key, messages);
        const modelContent: Msg | undefined = res.candidates?.[0]?.content;
        const modelParts: Part[] = modelContent?.parts ?? [];
        messages.push({ role: 'model', parts: modelParts });

        const callPart = modelParts.find(
          (p): p is Extract<Part, { functionCall: any }> => 'functionCall' in p
        );
        if (!callPart) {
          history.current = messages;
          pending.current = null;
          const replyText = modelParts
            .filter((p): p is { text: string } => 'text' in p)
            .map(p => p.text)
            .join(' ');
          say(replyText || 'Done.');
          return;
        }
        const { name, args } = callPart.functionCall;
        const next = await prepare(name, args, {
          messagingApp,
          onCreateTask: addTask,
          onEventDrafted: addEvent,
          onCommsTriggered: addCommsLog,
        });
        if (!('problem' in next)) {
          if (autoRun) {
            try {
              await next.run();
              const label =
                name === 'create_task'
                  ? 'Task added.'
                  : `Opened ${name === 'send_message' ? messagingApp : 'the app'} with the draft ready.`;
              parts = [fnResult(name, label)];
            } catch {
              parts = [fnResult(name, 'Failed to open that app.')];
            }
            continue;
          }
          history.current = messages;
          pending.current = fnResult(name, 'The user has not confirmed this.');
          setAction(next);
          say('Please check this and confirm.');
          return;
        }
        parts = [fnResult(name, next.problem)];
      }
      say('I could not work that out. Please try again.');
    } catch (e: any) {
      say(e.message);
    } finally {
      setStatus('idle');
    }
  }

  useSpeechEvent('result', e => {
    transcript.current = e.results[0]?.transcript ?? '';
    setHeard(transcript.current);
  });
  useSpeechEvent('error', e => {
    transcript.current = '';
    setReply(`Didn’t catch that (${e.error}).`);
  });
  useSpeechEvent('end', () => {
    const text = transcript.current.trim();
    transcript.current = '';
    if (text) handle(text);
    else setStatus('idle');
  });

  async function mic() {
    if (!Recognizer) {
      setReply('Voice recognition requires a dev build. Use the input box below in Expo Go.');
      return;
    }
    if (status === 'listening') return Recognizer.stop();
    Speech.stop();
    const { granted } = await Recognizer.requestPermissionsAsync();
    if (!granted) return setReply('Allow microphone access in Settings.');
    setAction(null);
    setHeard('');
    setStatus('listening');
    Recognizer.start({ lang: 'en-US', interimResults: true });
  }

  async function sendPrompt(textToRun?: string) {
    const text = (textToRun ?? draftPrompt).trim();
    if (!text || status === 'thinking') return;
    Speech.stop();
    setAction(null);
    setHeard(text);
    if (!textToRun) setDraftPrompt('');
    await handle(text);
  }

  async function confirm(yes: boolean) {
    const current = action!;
    setAction(null);
    if (pending.current) {
      pending.current.functionResponse.response.result = yes
        ? 'Completed.'
        : 'The user cancelled.';
    }
    if (!yes) return say('Cancelled.');
    try {
      await current.run();
      setReply('Done.');
    } catch {
      say('I could not open that app.');
    }
  }

  async function saveKey() {
    const v = draftKey.trim();
    if (!v) return;
    await SecureStore.setItemAsync('geminiApiKey', v);
    setKey(v);
    setDraftKey('');
    setSettingsOpen(false);
  }

  if (!key) {
    return (
      <SafeAreaView style={s.setupWrap}>
        <StatusBar barStyle="light-content" />
        <View style={s.setupCard}>
          <Text style={s.setupBadge}>GEMINI 3.5 FLASH-LITE</Text>
          <Text style={s.setupTitle}>Voice Assistant</Text>
          <Text style={s.setupSub}>
            Enter your free Gemini API key from aistudio.google.com to get started.
          </Text>
          <TextInput
            style={s.setupInput}
            secureTextEntry
            autoCapitalize="none"
            value={draftKey}
            onChangeText={setDraftKey}
            placeholder="AIza..."
            placeholderTextColor={glow.dim}
          />
          <Pressable onPress={saveKey} style={s.setupBtn}>
            <Text style={s.setupBtnText}>Save & Launch</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const navItems: { id: TabId; label: string; icon: string; badge?: number }[] = [
    { id: 'home', label: 'Home', icon: '⌂' },
    { id: 'comms', label: 'Comms', icon: '💬' },
    { id: 'tasks', label: 'Tasks', icon: '✓', badge: tasks.filter(t => !t.done).length },
    { id: 'calendar', label: 'Calendar', icon: '📅' },
  ];

  return (
    <SafeAreaView style={s.root}>
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}>
        <View style={{ flex: 1 }}>
          {tab === 'home' && (
            <HomeScreen
              status={status}
              heard={heard}
              reply={reply}
              draftPrompt={draftPrompt}
              setDraftPrompt={setDraftPrompt}
              onSendText={() => sendPrompt()}
              onQuickPrompt={p => sendPrompt(p)}
              onMic={mic}
              hasMic={!!Recognizer}
              action={action}
              onConfirm={confirm}
              messagingApp={messagingApp}
              setMessagingApp={setMessagingApp}
              autoRun={autoRun}
              setAutoRun={setAutoRun}
              onOpenSettings={() => setSettingsOpen(true)}
              onNavigate={setTab}
              pendingCount={tasks.filter(t => !t.done).length}
            />
          )}
          {tab === 'comms' && (
            <CommsScreen
              messagingApp={messagingApp}
              setMessagingApp={setMessagingApp}
              logs={commsLogs}
              onLog={addCommsLog}
            />
          )}
          {tab === 'tasks' && (
            <TasksScreen
              tasks={tasks}
              onAdd={addTask}
              onToggle={toggleTask}
              onDelete={deleteTask}
            />
          )}
          {tab === 'calendar' && (
            <CalendarScreen events={events} onEventCreated={addEvent} />
          )}
        </View>

        {/* GlowKit Bottom Navigation */}
        <View style={s.navBar}>
          {navItems.map(item => {
            const active = tab === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setTab(item.id)}
                style={s.navItem}>
                <View style={[s.navIconBox, active && s.navIconBoxActive]}>
                  <Text style={[s.navIcon, active && s.navIconActive]}>{item.icon}</Text>
                </View>
                <Text style={[s.navLabel, active && s.navLabelActive]}>{item.label}</Text>
                {!!item.badge && item.badge > 0 && (
                  <View style={s.navBadge}>
                    <Text style={s.navBadgeText}>{item.badge}</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      </KeyboardAvoidingView>

      {/* Settings Modal */}
      <Modal visible={settingsOpen} transparent animationType="fade">
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>Assistant Settings</Text>
            <Text style={s.modalSub}>Update your Gemini API key or reset chat history.</Text>
            <TextInput
              style={s.setupInput}
              secureTextEntry
              autoCapitalize="none"
              value={draftKey}
              onChangeText={setDraftKey}
              placeholder="New Gemini API key (AIza...)"
              placeholderTextColor={glow.dim}
            />
            <View style={s.modalRow}>
              <Pressable
                onPress={() => {
                  history.current = [];
                  pending.current = null;
                  setSettingsOpen(false);
                }}
                style={[s.modalBtn, { backgroundColor: glow.card }]}>
                <Text style={{ color: '#fff', fontWeight: '600' }}>Clear Chat</Text>
              </Pressable>
              <Pressable
                onPress={saveKey}
                style={[s.modalBtn, { backgroundColor: glow.emerald }]}>
                <Text style={{ color: '#000', fontWeight: '700' }}>Save Key</Text>
              </Pressable>
            </View>
            <Pressable onPress={() => setSettingsOpen(false)} style={s.closeBtn}>
              <Text style={{ color: glow.muted }}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: glow.bg },
  setupWrap: {
    flex: 1,
    backgroundColor: glow.bg,
    justifyContent: 'center',
    padding: 24,
  },
  setupCard: {
    backgroundColor: glow.surface,
    borderRadius: 28,
    padding: 24,
    borderWidth: 1,
    borderColor: glow.border,
    gap: 14,
  },
  setupBadge: {
    alignSelf: 'flex-start',
    backgroundColor: glow.purpleBg,
    color: glow.purpleSoft,
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  setupTitle: { color: glow.text, fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  setupSub: { color: glow.muted, fontSize: 14, lineHeight: 20 },
  setupInput: {
    backgroundColor: glow.card,
    color: glow.text,
    borderRadius: 16,
    padding: 14,
    fontSize: 15,
    borderWidth: 1,
    borderColor: glow.border,
  },
  setupBtn: {
    backgroundColor: glow.emerald,
    borderRadius: 18,
    paddingVertical: 15,
    alignItems: 'center',
  },
  setupBtnText: { color: '#000', fontSize: 16, fontWeight: '700' },
  navBar: {
    height: 76,
    backgroundColor: glow.bg,
    borderTopWidth: 1,
    borderTopColor: '#111827',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingBottom: 6,
  },
  navItem: { alignItems: 'center', gap: 4, position: 'relative', paddingHorizontal: 12 },
  navIconBox: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navIconBoxActive: { backgroundColor: glow.emeraldPill },
  navIcon: { fontSize: 17, color: glow.dim },
  navIconActive: { color: glow.emerald },
  navLabel: { fontSize: 11, color: glow.dim, fontWeight: '600' },
  navLabelActive: { color: glow.emerald },
  navBadge: {
    position: 'absolute',
    top: -2,
    right: 6,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: glow.emerald,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  navBadgeText: { color: '#000', fontSize: 10, fontWeight: '800' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: glow.surface,
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    borderColor: glow.border,
    gap: 14,
  },
  modalTitle: { color: glow.text, fontSize: 20, fontWeight: '700' },
  modalSub: { color: glow.muted, fontSize: 13 },
  modalRow: { flexDirection: 'row', gap: 10 },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 14, alignItems: 'center' },
  closeBtn: { alignItems: 'center', paddingTop: 4 },
});
