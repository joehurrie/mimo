export type Msg = { role: 'user' | 'assistant'; content: any };

const str = (description: string) => ({ type: 'string', description });
const tool = (name: string, description: string, properties: object, required: string[]) =>
  ({ name, description, input_schema: { type: 'object', properties, required } });

const tools = [
  tool('make_call', 'Open the dialer for a contact or number.',
    { who: str('Contact name or phone number') }, ['who']),
  tool('send_message', 'Draft an SMS.',
    { who: str('Contact name or phone number'), body: str('Message text') }, ['who', 'body']),
  tool('create_event', 'Draft a calendar event.', {
    title: str('Event title'),
    start: str('Local time, YYYY-MM-DDTHH:mm:ss, no offset'),
    minutes: { type: 'number', description: 'Duration, default 60' },
  }, ['title', 'start']),
];

export async function askClaude(apiKey: string, messages: Msg[]) {
  const now = new Date();
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-haiku-5-5',
      max_tokens: 1024,
      system: `You are a voice assistant on an Android phone. Replies are spoken, so be brief and use no markdown. ` +
        `If a detail is missing or ambiguous, ask instead of guessing. Actions only open drafts the user must finish, ` +
        `so never claim something was sent, called or saved. Now: ${now.toString()}.`,
      tools,
      tool_choice: { type: 'auto', disable_parallel_tool_use: true },
      messages,
    }),
  });
  if (!res.ok) throw new Error(`Claude request failed (${res.status}): ${await res.text()}`);
  return res.json();
}
