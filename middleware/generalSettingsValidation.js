/** Validation rules for general platform settings. */
'use strict';
const {body}=require('express-validator');

const generalSettingsValidation=[
 body('companyName').trim().isLength({min:2,max:160}).withMessage('Company name must contain between 2 and 160 characters.'),
 body('logo').trim().isLength({max:2048}).withMessage('Logo must not exceed 2,048 characters.').custom(value=>{if(!value||/^\/(?![\\/])/.test(value))return true;try{return ['http:','https:'].includes(new URL(value).protocol);}catch{return false;}}).withMessage('Logo must be an HTTP(S) URL or a root-relative asset path.'),
 body('email').trim().isEmail().withMessage('Enter a valid email address.').normalizeEmail({gmail_remove_dots:false}),
 body('phone').trim().isLength({max:30}).withMessage('Phone must not exceed 30 characters.').custom(value=>!value||/^[0-9+().\-\s]{7,30}$/.test(value)).withMessage('Enter a valid phone number.'),
 body('welcomeMessage').trim().isLength({max:2000}).withMessage('Welcome message must not exceed 2,000 characters.'),
 body('theme').isIn(['light','dark','system']).withMessage('Select a valid theme.'),
 body('workingHours').trim().isLength({max:120}).withMessage('Working hours must not exceed 120 characters.'),
];

module.exports={generalSettingsValidation};
