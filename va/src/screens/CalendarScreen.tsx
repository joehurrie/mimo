import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Calendar from 'expo-calendar/legacy';
import { CalendarItem, glow } from '../theme';

type Props = {
  events: CalendarItem[];
  onEventCreated: (title: string, startDate: Date, minutes: number) => void;
};

export function CalendarScreen({ events, onEventCreated }: Props) {
  const [title, setTitle] = useState('');
  const [hoursFromNow, setHoursFromNow] = useState('1');
  const [minutes, setMinutes] = useState('60');
  const [feedback, setFeedback] = useState('');

  async function createEvent() {
    const clean = title.trim();
    if (!clean) return setFeedback('Enter an event title.');
    const hrs = Number(hoursFromNow) || 1;
    const dur = Number(minutes) || 60;
    const startDate = new Date(Date.now() + hrs * 3600000);
    const endDate = new Date(startDate.getTime() + dur * 60000);

    try {
      onEventCreated(clean, startDate, dur);
      setTitle('');
      setFeedback('');
      await Calendar.createEventInCalendarAsync({ title: clean, startDate, endDate });
    } catch {
      setFeedback('Could not open the device calendar.');
    }
  }

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={s.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled">
      <View style={s.header}>
        <Text style={s.title}>Calendar</Text>
        <Text style={s.subtitle}>Draft events or ask Gemini to schedule</Text>
      </View>

      {/* Quick Event Card */}
      <View style={s.card}>
        <Text style={s.cardTitle}>Quick Schedule</Text>
        <TextInput
          style={s.input}
          value={title}
          onChangeText={setTitle}
          placeholder="Event title (e.g. Team Sync)"
          placeholderTextColor={glow.dim}
        />
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.smallLabel}>Starts in (hrs)</Text>
            <TextInput
              style={s.input}
              value={hoursFromNow}
              onChangeText={setHoursFromNow}
              keyboardType="numeric"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.smallLabel}>Duration (min)</Text>
            <TextInput
              style={s.input}
              value={minutes}
              onChangeText={setMinutes}
              keyboardType="numeric"
            />
          </View>
        </View>
        {!!feedback && <Text style={s.feedback}>{feedback}</Text>}
        <Pressable onPress={createEvent} style={s.primaryBtn}>
          <Text style={s.primaryBtnText}>📅 Draft in Calendar</Text>
        </Pressable>
      </View>

      {/* Upcoming Events */}
      <Text style={s.sectionTitle}>Drafted Events</Text>
      {events.length === 0 ? (
        <View style={s.emptyCard}>
          <Text style={s.emptyText}>
            No events drafted yet. Try “Lunch with Sam tomorrow at 1”.
          </Text>
        </View>
      ) : (
        <View style={s.list}>
          {events.map(ev => (
            <View key={ev.id} style={s.eventRow}>
              <View style={s.dateBadge}>
                <Text style={s.dateDay}>
                  {new Date(ev.startIso).getDate()}
                </Text>
                <Text style={s.dateMonth}>
                  {new Date(ev.startIso).toLocaleString([], { month: 'short' })}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.eventTitle}>{ev.title}</Text>
                <Text style={s.eventMeta}>
                  {new Date(ev.startIso).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  • {ev.minutes} min
                </Text>
              </View>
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
  card: {
    backgroundColor: glow.surface,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: glow.border,
    gap: 12,
  },
  cardTitle: { color: glow.cyan, fontSize: 14, fontWeight: '700' },
  smallLabel: { color: glow.muted, fontSize: 11, marginBottom: 4 },
  row: { flexDirection: 'row', gap: 10 },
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
  feedback: { color: glow.amber, fontSize: 13 },
  primaryBtn: {
    backgroundColor: glow.cyan,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#000', fontSize: 15, fontWeight: '700' },
  sectionTitle: { color: glow.text, fontSize: 18, fontWeight: '700' },
  emptyCard: {
    backgroundColor: glow.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: glow.border,
  },
  emptyText: { color: glow.muted, fontSize: 13 },
  list: { gap: 10 },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: glow.surface,
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: glow.border,
  },
  dateBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: glow.cyanBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateDay: { color: glow.cyan, fontSize: 18, fontWeight: '700', lineHeight: 20 },
  dateMonth: { color: glow.cyan, fontSize: 10, fontWeight: '600', textTransform: 'uppercase' },
  eventTitle: { color: glow.text, fontSize: 15, fontWeight: '600' },
  eventMeta: { color: glow.muted, fontSize: 12, marginTop: 2 },
});
