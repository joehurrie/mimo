import { Linking } from 'react-native';
import * as Contacts from 'expo-contacts/legacy';
import * as Calendar from 'expo-calendar/legacy';

export type MessagingApp = 'sms' | 'whatsapp';
export type TaskPriority = 'high' | 'normal' | 'low';
export type Action = { summary: string; run: () => Promise<unknown> };
// `problem` goes back to Claude/Gemini so it can ask the user a follow-up.
export type Prepared = Action | { problem: string };

export type PrepareCallbacks = {
  messagingApp?: MessagingApp;
  onCreateTask?: (title: string, priority: TaskPriority) => void;
  onEventDrafted?: (title: string, startDate: Date, minutes: number) => void;
  onCommsTriggered?: (kind: 'call' | 'sms' | 'whatsapp', target: string, detail?: string) => void;
};

export type QuickContact = { id: string; name: string; number: string };

export async function fetchDeviceContacts(limit = 20): Promise<QuickContact[]> {
  const { granted } = await Contacts.requestPermissionsAsync();
  if (!granted) return [];
  const { data } = await Contacts.getContactsAsync({
    fields: [Contacts.Fields.PhoneNumbers],
    pageSize: limit,
  });
  const out: QuickContact[] = [];
  const seen = new Set<string>();
  for (const c of data) {
    const num = c.phoneNumbers?.find(p => p.number)?.number;
    if (!num) continue;
    const clean = num.replace(/\D/g, '');
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push({ id: c.id ?? clean, name: c.name || num, number: num });
  }
  return out;
}

async function findNumber(who: string): Promise<{ name: string; number: string } | { problem: string }> {
  if (/^\+?[\d\s()-]{3,}$/.test(who)) return { name: who, number: who };
  const { granted } = await Contacts.requestPermissionsAsync();
  if (!granted) return { problem: 'Contacts permission denied. Ask for the number.' };
  const { data } = await Contacts.getContactsAsync({
    name: who,
    fields: [Contacts.Fields.PhoneNumbers],
  });
  const matches = data.flatMap(c =>
    (c.phoneNumbers ?? []).filter(p => p.number).map(p => ({
      name: `${c.name} (${p.label ?? 'phone'})`,
      number: p.number!,
    })));
  const unique = [...new Map(matches.map(m => [m.number.replace(/\D/g, ''), m])).values()];
  if (unique.length === 1) return unique[0];
  // Only names and labels are sent to the API, never numbers.
  return {
    problem: unique.length
      ? `Several matches, ask which: ${unique.map(m => m.name).join(', ')}`
      : `No contact with a number matches "${who}".`,
  };
}

export async function prepare(
  tool: string,
  input: any,
  opts?: PrepareCallbacks
): Promise<Prepared> {
  if (tool === 'create_task') {
    const title = String(input.title ?? '').trim();
    if (!title) return { problem: 'Task title is missing.' };
    const rawP = String(input.priority ?? 'normal').toLowerCase();
    const priority: TaskPriority = rawP === 'high' || rawP === 'low' ? rawP : 'normal';
    return {
      summary: `Task (${priority}): ${title}`,
      run: async () => {
        opts?.onCreateTask?.(title, priority);
      },
    };
  }

  if (tool === 'create_event') {
    const startDate = new Date(input.start);
    if (isNaN(startDate.getTime())) return { problem: 'Invalid start time.' };
    const minutes = Number(input.minutes) || 60;
    const endDate = new Date(startDate.getTime() + minutes * 60000);
    return {
      summary: `Event: ${input.title}\n${startDate.toLocaleString()}`,
      run: async () => {
        opts?.onEventDrafted?.(input.title, startDate, minutes);
        return Calendar.createEventInCalendarAsync({ title: input.title, startDate, endDate });
      },
    };
  }

  if (tool !== 'make_call' && tool !== 'send_message') return { problem: 'Unknown tool.' };

  const found = await findNumber(input.who);
  if ('problem' in found) return found;
  const number = found.number.replace(/[^\d+*#]/g, '');
  const target = `${found.name}\n${found.number}`;

  if (tool === 'make_call') {
    return {
      summary: `Call ${target}`,
      run: async () => {
        opts?.onCommsTriggered?.('call', found.name, found.number);
        return Linking.openURL(`tel:${encodeURIComponent(number)}`);
      },
    };
  }

  if (opts?.messagingApp === 'whatsapp') {
    const waNumber = found.number.replace(/\D/g, '');
    return {
      summary: `WhatsApp ${target}\n“${input.body}”`,
      run: async () => {
        opts?.onCommsTriggered?.('whatsapp', found.name, input.body);
        return Linking.openURL(`https://wa.me/${waNumber}?text=${encodeURIComponent(input.body)}`);
      },
    };
  }

  return {
    summary: `Text ${target}\n“${input.body}”`,
    run: async () => {
      opts?.onCommsTriggered?.('sms', found.name, input.body);
      return Linking.openURL(`sms:${number}?body=${encodeURIComponent(input.body)}`);
    },
  };
}
