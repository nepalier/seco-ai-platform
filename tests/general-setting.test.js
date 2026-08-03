'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {normalizeGeneralSettings}=require('../models/GeneralSetting');

const valid={companyName:'SECO',logo:'/images/logo.svg',email:'ADMIN@EXAMPLE.COM',phone:'+977 1 555 0123',welcomeMessage:'Welcome',theme:'light',workingHours:'Sunday–Friday, 9–5'};

test('normalizes a complete general configuration',()=>{assert.deepEqual(normalizeGeneralSettings(valid),{...valid,email:'admin@example.com'});});
test('accepts HTTPS logos and optional blank fields',()=>{const result=normalizeGeneralSettings({...valid,logo:'https://cdn.example.com/logo.png',phone:'',workingHours:''});assert.equal(result.logo,'https://cdn.example.com/logo.png');});
test('rejects unsafe logos, invalid email, phone, and theme',()=>{assert.throws(()=>normalizeGeneralSettings({...valid,logo:'javascript:alert(1)'}),/Logo/);assert.throws(()=>normalizeGeneralSettings({...valid,logo:'//attacker.example/logo.svg'}),/Logo/);assert.throws(()=>normalizeGeneralSettings({...valid,email:'invalid'}),/email/);assert.throws(()=>normalizeGeneralSettings({...valid,phone:'call-me'}),/phone/);assert.throws(()=>normalizeGeneralSettings({...valid,theme:'neon'}),/theme/);});
test('rejects oversized values instead of silently truncating them',()=>{assert.throws(()=>normalizeGeneralSettings({...valid,companyName:'x'.repeat(161)}),/Company name/);assert.throws(()=>normalizeGeneralSettings({...valid,welcomeMessage:'x'.repeat(2001)}),/Welcome message/);});
