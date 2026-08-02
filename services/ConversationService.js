/**
 * MySQL-backed conversation persistence and AI orchestration service.
 *
 * @module services/ConversationService
 */

'use strict';

const crypto = require('crypto');
const { Visitor } = require('../models/Visitor');
const { ChatConversation } = require('../models/ChatConversation');
const { ChatMessage } = require('../models/ChatMessage');
const { NotFoundError, ForbiddenError, ValidationError } = require('../middleware/errorHandler');
const { searchKnowledge } = require('./KnowledgeService');
const { buildPrompt } = require('./PromptBuilder');
const { trimMessages } = require('./TokenCounter');
const { aiRouter } = require('./AIRouter');
const { aiConfig } = require('../config/ai');

const MAX_CONTEXT_MESSAGES = 10;
const DEFAULT_HISTORY_LIMIT = 200;

/**
 * Validate and normalize message content before persistence.
 *
 * @param {unknown} value Message value.
 * @returns {string} Normalized message.
 */
function normalizeMessage(value) {
  const message = String(value ?? '').trim();

  if (!message) {
    throw new ValidationError('Message cannot be empty.');
  }

  if (message.length > 4000) {
    throw new ValidationError('Message cannot exceed 4000 characters.');
  }

  return message;
}

/**
 * Verify that a conversation belongs to a visitor and remains usable.
 *
 * @param {string} conversationId Conversation UUID.
 * @param {string} visitorId Visitor UUID.
 * @returns {Promise<object>} Conversation record.
 */
async function assertOwnedConversation(conversationId, visitorId) {
  const conversation = await ChatConversation.findOwned(conversationId, visitorId);

  if (!conversation) {
    throw new NotFoundError('Conversation not found.');
  }

  if (conversation.status === 'closed') {
    throw new ForbiddenError('Conversation is closed.');
  }

  return conversation;
}

/**
 * Load recent conversation history from MySQL in chronological order.
 *
 * @param {string} conversationId Conversation UUID.
 * @param {number} [limit=200] Maximum records to return.
 * @returns {Promise<Array<object>>} Persisted messages.
 */
async function loadConversationHistory(conversationId, limit = DEFAULT_HISTORY_LIMIT) {
  const boundedLimit = Math.min(Math.max(Number(limit) || DEFAULT_HISTORY_LIMIT, 1), 500);
  return ChatMessage.history(conversationId, boundedLimit);
}

/**
 * Save a visitor message in MySQL.
 *
 * @param {string} conversationId Conversation UUID.
 * @param {string} message Message content.
 * @returns {Promise<object>} Saved message.
 */
async function saveUserMessage(conversationId, message) {
  return ChatMessage.create(conversationId, 'visitor', normalizeMessage(message));
}

/**
 * Save an AI assistant message in MySQL.
 *
 * @param {string} conversationId Conversation UUID.
 * @param {string} message Message content.
 * @returns {Promise<object>} Saved message.
 */
async function saveAssistantMessage(conversationId, message) {
  return ChatMessage.create(conversationId, 'assistant', normalizeMessage(message));
}

/**
 * Trim stored history for AI context without deleting database records.
 *
 * @param {Array<object>} history Persisted history.
 * @param {number} [tokenBudget] Maximum estimated context tokens.
 * @returns {Array<object>} At most ten recent messages.
 */
function trimConversationHistory(history, tokenBudget = aiConfig.contextTokens) {
  const eligible = (Array.isArray(history) ? history : [])
    .filter((message) => message.sender !== 'system')
    .slice(-MAX_CONTEXT_MESSAGES);

  return trimMessages(eligible, tokenBudget);
}

/**
 * Load and normalize provider-neutral conversation context.
 *
 * @param {string} conversationId Conversation UUID.
 * @param {number} [tokenBudget] Maximum estimated context tokens.
 * @returns {Promise<Array<{role: 'user'|'assistant', content: string}>>}
 */
async function getConversationContext(conversationId, tokenBudget = aiConfig.contextTokens) {
  const history = await loadConversationHistory(conversationId, MAX_CONTEXT_MESSAGES + 1);

  return trimConversationHistory(history, tokenBudget).map((message) => ({
    role: message.sender === 'assistant' || message.sender === 'agent' ? 'assistant' : 'user',
    content: message.message,
  }));
}

/**
 * Create a visitor-owned conversation and its welcome message.
 *
 * @param {object} visitorData Anonymous visitor metadata.
 * @returns {Promise<object>} New conversation details.
 */
async function start(visitorData) {
  const visitor = await Visitor.upsert(visitorData);
  const conversationId = crypto.randomUUID();

  await ChatConversation.create(conversationId, visitor.id);
  const welcome = await ChatMessage.create(
    conversationId,
    'system',
    'Welcome to SECO. How can I help you today?'
  );

  return {
    conversationId,
    visitorId: visitor.uuid,
    message: welcome,
  };
}

/**
 * Save a visitor message, build context, route AI, and save its response.
 *
 * @param {{conversationId: string, visitorId: string, message: string}} input
 * @returns {Promise<object>} Saved messages and gateway metadata.
 */
async function send({ conversationId, visitorId, message }) {
  await assertOwnedConversation(conversationId, visitorId);

  const normalizedMessage = normalizeMessage(message);
  const userMessage = await saveUserMessage(conversationId, normalizedMessage);
  const [knowledge, persistedHistory] = await Promise.all([
    searchKnowledge(normalizedMessage),
    loadConversationHistory(conversationId, MAX_CONTEXT_MESSAGES + 1),
  ]);
  const contextHistory = trimConversationHistory(persistedHistory);
  const prompt = buildPrompt({
    knowledge,
    history: contextHistory,
    question: normalizedMessage,
  });
  const result = await aiRouter.send({
    conversationId,
    question: normalizedMessage,
    knowledge,
    prompt,
  });
  const assistantMessage = await saveAssistantMessage(conversationId, result.response);

  return {
    conversationId,
    message: userMessage,
    reply: assistantMessage.message,
    replyMessage: assistantMessage,
    provider: result.provider,
    cached: result.cached,
  };
}

/**
 * Return visitor-owned conversation history for the REST API.
 *
 * @param {string} conversationId Conversation UUID.
 * @param {string} visitorId Visitor UUID.
 * @returns {Promise<{conversationId: string, messages: Array<object>}>}
 */
async function history(conversationId, visitorId) {
  await assertOwnedConversation(conversationId, visitorId);

  return {
    conversationId,
    messages: await loadConversationHistory(conversationId),
  };
}

module.exports = {
  start,
  send,
  history,
  loadConversationHistory,
  saveUserMessage,
  saveAssistantMessage,
  trimConversationHistory,
  getConversationContext,
};
