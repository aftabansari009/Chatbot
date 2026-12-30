import test from 'node:test';
import assert from 'node:assert/strict';
import { configuredProviders, getCoachReply, localReply } from '../coach.mjs';

const messages = [{ role: 'user', content: 'How do I practice a squat?' }];

test('no keys uses the local guide', async () => {
  assert.deepEqual(configuredProviders({}), []);
  const result = await getCoachReply(messages, { env: {} });
  assert.equal(result.source, 'Local guide');
  assert.match(result.text, /squat/i);
});

test('tries the next model after a provider error', async () => {
  const calls = [];
  const fetcher = async (url, options) => {
    const body = JSON.parse(options.body);
    calls.push(body.model);
    if (calls.length === 1) return { ok: false };
    return { ok: true, json: async () => ({ choices: [{ message: { content: 'A helpful answer.' } }] }) };
  };
  const result = await getCoachReply(messages, { env: { GROQ_API_KEY: 'test' }, fetcher });
  assert.deepEqual(calls, ['openai/gpt-oss-20b', 'openai/gpt-oss-120b']);
  assert.equal(result.source, 'Groq');
  assert.equal(result.text, 'A helpful answer.');
});

test('preferred Gemini routes correctly and falls back across providers', async () => {
  const urls = [];
  const fetcher = async url => {
    urls.push(url);
    if (url.includes('googleapis')) throw new Error('Unavailable');
    return { ok: true, json: async () => ({ choices: [{ message: { content: 'Router answer' } }] }) };
  };
  const result = await getCoachReply(messages, { env: { GEMINI_API_KEY: 'test', OPENROUTER_API_KEY: 'test' }, preferred: 'gemini', fetcher });
  assert.equal(urls.length, 3);
  assert.equal(result.source, 'OpenRouter');
});

test('Gemini text is extracted without thought parts', async () => {
  const fetcher = async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ thought: true, text: 'hidden' }, { text: 'Visible answer' }] } }] }) });
  const result = await getCoachReply(messages, { env: { GEMINI_API_KEY: 'test' }, fetcher });
  assert.equal(result.text, 'Visible answer');
});

test('all unavailable providers use local guidance', async () => {
  const result = await getCoachReply(messages, { env: { GROQ_API_KEY: 'test', GEMINI_API_KEY: 'test' }, fetcher: async () => { throw new Error('Unavailable'); } });
  assert.equal(result.source, 'Local guide');
});

test('gym and injury questions use appropriate local responses', () => {
  assert.match(localReply('Where is the gym address?'), /Muscle Battalion/);
  assert.match(localReply('My knee hurts during training'), /Stop the exercise/);
});
