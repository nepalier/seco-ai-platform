const express = require('express');
const dotenv = require('dotenv');
const path = require('path');
const { configureSecurity } = require('./config/security');
const { applicationLogger, logStartup } = require('./config/logger');
const { requestLogger } = require('./middleware/requestLogger');
const knowledge=require('./controllers/KnowledgeApiController');
const {knowledgeReindexAuth}=require('./middleware/knowledgeReindexAuth');
const aiHealth=require('./controllers/AIHealthController');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

configureSecurity(app);
app.use(requestLogger);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '64kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname,'public','index.html'));
});
app.get('/admin',(req,res)=>res.redirect(303,'/admin/login'));
app.get('/admin/login',(req,res)=>res.sendFile(path.join(__dirname,'public','admin.html')));

app.get('/health', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ status: 'OK' });
});
app.post('/api/knowledge/reindex',knowledgeReindexAuth,knowledge.reindex);
app.get('/api/knowledge/search',knowledge.search);
app.get('/api/ai/health',aiHealth.health);

app.use((req,res)=>res.status(404).json({success:false,message:'Route not found.'}));
app.use((error,req,res,next)=>{
  const status=Number(error.status||error.statusCode)||500;
  applicationLogger.error('Request failed',{event:'request_failed',requestId:req.id,statusCode:status,method:req.method,path:req.path,error:{name:error.name,message:error.message,stack:error.stack}});
  res.status(status).json({success:false,message:status>=500?'An unexpected error occurred.':error.message});
});

if (require.main === module) {
  app.listen(PORT, () => {
    logStartup(PORT);
  });
}

module.exports = { app };
