/** Transactional allowlisted AI gateway settings model. @module models/AISetting */
'use strict';
const {getPool}=require('../config/database');

const KEYS=Object.freeze({defaultProvider:'ai.default_provider',temperature:'ai.temperature',maxTokens:'ai.max_tokens',timeout:'ai.timeout',fallbackOrder:'ai.fallback_order'});
const DEFAULTS=Object.freeze({defaultProvider:'openai',temperature:0.3,maxTokens:2048,timeout:30000,fallbackOrder:Object.freeze(['openai','gemini','claude'])});
const PROVIDERS=Object.freeze(['openai','gemini','claude']);
const bounded=(value,fallback,min,max,{integer=false}={})=>{const number=Number(value);return Number.isFinite(number)&&number>=min&&number<=max&&(!integer||Number.isInteger(number))?number:fallback;};

function normalize(settings={}){
 const fallbackOrder=Array.isArray(settings.fallbackOrder)?settings.fallbackOrder.map(String):[];
 const normalized={defaultProvider:String(settings.defaultProvider||''),temperature:Number(settings.temperature),maxTokens:Number(settings.maxTokens),timeout:Number(settings.timeout),fallbackOrder};
 if(!PROVIDERS.includes(normalized.defaultProvider))throw new TypeError('Invalid default AI provider.');
 if(!Number.isFinite(normalized.temperature)||normalized.temperature<0||normalized.temperature>2)throw new RangeError('AI temperature must be between 0 and 2.');
 if(!Number.isInteger(normalized.maxTokens)||normalized.maxTokens<1||normalized.maxTokens>32768)throw new RangeError('AI maximum tokens must be an integer between 1 and 32768.');
 if(!Number.isInteger(normalized.timeout)||normalized.timeout<1000||normalized.timeout>120000)throw new RangeError('AI timeout must be an integer between 1,000 and 120,000 milliseconds.');
 if(fallbackOrder.length!==PROVIDERS.length||new Set(fallbackOrder).size!==PROVIDERS.length||fallbackOrder.some(provider=>!PROVIDERS.includes(provider)))throw new TypeError('AI fallback order must contain each provider exactly once.');
 if(!fallbackOrder.includes(normalized.defaultProvider))throw new TypeError('AI fallback order must include the default provider.');
 return normalized;
}

class AISetting{
 static get pool(){return getPool();}
 static async get(){const[rows]=await this.pool.execute(`SELECT setting_key,setting_value FROM settings WHERE setting_key IN (?,?,?,?,?)`,Object.values(KEYS));const values=Object.fromEntries(rows.map(row=>[row.setting_key,row.setting_value]));let order;try{order=JSON.parse(values[KEYS.fallbackOrder]||'[]');}catch{order=[];}if(!Array.isArray(order)||order.length!==PROVIDERS.length||new Set(order).size!==PROVIDERS.length||order.some(provider=>!PROVIDERS.includes(provider)))order=[...DEFAULTS.fallbackOrder];const selected=values[KEYS.defaultProvider];return{defaultProvider:PROVIDERS.includes(selected)?selected:DEFAULTS.defaultProvider,temperature:bounded(values[KEYS.temperature],DEFAULTS.temperature,0,2),maxTokens:bounded(values[KEYS.maxTokens],DEFAULTS.maxTokens,1,32768,{integer:true}),timeout:bounded(values[KEYS.timeout],DEFAULTS.timeout,1000,120000,{integer:true}),fallbackOrder:order};}
 static async save(settings,updatedBy){const clean=normalize(settings);if(!Number.isInteger(Number(updatedBy))||Number(updatedBy)<1)throw new TypeError('A valid administrator is required to update AI settings.');const connection=await this.pool.getConnection();try{await connection.beginTransaction();const values=[[KEYS.defaultProvider,clean.defaultProvider],[KEYS.temperature,String(clean.temperature)],[KEYS.maxTokens,String(clean.maxTokens)],[KEYS.timeout,String(clean.timeout)],[KEYS.fallbackOrder,JSON.stringify(clean.fallbackOrder)]];for(const[key,value]of values)await connection.execute(`INSERT INTO settings(setting_key,setting_value,updated_by) VALUES(?,?,?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value),updated_by=VALUES(updated_by),updated_at=CURRENT_TIMESTAMP`,[key,value,Number(updatedBy)]);await connection.commit();return clean;}catch(error){await connection.rollback().catch(()=>{});throw error;}finally{connection.release();}}
}

module.exports={AISetting,AI_SETTING_DEFAULTS:DEFAULTS,AI_PROVIDERS:PROVIDERS,normalizeAISettings:normalize};
