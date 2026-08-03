/** Signed double-submit CSRF protection for cookie-authenticated forms. */
'use strict';
const {randomBytes,createHmac,timingSafeEqual}=require('node:crypto');
const COOKIE='seco_csrf';
function secret(){return process.env.CSRF_SECRET||process.env.JWT_SECRET||'';}
function sign(nonce){return `${nonce}.${createHmac('sha256',secret()).update(nonce).digest('hex')}`;}
function valid(token){if(typeof token!=='string')return false;const [nonce]=token.split('.');if(!nonce)return false;const expected=Buffer.from(sign(nonce));const actual=Buffer.from(token);return expected.length===actual.length&&timingSafeEqual(expected,actual);}
function csrfToken(req,res,next){let token=req.cookies?.[COOKIE];if(!valid(token)){token=sign(randomBytes(24).toString('hex'));res.cookie(COOKIE,token,{httpOnly:false,sameSite:'strict',secure:process.env.NODE_ENV==='production',path:'/admin'});}res.locals.csrfToken=token;next();}
function csrfProtect(req,res,next){if(['GET','HEAD','OPTIONS'].includes(req.method))return next();const token=req.body?._csrf||req.get('x-csrf-token');if(!valid(token)||token!==req.cookies?.[COOKIE]){const error=new Error('Invalid CSRF token.');error.statusCode=403;return next(error);}next();}
module.exports={csrfToken,csrfProtect};
