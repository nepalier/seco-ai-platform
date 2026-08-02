/** Transactional, allowlisted general platform settings. */
'use strict';
const {getPool}=require('../config/database');

const KEYS=Object.freeze({companyName:'general.companyName',logo:'general.logo',email:'general.email',legacyEmail:'general.supportEmail',phone:'general.phone',welcomeMessage:'general.welcomeMessage',theme:'general.theme',workingHours:'general.workingHours'});
const DEFAULTS=Object.freeze({companyName:'SECO AI Platform',logo:'',email:'',phone:'',welcomeMessage:'Welcome! How can we help you today?',theme:'light',workingHours:''});
const THEMES=Object.freeze(['light','dark','system']);
const text=(value,max)=>String(value??'').trim().slice(0,max);
const validLogo=value=>!value||/^\/(?![\\/])/.test(value)||(()=>{try{const url=new URL(value);return ['http:','https:'].includes(url.protocol);}catch{return false;}})();

function normalize(settings={}){
 const clean={companyName:String(settings.companyName??'').trim(),logo:String(settings.logo??'').trim(),email:String(settings.email??'').trim().toLowerCase(),phone:String(settings.phone??'').trim(),welcomeMessage:String(settings.welcomeMessage??'').trim(),theme:String(settings.theme??'').trim(),workingHours:String(settings.workingHours??'').trim()};
 if(clean.companyName.length<2)throw new RangeError('Company name must contain between 2 and 160 characters.');
 if(clean.companyName.length>160)throw new RangeError('Company name must contain between 2 and 160 characters.');
 if(clean.logo.length>2048)throw new RangeError('Logo must not exceed 2,048 characters.');
 if(clean.email.length>254)throw new RangeError('Email must not exceed 254 characters.');
 if(clean.phone.length>30)throw new RangeError('Phone must not exceed 30 characters.');
 if(clean.welcomeMessage.length>2000)throw new RangeError('Welcome message must not exceed 2,000 characters.');
 if(clean.workingHours.length>120)throw new RangeError('Working hours must not exceed 120 characters.');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email))throw new TypeError('Enter a valid email address.');
 if(!validLogo(clean.logo))throw new TypeError('Logo must be an HTTP(S) URL or a root-relative asset path.');
 if(clean.phone&&!/^[0-9+().\-\s]{7,30}$/.test(clean.phone))throw new TypeError('Enter a valid phone number.');
 if(!THEMES.includes(clean.theme))throw new TypeError('Select a valid theme.');
 return clean;
}

class GeneralSetting{
 static get pool(){return getPool();}
 static async get(){const[rows]=await this.pool.execute(`SELECT setting_key,setting_value FROM settings WHERE setting_key IN (?,?,?,?,?,?,?,?)`,Object.values(KEYS));const values=Object.fromEntries(rows.map(row=>[row.setting_key,row.setting_value]));const theme=THEMES.includes(values[KEYS.theme])?values[KEYS.theme]:DEFAULTS.theme;return{companyName:text(values[KEYS.companyName]??DEFAULTS.companyName,160)||DEFAULTS.companyName,logo:validLogo(text(values[KEYS.logo],2048))?text(values[KEYS.logo],2048):DEFAULTS.logo,email:text(values[KEYS.email]??values[KEYS.legacyEmail]??DEFAULTS.email,254),phone:text(values[KEYS.phone],30),welcomeMessage:text(values[KEYS.welcomeMessage]??DEFAULTS.welcomeMessage,2000),theme,workingHours:text(values[KEYS.workingHours],120)};}
 static async save(settings,updatedBy){const clean=normalize(settings);if(!Number.isInteger(Number(updatedBy))||Number(updatedBy)<1)throw new TypeError('A valid administrator is required to update general settings.');const connection=await this.pool.getConnection();try{await connection.beginTransaction();for(const[field,value]of Object.entries(clean)){await connection.execute(`INSERT INTO settings(setting_key,setting_value,updated_by) VALUES(?,?,?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value),updated_by=VALUES(updated_by),updated_at=CURRENT_TIMESTAMP`,[KEYS[field],value,Number(updatedBy)]);}await connection.commit();return clean;}catch(error){await connection.rollback().catch(()=>{});throw error;}finally{connection.release();}}
}

module.exports={GeneralSetting,GENERAL_SETTING_DEFAULTS:DEFAULTS,GENERAL_THEMES:THEMES,normalizeGeneralSettings:normalize};
