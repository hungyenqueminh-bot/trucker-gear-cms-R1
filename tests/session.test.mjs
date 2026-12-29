import test from 'node:test';
import assert from 'node:assert/strict';
import {sessionHandler,withSession,sessionLifetime} from '../netlify/lib/session.mjs';
import {authorize} from '../netlify/lib/core.mjs';

test('login, tab reload, pre-import renewal, expiry, upload authorization and logout',async()=>{
 const entries=new Map();
 let serial=0;
 const store={
  async setJSON(k,data,options){const previous=entries.get(k);if(options.onlyIfMatch&&options.onlyIfMatch!==previous?.etag)return {modified:false};entries.set(k,{etag:String(++serial),data});return {modified:true}},
  async getWithMetadata(k){return entries.get(k)},async delete(k){entries.delete(k)}
 };
 const base='https://example.netlify.app';
 const password='SessionTestOnly';
 const request=(method,extra={},body)=>new Request(base+'/api/admin-session',{method,headers:{'x-truckergear-admin':'1',...extra},body});
 const start=Date.now(),life=1000*sessionLifetime;
 assert.equal(sessionLifetime,3600);
 assert.equal((await sessionHandler(request('POST',{Authorization:'Bearer invalid'}),store,password,start)).status,401);
 const login=await sessionHandler(request('POST',{Authorization:'Bearer '+password}),store,password,start);
 const cookie=login.headers.get('set-cookie');
 assert.match(cookie,/HttpOnly/);assert.match(cookie,/Secure/);
 const auth={Cookie:cookie.split(';')[0]};
 assert.equal((await sessionHandler(request('GET',auth),store,password,start+100)).status,200);
 assert.equal((await sessionHandler(request('POST',{...auth,Origin:'https://elsewhere.example'}),store,password,start)).status,403);
 const renewed=await sessionHandler(request('POST',auth),store,password,start+life-500);
 assert.equal((await renewed.json()).expiresAt,start+2*life-500);
 assert.equal((await sessionHandler(request('GET',auth),store,password,start+life+1)).status,200);
 assert.equal((await sessionHandler(request('GET',auth),store,password,start+2*life)).status,401);
 assert.equal((await sessionHandler(request('GET',auth),store,'ChangedPassword',start)).status,401);
 const upload=await withSession(async(req,_,pw)=>authorize(req,pw)||new Response(await req.text()),request('POST',auth,'test-body'),store,password);
 assert.equal(await upload.text(),'test-body');
 assert.equal((await sessionHandler(request('DELETE',auth),store,password,start)).status,200);
 assert.equal((await sessionHandler(request('GET',auth),store,password,start)).status,401);
});
