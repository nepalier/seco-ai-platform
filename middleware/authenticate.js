/** JWT access authentication middleware. @module middleware/authenticate */
const jwt=require('jsonwebtoken');const {appConfig}=require('../config/app');const {UnauthorizedError}=require('./errorHandler');
/** Verify a Bearer access token. */ function authenticate(req,res,next){const h=req.get('Authorization')||'';if(!/^Bearer\s+/i.test(h))return next(new UnauthorizedError('Bearer token is required.'));try{const p=jwt.verify(h.replace(/^Bearer\s+/i,''),appConfig.jwtSecret,{issuer:'seco-ai-platform',audience:'seco-api'});if(p.type!=='access')throw new Error('Wrong token type');req.user={id:Number(p.sub),email:p.email,role:p.role};next();}catch(e){next(new UnauthorizedError('Invalid or expired access token.'));}}
module.exports={authenticate};
