import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Action, MessagingApp } from '../actions';
import { glow, TabId } from '../theme';

type Props = {
  status: 'idle' | 'listening' | 'thinking';
  heard: string;
  reply: string;
  draftPrompt: string;
  setDraftPrompt: (v: string) => void;
  onSendText: () => void;
  onQuickPrompt: (prompt: string) => void;
  onMic: () => void;
  hasMic: boolean;
  action: Action | null;
  onConfirm: (yes: boolean) => void;
  messagingApp: MessagingApp;
  setMessagingApp: (app: MessagingApp) => void;
  autoRun: boolean;
  setAutoRun: (v: boolean) => void;
  onOpenSettings: () => void;
  onNavigate: (tab: TabId) => void;
  pendingCount: number;
};

const QUICK_PICKS = [
  {
    title: 'Text Amina',
    subtitle: 'Running 10 min late',
    tag: 'Message',
    color: glow.purpleSoft,
    bg: glow.purpleBg,
    prompt: "Text Amina I'm running late",
  },
  {
    title: 'Lunch with Sam',
    subtitle: 'Tomorrow at 1:00 PM',
    tag: 'Calendar',
    color: glow.cyan,
    bg: glow.cyanBg,
    prompt: 'Lunch with Sam tomorrow at 1',
  },
  {
    title: 'Call 0700 000000',
    subtitle: 'Open dialer directly',
    tag: 'Call',
    color: glow.emerald,
    bg: glow.emeraldBg,
    prompt: 'Call 0700 000000',
  },
  {
    title: 'Review Q3 deck',
    subtitle: 'High priority task',
    tag: 'Task',
    color: glow.amber,
    bg: glow.amberBg,
    prompt: 'Add a high priority task to review Q3 deck',
  },
];

