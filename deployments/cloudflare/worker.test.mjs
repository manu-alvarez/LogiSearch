import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
const origin='https://manuelalvarez.dev', pilot='test_only_'+'x'.repeat(40);
function env(overrides={}) {
 let calls={ai:0,d1:0,search:0}; let rows=new Map();
 return {calls, rows, e:{LOGISEARCH_LEGACY_PILOT_ENABLED:'true', LOGISEARCH_PILOT_TOKEN:pilot,LOGISEARCH_TAVILY_KEY:'test-placeholder-only',AI:{async run(name,body){calls.ai++;assert.equal(name,'@cf/meta/llama-3.3-70b-instruct-fp8-fast');return {response:'mock only'};}},QUOTAS:{prepare(sql){return {bind(day,a,max){return{async first(){assert.equal(sql.includes('logisearch_datasets_quota'),a==='datasets');calls.d1++;let count=rows.get(a)||0;if(count>=max)return null;rows.set(a,count+1);return{calls:count+1}}}}}}},...overrides}};
}
const request=(path,body={prompt:'test'},headers={})=>new Request('https://worker.invalid/'+path,{method:'POST',headers:{origin,authorization:'Bearer '+pilot,'content-type':'application/json',...headers},body:JSON.stringify(body)});
test('unverified cost gates before quota or providers',async()=>{let {e,calls}=env(); for(let a of ['generate','image','search']){let r=await worker.fetch(request(a,a==='search'?{query:'test'}:undefined),e); assert.equal(r.status,503)}assert.equal(calls.ai+calls.d1,0)});
test('legacy pilot is disabled by default',async()=>{let {e,calls}=env({LOGISEARCH_LEGACY_PILOT_ENABLED:undefined});assert.equal((await worker.fetch(request('generate'),e)).status,401);assert.equal(calls.d1,0)});
test('health does not expose secret presence or pilot state',async()=>{let {e}=env();let r=await worker.fetch(new Request('https://worker.invalid/health'),e);let d=await r.json();assert.deepEqual(d.available,{generate:false,search:false,image:false,datasets:false});assert.equal('pilot' in d,false)});
test('wrong origin does not consume quota',async()=>{let {e,calls}=env({LOGISEARCH_CF_TEXT_FREE_VERIFIED:'true',LOGISEARCH_TEXT_MODEL:'@cf/meta/llama-3.3-70b-instruct-fp8-fast'});assert.equal((await worker.fetch(request('generate',undefined,{origin:'https://evil.invalid'}),e)).status,403);assert.equal(calls.d1,0)});
test('caps 8 generations atomically with fake model only',async()=>{let {e,calls}=env({LOGISEARCH_CF_TEXT_FREE_VERIFIED:'true',LOGISEARCH_TEXT_MODEL:'@cf/meta/llama-3.3-70b-instruct-fp8-fast'});for(let n=0;n<8;n++)assert.equal((await worker.fetch(request('generate'),e)).status,200);assert.equal((await worker.fetch(request('generate'),e)).status,429);assert.equal(calls.ai,8)});
test('UTF8 byte limit holds before quota', async()=>{let {e,calls}=env({LOGISEARCH_CF_TEXT_FREE_VERIFIED:'true',LOGISEARCH_TEXT_MODEL:'@cf/meta/llama-3.3-70b-instruct-fp8-fast'});assert.equal((await worker.fetch(request('generate',{prompt:'🙂'.repeat(3001)}),e)).status,400);assert.equal(calls.d1,0)});
test('Tavily mock only basic search; cap 24/day; 402 maps 429',async()=>{let {e,calls}=env({LOGISEARCH_TAVILY_FREE_VERIFIED:'true'}); const real=globalThis.fetch; globalThis.fetch=async (url,opt)=>{assert.equal(url,'https://api.tavily.com/search');assert.equal(JSON.parse(opt.body).search_depth,'basic');calls.search++;return Response.json({results:[{title:'mock',url:'https://example.invalid/',content:'test'}]},{status:calls.search===1?402:200})};try {assert.equal((await worker.fetch(request('search',{query:'test'}),e)).status,429);for(let n=1;n<24;n++)assert.equal((await worker.fetch(request('search',{query:'test'}),e)).status,200);assert.equal((await worker.fetch(request('search',{query:'test'}),e)).status,429);assert.equal(calls.search,24);}finally{globalThis.fetch=real}});
test('text and image controls independent; old model is never chosen',async()=>{
 let {e,calls}=env({LOGISEARCH_CF_TEXT_FREE_VERIFIED:'true',LOGISEARCH_TEXT_MODEL:'@cf/meta/llama-3.1-8b-instruct-fp8-fast'});
 assert.equal((await worker.fetch(request('generate'),e)).status,503);
 assert.equal((await worker.fetch(request('image'),e)).status,503);
 e.LOGISEARCH_TEXT_MODEL='@cf/meta/llama-3.3-70b-instruct-fp8-fast';
 assert.equal((await worker.fetch(request('generate'),e)).status,200);
 assert.equal((await worker.fetch(request('image'),e)).status,503);
 assert.equal(calls.ai,1);
});
test('successful mocked image only after its separate free flag',async()=>{
 let {e}=env({LOGISEARCH_CF_IMAGE_FREE_VERIFIED:'true',AI:{async run(model,input){assert.equal(model,'@cf/black-forest-labs/flux-1-schnell');assert.equal(input.steps,4);return {image:Buffer.from([137,80,78,71]).toString('base64')}}}});
 assert.equal((await worker.fetch(request('image'),e)).status,200);
 assert.equal((await worker.fetch(request('image'),e)).status,200);
 assert.equal((await worker.fetch(request('image'),e)).status,429);
 assert.equal((await worker.fetch(request('generate'),e)).status,503);
});

