/**
 * Embeddable SECO customer chat widget SDK.
 * @module SECOChat
 */
(function bootstrapSECOChat(global, document) {
  'use strict';

  const STORAGE = Object.freeze({ visitor: 'seco_chat_visitor_id', conversation: 'seco_chat_conversation_id', sessions: 'seco_chat_sessions' });
  const DEFAULTS = Object.freeze({
    apiBaseUrl: '',
    title: 'SECO AI Assistant',
    subtitle: 'Online',
    welcomeMessage: 'Namaste! How can we help you today?',
    position: 'right',
    logoUrl: '',
    requestTimeout: 30000,
    maxMessageLength: 4000,
  });

  let config = { ...DEFAULTS };
  let elements = {};
  let initialized = false;
  let conversationId = null;
  let visitorId = null;
  let pendingRequest = null;

  /** Safely read browser storage. */
  function readStorage(key) { try { return global.localStorage.getItem(key); } catch (_) { return null; } }
  /** Safely write browser storage. */
  function writeStorage(key, value) { try { global.localStorage.setItem(key, value); } catch (_) { /* Storage can be unavailable in privacy mode. */ } }
  /** Safely remove browser storage. */
  function removeStorage(key) { try { global.localStorage.removeItem(key); } catch (_) { /* No action required. */ } }

  /** Generate an RFC 4122 UUID. */
  function uuid() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') return global.crypto.randomUUID();
    const bytes = new Uint8Array(16);
    if (global.crypto && typeof global.crypto.getRandomValues === 'function') global.crypto.getRandomValues(bytes);
    else for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    return [...bytes].map((value, index) => `${index === 4 || index === 6 || index === 8 || index === 10 ? '-' : ''}${value.toString(16).padStart(2, '0')}`).join('');
  }

  /** Normalize an API URL without duplicate slashes. */
  function endpoint(path) { return `${config.apiBaseUrl.replace(/\/$/, '')}${path}`; }
  /** Format a timestamp for the visitor's locale. */
  function timeLabel(value) { const date = value ? new Date(value) : new Date(); return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date); }
  /** Extract data from the platform response envelope. */
  function responseData(payload) { return payload && Object.prototype.hasOwnProperty.call(payload, 'data') ? payload.data : payload; }

  /** Perform a timeout-aware JSON request. */
  async function request(path, options = {}) {
    const controller = new AbortController();
    pendingRequest = controller;
    const timeout = global.setTimeout(() => controller.abort(), config.requestTimeout);
    try {
      const response = await global.fetch(endpoint(path), {
        ...options,
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(options.headers || {}) },
        signal: controller.signal,
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload.success === false) {
        const error = new Error(payload.message || `Request failed with status ${response.status}.`);
        error.status = response.status;
        throw error;
      }
      return responseData(payload) || {};
    } catch (error) {
      if (error.name === 'AbortError') throw new Error('The request timed out. Please try again.');
      if (error instanceof TypeError) throw new Error('Unable to reach support. Check your connection and try again.');
      throw error;
    } finally {
      global.clearTimeout(timeout);
      if (pendingRequest === controller) pendingRequest = null;
    }
  }

  /** Create one message element without injecting untrusted HTML. */
  function addMessage(content, sender, timestamp, persistScroll = true) {
    const item = document.createElement('article');
    const type = sender === 'visitor' || sender === 'user' ? 'visitor' : sender === 'system' ? 'system' : 'agent';
    item.className = `seco-chat__message seco-chat__message--${type}`;
    const avatar = document.createElement('span');
    avatar.className = 'seco-chat__avatar';
    avatar.textContent = type === 'visitor' ? 'You' : type === 'system' ? 'i' : 'S';
    const bubble = document.createElement('div');
    bubble.className = 'seco-chat__bubble';
    bubble.textContent = String(content || '');
    const time = document.createElement('time');
    time.className = 'seco-chat__time';
    time.dateTime = timestamp ? new Date(timestamp).toISOString() : new Date().toISOString();
    time.textContent = timeLabel(timestamp);
    item.append(avatar, bubble, time);
    elements.messages.appendChild(item);
    if (persistScroll) elements.messages.scrollTop = elements.messages.scrollHeight;
  }

  /** Toggle loading and typing UI. */
  function setLoading(active) {
    elements.typing.hidden = !active;
    elements.send.disabled = active;
    elements.input.disabled = active;
    elements.sending.hidden = !active;
    elements.root.setAttribute('aria-busy', String(active));
    if (active) elements.messages.scrollTop = elements.messages.scrollHeight;
  }

  /** Display a recoverable error notice. */
  function showError(message) {
    elements.error.textContent = message;
    elements.error.hidden = false;
    global.clearTimeout(showError.timer);
    showError.timer = global.setTimeout(() => { if (elements.error) elements.error.hidden = true; }, 6000);
  }

  /** Resize the composer up to its CSS maximum height. */
  function resizeInput() {
    elements.input.style.height = 'auto';
    elements.input.style.height = `${Math.min(elements.input.scrollHeight, 120)}px`;
  }

  /** Build the isolated widget DOM. */
  function render() {
    const root = document.createElement('div');
    root.id = 'seco-chat-widget';
    root.className = `seco-chat seco-chat--${config.position}`;
    root.innerHTML = `
      <button class="seco-chat__launcher" type="button" aria-label="Open support chat" aria-expanded="false"><span class="seco-chat__badge" hidden>0</span>
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 4h16v12H7l-3 3V4Zm3 5h10V7H7v2Zm0 4h7v-2H7v2Z"/></svg>
      </button>
      <section class="seco-chat__window" role="dialog" aria-modal="false" aria-label="Support chat" hidden>
        <header class="seco-chat__header"><div class="seco-chat__brand"><span class="seco-chat__logo"></span><div><h2></h2><p><span class="seco-chat__status-dot"></span><span class="seco-chat__subtitle"></span></p></div></div><button class="seco-chat__close" type="button" aria-label="Close chat">&times;</button></header>
        <div class="seco-chat__messages" role="log" aria-live="polite" aria-relevant="additions"></div>
        <div class="seco-chat__typing" aria-label="AI is typing" hidden><b>AI is typing</b><span></span><span></span><span></span></div>
        <div class="seco-chat__error" role="alert" hidden></div>
        <form class="seco-chat__composer"><label class="seco-chat__sr-only" for="seco-chat-input">Type your message</label><textarea id="seco-chat-input" rows="1" maxlength="${config.maxMessageLength}" placeholder="Type a message..." aria-label="Type your message"></textarea><span class="seco-chat__sending" hidden>Sending...</span><button type="submit" class="seco-chat__send" aria-label="Send message"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m3 20 18-8L3 4v6l13 2-13 2v6Z"/></svg></button></form>
        <footer class="seco-chat__footer">Powered by SECO</footer>
      </section>`;
    document.body.appendChild(root);
    elements = { root, launcher: root.querySelector('.seco-chat__launcher'), badge: root.querySelector('.seco-chat__badge'), window: root.querySelector('.seco-chat__window'), close: root.querySelector('.seco-chat__close'), messages: root.querySelector('.seco-chat__messages'), typing: root.querySelector('.seco-chat__typing'), sending: root.querySelector('.seco-chat__sending'), error: root.querySelector('.seco-chat__error'), form: root.querySelector('.seco-chat__composer'), input: root.querySelector('textarea'), send: root.querySelector('.seco-chat__send'), logo: root.querySelector('.seco-chat__logo') };
    root.querySelector('h2').textContent = config.title;
    elements.window.setAttribute('aria-label', config.title);
    root.querySelector('.seco-chat__subtitle').textContent = config.subtitle;
    if (config.logoUrl) { const image = document.createElement('img'); image.src = config.logoUrl; image.alt = ''; elements.logo.appendChild(image); } else { elements.logo.textContent = 'S'; }
    elements.launcher.addEventListener('click', () => elements.window.hidden ? open() : close());
    elements.close.addEventListener('click', close);
    elements.form.addEventListener('submit', (event) => { event.preventDefault(); send(); });
    elements.input.addEventListener('input', resizeInput);
    elements.input.addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(); } });
  }

  /** Start a new server-side conversation. */
  async function startConversation() {
    const data = await request('/api/chat/start', { method: 'POST', body: JSON.stringify({ visitorId }) });
    conversationId = data.conversationId || data.id || data.conversation?.id;
    visitorId = data.visitorId || visitorId;
    if (!conversationId) throw new Error('The server did not return a conversation ID.');
    writeStorage(STORAGE.conversation, String(conversationId));
    const sessions = JSON.parse(readStorage(STORAGE.sessions) || '[]');
    if (!sessions.includes(String(conversationId))) writeStorage(STORAGE.sessions, JSON.stringify([...sessions, String(conversationId)].slice(-10)));
  }

  /** Restore server-side message history. */
  async function loadHistory() {
    if (!conversationId) return;
    const data = await request(`/api/chat/history/${encodeURIComponent(conversationId)}?visitorId=${encodeURIComponent(visitorId)}`);
    const messages = Array.isArray(data) ? data : data.messages || [];
    messages.forEach((message) => addMessage(message.content || message.message || message.text, message.sender || message.role, message.createdAt || message.created_at || message.timestamp, false));
    elements.messages.scrollTop = elements.messages.scrollHeight;
  }

  /** Initialize the singleton widget. @param {object} [options] */
  async function init(options = {}) {
    if (initialized) return global.SECOChat;
    config = { ...DEFAULTS, ...options };
    config.position = config.position === 'left' ? 'left' : 'right';
    visitorId = readStorage(STORAGE.visitor) || uuid();
    conversationId = readStorage(STORAGE.conversation);
    writeStorage(STORAGE.visitor, visitorId);
    render();
    initialized = true;
    if (conversationId) {
      setLoading(true);
      try { await loadHistory(); } catch (error) { if (error.status === 404) { conversationId = null; removeStorage(STORAGE.conversation); } else showError(error.message); } finally { setLoading(false); }
    }
    if (!elements.messages.children.length) addMessage(config.welcomeMessage, 'agent');
    return global.SECOChat;
  }

  /** Open the chat panel. */
  function open() { if (!initialized) return; elements.window.hidden = false; elements.launcher.setAttribute('aria-expanded', 'true'); elements.badge.hidden = true; elements.badge.textContent = '0'; elements.input.focus(); }
  /** Close the chat panel. */
  function close() { if (!initialized) return; elements.window.hidden = true; elements.launcher.setAttribute('aria-expanded', 'false'); elements.launcher.focus(); }

  /** Send text to the configured REST API. @param {string} [text] */
  async function send(text) {
    if (!initialized || elements.send.disabled) return;
    const content = String(text === undefined ? elements.input.value : text).trim();
    if (!content) return;
    if (content.length > config.maxMessageLength) return showError(`Messages are limited to ${config.maxMessageLength} characters.`);
    addMessage(content, 'visitor');
    elements.input.value = '';
    resizeInput();
    setLoading(true);
    try {
      if (!conversationId) await startConversation();
      const data = await request('/api/chat/message', { method: 'POST', body: JSON.stringify({ conversationId, visitorId, message: content }) });
      const reply = data.reply || data.message?.content || data.message || data.content;
      if (reply) { addMessage(reply, 'agent', data.createdAt || data.timestamp); if (elements.window.hidden) { elements.badge.textContent = String(Number(elements.badge.textContent || 0) + 1); elements.badge.hidden = false; } }
    } catch (error) {
      showError(error.message);
      addMessage('Sorry, we could not send your message. Please try again.', 'agent');
    } finally { setLoading(false); elements.input.focus(); }
  }

  /** Remove the widget and its event listeners; persistence remains for reinitialization. */
  function destroy() { if (!initialized) return; if (pendingRequest) pendingRequest.abort(); global.clearTimeout(showError.timer); elements.root.remove(); elements = {}; initialized = false; pendingRequest = null; }

  global.SECOChat = Object.freeze({ init, open, close, send, destroy });

  const script = document.currentScript;
  if (script && script.dataset.autoInit === 'true') {
    const run = () => init({ apiBaseUrl: script.dataset.apiBaseUrl || '', title: script.dataset.title || DEFAULTS.title, logoUrl: script.dataset.logoUrl || '' }).catch((error) => global.console.error('SECOChat initialization failed:', error));
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', run, { once: true }) : run();
  }
})(window, document);
