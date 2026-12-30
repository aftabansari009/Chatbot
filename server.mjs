import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { configuredProviders, getCoachReply, streamCoachReply, gym } from './coach.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
if (existsSync(path.join(root, '.env'))) process.loadEnvFile(path.join(root, '.env'));
const dev = process.argv.includes('--dev');
const vite = dev ? await (await import('vite')).createServer({ root, server: { middlewareMode: true }, appType: 'spa' }) : null;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
function json(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}
async function readBody(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 40000) throw new Error('Request too large');
  }
  return JSON.parse(body);
}
function validChat(body) {
  return body && Array.isArray(body.messages) && body.messages.length > 0 && body.messages.length <= 20 &&
    !body.messages.some(m => !m || !['user', 'assistant'].includes(m.role) || typeof m.content !== 'string' || !m.content.trim() || m.content.length > 3000) &&
    body.messages.at(-1).role === 'user' && ['auto', 'groq', 'gemini', 'openrouter'].includes(body.preferred || 'auto');
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/status' && req.method === 'GET') {
    return json(res, 200, { providers: configuredProviders().map(({ id, label, models }) => ({ id, label, models })), mode: configuredProviders().length ? 'live' : 'local', gym });
  }
  if (url.pathname === '/api/chat/stream' && req.method === 'POST') {
    let body;
    try { body = await readBody(req); } catch { return json(res, 400, { error: 'Could not read the request.' }); }
    if (!validChat(body)) return json(res, 400, { error: 'Please provide a valid message.' });
    const controller = new AbortController();
    res.on('close', () => controller.abort());
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' });
    const send = event => { if (!res.destroyed) res.write('data: ' + JSON.stringify(event) + '\n\n'); };
    try {
      for await (const event of streamCoachReply(body.messages, { preferred: body.preferred || 'auto', signal: controller.signal })) send(event);
      send({ type: 'done' });
    } catch { send({ type: 'error', message: 'The response could not be completed. Please try again.' }); }
    return res.end();
  }
  if (url.pathname === '/api/chat' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      if (!validChat(body)) {
        return json(res, 400, { error: 'Please provide a valid message.' });
      }
      const reply = await getCoachReply(body.messages, { preferred: body.preferred || 'auto' });
      return json(res, 200, reply);
    } catch { return json(res, 400, { error: 'Could not read the request.' }); }
  }
  if (url.pathname.startsWith('/api/')) return json(res, 404, { error: 'Not found' });
  if (vite) return vite.middlewares(req, res);
  try {
    const dist = path.join(root, 'dist');
    let file = path.resolve(dist, '.' + decodeURIComponent(url.pathname));
    if (!file.startsWith(dist + path.sep) && file !== dist) throw new Error('Invalid path');
    try { if (!(await stat(file)).isFile()) file = path.join(dist, 'index.html'); }
    catch { file = path.join(dist, 'index.html'); }
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch { res.writeHead(404); res.end('Build the site with npm run build first.'); }
});
const port = Number(process.env.PORT || 3000);
server.listen(port, '0.0.0.0', () => console.log('RepForge running at http://localhost:' + port));