export function HomeScreen(p: Props) {
  const categories: { label: string; icon: string; color: string; bg: string; tab: TabId }[] = [
    { label: 'Calls', icon: '📞', color: glow.emerald, bg: glow.emeraldBg, tab: 'comms' },
    { label: 'Message', icon: '💬', color: glow.purpleSoft, bg: glow.purpleBg, tab: 'comms' },
    { label: 'Tasks', icon: '✓', color: glow.amber, bg: glow.amberBg, tab: 'tasks' },
    { label: 'Calendar', icon: '📅', color: glow.cyan, bg: glow.cyanBg, tab: 'calendar' },
  ];

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={s.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled">
      {/* Header */}
      <View style={s.header}>
        <View>
          <Text style={s.greeting}>Hi there 👋</Text>
          <Text style={s.subtitle}>Ready to get things done?</Text>
        </View>
        <Pressable onPress={p.onOpenSettings} style={s.bellBtn}>
          <Text style={s.bellIcon}>⚙️</Text>
          {p.pendingCount > 0 && (
            <View style={s.badge}>
              <Text style={s.badgeText}>{p.pendingCount}</Text>
            </View>
          )}
        </Pressable>
      </View>

      {/* Hero Assistant Card (GlowKit Rose -> Purple vibe) */}
      <View style={s.heroCard}>
        <View style={s.heroAccentBlob} />
        <View style={s.heroTopRow}>
          <View style={s.statusPill}>
            <View
              style={[
                s.statusDot,
                {
                  backgroundColor:
                    p.status === 'listening'
                      ? glow.rose
                      : p.status === 'thinking'
                      ? glow.amber
                      : glow.emerald,
                },
              ]}
            />
            <Text style={s.statusLabel}>
              {p.status === 'listening'
                ? 'Listening…'
                : p.status === 'thinking'
                ? 'Thinking…'
                : 'Gemini 3.5 Flash-Lite'}
            </Text>
          </View>
          <Pressable onPress={() => p.setAutoRun(!p.autoRun)} style={s.autoPill}>
            <Text style={s.autoPillText}>
              {p.autoRun ? '⚡ Auto-run' : '✋ Confirm'}
            </Text>
          </Pressable>
        </View>

        {!!p.heard && (
          <Text style={s.heardText} numberOfLines={1}>
            “{p.heard}”
          </Text>
        )}
        <Text style={s.heroReply} numberOfLines={3}>
          {p.reply}
        </Text>

        <View style={s.heroControls}>
          <Pressable
            onPress={p.onMic}
            disabled={p.status === 'thinking'}
            style={[s.heroActionBtn, p.status === 'thinking' && s.disabled]}>
            <Text style={s.heroActionText}>
              {p.status === 'listening'
                ? '⏹ Stop'
                : p.hasMic
                ? '🎙 Speak'
                : '💬 Demo Mode'}
            </Text>
          </Pressable>
          <View style={s.appSwitch}>
            {(['sms', 'whatsapp'] as const).map(app => (
              <Pressable
                key={app}
                onPress={() => p.setMessagingApp(app)}
                style={[
                  s.appChip,
                  p.messagingApp === app && s.appChipActive,
                ]}>
                <Text
                  style={[
                    s.appChipText,
                    p.messagingApp === app && s.appChipTextActive,
                  ]}>
                  {app === 'sms' ? 'SMS' : 'WhatsApp'}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>

      {/* Command Input Bar */}
      <View style={s.inputRow}>
        <TextInput
          style={s.input}
          value={p.draftPrompt}
          onChangeText={p.setDraftPrompt}
          onSubmitEditing={p.onSendText}
          returnKeyType="send"
          editable={p.status !== 'thinking'}
          placeholder="Ask to call, message, add a task, or schedule…"
          placeholderTextColor={glow.dim}
        />
        <Pressable
          onPress={p.onSendText}
          disabled={p.status === 'thinking' || !p.draftPrompt.trim()}
          style={[
            s.sendBtn,
            (p.status === 'thinking' || !p.draftPrompt.trim()) && s.disabled,
          ]}>
          <Text style={s.sendBtnText}>Go</Text>
        </Pressable>
      </View>

      {/* Manual Confirmation Card (when Auto-run is OFF) */}
      {p.action && (
        <View style={s.confirmCard}>
          <Text style={s.confirmTitle}>Confirm Action</Text>
          <Text style={s.confirmSummary}>{p.action.summary}</Text>
          <View style={s.confirmRow}>
            <Pressable
              onPress={() => p.onConfirm(true)}
              style={[s.confirmBtn, { backgroundColor: glow.emerald }]}>
              <Text style={[s.confirmBtnText, { color: '#000' }]}>Confirm</Text>
            </Pressable>
            <Pressable
              onPress={() => p.onConfirm(false)}
              style={[s.confirmBtn, { backgroundColor: '#1f2937' }]}>
              <Text style={[s.confirmBtnText, { color: '#fff' }]}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Categories */}
      <View style={s.categoriesRow}>
        {categories.map(cat => (
          <Pressable
            key={cat.label}
            onPress={() => p.onNavigate(cat.tab)}
            style={[s.catTile, { backgroundColor: cat.bg }]}>
            <Text style={[s.catIcon, { color: cat.color }]}>{cat.icon}</Text>
            <Text style={[s.catLabel, { color: cat.color }]}>{cat.label}</Text>
          </Pressable>
        ))}
      </View>

      {/* Quick Picks */}
      <View style={s.sectionHeader}>
        <Text style={s.sectionTitle}>Quick commands</Text>
        <Text style={s.sectionLink}>Tap to run</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.picksScroll}>
        {QUICK_PICKS.map(item => (
          <Pressable
            key={item.title}
            onPress={() => p.onQuickPrompt(item.prompt)}
            style={s.pickCard}>
            <View style={[s.pickTag, { backgroundColor: item.bg }]}>
              <Text style={[s.pickTagText, { color: item.color }]}>{item.tag}</Text>
            </View>
            <Text style={s.pickTitle}>{item.title}</Text>
            <Text style={s.pickSub}>{item.subtitle}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: glow.bg },
  content: { padding: 20, paddingBottom: 32, gap: 18 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  greeting: { fontSize: 28, fontWeight: '700', color: glow.text, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, color: glow.muted, marginTop: 4 },
  bellBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: glow.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: glow.border,
  },
  bellIcon: { fontSize: 20 },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: glow.rose,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  heroCard: {
    borderRadius: 24,
    padding: 20,
    backgroundColor: '#581c87',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    gap: 12,
  },
  heroAccentBlob: {
    position: 'absolute',
    top: -40,
    left: -30,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: glow.rose,
    opacity: 0.45,
  },
  heroTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusLabel: { color: '#fff', fontSize: 12, fontWeight: '600' },
  autoPill: {
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  autoPillText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  heardText: { color: 'rgba(255,255,255,0.75)', fontSize: 13, fontStyle: 'italic' },
  heroReply: { color: '#fff', fontSize: 20, fontWeight: '600', lineHeight: 26 },
  heroControls: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  heroActionBtn: {
    backgroundColor: '#000',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
  },
  heroActionText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  appSwitch: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.4)', borderRadius: 20, padding: 3 },
  appChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16 },
  appChipActive: { backgroundColor: '#fff' },
  appChipText: { color: 'rgba(255,255,255,0.75)', fontSize: 12, fontWeight: '600' },
  appChipTextActive: { color: '#000' },
  inputRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  input: {
    flex: 1,
    backgroundColor: glow.card,
    color: glow.text,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    borderWidth: 1,
    borderColor: glow.border,
  },
  sendBtn: {
    backgroundColor: glow.emerald,
    borderRadius: 18,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  sendBtnText: { color: '#000', fontSize: 15, fontWeight: '700' },
  confirmCard: {
    backgroundColor: glow.card,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: glow.emerald,
    gap: 10,
  },
  confirmTitle: { color: glow.emerald, fontSize: 13, fontWeight: '700', textTransform: 'uppercase' },
  confirmSummary: { color: '#fff', fontSize: 17, fontWeight: '500' },
  confirmRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  confirmBtn: { flex: 1, paddingVertical: 12, borderRadius: 14, alignItems: 'center' },
  confirmBtnText: { fontSize: 15, fontWeight: '700' },
  categoriesRow: { flexDirection: 'row', gap: 10 },
  catTile: {
    flex: 1,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 6,
  },
  catIcon: { fontSize: 20 },
  catLabel: { fontSize: 12, fontWeight: '600' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { color: glow.text, fontSize: 19, fontWeight: '700', letterSpacing: -0.3 },
  sectionLink: { color: glow.emerald, fontSize: 13, fontWeight: '600' },
  picksScroll: { gap: 12, paddingRight: 8 },
  pickCard: {
    width: 158,
    backgroundColor: glow.surface,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: glow.border,
    gap: 8,
  },
  pickTag: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  pickTagText: { fontSize: 11, fontWeight: '700' },
  pickTitle: { color: glow.text, fontSize: 15, fontWeight: '700', marginTop: 2 },
  pickSub: { color: glow.muted, fontSize: 12 },
  disabled: { opacity: 0.45 },
});
