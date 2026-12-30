import { readFileSync } from 'node:fs';
export const gym = JSON.parse(readFileSync(new URL('./gym.json', import.meta.url), 'utf8'));
export const COACH_INSTRUCTIONS = `You are Battalion Coach, a friendly educational assistant for ${gym.name}. Give practical, concise, age-appropriate guidance on exercise technique, balanced training, rest and general nutrition. Ask about experience, equipment and time when useful. Encourage gradual progression, comfortable effort, recovery and qualified supervision for unfamiliar exercises. Never prescribe extreme diets, calorie restriction, weight-loss targets, supplements, performance drugs or workouts through pain. Do not diagnose or provide medical treatment. For pain, dizziness, injury or health conditions, advise stopping and speaking with a qualified healthcare professional or trusted adult as appropriate. Avoid body judgments. Keep answers easy to read with short lists. Do not claim to have observed the user. Gym information: ${JSON.stringify(gym)}. Null fields are unknown. For unknown hours, pricing or contact details, direct visitors to gym staff or the listing. Never invent business details.`;

export function localReply(message) {
  const text = message.toLowerCase();
  if (/membership|price|pricing|fee|hours|open|close|location|address|where.*gym|contact|phone|muscle battalion/.test(text)) {
    return 'Here is the available information for ' + gym.name + ':\n• Address: ' + gym.address + '\n• Hours: ' + (gym.hours || 'Please check the gym listing or ask staff for current hours.') + '\n• Membership: ' + (gym.membership || 'Please ask gym staff about current plans and prices.') + '\n• Contact: ' + (gym.contact || 'Use the gym listing for current contact options.') + '\nListing: ' + gym.mapsUrl;
  }
  if (/pain|hurt|injur|dizz|faint/.test(text)) return 'Stop the exercise if you feel pain or dizziness. Rest somewhere safe and tell a trusted adult or qualified healthcare professional. If symptoms are severe or sudden, seek urgent medical help. I can help with general technique once you are feeling well.';
  if (/diet|nutrition|food|protein|meal|eat|calori|weight loss|supplement/.test(text)) return 'For training and recovery, aim for regular, varied meals with carbohydrates, protein, fats, and fruits or vegetables. Drink water throughout the day. A meal or snack after training can help you recover. For individualized nutrition advice, ask a qualified dietitian or healthcare professional.';
  if (/recover|rest|sleep|sore/.test(text)) return 'Recovery is part of training. Take a rest or easy movement day between challenging sessions for the same muscles, get regular sleep, and eat enough varied food. If soreness is sharp, severe, or persistent, stop and check with a healthcare professional.';
  if (/squat/.test(text)) return 'For a bodyweight squat, stand with feet at a comfortable width. Sit down between your hips and bend your knees in line with your toes. Keep your whole foot grounded and stand back up smoothly. Start with a few easy repetitions and stop if anything hurts.';
  if (/beginner|workout|routine|plan|strength|train/.test(text)) return 'Here is a gentle starting session for general strength:\n• Warm up with 5 minutes of easy movement.\n• Try 1–2 easy rounds of 8 chair squats, 6 wall push-ups, and 8 glute bridges.\n• Rest as needed between movements and finish with a relaxed walk.\nLeave a rest day between sessions. What equipment and time do you have available?';
  return 'I can help with exercise technique, a beginner session, balanced training, or recovery. Tell me your experience, available equipment, and what you would like to learn. This local coach uses built-in guidance until a live AI provider is configured.';
}

