import { Linking } from 'react-native';
import * as Contacts from 'expo-contacts/legacy';
import * as Calendar from 'expo-calendar/legacy';

export type Action = { summary: string; run: () => Promise<unknown> };
// `problem` goes back to Claude so it can ask the user a follow-up.
export type Prepared = Action | { problem: string };

async function findNumber(who: string) {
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

export async function prepare(tool: string, input: any): Promise<Prepared> {
  if (tool === 'create_event') {
    const startDate = new Date(input.start);
    if (isNaN(startDate.getTime())) return { problem: 'Invalid start time.' };
    const endDate = new Date(startDate.getTime() + (input.minutes ?? 60) * 60000);
    return {
      summary: `Event: ${input.title}\n${startDate.toLocaleString()}`,
      run: () => Calendar.createEventInCalendarAsync({ title: input.title, startDate, endDate }),
    };
  }
  if (tool !== 'make_call' && tool !== 'send_message') return { problem: 'Unknown tool.' };

  const found = await findNumber(input.who);
  if ('problem' in found) return found;
  const number = found.number.replace(/[^\d+*#]/g, '');
  const target = `${found.name}\n${found.number}`;
  if (tool === 'make_call') {
    return { summary: `Call ${target}`, run: () => Linking.openURL(`tel:${encodeURIComponent(number)}`) };
  }
  return {
    summary: `Text ${target}\n“${input.body}”`,
    run: () => Linking.openURL(`sms:${number}?body=${encodeURIComponent(input.body)}`),
  };
}
