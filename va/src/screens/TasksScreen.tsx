import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { TaskPriority } from '../actions';
import { glow, TaskItem } from '../theme';

type Props = {
  tasks: TaskItem[];
  onAdd: (title: string, priority: TaskPriority) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
};

export function TasksScreen({ tasks, onAdd, onToggle, onDelete }: Props) {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('normal');
  const [filter, setFilter] = useState<'all' | 'active' | 'done'>('all');

  const activeCount = tasks.filter(t => !t.done).length;
  const doneCount = tasks.filter(t => t.done).length;
  const highCount = tasks.filter(t => !t.done && t.priority === 'high').length;

  const visible = tasks.filter(t =>
    filter === 'all' ? true : filter === 'active' ? !t.done : t.done
  );

  function submit() {
    const clean = title.trim();
    if (!clean) return;
    onAdd(clean, priority);
    setTitle('');
  }

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={s.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled">
      <View style={s.header}>
        <Text style={s.title}>Tasks & Reminders</Text>
        <Text style={s.subtitle}>Ask Gemini or add tasks manually</Text>
      </View>

      {/* Stats */}
      <View style={s.statsRow}>
        <View style={[s.statCard, { backgroundColor: glow.emeraldBg }]}>
          <Text style={[s.statVal, { color: glow.emerald }]}>{activeCount}</Text>
          <Text style={s.statLabel}>Active</Text>
        </View>
        <View style={[s.statCard, { backgroundColor: glow.amberBg }]}>
          <Text style={[s.statVal, { color: glow.amber }]}>{highCount}</Text>
          <Text style={s.statLabel}>High Priority</Text>
        </View>
        <View style={[s.statCard, { backgroundColor: glow.purpleBg }]}>
          <Text style={[s.statVal, { color: glow.purpleSoft }]}>{doneCount}</Text>
          <Text style={s.statLabel}>Completed</Text>
        </View>
      </View>

      {/* Add Task Card */}
      <View style={s.card}>
        <TextInput
          style={s.input}
          value={title}
          onChangeText={setTitle}
          onSubmitEditing={submit}
          returnKeyType="done"
          placeholder="New task (e.g. Send invoice to Alex)…"
          placeholderTextColor={glow.dim}
        />
        <View style={s.priorityRow}>
          {(['high', 'normal', 'low'] as const).map(p => (
            <Pressable
              key={p}
              onPress={() => setPriority(p)}
              style={[s.pChip, priority === p && s.pChipActive]}>
              <Text style={[s.pText, priority === p && s.pTextActive]}>
                {p.toUpperCase()}
              </Text>
            </Pressable>
          ))}
          <Pressable onPress={submit} style={s.addBtn}>
            <Text style={s.addBtnText}>+ Add</Text>
          </Pressable>
        </View>
      </View>

      {/* Filter Pills */}
      <View style={s.filterRow}>
        {(['all', 'active', 'done'] as const).map(f => (
          <Pressable
            key={f}
            onPress={() => setFilter(f)}
            style={[s.filterPill, filter === f && s.filterPillActive]}>
            <Text style={[s.filterText, filter === f && s.filterTextActive]}>
              {f === 'all' ? 'All' : f === 'active' ? 'Active' : 'Done'}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* List */}
      {visible.length === 0 ? (
        <View style={s.emptyCard}>
          <Text style={s.emptyText}>No tasks here yet. Try saying “Add a task to buy coffee”.</Text>
        </View>
      ) : (
        <View style={s.list}>
          {visible.map(t => (
            <View key={t.id} style={s.taskRow}>
              <Pressable
                onPress={() => onToggle(t.id)}
                style={[s.check, t.done && s.checkDone]}>
                {t.done && <Text style={s.checkMark}>✓</Text>}
              </Pressable>
              <Pressable onPress={() => onToggle(t.id)} style={{ flex: 1 }}>
                <Text style={[s.taskTitle, t.done && s.taskDone]}>{t.title}</Text>
                <Text style={s.taskMeta}>
                  {t.priority === 'high' ? '🔴 High' : t.priority === 'low' ? '🔵 Low' : '🟡 Normal'}
                </Text>
              </Pressable>
              <Pressable onPress={() => onDelete(t.id)} style={s.delBtn}>
                <Text style={s.delText}>✕</Text>
              </Pressable>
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
  statsRow: { flexDirection: 'row', gap: 10 },
  statCard: { flex: 1, borderRadius: 20, padding: 14, alignItems: 'center', gap: 4 },
  statVal: { fontSize: 24, fontWeight: '700' },
  statLabel: { color: glow.muted, fontSize: 11, fontWeight: '600' },
  card: {
    backgroundColor: glow.surface,
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: glow.border,
    gap: 12,
  },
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
  priorityRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pChip: {
    borderWidth: 1,
    borderColor: glow.border,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  pChipActive: { backgroundColor: glow.card, borderColor: glow.amber },
  pText: { color: glow.muted, fontSize: 11, fontWeight: '700' },
  pTextActive: { color: glow.amber },
  addBtn: {
    marginLeft: 'auto',
    backgroundColor: glow.emerald,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  addBtnText: { color: '#000', fontSize: 13, fontWeight: '700' },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: glow.surface,
  },
  filterPillActive: { backgroundColor: glow.emeraldPill },
  filterText: { color: glow.muted, fontSize: 13, fontWeight: '600' },
  filterTextActive: { color: glow.emerald },
  emptyCard: {
    backgroundColor: glow.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: glow.border,
  },
  emptyText: { color: glow.muted, fontSize: 13 },
  list: { gap: 10 },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: glow.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: glow.border,
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: glow.emerald,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkDone: { backgroundColor: glow.emerald },
  checkMark: { color: '#000', fontSize: 14, fontWeight: '800' },
  taskTitle: { color: glow.text, fontSize: 15, fontWeight: '600' },
  taskDone: { textDecorationLine: 'line-through', color: glow.dim },
  taskMeta: { color: glow.muted, fontSize: 11, marginTop: 3 },
  delBtn: { padding: 6 },
  delText: { color: glow.dim, fontSize: 16 },
});
