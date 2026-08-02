/** Role model. @module models/Role */
const {getPool}=require('../config/database');
class Role {
  /** List roles. */ static async findAll(){const [r]=await getPool().execute('SELECT id,name,slug,description,created_at AS createdAt FROM roles ORDER BY id');return r;}
  /** Find by id. */ static async findById(id){const [r]=await getPool().execute('SELECT id,name,slug,description FROM roles WHERE id=? LIMIT 1',[id]);return r[0]||null;}
  /** Find by slug. */ static async findBySlug(slug){const [r]=await getPool().execute('SELECT id,name,slug,description FROM roles WHERE slug=? LIMIT 1',[slug]);return r[0]||null;}
}
module.exports={Role};
