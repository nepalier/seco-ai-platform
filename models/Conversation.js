/** Parameterized MySQL conversation-management model. @module models/Conversation */
'use strict';
const { getPool } = require('../config/database');
const escapeLike = (value) => String(value).replace(/[\\%_]/g, '\\$&');

class Conversation {
  static get pool() { return getPool(); }

  /** Return a filtered and paginated conversation summary list. */
  static async paginate({ page=1,limit=25,search='',status='',provider='',dateFrom='',dateTo='' }={}) {
    const conditions=[],parameters=[];
    if(search){const pattern=`%${escapeLike(search)}%`;conditions.push(`(c.id LIKE ? OR v.uuid LIKE ? OR EXISTS (SELECT 1 FROM chat_messages sm WHERE sm.conversation_id=c.id AND sm.message LIKE ?))`);parameters.push(pattern,pattern,pattern);}
    if(status){conditions.push('c.status=?');parameters.push(status);}
    if(provider){conditions.push('EXISTS (SELECT 1 FROM ai_usage pu WHERE pu.conversation_id=c.id AND pu.provider=?)');parameters.push(provider);}
    if(dateFrom){conditions.push('c.started_at>=?');parameters.push(`${dateFrom} 00:00:00`);}
    if(dateTo){conditions.push('c.started_at<DATE_ADD(?,INTERVAL 1 DAY)');parameters.push(`${dateTo} 00:00:00`);}
    const where=conditions.length?`WHERE ${conditions.join(' AND ')}`:'';
    const [rows]=await this.pool.execute(`SELECT c.id,c.status,c.started_at,c.closed_at,v.uuid visitor_uuid,v.browser,v.platform,
      (SELECT COUNT(*) FROM chat_messages m WHERE m.conversation_id=c.id) message_count,
      (SELECT provider FROM ai_usage u WHERE u.conversation_id=c.id ORDER BY u.created_at DESC LIMIT 1) provider,
      (SELECT COALESCE(SUM(cost),0) FROM ai_usage u WHERE u.conversation_id=c.id) estimated_cost
      FROM chat_conversations c LEFT JOIN visitors v ON v.id=c.visitor_id ${where}
      ORDER BY c.started_at DESC LIMIT ? OFFSET ?`,[...parameters,limit,(page-1)*limit]);
    const [counts]=await this.pool.execute(`SELECT COUNT(*) total FROM chat_conversations c LEFT JOIN visitors v ON v.id=c.visitor_id ${where}`,parameters);
    return {conversations:rows,total:Number(counts[0].total)};
  }

  /** Load conversation and visitor metadata. */
  static async findById(id){const[rows]=await this.pool.execute(`SELECT c.id,c.status,c.started_at,c.closed_at,v.uuid visitor_uuid,v.browser,v.platform,v.ip,v.language
    FROM chat_conversations c LEFT JOIN visitors v ON v.id=c.visitor_id WHERE c.id=? LIMIT 1`,[id]);return rows[0]||null;}

  /** Load the ordered transcript. */
  static async messages(id){const[rows]=await this.pool.execute(`SELECT id,sender,message,created_at FROM chat_messages WHERE conversation_id=? ORDER BY created_at,id`,[id]);return rows;}

  /** Return provider usage totals for a conversation. */
  static async usage(id){const[rows]=await this.pool.execute(`SELECT provider,COUNT(*) requests,COALESCE(SUM(tokens),0) tokens,COALESCE(SUM(cost),0) cost,COALESCE(AVG(latency),0) average_latency
    FROM ai_usage WHERE conversation_id=? GROUP BY provider ORDER BY requests DESC`,[id]);return rows;}

  /** Return provider names available for filtering. */
  static async providers(){const[rows]=await this.pool.execute(`SELECT DISTINCT provider FROM ai_usage WHERE provider IS NOT NULL ORDER BY provider`);return rows.map(row=>row.provider);}

  /** Close an active conversation. */
  static async close(id){const[result]=await this.pool.execute(`UPDATE chat_conversations SET status='closed',closed_at=COALESCE(closed_at,CURRENT_TIMESTAMP) WHERE id=? AND status<>'closed'`,[id]);return result.affectedRows>0;}

  /** Delete a transcript transactionally while retaining detached usage telemetry. */
  static async delete(id){const connection=await this.pool.getConnection();try{await connection.beginTransaction();const[found]=await connection.execute('SELECT id FROM chat_conversations WHERE id=? FOR UPDATE',[id]);if(!found.length){await connection.rollback();return false;}await connection.execute('UPDATE ai_usage SET conversation_id=NULL WHERE conversation_id=?',[id]);await connection.execute('DELETE FROM chat_messages WHERE conversation_id=?',[id]);await connection.execute('DELETE FROM chat_conversations WHERE id=?',[id]);await connection.commit();return true;}catch(error){await connection.rollback().catch(()=>{});throw error;}finally{connection.release();}}
}
module.exports={Conversation};
