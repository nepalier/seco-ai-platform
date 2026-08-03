/** Admin login and logout using a signed, HTTP-only JWT cookie. */
'use strict';
const bcrypt=require('bcrypt');
const jwt=require('jsonwebtoken');
const {getPool}=require('../config/database');
const {ADMIN_COOKIE,isAdminRole,jwtSecret,jwtOptions,cookieOptions,clearAuthCookie}=require('../middleware/adminAuth');

exports.loginPage=(req,res)=>{res.set('Cache-Control','private, no-store');return res.render('auth/login',{title:'Admin login',layout:false,error:null});};
exports.login=async(req,res,next)=>{try{const email=String(req.body.email||'').trim().toLowerCase(),password=String(req.body.password||'');if(!email||!password)return res.status(400).render('auth/login',{title:'Admin login',layout:false,error:'Email and password are required.'});const[rows]=await getPool().execute(`SELECT u.id,u.password_hash,u.status,r.slug role_slug FROM users u JOIN roles r ON r.id=u.role_id WHERE u.email=? LIMIT 1`,[email]);const user=rows[0],valid=Boolean(user&&user.status==='active'&&isAdminRole(user.role_slug)&&await bcrypt.compare(password,user.password_hash));if(!valid)return res.status(401).render('auth/login',{title:'Admin login',layout:false,error:'Invalid credentials.'});const options=jwtOptions(),token=jwt.sign({},jwtSecret(),{subject:String(user.id),algorithm:'HS256',issuer:options.issuer,audience:options.audience,expiresIn:process.env.JWT_EXPIRES||'8h'});res.cookie(ADMIN_COOKIE,token,{...cookieOptions(),maxAge:8*60*60*1000});return res.redirect(303,'/admin');}catch(error){next(error);}};
exports.logout=(req,res)=>{clearAuthCookie(res);return res.redirect(303,'/admin/login');};
