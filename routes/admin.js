'use strict';
const express=require('express');
const auth=require('../controllers/AdminAuthController');
const dashboard=require('../controllers/DashboardController');
 const users=require('../controllers/AdminUserController');
const conversations=require('../controllers/ConversationController');
 const knowledge=require('../controllers/AdminKnowledgeController');
const analytics=require('../controllers/AnalyticsController');
const settings=require('../controllers/SettingsController');
const aiSettings=require('../controllers/AISettingsController');
const logs=require('../controllers/LogsController');
const {requireAdmin,allowRoles}=require('../middleware/adminAuth');
const {csrfToken,csrfProtect}=require('../middleware/csrf');
const {createUserValidation,updateUserValidation,userIdValidation}=require('../middleware/userValidation');
const {conversationIdValidation}=require('../middleware/conversationValidation');
const {knowledgeIdValidation,knowledgeEditValidation}=require('../middleware/knowledgeValidation');
const {knowledgeUpload,cleanupKnowledgeUpload}=require('../middleware/knowledgeUpload');
const {aiSettingsValidation}=require('../middleware/aiSettingsValidation');
const {generalSettingsValidation}=require('../middleware/generalSettingsValidation');

const router=express.Router();
const administrators=allowRoles('administrator');
const management=allowRoles('administrator','manager');
const dashboardRoles=allowRoles('administrator','manager','support');

router.use(csrfToken);
router.get('/login',auth.loginPage);
router.post('/login',csrfProtect,auth.login);

// Every route below requires a valid JWT and an active, explicitly allowed role.
router.use(requireAdmin);
// Multipart bodies must be parsed before their form CSRF token can be checked.
router.post('/documents',management,knowledgeUpload,csrfProtect,knowledge.upload,cleanupKnowledgeUpload);
router.use(csrfProtect);

router.get('/',dashboardRoles,dashboard.index);
router.post('/logout',dashboardRoles,auth.logout);
router.get('/profile',dashboardRoles,(req,res)=>res.render('profile',{title:'Profile',active:'profile'}));

router.get('/users',administrators,users.list);
router.get('/users/create',administrators,users.createPage);
router.post('/users',administrators,createUserValidation,users.create);
router.get('/users/:id/edit',administrators,userIdValidation,users.editPage);
router.post('/users/:id',administrators,updateUserValidation,users.update);
router.post('/users/:id/delete',administrators,userIdValidation,users.remove);

router.get('/conversations',dashboardRoles,conversations.list);
router.get('/conversations/:id/export',dashboardRoles,conversationIdValidation,conversations.exportConversation);
router.get('/conversations/:id',dashboardRoles,conversationIdValidation,conversations.view);
router.post('/conversations/:id/close',dashboardRoles,conversationIdValidation,conversations.close);
router.post('/conversations/:id/delete',management,conversationIdValidation,conversations.remove);

router.get('/knowledge',dashboardRoles,knowledge.list);
router.post('/knowledge/reindex',management,knowledge.reindex);
router.get('/knowledge/:id/preview',dashboardRoles,knowledgeIdValidation,knowledge.preview);
router.get('/knowledge/:id/edit',management,knowledgeIdValidation,knowledge.editPage);
router.post('/knowledge/:id',management,knowledgeEditValidation,knowledge.update);
router.post('/knowledge/:id/delete',management,knowledgeIdValidation,knowledge.remove);
router.get('/documents',management,knowledge.uploadPage);

router.get('/analytics',management,analytics.dashboard);
router.get('/settings',administrators,settings.general);
router.post('/settings',administrators,generalSettingsValidation,settings.saveGeneral);
router.get('/settings/ai',administrators,aiSettings.page);
router.post('/settings/ai',administrators,aiSettingsValidation,aiSettings.save);
 router.get('/logs',administrators,logs.index);
 router.get('/logs/download',administrators,logs.download);

 // Keep dashboard failures inside the HTML interface instead of returning the API JSON envelope.
 router.use((error,req,res,next)=>{const status=Number(error.statusCode)||500;if(res.headersSent)return next(error);return res.status(status).render('errors/error',{title:'Error',layout:false,status,message:status>=500?'An unexpected error occurred.':error.message});});
 
 module.exports={router};
