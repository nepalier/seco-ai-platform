/** Correlated HTTP request completion logging. */
'use strict';
const {randomUUID}=require('node:crypto');
const {applicationLogger}=require('../config/logger');

function requestLogger(req,res,next){
  const requestId=randomUUID(),started=process.hrtime.bigint();
  req.id=requestId;
  res.set('X-Request-ID',requestId);
  res.on('finish',()=>{
    const durationMs=Number(process.hrtime.bigint()-started)/1e6;
    const meta={event:'http_request_completed',requestId,method:req.method,path:req.path,statusCode:res.statusCode,durationMs:Number(durationMs.toFixed(2)),ip:req.ip,userAgent:req.get('user-agent')||null};
    const level=res.statusCode>=500?'error':res.statusCode>=400?'warn':'info';
    applicationLogger.log(level,'HTTP request completed',meta);
  });
  next();
}

module.exports={requestLogger};
