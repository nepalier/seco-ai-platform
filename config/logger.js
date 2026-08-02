/** Structured, rotating production log channels. */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const winston=require('winston');

const logDirectory=path.resolve(__dirname,'..','logs');
fs.mkdirSync(logDirectory,{recursive:true});

const logFormat=winston.format.combine(
  winston.format.timestamp(),
  winston.format.errors({stack:true}),
  winston.format.json(),
);
const file=(name,level)=>new winston.transports.File({
  filename:path.join(logDirectory,name),
  level,
  maxsize:10*1024*1024,
  maxFiles:5,
  tailable:true,
});

const applicationLogger=winston.createLogger({
  level:process.env.LOG_LEVEL||'info',
  format:logFormat,
  defaultMeta:{service:'seco-ai-platform',channel:'application'},
  transports:[file('application.log','info'),file('error.log','error')],
  exceptionHandlers:[file('error.log','error')],
  rejectionHandlers:[file('error.log','error')],
});

if(process.env.NODE_ENV!=='test')applicationLogger.add(new winston.transports.Console({format:logFormat}));

function channelLogger(channel,filename){return winston.createLogger({
  level:process.env.LOG_LEVEL||'info',
  format:logFormat,
  defaultMeta:{service:'seco-ai-platform',channel},
  transports:[file(filename,'info'),file('error.log','error')],
});}

const databaseLogger=channelLogger('database','database.log');
const aiLogger=channelLogger('ai','ai.log');

function logStartup(port){
  applicationLogger.info('Application started',{event:'server_started',environment:process.env.APP_ENV||process.env.NODE_ENV||'development',port:Number(port)});
  databaseLogger.info('Database logger initialized',{event:'database_logging_ready',host:process.env.DB_HOST||'localhost',database:process.env.DB_NAME||null});
  aiLogger.info('AI logger initialized',{event:'ai_logging_ready',defaultProvider:process.env.DEFAULT_AI_PROVIDER||'openai',configuredProviders:['openai','google','anthropic'].filter((provider,index)=>Boolean([process.env.OPENAI_API_KEY,process.env.GOOGLE_API_KEY,process.env.ANTHROPIC_API_KEY][index]))});
}

module.exports={applicationLogger,databaseLogger,aiLogger,logStartup,logDirectory};
