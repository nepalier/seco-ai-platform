/** Bounded aggregate queries for the administration analytics dashboard. */
'use strict';const {getPool}=require('../config/database');
class Analytics{
 static get pool(){return getPool();}
 static async dashboard(){const queries=[
  `SELECT DATE_FORMAT(started_at,'%Y-%m-%d') label,COUNT(*) value FROM chat_conversations WHERE started_at>=CURRENT_DATE-INTERVAL 29 DAY GROUP BY DATE(started_at) ORDER BY DATE(started_at)`,
  `SELECT DATE_FORMAT(started_at,'%Y-%m') label,COUNT(*) value FROM chat_conversations WHERE started_at>=DATE_FORMAT(CURRENT_DATE-INTERVAL 11 MONTH,'%Y-%m-01') GROUP BY DATE_FORMAT(started_at,'%Y-%m') ORDER BY label`,
  `SELECT provider label,COUNT(*) requests,COALESCE(SUM(tokens),0) tokens,COALESCE(SUM(cost),0) cost FROM ai_usage GROUP BY provider ORDER BY requests DESC`,
  `SELECT DATE_FORMAT(created_at,'%Y-%m-%d') label,COUNT(*) value FROM knowledge_search_logs WHERE created_at>=CURRENT_DATE-INTERVAL 29 DAY GROUP BY DATE(created_at) ORDER BY DATE(created_at)`,
  `SELECT DATE_FORMAT(created_at,'%Y-%m-%d') label,COALESCE(SUM(cost),0) value FROM ai_usage WHERE created_at>=CURRENT_DATE-INTERVAL 29 DAY GROUP BY DATE(created_at) ORDER BY DATE(created_at)`,
  `SELECT DATE_FORMAT(created_at,'%Y-%m-%d') label,COALESCE(AVG(latency),0) value FROM ai_usage WHERE created_at>=CURRENT_DATE-INTERVAL 29 DAY GROUP BY DATE(created_at) ORDER BY DATE(created_at)`,
  `SELECT (SELECT COUNT(*) FROM chat_conversations) conversations,(SELECT COUNT(*) FROM knowledge_search_logs) searches,(SELECT COUNT(*) FROM ai_usage) ai_requests,(SELECT COALESCE(SUM(cost),0) FROM ai_usage) total_cost,(SELECT COALESCE(AVG(latency),0) FROM ai_usage) average_latency`
 ];const results=await Promise.all(queries.map(query=>this.pool.execute(query)));return{dailyChats:results[0][0],monthlyChats:results[1][0],providerUsage:results[2][0],knowledgeSearches:results[3][0],aiCost:results[4][0],averageResponseTime:results[5][0],summary:results[6][0][0]||{}};}
}
module.exports={Analytics};
