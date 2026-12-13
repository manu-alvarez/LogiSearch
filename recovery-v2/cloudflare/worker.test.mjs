import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import {createWorker} from './worker.mjs';

const schema=await readFile(new URL('./quota.sql',import.meta.url),'utf8');
const owner='synthetic-key-for-unit-tests-only-12345';
function setup(config={}){
 const db=new DatabaseSync(':memory:');db.exec(schema);
 const calls=[];
 const bindings={
  AI:{run:async (model,payload)=>{calls.push({model,payload}); return model.includes('flux')?{image:'iVBORw0KGgo='}:{response:'respuesta sintética'}}},
  LOGISEARCH_PILOT_TOKEN:owner,
  QUOTAS:{prepare(sql){return {bind(...params){return {async first(){return db.prepare(sql).get(...params)}}}}}},
  ...config
 };
 return {handle:createWorker(bindings),calls,db}
}
function req(action,payload,token=owner){
 return new Request('https://worker.example/'+action,{method:'POST',headers:{origin:'https://manuelalvarez.dev','content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify(payload)})
}
test('without bindings or pilot secret the worker refuses service',async()=>{
 assert.equal(createWorker({})().status,503);
});
test('wrong bearer never triggers generation',async()=>{
 const {handle,calls}=setup();
 assert.equal((await handle(req('generate',{prompt:'Ruta de prueba'},'invalid-token'))).status,401);
 assert.equal(calls.length,0);
});
test('uses the text binding, independently of Supabase',async()=>{
 const {handle,calls}=setup();const response=await handle(req('generate',{prompt:'Ruta de prueba'}));
 assert.equal(response.status,200);assert.equal(calls.length,1);assert.match(calls[0].model,/llama/);
});
test('returns PNG and stops after four commands using the same D1 quota across requests',async()=>{
 const {handle,calls}=setup();
 for(let i=0;i<4;i++){const r=await handle(req('image',{prompt:'Barco ficticio'}));assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/png');}
 assert.equal((await handle(req('image',{prompt:'Barco ficticio'}))).status,429);
 assert.equal(calls.length,4);
});
test('does not simulate Tavily results if a search credential is missing',async()=>{
 const {handle}=setup();
 assert.equal((await handle(req('search',{query:'Puerto de Barcelona'}))).status,503);
});
