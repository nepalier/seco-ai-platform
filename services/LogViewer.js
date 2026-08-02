/** Bounded, read-only access to allowlisted Winston JSON logs. */
'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');

const CATEGORIES=Object.freeze({application:'Application Logs',ai:'AI Logs',database:'Database Logs',authentication:'Authentication Logs'});
const LOG_FILE=path.resolve(__dirname,'..','logs','combined.log');
const FALLBACK_FILE=path.resolve(__dirname,'..','logs','app.log');
const MAX_READ_BYTES=5*1024*1024;

function matchesCategory(raw,category){const text=raw.toLowerCase();if(category==='application')return true;if(category==='ai')return /(?:\bai_|\bai\b|\bopenai\b|\bgemini\b|\bclaude\b|\bprovider\b|\btokens?\b)/.test(text);if(category==='database')return /(?:\bdatabase\b|\bmysql_|\bmysql\b|\bmariadb\b|\bsql\b|\bquery\b|\bdb_)/.test(text);if(category==='authentication')return /\b(auth|authentication|login|logout|jwt|token|unauthorized|forbidden|password|credential)\b/.test(text);return false;}
function parseLine(raw,index=0){let value;try{value=JSON.parse(raw);}catch{value={level:'info',message:raw};}const message=typeof value.message==='string'?value.message:JSON.stringify(value.message??'');const details={...value};delete details.timestamp;delete details.level;delete details.message;return{id:index,timestamp:String(value.timestamp||''),level:String(value.level||'info').toLowerCase(),message,details:Object.keys(details).length?JSON.stringify(details):'',raw};}
async function sourceFile(){try{await fs.access(LOG_FILE);return LOG_FILE;}catch{try{await fs.access(FALLBACK_FILE);return FALLBACK_FILE;}catch{return null;}}}
async function readTail(){const file=await sourceFile();if(!file)return{file:null,lines:[],size:0,truncated:false,modified:null};const stat=await fs.stat(file);const length=Math.min(stat.size,MAX_READ_BYTES),start=Math.max(0,stat.size-length);const handle=await fs.open(file,'r');try{const buffer=Buffer.alloc(length);await handle.read(buffer,0,length,start);let content=buffer.toString('utf8');if(start>0){const newline=content.indexOf('\n');content=newline===-1?'':content.slice(newline+1);}return{file,lines:content.split(/\r?\n/).filter(Boolean),size:stat.size,truncated:start>0,modified:stat.mtime};}finally{await handle.close();}}
function select(lines,{category='application',search=''}){const query=search.trim().toLowerCase();return lines.filter(line=>matchesCategory(line,category)&&(!query||line.toLowerCase().includes(query)));
}
async function list({category='application',search='',page=1,limit=50}={}){const source=await readTail(),matches=select(source.lines,{category,search}).reverse(),total=matches.length,pages=Math.max(Math.ceil(total/limit),1),safePage=Math.min(page,pages),start=(safePage-1)*limit;return{entries:matches.slice(start,start+limit).map(parseLine),total,page:safePage,pages,limit,source:{size:source.size,truncated:source.truncated,modified:source.modified}};}
async function download({category='application',search=''}={}){const source=await readTail(),lines=select(source.lines,{category,search});return{content:lines.length?`${lines.join('\n')}\n`:'',truncated:source.truncated};}

module.exports={LogViewer:{list,download},LOG_CATEGORIES:CATEGORIES,matchesLogCategory:matchesCategory,parseLogLine:parseLine};
