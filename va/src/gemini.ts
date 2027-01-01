export type Part =
  | { text: string }
  | { functionCall: { name: string; args: Record<string, any> } }
  | { functionResponse: { name: string; response: { result: string } } };

export type Msg = { role: 'user' | 'model'; parts: Part[] };

const str = (description: string) => ({ type: 'STRING', description });
const fn = (name: string, description: string, properties: object, required: string[]) => ({
  name,
  description,
  parameters: { type: 'OBJECT', properties, required },
});

const functionDeclarations = [
  fn('make_call', 'Open the dialer for a contact or number.',
    { who: str('Contact name or phone number') }, ['who']),
  fn('send_message', 'Draft an SMS or WhatsApp message.',
    { who: str('Contact name or phone number'), body: str('Message text') }, ['who', 'body']),
  fn('create_event', 'Draft a calendar event.', {
    title: str('Event title'),
    start: str('Local time, YYYY-MM-DDTHH:mm:ss, no offset'),
    minutes: { type: 'NUMBER', description: 'Duration, default 60' },
  }, ['title', 'start']),
  fn('create_task', 'Add a task or reminder to the user task list.', {
    title: str('Task title'),
    priority: str('Optional priority: high, normal, or low'),
  }, ['title']),
];

export async function askGemini(apiKey: string, contents: Msg[]) {
  const now = new Date();
  const res = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{
            text:
              `You are a voice assistant on an Android phone. Replies are spoken, so be brief and use no markdown. ` +
              `If a detail is missing or ambiguous, ask instead of guessing. Actions only open drafts the user must finish, ` +
              `so never claim something was sent, called or saved. Now: ${now.toString()}.`,
          }],
        },
        tools: [{ functionDeclarations }],
        contents,
      }),
    }
  );
  if (!res.ok) throw new Error(`Gemini request failed (${res.status}): ${await res.text()}`);
  return res.json();
}
