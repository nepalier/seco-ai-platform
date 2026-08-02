'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {matchesLogCategory,parseLogLine}=require('../services/LogViewer');

test('classifies AI, database, and authentication events',()=>{assert.equal(matchesLogCategory('{"event":"ai_gateway_request_succeeded"}','ai'),true);assert.equal(matchesLogCategory('{"event":"mysql_connection_acquired"}','database'),true);assert.equal(matchesLogCategory('{"message":"Authentication failed: invalid JWT token"}','authentication'),true);assert.equal(matchesLogCategory('{"message":"server started"}','ai'),false);});
test('application category includes every log entry',()=>{assert.equal(matchesLogCategory('arbitrary unstructured entry','application'),true);});
test('parses structured and legacy plain-text entries safely',()=>{const json=parseLogLine('{"timestamp":"2026-01-01","level":"error","message":{"event":"failed"},"ip":"127.0.0.1"}');assert.equal(json.level,'error');assert.match(json.message,/failed/);assert.match(json.details,/127\.0\.0\.1/);const plain=parseLogLine('legacy line');assert.equal(plain.message,'legacy line');});
