/** MySQL model for AI usage telemetry. @module models/AIUsage */
'use strict';

const { getPool } = require('../config/database');

const COLUMNS = `id, conversation_id, provider, model, prompt_tokens,
  completion_tokens, tokens, cost, latency, status, error_code, created_at`;

/** Map a database row to an API-safe object. */
function mapUsage(row) {
  return {
    id: Number(row.id), conversationId: row.conversation_id,
    provider: row.provider, model: row.model,
    promptTokens: Number(row.prompt_tokens),
    completionTokens: Number(row.completion_tokens), tokens: Number(row.tokens),
    cost: Number(row.cost), latency: Number(row.latency), status: row.status,
    errorCode: row.error_code, createdAt: row.created_at,
  };
}

class AIUsage {
  /** Persist one validated provider attempt. */
  static async create(usage) {
    const [result] = await getPool().execute(
      `INSERT INTO ai_usage
       (conversation_id,provider,model,prompt_tokens,completion_tokens,tokens,cost,latency,status,error_code)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [usage.conversationId, usage.provider, usage.model, usage.promptTokens,
        usage.completionTokens, usage.tokens, usage.cost, usage.latency,
        usage.status, usage.errorCode]
    );
    const [rows] = await getPool().execute(
      `SELECT ${COLUMNS} FROM ai_usage WHERE id=? LIMIT 1`, [result.insertId]
    );
    return mapUsage(rows[0]);
  }

  /** Return provider aggregates and recent usage records. */
  static async summary(limit = 100) {
    const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 500);
    const [totals] = await getPool().execute(
      `SELECT provider,COUNT(*) requests,SUM(status='success') successful_requests,
       SUM(status='failed') failed_requests,COALESCE(SUM(prompt_tokens),0) prompt_tokens,
       COALESCE(SUM(completion_tokens),0) completion_tokens,
       COALESCE(SUM(tokens),0) tokens,COALESCE(SUM(cost),0) cost,
       COALESCE(AVG(latency),0) average_latency
       FROM ai_usage GROUP BY provider ORDER BY provider ASC`
    );
    const [records] = await getPool().execute(
      `SELECT ${COLUMNS} FROM ai_usage ORDER BY id DESC LIMIT ?`, [safeLimit]
    );
    return {
      totals: totals.map((row) => ({
        provider: row.provider, requests: Number(row.requests),
        successfulRequests: Number(row.successful_requests),
        failedRequests: Number(row.failed_requests),
        promptTokens: Number(row.prompt_tokens),
        completionTokens: Number(row.completion_tokens), tokens: Number(row.tokens),
        cost: Number(row.cost), averageLatency: Number(row.average_latency),
      })),
      records: records.map(mapUsage),
    };
  }
}

module.exports = { AIUsage };
