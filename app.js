const express = require('express');
const dotenv = require('dotenv');
const path = require('path');
const helmet=require('helmet');const cookieParser=require('cookie-parser');const expressLayouts=require('express-ejs-layouts');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const {router:adminRouter}=require('./routes/admin');

app.disable('x-powered-by');app.set('view engine','ejs');app.set('views',path.join(__dirname,'views'));app.set('layout','layouts/main');
app.use(helmet({contentSecurityPolicy:{directives:{scriptSrc:["'self'",'https://cdn.jsdelivr.net'],styleSrc:["'self'",'https://cdn.jsdelivr.net'],imgSrc:["'self'",'data:']}}}));app.use(cookieParser());app.use(expressLayouts);
app.use(express.json({limit:'1mb'}));
app.use(express.urlencoded({ extended: false,limit:'64kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.json({
    name: 'seco-ai-platform',
    status: 'running',
    message: 'Starter architecture is ready.'
  });
});

app.get('/health', (req, res) => {
  res.json({ status: 'OK' });
});

app.use('/admin',adminRouter);
app.use((req,res)=>res.status(404).json({success:false,message:'Route not found.'}));
app.use((error,req,res,next)=>{const status=error.statusCode||500;if(status>=500)console.error(error);if(req.path.startsWith('/admin'))return res.status(status).render('errors/error',{title:'Error',layout:false,status,message:status>=500?'An unexpected error occurred.':error.message});res.status(status).json({success:false,message:error.message});});
if(require.main===module)app.listen(PORT,()=>console.log(`Server running on http://localhost:${PORT}`));
module.exports={app};