test('datasets disabled before quota by default, independent of Tavily', async()=>{let {e,calls}=env(); assert.equal((await worker.fetch(request('datasets',{query:'freight',publicQueryConsent:true}),e)).status,503); assert.equal(calls.d1,0);});
test('datasets requires explicit consent and at most 5 results before quota', async()=>{let {e,calls}=env({LOGISEARCH_PUBLIC_DATA_ENABLED:'true'});assert.equal((await worker.fetch(request('datasets',{query:'freight'}),e)).status,400);assert.equal((await worker.fetch(request('datasets',{query:'freight',publicQueryConsent:true,maxResults:6}),e)).status,400);assert.equal(calls.d1,0);});
test('datasets real contract mock: fixed EU origin, safe canonical URLs, no secrets, independent cap',async()=>{let {e,calls}=env({LOGISEARCH_PUBLIC_DATA_ENABLED:'true'});const old=globalThis.fetch;globalThis.fetch=async (raw,opt)=>{const u=new URL(raw);assert.equal(u.origin,'https://data.europa.eu');assert.equal(u.pathname,'/api/hub/search/search');assert.equal(u.searchParams.get('q'),'freight transport');assert.equal(u.searchParams.get('filters'),'dataset');assert.equal(u.searchParams.get('limit'),'3');assert.equal(opt.method,'GET');assert.equal(opt.headers.authorization,undefined);return Response.json({result:{results:[{id:'safe-id',title:{es:'Transporte'},description:{es:'<b>Dato</b>'},publisher:{name:'Authority'},modified:'2026-01-26'},{id:'https://bad.invalid',title:'bad'},{id:'foo',title:{ga:'Irish'}}]}})};try{for(let n=0;n<12;n++){const r=await worker.fetch(request('datasets',{query:'freight transport',publicQueryConsent:true,maxResults:3}),e);assert.equal(r.status,200);const d=await r.json();assert.equal(d.scope,'catalogo-datasets');assert.equal(d.results.length,2);assert.equal(d.results[0].url,'https://data.europa.eu/data/datasets/safe-id?locale=es');assert.equal(d.results[0].content,'Dato');assert.equal(d.results[1].title,'Irish');}assert.equal((await worker.fetch(request('datasets',{query:'freight transport',publicQueryConsent:true,maxResults:3}),e)).status,429);assert.equal(calls.ai,0);}finally{globalThis.fetch=old}});
test('datasets failure returns honest status without fallback',async()=>{const {e}=env({LOGISEARCH_PUBLIC_DATA_ENABLED:'true'});const old=globalThis.fetch;globalThis.fetch=async()=>Response.json({}, {status:500});try{assert.equal((await worker.fetch(request('datasets',{query:'freight',publicQueryConsent:true}),e)).status,502)}finally{globalThis.fetch=old}});

