export type TabId = 'home' | 'comms' | 'tasks' | 'calendar';

export type TaskItem = {
  id: string;
  title: string;
  priority: 'high' | 'normal' | 'low';
  done: boolean;
  createdAt: number;
};

export type CalendarItem = {
  id: string;
  title: string;
  startIso: string;
  minutes: number;
};

export type CommsLogItem = {
  id: string;
  kind: 'call' | 'sms' | 'whatsapp';
  target: string;
  detail?: string;
  at: number;
};

export const glow = {
  bg: '#000000',
  surface: '#0a0d12',
  card: '#111827',
  cardAlt: '#0f172a',
  border: 'rgba(255,255,255,0.08)',
  text: '#ffffff',
  muted: '#9ca3af',
  dim: '#6b7280',
  emerald: '#34d399',
  emeraldBg: '#022c22',
  emeraldPill: '#064e3b',
  rose: '#e11d48',
  purple: '#9333ea',
  purpleSoft: '#c084fc',
  purpleBg: '#3b0764',
  amber: '#facc15',
  amberBg: '#422006',
  cyan: '#22d3ee',
  cyanBg: '#083344',
};
