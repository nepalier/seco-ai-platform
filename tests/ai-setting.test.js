'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {normalizeAISettings}=require('../models/AISetting');

const valid={defaultProvider:'openai',temperature:0.3,maxTokens:2048,timeout:30000,fallbackOrder:['openai','gemini','claude']};

test('normalizes a complete valid AI configuration',()=>{
 assert.deepEqual(normalizeAISettings({...valid,temperature:'0.7',maxTokens:'4096',timeout:'45000'}),{...valid,temperature:0.7,maxTokens:4096,timeout:45000});
});

test('rejects unknown or repeated providers',()=>{
 assert.throws(()=>normalizeAISettings({...valid,defaultProvider:'other'}),/Invalid default/);
 assert.throws(()=>normalizeAISettings({...valid,fallbackOrder:['openai','openai','claude']}),/each provider exactly once/);
});

test('rejects out-of-range and fractional numeric settings',()=>{
 assert.throws(()=>normalizeAISettings({...valid,temperature:2.1}),/temperature/);
 assert.throws(()=>normalizeAISettings({...valid,maxTokens:10.5}),/maximum tokens/);
 assert.throws(()=>normalizeAISettings({...valid,timeout:999}),/timeout/);
});
