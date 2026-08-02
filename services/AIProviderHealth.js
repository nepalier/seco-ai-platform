/** Non-generative authentication and availability checks for configured AI providers. */
'use strict';
const axios=require('axios');
const {aiLogger}=require('../config/logger');

const PROVIDERS=Object.freeze([
  {id:'openai',name:'OpenAI',key:'OPENAI_API_KEY',base:'OPENAI_BASE_URL',defaultBase:'https://api.openai.com',path:'/v1/models',headers:key=>({Authorization:`Bearer ${key}`})},
  {id:'gemini',name:'Gemini',key:'GOOGLE_API_KEY',base:'GOOGLE_AI_BASE_URL',defaultBase:'https://generativelanguage.googleapis.com',path:'/v1beta/models?pageSize=1',headers:key=>({'x-goog-api-key':key})},
  {id:'claude',name:'Claude',key:'ANTHROPIC_API_KEY',base:'ANTHROPIC_BASE_URL',defaultBase:'https://api.anthropic.com',path:'/v1/models?limit=1',headers:key=>({'x-api-key':key,'anthropic-version':'2023-06-01'})},
]);
const timeout=()=>Math.min(Math.max(Number(process.env.AI_HEALTH_TIMEOUT||5000),1000),10000);

async function checkProvider(provider,client=axios){const key=String(process.env[provider.key]||'');if(!key||key.startsWith('CHANGE_'))return{provider:provider.name,status:'NOT_CONFIGURED',latencyMs:0};const started=process.hrtime.bigint();try{await client.get(`${process.env[provider.base]||provider.defaultBase}${provider.path}`,{headers:{Accept:'application/json',...provider.headers(key)},timeout:timeout(),maxRedirects:0});const latencyMs=Math.round(Number(process.hrtime.bigint()-started)/1e6);aiLogger.info('AI provider health check succeeded',{event:'ai_provider_health',provider:provider.id,status:'OK',latencyMs});return{provider:provider.name,status:'OK',latencyMs};}catch(error){const latencyMs=Math.round(Number(process.hrtime.bigint()-started)/1e6),reason=error.code==='ECONNABORTED'?'TIMEOUT':error.response?.status?`HTTP_${error.response.status}`:'UNAVAILABLE';aiLogger.warn('AI provider health check failed',{event:'ai_provider_health',provider:provider.id,status:'ERROR',reason,latencyMs});return{provider:provider.name,status:'ERROR',reason,latencyMs};}}
async function checkAll(client=axios){const providers=await Promise.all(PROVIDERS.map(provider=>checkProvider(provider,client)));return{status:providers.every(provider=>provider.status==='OK')?'OK':'DEGRADED',providers,checkedAt:new Date().toISOString()};}

module.exports={AIProviderHealth:{checkAll,checkProvider},AI_PROVIDERS:PROVIDERS};
