import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/600.css';
import '@fontsource/space-grotesk/700.css';
import './style.css';
import { icon, mark } from './icons.js';
import { mountScene } from './scene.js';

const app = document.querySelector('#app');
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem('repforge:' + key)) ?? fallback; } catch { return fallback; }
};
const save = (key, value) => {
  try { localStorage.setItem('repforge:' + key, JSON.stringify(value)); } catch { /* Storage may be unavailable. */ }
};
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const nav = [
  ['overview', 'Overview', 'grid'], ['coach', 'AI Coach', 'chat'],
  ['library', 'Workout library', 'dumbbell'], ['log', 'Training log', 'log'], ['gym', 'Gym information', 'pin']
];
const labels = Object.fromEntries([...nav, ['settings', 'Settings', 'settings']].map(([id, label]) => [id, label]));
const prompts = [
  { title: 'Beginner workout', detail: 'Build a simple first session', icon: 'dumbbell', text: 'Help me plan a gentle beginner workout. Ask me about my equipment and time.' },
  { title: 'Exercise technique', detail: 'Learn how to move well', icon: 'target', text: 'Help me learn the basics of good squat technique.' },
  { title: 'Gym information', detail: 'Location and membership', icon: 'pin', text: 'Where is Muscle Battalion and how can I ask about membership?' }
];
const workouts = [
  { title: 'Full-body foundations', tag: 'Beginner', time: 20, icon: 'dumbbell', description: 'A gentle introduction to the main movement patterns.', steps: ['Warm up with an easy walk', 'Chair squats and wall push-ups', 'Glute bridges and a relaxed cool-down'] },
  { title: 'Mobility reset', tag: 'Recovery', time: 15, icon: 'leaf', description: 'An easy movement session for a lighter day.', steps: ['Easy walking and shoulder circles', 'Comfortable hip and ankle movements', 'Slow breathing and a gentle cool-down'] },
  { title: 'Balance basics', tag: 'Beginner', time: 15, icon: 'target', description: 'Practice steady, controlled movement at your own pace.', steps: ['Warm up with easy movement', 'Supported single-leg stands', 'Slow step-ups with a stable support'] }
];
let page = 'coach';
let messages = Array.isArray(read('messages', [])) ? read('messages', []).filter(m => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string').slice(-40) : [];
let logs = Array.isArray(read('logs', [])) ? read('logs', []) : [];
let settings = { name: 'Training workspace', preferred: 'auto', ...read('settings', {}) };
let status = { mode: 'local', providers: [], gym: null };
let busy = false, menuOpen = false, sceneCleanup = null, notice = '', liveText = '', liveSource = '', activeRequest = null;

function inlineFormat(text) {
  return escape(text)
    .replace(/\x60([^\x60\n]+)\x60/g, '<code>$1</code>')
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/https?:\/\/[^\s<]+/g, url => '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + url + '</a>');
}
function formatReply(text) {
  const lines = String(text).split('\n');
  let html = '', list = '', code = null;
  const closeList = () => { if (list) { html += '</' + list + '>'; list = ''; } };
  for (const line of lines) {
    if (/^\s*\x60\x60\x60/.test(line)) {
      closeList();
      if (code !== null) { html += '<pre><code>' + escape(code.join('\n')) + '</code></pre>'; code = null; }
      else code = [];
      continue;
    }
    if (code !== null) { code.push(line); continue; }
    const item = line.match(/^\s*(?:([-*•])\s+|(\d+)[.)]\s+)(.*)$/);
    if (item) {
      const kind = item[2] ? 'ol' : 'ul';
      if (list !== kind) { closeList(); list = kind; html += '<' + kind + '>'; }
      html += '<li>' + inlineFormat(item[3]) + '</li>';
      continue;
    }
    closeList();
    const heading = line.match(/^\s*#{1,6}\s+(.+)$/);
    if (heading) html += '<strong class="reply-heading">' + inlineFormat(heading[1]) + '</strong>';
    else if (line.trim()) html += '<p>' + inlineFormat(line) + '</p>';
  }
  closeList();
  if (code !== null) html += '<pre><code>' + escape(code.join('\n')) + '</code></pre>';
  return html;
}

function navButton(id, label, symbol) {
  return '<button class="nav-item ' + (page === id ? 'active' : '') + '" data-page="' + id + '" ' + (page === id ? 'aria-current="page"' : '') + '>' + icon(symbol) + '<span>' + label + '</span>' + (page === id ? '<i class="active-dot"></i>' : '') + '</button>';
}
function sidebar() {
  return '<aside class="sidebar ' + (menuOpen ? 'open' : '') + '">' +
    '<div class="brand"><div class="brand-mark">' + mark + '</div><div><strong>Muscle Battalion</strong><small>TRAINING STUDIO</small></div></div>' +
    '<div class="side-label">WORKSPACE</div><nav aria-label="Workspace">' + nav.map(n => navButton(...n)).join('') + '</nav>' +
    '<div class="side-bottom"><div class="side-label">PREFERENCES</div>' + navButton('settings', 'Settings', 'settings') +
    '<div class="side-profile"><div class="profile-icon">' + icon('dumbbell', 20) + '</div><div><strong>' + escape(settings.name) + '</strong><small>Local workspace</small></div></div></div></aside>' +
    (menuOpen ? '<button class="scrim" data-action="menu" aria-label="Close navigation"></button>' : '');
}
function topbar() {
  return '<header class="topbar"><div class="crumb"><button class="menu-button" data-action="menu" aria-label="Open navigation">' + icon('menu') + '</button><span>Workspace</span>' + icon('chevron', 15) + '<strong>' + labels[page] + '</strong></div>' +
    '<div class="top-actions"><span class="ready"><i></i> Coach ready</span><span class="top-avatar" title="Local workspace">' + icon('dumbbell', 19) + '</span></div></header>';
}
function hero() {
  return '<section class="hero" aria-labelledby="hero-title"><div class="hero-grid"></div><div class="hero-copy">' +
    '<div class="hero-kicker">' + icon('spark', 15) + ' AI TRAINING COACH</div>' +
    '<h2 id="hero-title">Train smarter.<br>Coach anytime<span>.</span></h2>' +
    '<p>Your Muscle Battalion assistant for training plans, technique guidance, and recovery tips.</p>' +
    '<button class="primary hero-button" data-action="focus">' + icon('chat', 18) + ' Start a conversation ' + icon('arrow', 17) + '</button></div>' +
    '<div class="scene" aria-label="Interactive 3D hex dumbbell"><div class="fallback-art"></div></div>' +
    '<div class="scene-caption"><span class="caption-line"></span> 3D VIEW <b>·</b> DRAG TO ROTATE</div></section>';
}
function messageHTML(m) {
  const assistant = m.role === 'assistant';
  return '<div class="message ' + (assistant ? 'assistant' : 'user') + '"><div class="message-avatar">' + (assistant ? mark : icon('dumbbell', 17)) + '</div>' +
    '<div class="message-body"><div class="message-meta">' + (assistant ? 'Battalion Coach' : 'You') + (assistant && m.source ? '<span>· ' + escape(m.source) + '</span>' : '') + '</div>' +
    '<div class="bubble ' + (assistant ? 'rich-reply' : '') + '">' + (assistant ? formatReply(m.content) : escape(m.content)) + '</div></div></div>';
}
function conversation() {
  return '<section class="panel conversation"><div class="panel-head"><div class="panel-heading"><div class="heading-icon">' + icon('chat', 19) + '</div><div><h2>Coach conversation</h2><p>Your training questions, answered</p></div></div>' +
    '<button class="subtle" data-action="new" ' + (busy ? 'disabled' : '') + '>' + icon('plus', 16) + ' New chat</button></div>' +
    '<div class="messages" id="messages" aria-live="polite">' +
    messageHTML({ role: 'assistant', content: "Hi! I’m your Battalion Coach. Ask me about workouts, exercise technique, recovery, or the gym. What would you like to know?" }) +
    messages.map(messageHTML).join('') + (busy && liveText ? '<div class="live-message">' + messageHTML({ role: 'assistant', content: liveText, source: liveSource }) + '</div>' : busy ? '<div class="typing">Coach is preparing a response<span>…</span></div>' : '') + '</div>' +
    '<form id="chat-form" class="composer"><label class="sr-only" for="chat-input">Message your coach</label><textarea id="chat-input" rows="1" maxlength="3000" placeholder="Ask your coach about training..."></textarea>' +
    (busy ? '<button class="send-button" type="button" data-action="stop" aria-label="Stop response">' + icon('stop', 19) + '</button>' : '<button class="send-button" type="submit" aria-label="Send message">' + icon('send', 19) + '</button>') + '</form>' +
    '<div class="composer-note">' + icon('spark', 13) + ' Coaching is educational. Seek qualified help for injuries or health concerns.</div></section>';
}
function quickPrompts() {
  return '<section class="panel quick"><div class="quick-title"><div class="heading-icon">' + icon('bolt', 19) + '</div><div><h2>Quick prompts</h2><p>Pick a place to start</p></div></div>' +
    '<div class="prompt-list">' + prompts.map((p, i) => '<button class="prompt" data-prompt="' + i + '" ' + (busy ? 'disabled' : '') + '><span class="prompt-icon">' + icon(p.icon, 20) + '</span><span class="prompt-text"><strong>' + p.title + '</strong><small>' + p.detail + '</small></span>' + icon('chevron', 16) + '</button>').join('') + '</div></section>';
}
function coachPage() {
  return '<div class="page-title"><div><div class="eyebrow"><span></span> COACH WORKSPACE</div><h1>AI Coach</h1></div><div class="mode-label">' + icon('layers', 16) + ' ' + (status.mode === 'live' ? 'Model routing on' : 'Local guide mode') + '</div></div>' +
    hero() + '<div class="coach-layout">' + conversation() + quickPrompts() + '</div>';
}
function overviewPage() {
  const minutes = logs.reduce((sum, l) => sum + (Number(l.minutes) || 0), 0);
  return '<div class="page-title"><div><div class="eyebrow"><span></span> WORKSPACE</div><h1>Overview</h1></div></div>' + hero() +
    '<div class="stat-grid"><div class="panel stat"><span>' + icon('log') + ' Logged sessions</span><strong>' + logs.length + '</strong></div><div class="panel stat"><span>' + icon('clock') + ' Training minutes</span><strong>' + minutes + '</strong></div><div class="panel stat"><span>' + icon('chat') + ' Chat messages</span><strong>' + messages.filter(m => m.role === 'user').length + '</strong></div></div>' +
    '<button class="primary" data-page="coach">Open AI Coach ' + icon('arrow', 17) + '</button>';
}
function libraryPage() {
  return '<div class="page-title"><div><div class="eyebrow"><span></span> TRAINING RESOURCES</div><h1>Workout library</h1></div></div><p class="intro">Flexible starting points. Choose a comfortable pace and adapt movements to your experience.</p>' +
    '<div class="library-grid">' + workouts.map((w, i) => '<article class="panel workout"><div class="workout-art art-' + i + '">' + icon(w.icon, 52) + '</div><div class="workout-content"><div class="workout-tags"><span>' + w.tag + '</span><span>' + icon('clock', 14) + ' ~' + w.time + ' min</span></div><h2>' + w.title + '</h2><p>' + w.description + '</p><ul>' + w.steps.map(s => '<li>' + s + '</li>').join('') + '</ul><button class="subtle" data-workout="' + i + '">Ask coach ' + icon('arrow', 16) + '</button></div></article>').join('') + '</div>';
}
function gymPage() {
  const g = status.gym;
  return '<div class="page-title"><div><div class="eyebrow"><span></span> VISITOR INFORMATION</div><h1>Gym information</h1></div></div>' +
    '<div class="panel form-panel"><div class="panel-heading"><div class="heading-icon">' + icon('pin', 20) + '</div><h2>' + escape(g?.name || 'Muscle Battalion') + '</h2></div>' +
    '<p class="intro">' + escape(g?.address || 'Loading gym information…') + '</p>' +
    (g ? '<div class="provider-row"><div><strong>Opening hours</strong><small>' + escape(g.hours || 'Check the listing or ask gym staff for current hours.') + '</small></div></div>' +
      '<div class="provider-row"><div><strong>Membership</strong><small>' + escape(g.membership || 'Ask gym staff about current plans and prices.') + '</small></div></div>' +
      '<div class="provider-row"><div><strong>Contact</strong><small>' + escape(g.contact || 'See the gym listing for contact options.') + '</small></div></div>' +
      '<a class="primary map-link" href="' + escape(g.mapsUrl) + '" target="_blank" rel="noopener noreferrer">Open Google Maps ' + icon('arrow', 17) + '</a>' : '') + '</div>';
}
function today() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}
function logPage() {
  return '<div class="page-title"><div><div class="eyebrow"><span></span> TRAINING HISTORY</div><h1>Training log</h1></div></div>' +
    '<div class="panel form-panel"><h2>Log a session</h2><p class="intro">Entries stay in this browser.</p><form id="log-form" class="field-grid">' +
    '<label>Session name<input name="name" required maxlength="80" placeholder="e.g. Full-body foundations"></label>' +
    '<label>Minutes<input name="minutes" type="number" min="1" max="600" required placeholder="20"></label>' +
    '<label>Date<input name="date" type="date" required value="' + today() + '"></label>' +
    '<label>Notes<input name="notes" maxlength="300" placeholder="Optional notes"></label><button class="primary" type="submit">' + icon('plus', 17) + ' Save session</button></form></div>' +
    '<div class="panel history"><h2>Session history</h2>' + (logs.length ? logs.map((l, i) => '<div class="history-row"><div><strong>' + escape(l.name) + '</strong><small>' + escape(l.date) + ' · ' + escape(l.minutes) + ' min' + (l.notes ? ' · ' + escape(l.notes) : '') + '</small></div><button class="subtle" data-delete="' + i + '">Remove</button></div>').join('') : '<p class="intro">No sessions yet. Your saved sessions will appear here.</p>') + '</div>';
}
function settingsPage() {
  const opts = [['auto', 'Automatic (recommended)'], ...status.providers.map(p => [p.id, p.label])];
  return '<div class="page-title"><div><div class="eyebrow"><span></span> PREFERENCES</div><h1>Settings</h1></div></div>' +
    '<div class="panel form-panel"><h2>Workspace preferences</h2><form id="settings-form" class="field-grid">' +
    '<label>Workspace name<input name="name" maxlength="35" required value="' + escape(settings.name) + '"></label>' +
    '<label>Preferred provider<select name="preferred">' + opts.map(([id, label]) => '<option value="' + id + '" ' + (settings.preferred === id ? 'selected' : '') + '>' + label + '</option>').join('') + '</select></label>' +
    '<button class="primary" type="submit">' + icon('check', 17) + ' Save preferences</button></form>' + (notice ? '<p class="notice">' + escape(notice) + '</p>' : '') + '</div>' +
    '<div class="panel form-panel"><h2>Model providers</h2><p class="intro">The server tries configured models in order and uses the local guide if all are unavailable. Add API keys to the server’s .env file and restart. Live chat sends recent messages to the selected provider. Chat history is stored in this browser.</p>' +
    [['groq', 'Groq', 'GPT OSS 20B / 120B'], ['gemini', 'Gemini', '3.5 / 3.1 Flash-Lite'], ['openrouter', 'OpenRouter', 'Free models router']].map(([id, label, model]) => '<div class="provider-row"><div><strong>' + label + '</strong><small>' + model + '</small></div><span class="provider-state ' + (status.providers.some(p => p.id === id) ? 'configured' : '') + '">' + (status.providers.some(p => p.id === id) ? 'Configured' : 'Not configured') + '</span></div>').join('') + '</div>';
}
function render() {
  sceneCleanup?.(); sceneCleanup = null;
  const content = { coach: coachPage, overview: overviewPage, library: libraryPage, log: logPage, gym: gymPage, settings: settingsPage }[page]();
  app.innerHTML = '<div class="shell">' + sidebar() + '<div class="main-area">' + topbar() + '<main class="content">' + content + '</main></div></div>';
  const scene = document.querySelector('.scene');
  if (scene) sceneCleanup = mountScene(scene);
  const list = document.querySelector('#messages');
  if (list && messages.length) list.scrollTop = list.scrollHeight;
}
function navigate(id) {
  if (!labels[id]) return;
  page = id; menuOpen = false; notice = ''; render(); window.scrollTo(0, 0);
}
async function sendMessage(text) {
  text = text.trim();
  if (!text || busy) return;
  if (page !== 'coach') { page = 'coach'; menuOpen = false; }
  messages.push({ role: 'user', content: text.slice(0, 3000) });
  busy = true; liveText = ''; liveSource = ''; save('messages', messages.slice(-40)); render();
  activeRequest = new AbortController();
  try {
    const response = await fetch('/api/chat/stream', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: activeRequest.signal, body: JSON.stringify({ messages: messages.slice(-20).map(m => ({ role: m.role, content: m.content.slice(0, 3000) })), preferred: settings.preferred }) });
    if (!response.ok || !response.body) throw new Error('Request failed');
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let buffer = '', completed = false;
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      let boundary;
      while ((boundary = /\r?\n\r?\n/.exec(buffer))) {
        const raw = buffer.slice(0, boundary.index);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        const line = raw.split(/\r?\n/).find(l => l.startsWith('data: '));
        if (!line) continue;
        const event = JSON.parse(line.slice(6));
        if (event.type === 'meta') liveSource = event.source;
        if (event.type === 'delta') { liveText += event.text; updateLiveReply(); }
        if (event.type === 'error') throw new Error('Stream interrupted');
        if (event.type === 'done') completed = true;
      }
      if (done) break;
    }
    if (!completed || !liveText.trim()) throw new Error('Incomplete response');
    messages.push({ role: 'assistant', content: liveText, source: liveSource });
  } catch {
    if (activeRequest?.signal.aborted) {
      if (liveText) messages.push({ role: 'assistant', content: liveText, source: liveSource });
    } else if (liveText) messages.push({ role: 'assistant', content: liveText + '\n\nThe response was interrupted. Please try again.', source: liveSource });
    else messages.push({ role: 'assistant', content: 'The coach could not connect. Please try again when the server is available.', source: 'Connection notice' });
  } finally {
    busy = false; liveText = ''; liveSource = ''; activeRequest = null; save('messages', messages.slice(-40)); if (page === 'coach') render();
  }
}
function updateLiveReply() {
  const list = document.querySelector('#messages');
  if (!list) return;
  const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
  list.querySelector('.typing')?.remove();
  let live = list.querySelector('.live-message');
  if (!live) { live = document.createElement('div'); live.className = 'live-message'; list.appendChild(live); }
  live.innerHTML = messageHTML({ role: 'assistant', content: liveText, source: liveSource });
  if (nearBottom) list.scrollTop = list.scrollHeight;
}
app.addEventListener('click', e => {
  const button = e.target.closest('button');
  if (!button || button.disabled) return;
  if (button.dataset.page) return navigate(button.dataset.page);
  if (button.dataset.prompt !== undefined) return sendMessage(prompts[Number(button.dataset.prompt)].text);
  if (button.dataset.workout !== undefined) {
    const w = workouts[Number(button.dataset.workout)];
    return sendMessage('Help me understand the ' + w.title + ' session and how to adapt it for a beginner.');
  }
  if (button.dataset.delete !== undefined) {
    if (window.confirm('Remove this session from your local log?')) { logs.splice(Number(button.dataset.delete), 1); save('logs', logs); render(); }
    return;
  }
  if (button.dataset.action === 'menu') { menuOpen = !menuOpen; render(); }
  if (button.dataset.action === 'stop') activeRequest?.abort();
  if (button.dataset.action === 'new' && !busy) {
    if (!messages.length || window.confirm('Start a new chat? The current conversation will be cleared from this browser.')) { messages = []; save('messages', messages); render(); }
  }
  if (button.dataset.action === 'focus') {
    if (page !== 'coach') navigate('coach');
    document.querySelector('#chat-input')?.focus();
    document.querySelector('.conversation')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
});
app.addEventListener('submit', e => {
  e.preventDefault();
  const form = e.target, data = new FormData(form);
  if (form.id === 'chat-form') return sendMessage(String(data.get('message') || form.querySelector('textarea').value));
  if (form.id === 'log-form') {
    logs.unshift({ name: String(data.get('name')).trim(), minutes: Number(data.get('minutes')), date: data.get('date'), notes: String(data.get('notes')).trim() });
    save('logs', logs); render();
  }
  if (form.id === 'settings-form') {
    settings = { name: String(data.get('name')).trim() || 'Training workspace', preferred: data.get('preferred') };
    save('settings', settings); notice = 'Preferences saved.'; render();
  }
});
app.addEventListener('keydown', e => {
  if (e.target.id === 'chat-input' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault(); e.target.form.requestSubmit();
  }
});
render();
fetch('/api/status').then(r => r.json()).then(s => {
  if (!Array.isArray(s.providers)) return;
  status = s;
  const mode = document.querySelector('.mode-label');
  if (mode) mode.innerHTML = icon('layers', 16) + ' ' + (status.mode === 'live' ? 'Model routing on' : 'Local guide mode');
  if (page === 'settings' || page === 'gym') render();
}).catch(() => {});
