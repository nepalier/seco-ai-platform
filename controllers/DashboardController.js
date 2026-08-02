/**
 * Administration dashboard metrics controller.
 *
 * @module controllers/DashboardController
 */

'use strict';

const { getPool } = require('../config/database');

/** Convert aggregate database values into safe finite numbers. */
function numeric(value) {
  const result = Number(value ?? 0);
  return Number.isFinite(result) && result >= 0 ? result : 0;
}

class DashboardController {
  /**
   * @param {object} [options] Controller dependencies.
   * @param {import('mysql2/promise').Pool} [options.pool] MySQL promise pool.
   */
  constructor({ pool = getPool() } = {}) {
    this.pool = pool;
  }

  /**
   * Load platform-wide dashboard statistics and render the dashboard view.
   * One aggregate statement provides a consistent snapshot with one DB trip.
   *
   * @param {import('express').Request} req Express request.
   * @param {import('express').Response} res Express response.
   * @param {import('express').NextFunction} next Express next function.
   * @returns {Promise<void>}
   */
  async index(req, res, next) {
    try {
      const [rows] = await this.pool.execute(`
        SELECT
          (SELECT COUNT(*)
             FROM chat_conversations
            WHERE started_at >= CURRENT_DATE
              AND started_at < CURRENT_DATE + INTERVAL 1 DAY) AS today_chats,
          (SELECT COUNT(*) FROM users) AS users,
          (SELECT COUNT(*) FROM knowledge_chunks WHERE is_active = 1) AS knowledge_count,
          (SELECT COUNT(*) FROM ai_usage) AS ai_usage,
          (SELECT COUNT(*) FROM chat_conversations) AS conversation_count,
          (SELECT COALESCE(SUM(cost), 0) FROM ai_usage) AS estimated_cost
      `);

      const metrics = rows[0] || {};
      res.status(200).render('dashboard/index', {
        title: 'Dashboard',
        active: 'dashboard',
        breadcrumbs: [
          { label: 'Dashboard' },
        ],
        stats: {
          todayChats: numeric(metrics.today_chats),
          users: numeric(metrics.users),
          knowledgeCount: numeric(metrics.knowledge_count),
          aiUsage: numeric(metrics.ai_usage),
          conversationCount: numeric(metrics.conversation_count),
          estimatedCost: numeric(metrics.estimated_cost),
        },
      });
    } catch (error) {
      next(error);
    }
  }
}

const dashboardController = new DashboardController();

module.exports = {
  DashboardController,
  dashboardController,
  index: dashboardController.index.bind(dashboardController),
};
