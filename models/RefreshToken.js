/** Hashed refresh-token persistence model. @module models/RefreshToken */
const {getPool}=require('../config/database');
class RefreshToken {
  /** Persist digest. */ static async create(x){await getPool().execute('INSERT INTO refresh_tokens(user_id,jti,token_hash,expires_at) VALUES(?,?,?,?)',[x.userId,x.jti,x.tokenHash,x.expiresAt]);}
  /** Find active token. */ static async findActive(jti,h){const [r]=await getPool().execute('SELECT user_id userId FROM refresh_tokens WHERE jti=? AND token_hash=? AND revoked_at IS NULL AND expires_at>CURRENT_TIMESTAMP LIMIT 1',[jti,h]);return r[0]||null;}
  /** Revoke token. */ static async revoke(jti){await getPool().execute('UPDATE refresh_tokens SET revoked_at=CURRENT_TIMESTAMP WHERE jti=? AND revoked_at IS NULL',[jti]);}
  /** Revoke user sessions. */ static async revokeAllForUser(id){await getPool().execute('UPDATE refresh_tokens SET revoked_at=CURRENT_TIMESTAMP WHERE user_id=? AND revoked_at IS NULL',[id]);}
}
module.exports={RefreshToken};
