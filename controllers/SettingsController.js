/** General settings administration controller. */
'use strict';
const {validationResult}=require('express-validator');
const {GeneralSetting,GENERAL_THEMES}=require('../models/GeneralSetting');

function render(res,{settings,errors=[],notice=null,status=200}){res.set('Cache-Control','private, no-store');return res.status(status).render('settings/general',{title:'General Settings',active:'settings',settings,themes:GENERAL_THEMES,errors,notice,breadcrumbs:[{label:'Dashboard',href:'/admin'},{label:'General Settings'}]});}
async function general(req,res,next){try{return render(res,{settings:await GeneralSetting.get(),notice:req.query.saved==='1'?'General settings saved successfully.':null});}catch(error){next(error);}}
async function saveGeneral(req,res,next){try{const errors=validationResult(req).array({onlyFirstError:true}).map(item=>item.msg);const settings={companyName:req.body.companyName,logo:req.body.logo,email:req.body.email,phone:req.body.phone,welcomeMessage:req.body.welcomeMessage,theme:req.body.theme,workingHours:req.body.workingHours};if(errors.length)return render(res,{settings,errors,status:422});await GeneralSetting.save(settings,req.user.id);return res.redirect(303,'/admin/settings?saved=1');}catch(error){next(error);}}

module.exports={general,saveGeneral};
