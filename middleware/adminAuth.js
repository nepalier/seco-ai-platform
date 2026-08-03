/** JWT authentication and role-based authorization for the admin application. */
'use strict';
const jwt=require('jsonwebtoken');
const {getPool}=require('../config/database');

const COOKIE='seco_admin_token';
const ADMIN_ROLES=Object.freeze(['administrator','manager','support']);
const ADMIN_ROLE_SET=new Set(ADMIN_ROLES);
const cookieOptions=()=>({httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',path:'/admin'});
const jwtOptions=()=>({algorithms:['HS256'],issuer:process.env.JWT_ISSUER||'seco-ai-platform',audience:process.env.JWT_ADMIN_AUDIENCE||'seco-admin',clockTolerance:5});
function jwtSecret(){const value=process.env.JWT_SECRET;if(!value||value.length<32)throw new Error('JWT_SECRET must be at least 32 characters.');return value;}
function isAdminRole(role){return ADMIN_ROLE_SET.has(String(role||'').toLowerCase());}
function forbidden(res){res.set('Cache-Control','private, no-store');return res.status(403).render('errors/403',{title:'Access denied',layout:false});}
function clearAuthCookie(res){res.clearCookie(COOKIE,cookieOptions());}

async function requireAdmin(req,res,next){
 try{
  const token=req.cookies?.[COOKIE];
  if(!token)return res.redirect(303,'/admin/login');
  const payload=jwt.verify(token,jwtSecret(),jwtOptions());
  const userId=Number(payload.sub);
  if(!Number.isSafeInteger(userId)||userId<1){clearAuthCookie(res);return res.redirect(303,'/admin/login');}
  const[rows]=await getPool().execute(`SELECT u.id,u.name,u.email,u.status,r.slug role_slug,r.name role_name FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=? LIMIT 1`,[userId]);
  const account=rows[0];
  if(!account||account.status!=='active'){clearAuthCookie(res);return res.redirect(303,'/admin/login');}
  if(!isAdminRole(account.role_slug)){clearAuthCookie(res);return forbidden(res);}
  req.user={id:Number(account.id),name:account.name,email:account.email,role:{slug:account.role_slug,name:account.role_name}};
  res.locals.user=req.user;
  res.set('Cache-Control','private, no-store');
  return next();
 }catch(error){
  clearAuthCookie(res);
  if(['JsonWebTokenError','TokenExpiredError','NotBeforeError'].includes(error.name))return res.redirect(303,'/admin/login');
  return next(error);
 }
}

function allowRoles(...roles){
 const allowed=new Set(roles.filter(isAdminRole));
 return(req,res,next)=>allowed.has(req.user?.role?.slug)?next():forbidden(res);
}

module.exports={requireAdmin,allowRoles,isAdminRole,jwtSecret,jwtOptions,cookieOptions,clearAuthCookie,ADMIN_COOKIE:COOKIE,ADMIN_ROLES};
