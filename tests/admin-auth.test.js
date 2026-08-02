'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {allowRoles,isAdminRole,ADMIN_ROLES}=require('../middleware/adminAuth');

test('only administrator, manager, and support are admin roles',()=>{assert.deepEqual(ADMIN_ROLES,['administrator','manager','support']);for(const role of ADMIN_ROLES)assert.equal(isAdminRole(role),true);assert.equal(isAdminRole('customer'),false);assert.equal(isAdminRole('owner'),false);assert.equal(isAdminRole(''),false);});
test('role middleware permits an allowed dashboard role',()=>{let called=false;allowRoles('administrator','manager','support')({user:{role:{slug:'support'}}},{},()=>{called=true;});assert.equal(called,true);});
test('role middleware returns 403 for a customer',()=>{const response={headers:{},set(name,value){this.headers[name]=value;return this;},status(value){this.statusCode=value;return this;},render(view,data){this.view=view;this.data=data;return this;}};let called=false;allowRoles('administrator','manager','support')({user:{role:{slug:'customer'}}},response,()=>{called=true;});assert.equal(called,false);assert.equal(response.statusCode,403);assert.equal(response.view,'errors/403');});
