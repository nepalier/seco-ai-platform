/** Production HTTP security middleware. */
'use strict';
const helmet=require('helmet');
const compression=require('compression');
const {rateLimit}=require('express-rate-limit');

function configureSecurity(app){
  app.disable('x-powered-by');
  app.set('trust proxy',1);
  app.set('json escape',true);

  app.use(helmet({
    contentSecurityPolicy:{
      directives:{
        defaultSrc:["'self'"],
        baseUri:["'self'"],
        formAction:["'self'"],
        frameAncestors:["'none'"],
        objectSrc:["'none'"],
        scriptSrc:["'self'"],
        styleSrc:["'self'"],
        imgSrc:["'self'",'data:','https:'],
        connectSrc:["'self'"],
        upgradeInsecureRequests:[],
      },
    },
    crossOriginEmbedderPolicy:false,
    crossOriginResourcePolicy:{policy:'same-site'},
    referrerPolicy:{policy:'no-referrer'},
    strictTransportSecurity:{maxAge:31536000,includeSubDomains:true,preload:true},
  }));

  app.use(compression({threshold:1024}));
  app.use(rateLimit({
    windowMs:15*60*1000,
    limit:100,
    standardHeaders:'draft-7',
    legacyHeaders:false,
    skip:req=>req.path==='/health',
    handler:(req,res)=>res.status(429).json({success:false,message:'Too many requests. Please try again later.'}),
  }));
}

module.exports={configureSecurity};
