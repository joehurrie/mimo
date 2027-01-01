import { useEffect, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { fetchDeviceContacts, MessagingApp, QuickContact } from '../actions';
import { CommsLogItem, glow } from '../theme';

type Props = {
  messagingApp: MessagingApp;
  setMessagingApp: (app: MessagingApp) => void;
  logs: CommsLogItem[];
  onLog: (kind: 'call' | 'sms' | 'whatsapp', target: string, detail?: string) => void;
};

export function CommsScreen({ messagingApp, setMessagingApp, logs, onLog }: Props) {
  const [mode, setMode] = useState<'call' | 'message'>('message');
  const [recipient, setRecipient] = useState('');
  const [body, setBody] = useState('');
  const [contacts, setContacts] = useState<QuickContact[]>([]);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    fetchDeviceContacts(12).then(setContacts).catch(() => {});
  }, []);

  async function refreshContacts() {
    const list = await fetchDeviceContacts(20);
    setContacts(list);
    if (!list.length) setFeedback('Grant Contacts permission or type a phone number below.');
  }

  async function triggerAction(targetNum?: string, targetName?: string) {
    const raw = (targetNum ?? recipient).trim();
    if (!raw) return setFeedback('Enter a phone number or select a contact.');
    const clean = raw.replace(/[^\d+*#]/g, '');
    const label = targetName ?? raw;

    try {
      if (mode === 'call') {
        onLog('call', label, raw);
        await Linking.openURL(`tel:${encodeURIComponent(clean)}`);
      } else if (messagingApp === 'whatsapp') {
        const wa = raw.replace(/\D/g, '');
        onLog('whatsapp', label, body || '(empty)');
        await Linking.openURL(`https://wa.me/${wa}?text=${encodeURIComponent(body)}`);
      } else {
        onLog('sms', label, body || '(empty)');
        await Linking.openURL(`sms:${clean}?body=${encodeURIComponent(body)}`);
      }
      setFeedback('');
    } catch {
      setFeedback('Could not open that app on this device.');
    }
  }

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={s.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled">
      <View style={s.header}>
        <Text style={s.title}>Calls & Messages</Text>
        <Text style={s.subtitle}>Dial or draft via SMS & WhatsApp</Text>
      </View>

      {/* Mode Switch */}
      <View style={s.segment}>
        {(['message', 'call'] as const).map(m => (
          <Pressable
            key={m}
            onPress={() => setMode(m)}
            style={[s.segBtn, mode === m && s.segBtnActive]}>
            <Text style={[s.segText, mode === m && s.segTextActive]}>
              {m === 'message' ? '💬 Message' : '📞 Call'}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Composer Card */}
      <View style={s.card}>
        {mode === 'message' && (
          <View style={s.appRow}>
            <Text style={s.label}>App:</Text>
            {(['sms', 'whatsapp'] as const).map(app => (
              <Pressable
                key={app}
                onPress={() => setMessagingApp(app)}
                style={[s.pill, messagingApp === app && s.pillActive]}>
                <Text style={[s.pillText, messagingApp === app && s.pillTextActive]}>
                  {app === 'sms' ? 'SMS' : 'WhatsApp'}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        <TextInput
          style={s.input}
          value={recipient}
          onChangeText={setRecipient}
          keyboardType="phone-pad"
          placeholder="Phone number (e.g. +15551234567)"
          placeholderTextColor={glow.dim}
        />

        {mode === 'message' && (
          <TextInput
            style={[s.input, s.multiline]}
            value={body}
            onChangeText={setBody}
            multiline
            placeholder="Type your message…"
            placeholderTextColor={glow.dim}
          />
        )}

        {!!feedback && <Text style={s.feedback}>{feedback}</Text>}

        <Pressable onPress={() => triggerAction()} style={s.primaryBtn}>
          <Text style={s.primaryBtnText}>
            {mode === 'call'
              ? 'Open Dialer'
              : `Open in ${messagingApp === 'whatsapp' ? 'WhatsApp' : 'SMS'}`}
          </Text>
        </Pressable>
      </View>

      {/* Contacts */}
      <View style={s.sectionRow}>
        <Text style={s.sectionTitle}>Contacts</Text>
        <Pressable onPress={refreshContacts}>
          <Text style={s.link}>Load Contacts</Text>
        </Pressable>
      </View>

      {contacts.length === 0 ? (
        <View style={s.emptyCard}>
          <Text style={s.emptyText}>
            Tap “Load Contacts” to pick from your phone’s address book.
          </Text>
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.contactsScroll}>
          {contacts.map(c => (
            <Pressable
              key={c.id}
              onPress={() => {
                setRecipient(c.number);
                triggerAction(c.number, c.name);
              }}
              style={s.contactChip}>
              <View style={s.avatar}>
                <Text style={s.avatarText}>{c.name.slice(0, 1).toUpperCase()}</Text>
              </View>
              <Text style={s.contactName} numberOfLines={1}>{c.name}</Text>
              <Text style={s.contactNum} numberOfLines={1}>{c.number}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {/* Recent Activity */}
      <Text style={s.sectionTitle}>Recent Activity</Text>
      {logs.length === 0 ? (
        <View style={s.emptyCard}>
          <Text style={s.emptyText}>No calls or messages triggered yet.</Text>
        </View>
      ) : (
        <View style={s.list}>
          {logs.map(item => (
            <View key={item.id} style={s.logRow}>
              <View style={s.logBadge}>
                <Text>{item.kind === 'call' ? '📞' : item.kind === 'whatsapp' ? '🟢' : '💬'}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.logTarget}>{item.target}</Text>
                {!!item.detail && (
                  <Text style={s.logDetail} numberOfLines={1}>{item.detail}</Text>
                )}
              </View>
              <Text style={s.logTime}>
                {new Date(item.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: glow.bg },
  content: { padding: 20, paddingBottom: 32, gap: 16 },
  header: { marginTop: 8 },
  title: { fontSize: 26, fontWeight: '700', color: glow.text, letterSpacing: -0.5 },
  subtitle: { fontSize: 13, color: glow.muted, marginTop: 4 },
  segment: { flexDirection: 'row', backgroundColor: glow.card, borderRadius: 18, padding: 4 },
  segBtn: { flex: 1, paddingVertical: 10, borderRadius: 14, alignItems: 'center' },
  segBtnActive: { backgroundColor: glow.emeraldPill },
  segText: { color: glow.muted, fontSize: 14, fontWeight: '600' },
  segTextActive: { color: glow.emerald },
  card: {
    backgroundColor: glow.surface,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: glow.border,
    gap: 12,
  },
  appRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { color: glow.muted, fontSize: 13, fontWeight: '600' },
  pill: {
    borderWidth: 1,
    borderColor: glow.border,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pillActive: { backgroundColor: glow.purple, borderColor: glow.purple },
  pillText: { color: glow.muted, fontSize: 12, fontWeight: '600' },
  pillTextActive: { color: '#fff' },
  input: {
    backgroundColor: glow.card,
    color: glow.text,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    borderWidth: 1,
    borderColor: glow.border,
  },
  multiline: { minHeight: 76, textAlignVertical: 'top' },
  feedback: { color: glow.amber, fontSize: 13 },
  primaryBtn: {
    backgroundColor: glow.emerald,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#000', fontSize: 15, fontWeight: '700' },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { color: glow.text, fontSize: 18, fontWeight: '700' },
  link: { color: glow.emerald, fontSize: 13, fontWeight: '600' },
  emptyCard: {
    backgroundColor: glow.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: glow.border,
  },
  emptyText: { color: glow.muted, fontSize: 13 },
  contactsScroll: { gap: 10 },
  contactChip: {
    width: 120,
    backgroundColor: glow.surface,
    borderRadius: 20,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: glow.border,
    gap: 4,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: glow.purpleBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: glow.purpleSoft, fontSize: 16, fontWeight: '700' },
  contactName: { color: glow.text, fontSize: 13, fontWeight: '600' },
  contactNum: { color: glow.dim, fontSize: 11 },
  list: { gap: 10 },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: glow.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: glow.border,
  },
  logBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: glow.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logTarget: { color: glow.text, fontSize: 14, fontWeight: '600' },
  logDetail: { color: glow.muted, fontSize: 12, marginTop: 2 },
  logTime: { color: glow.dim, fontSize: 11 },
});
