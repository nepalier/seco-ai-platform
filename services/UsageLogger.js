/** Validated, non-blocking MySQL usage logger. @module services/UsageLogger */
'use strict';
const { AIUsage } = require('../models/AIUsage');
const { logger } = require('../config/logger');

/** Normalize non-negative integer telemetry. */
function integer(value, field) {
  const number = Number(value ?? 0);
  if (!Number.isSafeInteger(number) || number < 0) throw new TypeError(`${field} must be a non-negative integer.`);
  return number;
}

/** Validate usage without storing prompts, responses, or credentials. */
function normalizeUsage(input = {}) {
  const provider = String(input.provider || '').trim().toLowerCase();
  const promptTokens = integer(input.promptTokens, 'promptTokens');
  const completionTokens = integer(input.completionTokens, 'completionTokens');
  const latency = integer(input.latency, 'latency');
  const cost = Number(input.cost ?? 0);
  if (!/^[a-z0-9_-]{2,30}$/.test(provider)) throw new TypeError('Invalid provider identifier.');
  if (!Number.isFinite(cost) || cost < 0) throw new TypeError('cost must be non-negative.');
  return {conversationId:input.conversationId||null,provider,model:input.model||null,promptTokens,completionTokens,tokens:promptTokens+completionTokens,cost:Number(cost.toFixed(8)),latency,status:input.status||'success',errorCode:input.errorCode||null};
}

/** Persist usage; telemetry failures never interrupt a valid AI response. */
async function logUsage(input) {
  try {
    const usage = normalizeUsage(input);
    const stored = await AIUsage.create(usage);
    logger.info({event:'ai_usage_stored',usageId:stored.id,provider:stored.provider,conversationId:stored.conversationId,promptTokens:stored.promptTokens,completionTokens:stored.completionTokens,cost:stored.cost,latency:stored.latency,createdAt:stored.createdAt});
    return stored;
  } catch (error) {
    logger.error({event:'ai_usage_write_failed',provider:String(input?.provider||'unknown').slice(0,30),code:error.code,errorName:error.name,message:error.message});
    return null;
  }
}

module.exports = { logUsage, normalizeUsage };