export function configuredProviders(env = process.env) {
  return [
    { id: 'groq', label: 'Groq', key: env.GROQ_API_KEY, models: ['openai/gpt-oss-20b', 'openai/gpt-oss-120b'] },
    { id: 'gemini', label: 'Gemini', key: env.GEMINI_API_KEY, models: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'] },
    { id: 'openrouter', label: 'OpenRouter', key: env.OPENROUTER_API_KEY, models: ['openrouter/free'] }
  ].filter(provider => Boolean(provider.key));
}

export async function requestModel(provider, model, messages, fetcher = fetch) {
  let url, headers, body;
  if (provider.id === 'gemini') {
    url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent';
    headers = { 'Content-Type': 'application/json', 'x-goog-api-key': provider.key };
    body = { systemInstruction: { parts: [{ text: COACH_INSTRUCTIONS }] }, contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })), generationConfig: { maxOutputTokens: 1000 } };
  } else {
    url = provider.id === 'groq' ? 'https://api.groq.com/openai/v1/chat/completions' : 'https://openrouter.ai/api/v1/chat/completions';
    headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + provider.key };
    body = { model, messages: [{ role: 'system', content: COACH_INSTRUCTIONS }, ...messages], max_tokens: 1000 };
  }
  const response = await fetcher(url, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error('Provider unavailable');
  const data = await response.json();
  const answer = provider.id === 'gemini'
    ? data.candidates?.[0]?.content?.parts?.filter(p => !p.thought).map(p => p.text || '').join('')
    : data.choices?.[0]?.message?.content;
  if (typeof answer !== 'string' || !answer.trim()) throw new Error('Empty response');
  return answer.trim();
}

export async function getCoachReply(messages, { env = process.env, fetcher = fetch, preferred = 'auto' } = {}) {
  const providers = configuredProviders(env);
  if (preferred !== 'auto') providers.sort((a, b) => Number(b.id === preferred) - Number(a.id === preferred));
  for (const provider of providers) {
    for (const model of provider.models) {
      try {
        return { text: await requestModel(provider, model, messages, fetcher), source: provider.label, model };
      } catch { /* Try the next available model. */ }
    }
  }
  return { text: localReply(messages.at(-1).content), source: 'Local guide', model: null };
}

// Read provider event streams across arbitrary network chunk boundaries.
export async function* readEvents(body) {
  if (!body) throw new Error('Missing response stream');
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      let boundary;
      while ((boundary = /\r?\n\r?\n/.exec(buffer))) {
        const event = buffer.slice(0, boundary.index);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        const data = event.split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n');
        if (data) yield data;
      }
      if (done) break;
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function* streamCoachReply(messages, { env = process.env, fetcher = fetch, preferred = 'auto', signal } = {}) {
  const providers = configuredProviders(env);
  if (preferred !== 'auto') providers.sort((a, b) => Number(b.id === preferred) - Number(a.id === preferred));
  for (const provider of providers) {
    for (const model of provider.models) {
      let started = false;
      const attempt = new AbortController();
      const firstTokenTimer = setTimeout(() => attempt.abort(), 18000);
      try {
        let url, headers, body;
        if (provider.id === 'gemini') {
          url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':streamGenerateContent?alt=sse';
          headers = { 'Content-Type': 'application/json', 'x-goog-api-key': provider.key };
          body = { systemInstruction: { parts: [{ text: COACH_INSTRUCTIONS }] }, contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })), generationConfig: { maxOutputTokens: 1000 } };
        } else {
          url = provider.id === 'groq' ? 'https://api.groq.com/openai/v1/chat/completions' : 'https://openrouter.ai/api/v1/chat/completions';
          headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + provider.key };
          body = { model, stream: true, messages: [{ role: 'system', content: COACH_INSTRUCTIONS }, ...messages], max_tokens: 1000 };
        }
        const signals = [attempt.signal, AbortSignal.timeout(90000)];
        if (signal) signals.push(signal);
        const response = await fetcher(url, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.any(signals) });
        if (!response.ok) throw new Error('Provider unavailable');
        for await (const data of readEvents(response.body)) {
          if (data === '[DONE]') break;
          const event = JSON.parse(data);
          if (event.error) throw new Error('Provider stream failed');
          const chunk = provider.id === 'gemini'
            ? event.candidates?.[0]?.content?.parts?.filter(p => !p.thought).map(p => p.text || '').join('')
            : event.choices?.[0]?.delta?.content;
          if (typeof chunk !== 'string' || !chunk) continue;
          if (!started) { started = true; clearTimeout(firstTokenTimer); yield { type: 'meta', source: provider.label, model }; }
          yield { type: 'delta', text: chunk };
        }
        if (started) return;
      } catch {
        if (signal?.aborted) return;
        if (started) { yield { type: 'error', message: 'The response was interrupted. Please try again.' }; return; }
      } finally { clearTimeout(firstTokenTimer); }
    }
  }
  if (!signal?.aborted) {
    yield { type: 'meta', source: 'Local guide', model: null };
    yield { type: 'delta', text: localReply(messages.at(-1).content) };
  }
}
