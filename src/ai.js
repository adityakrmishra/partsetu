// Optional: read a photo of a paper stock register with any OpenAI-compatible vision model.
// The model only copies out lines. The same rule-based parser then structures them and a person
// reviews the result before anything is saved. Off unless AI_API_KEY is set.

const PROMPT = `This is a photo of a factory or shop stock register for machine spare parts.
Copy each item as one line, keeping part numbers and sizes exactly as written, followed by the quantity as "qty N".
Do not guess unreadable characters. Skip headings and totals.
Reply with JSON only: {"lines": ["6205 2RS bearing qty 4", "..."]}`;

export function aiConfig(env = process.env) {
  return {
    key: env.AI_API_KEY || '',
    base: (env.AI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai').replace(/\/$/, ''),
    model: env.AI_MODEL || 'gemini-3.8-flash',
  };
}

export async function readRegisterPhoto(dataUrl, config = aiConfig(), fetcher = fetch) {
  if (!config.key) throw new Error('Photo reading is not switched on for this server.');
  const response = await fetcher(`${config.base}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${config.key}` },
    body: JSON.stringify({
      model: config.model,
      temperature: 0,
      messages: [{ role: 'user', content: [{ type: 'text', text: PROMPT }, { type: 'image_url', image_url: { url: dataUrl } }] }],
    }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!response.ok) throw new Error(`The photo reader did not answer (error ${response.status}). Type the lines instead.`);
  const content = (await response.json()).choices?.[0]?.message?.content ?? '';
  const json = content.match(/\{[\s\S]*\}/)?.[0];
  let lines;
  try {
    lines = JSON.parse(json).lines;
  } catch {
    throw new Error('Could not read that photo. Take it flat, in good light, or type the lines.');
  }
  return (Array.isArray(lines) ? lines : []).map((l) => String(l).slice(0, 200)).filter(Boolean).slice(0, 100);
}
