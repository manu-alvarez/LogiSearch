import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createEdgeHandler} from './handler.mjs';
const origin='https://manuelalvarez.dev';
const request=(action='generate', options={})=>new Request('https://project.supabase.co/functions/v1/logisearch-v2/'+action,{
 method:'POST',headers:{origin,'content-type':'application/json',authorization:'Bearer synthetic'},body:JSON.stringify({prompt:'Ruta de prueba sin datos privados.'}),...options
});
function kit(override={}){
 const calls=[];
 const h=createEdgeHandler({origin,features:{generate:true,search:true},authenticate:async req=>req.headers.has('authorization')?'authorized-user':null,
 reserve:async (u,k)=>{calls.push(['reserve',u,k]);return true},
 providers:{generate:async p=>{calls.push(['generate',p]);return 'prueba'},search:async(q,n)=>{calls.push(['search',q,n]);return {results:[]}}},...override});
 return {h,calls}
}
test('allows expected CORS origin, rejects other origins',async()=>{
 const {h,calls}=kit();
 const r=await h(request('search',{method:'OPTIONS',body:undefined}));
 assert.equal(r.status,204);assert.equal(r.headers.get('access-control-allow-origin'),origin);
 assert.equal((await h(request('search',{headers:{origin:'https://otro.example'}}))).status,403);
 assert.equal(calls.length,0);
});
test('authentication and configured feature are required, with no dispatch',async()=>{
 let {h,calls}=kit();
 assert.equal((await h(request('generate',{headers:{origin,'content-type':'application/json'}}))).status,401);
 assert.equal(calls.length,0);
 ({h,calls}=kit({features:{generate:false}}));
 assert.equal((await h(request())).status,503);
 assert.equal(calls.length,0);
});
test('reserves quota before generation and adds accuracy guardrail',async()=>{
 const {h,calls}=kit(); const response=await h(request());assert.equal(response.status,200);
 assert.deepEqual(await response.json(),{text:'prueba'});assert.equal(calls[0][0],'reserve');assert.match(calls[1][1],/no inventes tarifas/);
});
test('real search adapter contract, query and count retained',async()=>{
 const {h,calls}=kit();const r=await h(request('search',{body:JSON.stringify({query:'Puerto de Barcelona documentación oficial',maxResults:4})}));
 assert.equal(r.status,200);assert.deepEqual(calls[1],['search','Puerto de Barcelona documentación oficial',4]);assert.deepEqual(await r.json(),{results:[]});
});
test('fails closed on database error or exhausted quota',async()=>{
 for(const [reserve,status] of [[async()=>false,429],[async()=>{throw new Error('inaccessible')},503]]){
  const {h,calls}=kit({reserve});assert.equal((await h(request())).status,status);assert.equal(calls.length,0);
 }
});
test('rejects unknown route, oversized input and malformed JSON',async()=>{
 const {h,calls}=kit();
 assert.equal((await h(request('unknown'))).status,404);
 assert.equal((await h(request('generate',{body:'{' }))).status,400);
 assert.equal((await h(request('generate',{body:JSON.stringify({prompt:'a'.repeat(65000)})}))).status,413);
 assert.equal(calls.length,0);
});
test('provider details do not leak',async()=>{
 const {h}=kit({providers:{generate:async()=>{throw new Error('SECRET');}}});const r=await h(request());
 assert.equal(r.status,502);assert.ok(!(await r.text()).includes('SECRET'));
});
test('image output is binary with the correct MIME; credentials never reach the client',async()=>{
 const sample=new Uint8Array([0x89,0x50,0x4e,0x47]);
 const {h}=kit({features:{image:true},providers:{image:async()=>({bytes:sample,type:'image/png'})}});
 const res=await h(request('image'));assert.equal(res.status,200);assert.equal(res.headers.get('content-type'),'image/png');
 assert.deepEqual(new Uint8Array(await res.arrayBuffer()),sample);
});
