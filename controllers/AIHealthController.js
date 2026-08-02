/**
 * HTTP controller for AI Gateway health, providers, and usage reporting.
 *
 * Provider credentials, prompts, responses, and internal errors are never
 * included in these responses.
 *
 * @module controllers/AIHealthController
 */

'use strict';

const { aiRouter } = require('../services/AIRouter');
const { AIUsage } = require('../models/AIUsage');
const { successResponse } = require('../middleware/response');
const { logger } = require('../config/logger');

/**
 * Return live health for every registered AI provider.
 *
 * @param {import('express').Request} req Express request.
 * @param {import('express').Response} res Express response.
 * @param {import('express').NextFunction} next Express next function.
 * @returns {Promise<void>}
 */
async function health(req, res, next) {
  const startedAt = Date.now();

  try {
    const providers = await aiRouter.health();
    const statuses = Object.values(providers);
    const overall = statuses.includes('OK')
      ? 'OK'
      : statuses.every((status) => status === 'NOT_CONFIGURED')
        ? 'NOT_CONFIGURED'
        : 'DEGRADED';

    logger.info({
      event: 'ai_health_requested',
      overall,
      latency: Date.now() - startedAt,
      ip: req.ip,
    });

    res.status(200).json(
      successResponse('AI provider health retrieved', {
        overall,
        providers,
        checkedAt: new Date().toISOString(),
      })
    );
  } catch (error) {
    next(error);
  }
}

/**
 * Return credential-safe provider configuration and fallback order.
 *
 * @param {import('express').Request} req Express request.
 * @param {import('express').Response} res Express response.
 * @returns {void}
 */
function providers(req, res) {
  const configuredProviders = aiRouter.providersInfo();

  logger.info({
    event: 'ai_providers_requested',
    providerCount: configuredProviders.length,
    ip: req.ip,
  });

  res.status(200).json(
    successResponse('AI providers retrieved', {
      providers: configuredProviders,
    })
  );
}

/**
 * Return recent MySQL usage and provider totals.
 *
 * Route middleware restricts this endpoint to Administrator and Manager roles.
 *
 * @param {import('express').Request} req Express request.
 * @param {import('express').Response} res Express response.
 * @param {import('express').NextFunction} next Express next function.
 * @returns {Promise<void>}
 */
async function usage(req, res, next) {
  try {
    const limit = Number(req.query.limit || 100);
    const report = await AIUsage.summary(limit);

    logger.info({
      event: 'ai_usage_requested',
      actorId: req.user.id,
      limit,
      recordCount: report.records.length,
      ip: req.ip,
    });

    res.status(200).json(successResponse('AI usage retrieved', report));
  } catch (error) {
    next(error);
  }
}

module.exports = {
  health,
  providers,
  usage,
};
