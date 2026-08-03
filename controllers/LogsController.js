/** Administrator log viewer controller. */
'use strict';
const {LogViewer,LOG_CATEGORIES}=require('../services/LogViewer');

function query(req){const category=String(req.query.category||'application').toLowerCase(),search=String(req.query.q||'').trim();if(!Object.hasOwn(LOG_CATEGORIES,category)){const error=new Error('Invalid log category.');error.statusCode=400;throw error;}if(search.length>120){const error=new Error('Log search must not exceed 120 characters.');error.statusCode=400;throw error;}return{category,search};}
async function index(req,res,next){try{const filters=query(req),page=Math.max(Number.parseInt(req.query.page,10)||1,1),data=await LogViewer.list({...filters,page,limit:50});res.set('Cache-Control','private, no-store');return res.status(200).render('logs',{title:'Logs',active:'logs',categories:LOG_CATEGORIES,filters,entries:data.entries,pagination:{page:data.page,pages:data.pages,total:data.total},source:data.source,breadcrumbs:[{label:'Dashboard',href:'/admin'},{label:'Logs'}]});}catch(error){next(error);}}
async function download(req,res,next){try{const filters=query(req),result=await LogViewer.download(filters),date=new Date().toISOString().slice(0,10),suffix=filters.search?'-search':'';res.set({'Content-Type':'application/x-ndjson; charset=utf-8','Content-Disposition':`attachment; filename="seco-${filters.category}-logs${suffix}-${date}.ndjson"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Log-Export-Truncated':result.truncated?'true':'false'});return res.status(200).send(result.content);}catch(error){next(error);}}

module.exports={index,download};