test('CORS allows exactly the two public origins; no quota for preflight',async()=>{
 const {e,calls}=env();
 for(const allowed of ['https://manuelalvarez.dev','https://msbross.me']){
  const r=await worker.fetch(new Request('https://worker.invalid/generate',{method:'OPTIONS',headers:{origin:allowed}}),e);
  assert.equal(r.status,204);assert.equal(r.headers.get('access-control-allow-origin'),allowed);assert.equal(r.headers.get('vary'),'Origin');
 }
 for(const denied of ['https://evil.invalid','https://msbross.me.evil.invalid','http://msbross.me','null']){
  const r=await worker.fetch(new Request('https://worker.invalid/generate',{method:'OPTIONS',headers:{origin:denied}}),e);
  assert.equal(r.status,403);assert.equal(r.headers.get('access-control-allow-origin'),null);
 }
 assert.equal(calls.d1+calls.ai+calls.search,0);
});
test('Turnstile hostname must match request origin and v2 tokens cannot cross origins',async()=>{
 const {e,calls}=env({LOGISEARCH_LEGACY_PILOT_ENABLED:undefined,LOGISEARCH_TURNSTILE_SECRET:'fixture-only-not-secret',LOGISEARCH_SESSION_SIGNING_KEY:'fixture-signing-key-not-secret-12345',LOGISEARCH_CF_TEXT_FREE_VERIFIED:'true',LOGISEARCH_TEXT_MODEL:'@cf/meta/llama-3.3-70b-instruct-fp8-fast'});
 const actual=globalThis.fetch;
 let hostname='msbross.me',verifyCalls=0;
 globalThis.fetch=async (url,opt)=>{assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');verifyCalls++;return Response.json({success:true,hostname,action:'logisearch_session'})};
 const issue=origin=>worker.fetch(new Request('https://worker.invalid/session',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({response:'fixture-turnstile-response'})}),e);
 const use=(origin,token)=>worker.fetch(request('generate',{prompt:'fixture'}, {origin,authorization:'Bearer '+token}),e);
 try {
  assert.equal((await issue('https://manuelalvarez.dev')).status,403);
  let r=await issue('https://msbross.me');assert.equal(r.status,200);let {token}=await r.json();assert.match(token,/^v2\./);
  assert.equal((await use('https://manuelalvarez.dev',token)).status,401);assert.equal(calls.d1,0);
  assert.equal((await use('https://msbross.me',token)).status,200);
  hostname='manuelalvarez.dev';r=await issue('https://manuelalvarez.dev');assert.equal(r.status,200);({token}=await r.json());
  assert.equal((await use('https://msbross.me',token)).status,401);
  assert.equal((await use('https://manuelalvarez.dev',token)).status,200);
  assert.equal(calls.d1,2);assert.equal(calls.ai,2);assert.equal(verifyCalls,3);
 } finally {globalThis.fetch=actual}
});
test('legacy v1 token remains accepted only on original portfolio origin',async()=>{
 const signing='fixture-signing-key-not-secret-12345', {e,calls}=env({LOGISEARCH_LEGACY_PILOT_ENABLED:undefined,LOGISEARCH_TURNSTILE_SECRET:'fixture-only-not-secret',LOGISEARCH_SESSION_SIGNING_KEY:signing,LOGISEARCH_CF_TEXT_FREE_VERIFIED:'true',LOGISEARCH_TEXT_MODEL:'@cf/meta/llama-3.3-70b-instruct-fp8-fast'});
 const encoder=new TextEncoder(),key=await crypto.subtle.importKey('raw',encoder.encode(signing),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const body='v1.'+(Date.now()+60_000)+'.'+crypto.randomUUID();
 const token=body+'.'+Buffer.from(await crypto.subtle.sign('HMAC',key,encoder.encode(body))).toString('base64url');
 assert.equal((await worker.fetch(request('generate',{prompt:'fixture'},{origin:'https://msbross.me',authorization:'Bearer '+token}),e)).status,401);assert.equal(calls.d1,0);
 assert.equal((await worker.fetch(request('generate',{prompt:'fixture'},{origin:'https://manuelalvarez.dev',authorization:'Bearer '+token}),e)).status,200);assert.equal(calls.d1,1);
});
