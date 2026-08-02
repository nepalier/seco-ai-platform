/** User authentication service. @module services/UserService */
const bcrypt=require('bcrypt');const {User}=require('../models/User');
/** Find a user by normalized email. */ async function findByEmail(email){return User.findAuthByEmail(String(email||'').trim().toLowerCase());}
/** Validate database-backed credentials without fallback accounts. */ async function validateCredentials(email,password){const user=await findByEmail(email);if(!user||user.status!=='active')return null;return (await bcrypt.compare(String(password||''),user.passwordHash))?user:null;}
/** Return service metadata. */ function getUserSummary(){return {status:'OK',service:'user'};}
module.exports={getUserSummary,findByEmail,validateCredentials};
