import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSessions} from './sessions.mjs';
const origin='https://manuelalvarez.dev',secret='synthetic-key-for-tests', signingKey='synthetic-key-for-tests-12345678901234567';
const request=(site=origin, body='test-pass')=>new Request('https://worker.example/session',{method:'POST',headers:{origin:site,'content-type':'application/json'},body:JSON.stringify({response:body})});
function setup(validation){
 let n=1766632000000;
 const session=createSessions({origin,secret,signingKey,now:()=>n,fetchImpl:async()=>Response.json(validation)});
 return {session,advance:()=>{n+=13*60000}};
}
const validation={success:true,hostname:'manuelalvarez.dev',action:'logisearch_session'};
test('accepted token is signed, bound to the exact origin, and expires',async()=>{
 const {session,advance}=setup(validation);
 const r=await session.issue(request());assert.equal(r.status,200);const data=await r.json();
 const auth=(token,origin)=>new Request('https://worker.example/generate',{headers:{authorization:'Bearer '+token,origin}});
 assert.match(await session.authenticate(auth(data.token,origin)),/^visitor:/);
 assert.equal(await session.authenticate(auth(data.token,'https://other.example')),null);
 assert.equal(await session.authenticate(auth(data.token.replace(/.$/,x=>x==='A'?'B':'A'),origin)),null);
 advance();assert.equal(await session.authenticate(auth(data.token,origin)),null);
});
test('rejects invalid provider checks, wrong hostname, wrong action and foreign origin',async()=>{
 for(const bad of [{...validation,success:false},{...validation,hostname:'other.example'},{...validation,action:'other'}])assert.equal((await setup(bad).session.issue(request())).status,403);
 assert.equal((await setup(validation).session.issue(request('https://other.example'))).status,403);
 assert.equal((await setup(validation).session.issue(request(origin,'x'.repeat(4100)))).status,400);
});
