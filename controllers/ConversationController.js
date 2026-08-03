/** Complete administration conversation manager. @module controllers/ConversationController */
'use strict';
const {validationResult}=require('express-validator');
const {Conversation}=require('../models/Conversation');
const DEFAULT_LIMIT=25,MAX_LIMIT=100;

function httpError(statusCode,message,code){const error=new Error(message);error.statusCode=statusCode;error.code=code;return error;}
function validDate(value){if(!value)return true;if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const date=new Date(`${value}T00:00:00Z`);return !Number.isNaN(date.getTime())&&date.toISOString().startsWith(value);}
function validateId(req){const errors=validationResult(req);if(!errors.isEmpty())throw httpError(400,errors.array({onlyFirstError:true})[0].msg,'INVALID_CONVERSATION_ID');return req.params.id;}
function messageNotice(value){return({closed:'Conversation closed successfully.',deleted:'Conversation deleted successfully.'})[value]||null;}
function csvCell(value){let text=String(value??'');if(/^[=+\-@]/.test(text))text=`'${text}`;return `"${text.replaceAll('"','""')}"`;}

/** List conversations using bounded search, status, provider, and date filters. */
async function list(req,res,next){try{const page=Math.max(parseInt(req.query.page,10)||1,1);const limit=Math.min(Math.max(parseInt(req.query.limit,10)||DEFAULT_LIMIT,1),MAX_LIMIT);const filters={search:String(req.query.q||'').trim().slice(0,120),status:String(req.query.status||'').trim().toLowerCase(),provider:String(req.query.provider||'').trim().toLowerCase().slice(0,30),dateFrom:String(req.query.dateFrom||''),dateTo:String(req.query.dateTo||'')};if(filters.status&&!['active','closed'].includes(filters.status))throw httpError(400,'Invalid conversation status.','INVALID_STATUS');if(filters.provider&&!/^[a-z0-9_-]+$/.test(filters.provider))throw httpError(400,'Invalid provider filter.','INVALID_PROVIDER');if(!validDate(filters.dateFrom)||!validDate(filters.dateTo))throw httpError(400,'Dates must use YYYY-MM-DD format.','INVALID_DATE');if(filters.dateFrom&&filters.dateTo&&filters.dateFrom>filters.dateTo)throw httpError(400,'Start date cannot be after end date.','INVALID_DATE_RANGE');const[{conversations,total},providers]=await Promise.all([Conversation.paginate({page,limit,...filters}),Conversation.providers()]);const pages=Math.max(Math.ceil(total/limit),1);if(page>pages&&total)return res.redirect(`/admin/conversations?page=${pages}`);res.status(200).render('chat/conversations',{title:'Conversations',active:'conversations',conversations,providers,filters,pagination:{page,limit,total,pages},notice:messageNotice(req.query.notice),breadcrumbs:[{label:'Dashboard',href:'/admin'},{label:'Conversations'}]});}catch(error){next(error);}}

/** Open a conversation with transcript and provider usage. */
async function view(req,res,next){try{const id=validateId(req);const[conversation,messages,usage]=await Promise.all([Conversation.findById(id),Conversation.messages(id),Conversation.usage(id)]);if(!conversation)throw httpError(404,'Conversation was not found.','CONVERSATION_NOT_FOUND');res.status(200).render('chat/conversation',{title:'Conversation',active:'conversations',conversation,messages,usage,notice:messageNotice(req.query.notice),breadcrumbs:[{label:'Dashboard',href:'/admin'},{label:'Conversations',href:'/admin/conversations'},{label:id}]});}catch(error){next(error);}}

/** Close an open conversation. */
async function close(req,res,next){try{const id=validateId(req);const conversation=await Conversation.findById(id);if(!conversation)throw httpError(404,'Conversation was not found.','CONVERSATION_NOT_FOUND');if(conversation.status!=='closed')await Conversation.close(id);res.redirect(303,`/admin/conversations/${id}?notice=closed`);}catch(error){next(error);}}

/** Permanently delete conversation content and detach retained AI telemetry. */
async function remove(req,res,next){try{const id=validateId(req);if(!await Conversation.delete(id))throw httpError(404,'Conversation was not found.','CONVERSATION_NOT_FOUND');res.redirect(303,'/admin/conversations?notice=deleted');}catch(error){next(error);}}

/** Export conversation metadata, usage, and transcript as safe UTF-8 CSV. */
async function exportConversation(req,res,next){try{const id=validateId(req);const[conversation,messages,usage]=await Promise.all([Conversation.findById(id),Conversation.messages(id),Conversation.usage(id)]);if(!conversation)throw httpError(404,'Conversation was not found.','CONVERSATION_NOT_FOUND');const rows=[['Conversation ID',conversation.id],['Status',conversation.status],['Visitor ID',conversation.visitor_uuid],['Browser',conversation.browser],['Platform',conversation.platform],['IP',conversation.ip],['Started',conversation.started_at],['Closed',conversation.closed_at],[],['Provider','Requests','Tokens','Cost','Average Latency (ms)'],...usage.map(item=>[item.provider,item.requests,item.tokens,item.cost,item.average_latency]),[],['Timestamp','Sender','Message'],...messages.map(message=>[message.created_at,message.sender,message.message])];const csv=`\uFEFF${rows.map(row=>row.map(csvCell).join(',')).join('\r\n')}`;res.set({'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="conversation-${id}.csv"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});res.status(200).send(csv);}catch(error){next(error);}}

module.exports={list,view,close,remove,exportConversation};
