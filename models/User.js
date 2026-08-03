/** Database-backed user model. @module models/User */
const { getPool } = require('../config/database');
const COLS = 'u.id,u.name,u.email,u.status,u.created_at,u.updated_at,r.id role_id,r.name role_name,r.slug role_slug';
/** Convert a joined row into a password-free API object. */
const map = (r) => r && ({ id:r.id,name:r.name,email:r.email,status:r.status,role_id:r.role_id,role_name:r.role_name,role_slug:r.role_slug,role:{id:r.role_id,name:r.role_name,slug:r.role_slug},createdAt:r.created_at,updatedAt:r.updated_at });
class User {
  /** Find by id. */ static async findById(id) { const [r]=await getPool().execute(`SELECT ${COLS} FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=? LIMIT 1`,[id]); return map(r[0]); }
  /** Find credentials by email. */ static async findAuthByEmail(email) { const [r]=await getPool().execute(`SELECT ${COLS},u.password_hash FROM users u JOIN roles r ON r.id=u.role_id WHERE u.email=? LIMIT 1`,[email]); return r[0]?{...map(r[0]),passwordHash:r[0].password_hash}:null; }
  /** Paginated search. */ static async findAll({page,limit,search='',status}) { const w=[],p=[]; if(search){w.push('(u.name LIKE ? OR u.email LIKE ?)');p.push(`%${search}%`,`%${search}%`);} if(status){w.push('u.status=?');p.push(status);} const where=w.length?`WHERE ${w.join(' AND ')}`:''; const [r]=await getPool().execute(`SELECT ${COLS} FROM users u JOIN roles r ON r.id=u.role_id ${where} ORDER BY u.id DESC LIMIT ? OFFSET ?`,[...p,limit,(page-1)*limit]); const [c]=await getPool().execute(`SELECT COUNT(*) total FROM users u ${where}`,p); return {users:r.map(map),total:Number(c[0].total)}; }
  /** Dashboard-compatible paginated search. */ static async paginate({page=1,limit=20,search=''}) { return this.findAll({page,limit,search}); }
  /** Return roles assignable through the dashboard. */ static async roles() { const [r]=await getPool().execute("SELECT id,name,slug FROM roles WHERE slug IN ('administrator','manager','support','customer') ORDER BY id"); return r; }
  /** Check whether a dashboard-assignable role exists. */ static async roleExists(id) { const [r]=await getPool().execute("SELECT id FROM roles WHERE id=? AND slug IN ('administrator','manager','support','customer') LIMIT 1",[id]); return r.length>0; }
  /** Check email uniqueness, optionally excluding an existing user. */ static async emailExists(email,excludeId=null) { const [r]=await getPool().execute(excludeId?'SELECT id FROM users WHERE email=? AND id<>? LIMIT 1':'SELECT id FROM users WHERE email=? LIMIT 1',excludeId?[email,excludeId]:[email]); return r.length>0; }
  /** Create user. */ static async create({name,email,passwordHash,roleId,status='active'}) { const [r]=await getPool().execute('INSERT INTO users(name,email,password_hash,role_id,status) VALUES(?,?,?,?,?)',[name,email,passwordHash,roleId,status]); return this.findById(r.insertId); }
  /** Update user. */ static async update(id,f) { const c=[],v=[],m={name:'name',email:'email',roleId:'role_id',status:'status',passwordHash:'password_hash'}; for(const [k,col] of Object.entries(m))if(f[k]!==undefined&&f[k]!==null){c.push(`${col}=?`);v.push(f[k]);} if(c.length)await getPool().execute(`UPDATE users SET ${c.join(',')} WHERE id=?`,[...v,id]); return this.findById(id); }
  /** Change password hash. */ static async updatePassword(id,hash){await getPool().execute('UPDATE users SET password_hash=? WHERE id=?',[hash,id]);}
  /** Delete user. */ static async delete(id){const [r]=await getPool().execute('DELETE FROM users WHERE id=?',[id]);return r.affectedRows>0;}
}
module.exports={User};
