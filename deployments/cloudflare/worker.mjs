const LEGACY_ORIGIN='https://manuelalvarez.dev';
const ALLOWED_ORIGINS=new Set([LEGACY_ORIGIN,'https://msbross.me']);
const originAllowed=origin=>ALLOWED_ORIGINS.has(origin);
// Cost controls: verified Free accounts only; no fallback to paid APIs.
const limits={generate:8,search:24,image:2,datasets:12}, size={generate:12000,search:1600,image:500,datasets:250};
const allowedTextModel='@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const monthlySearchLimit=700;
const available=(e,a)=>a==='datasets'?e.LOGISEARCH_PUBLIC_DATA_ENABLED==='true':a==='search'?e.LOGISEARCH_TAVILY_FREE_VERIFIED==='true'&&!!e.LOGISEARCH_TAVILY_KEY:a==='generate'?e.LOGISEARCH_CF_TEXT_FREE_VERIFIED==='true'&&!!e.AI&&e.LOGISEARCH_TEXT_MODEL===allowedTextModel:a==='image'?e.LOGISEARCH_CF_IMAGE_FREE_VERIFIED==='true'&&!!e.AI:false;
const quotaReply=(json)=>json(429,{error:'Cuota gratuita agotada. Vuelve a intentarlo más tarde.'});
// Read-only, no-key EU dataset catalogue. Never fetch arbitrary result URLs.
const datasetsEndpoint='https://data.europa.eu/api/hub/search/search';
const clean=(x,n)=>typeof x==='string'?x.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
const localized=(x,n)=>clean(typeof x==='string'?x:x&&typeof x==='object'?(x.es??x.en??Object.values(x).find(v=>typeof v==='string')):'',n);
function parseDatasets(data,count){
 if(!Array.isArray(data?.result?.results))throw Error('invalid catalogue');
 const results=[];
 for(const row of data.result.results.slice(0,count)){
  const id=typeof row?.id==='string'?row.id:'';
  if(!/^[A-Za-z0-9._~%-]{1,250}$/.test(id)||id==='.'||id==='..')continue;
  const title=localized(row.title,300);if(!title)continue;
  results.push({title,url:'https://data.europa.eu/data/datasets/'+encodeURIComponent(id)+'?locale=es',content:localized(row.description,700),publisher:clean(row?.publisher?.name,200),modified:clean(row.modified,40),source:'data.europa.eu'});
 }
 return results;
}
async function readJsonBounded(response,max=2_000_000){
 const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let raw='',size=0;
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw Error('response too large');}raw+=decoder.decode(value,{stream:true});}
 return JSON.parse(raw+decoder.decode());
}
const h=async x=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x)));
async function valid(r,k){const m=/^Bearer ([A-Za-z0-9_-]{32,120})$/.exec(r.headers.get('authorization')||'');if(!m||typeof k!=='string'||k.length<32)return false;const [x,y]=await Promise.all([h(m[1]),h(k)]);let z=0;for(let i=0;i<x.length;i++)z|=x[i]^y[i];return !z;}
const SITEVERIFY='https://challenges.cloudflare.com/turnstile/v0/siteverify';
const ttlMs=12*60_000;
const enc=new TextEncoder();
const encode=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const decode=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
function guardedSessions(e){
 const secret=e.LOGISEARCH_TURNSTILE_SECRET, signingKey=e.LOGISEARCH_SESSION_SIGNING_KEY;
 const configured=typeof secret==='string'&&secret.length>12&&typeof signingKey==='string'&&signingKey.length>=32;
 const key=()=>crypto.subtle.importKey('raw',enc.encode(signingKey),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
 async function issue(req,json){
  const origin=req.headers.get('origin');
  if(!originAllowed(origin))return json(403,{error:'Origen no autorizado.'});
  if(req.method!=='POST')return json(405,{error:'Método no permitido.'});
  if(!configured)return json(503,{error:'La verificación aún no está configurada.'});
  let response;try{const reader=req.body.getReader(),dec=new TextDecoder('utf-8',{fatal:true});let raw='',size=0;for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();throw Error();}raw+=dec.decode(value,{stream:true});}response=JSON.parse(raw+dec.decode()).response;}catch{return json(400,{error:'Verificación no válida.'});}
  if(typeof response!=='string'||!response||response.length>2048)return json(400,{error:'Verificación no válida.'});
  let check;try{const r=await fetch(SITEVERIFY,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({secret,response}),signal:AbortSignal.timeout(6000),redirect:'manual'});if(!r.ok)throw Error();check=await r.json();}catch{return json(503,{error:'No se pudo confirmar la verificación.'});}
  if(check.success!==true||check.hostname!==new URL(origin).hostname||check.action!=='logisearch_session')return json(403,{error:'La verificación ha caducado o no es válida.'});
  const expires=Date.now()+ttlMs,body='v2.'+expires+'.'+crypto.randomUUID();const signature=encode(await crypto.subtle.sign('HMAC',await key(),enc.encode(body+'\n'+origin)));
  return json(200,{token:body+'.'+signature,expires});
 }
 async function authenticate(req){
  const origin=req.headers.get('origin');
  if(!configured||!originAllowed(origin))return false;
  const raw=/^Bearer (v[12]\.([0-9]{13})\.([0-9a-f-]{36})\.([A-Za-z0-9_-]{43}))$/.exec(req.headers.get('authorization')||'');
  if(!raw)return false;const [,full,expiry,,signature]=raw;
  const time=Number(expiry),current=Date.now();if(!Number.isSafeInteger(time)||time<=current||time-current>ttlMs)return false;
  // Legacy sessions were issued only for the portfolio. New sessions are origin-bound.
  const legacy=full.startsWith('v1.');if(legacy&&origin!==LEGACY_ORIGIN)return false;
  const body=full.slice(0,-44);
  return crypto.subtle.verify('HMAC',await key(),decode(signature),enc.encode(legacy?body:body+'\n'+origin));
 }
 return {issue,authenticate,configured};
}
export default{async fetch(r,e){
const o=r.headers.get('origin'),headers={'Cache-Control':'no-store','Vary':'Origin','X-Content-Type-Options':'nosniff'};
const json=(status,data)=>Response.json(data,{status,headers});
if(o&&!originAllowed(o))return json(403,{error:'Origen no autorizado.'});
if(originAllowed(o))Object.assign(headers,{'Access-Control-Allow-Origin':o,'Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'POST, OPTIONS'});
const a=new URL(r.url).pathname.replace(/^[/]|[/]$/g,''), sessions=guardedSessions(e);
if(a==='health'&&r.method==='GET')return json(200,{service:'logisearch-v2',status:'online',available:{generate:available(e,'generate')&&!!e.QUOTAS,search:available(e,'search')&&!!e.QUOTAS,image:available(e,'image')&&!!e.QUOTAS,datasets:available(e,'datasets')&&!!e.QUOTAS},sessions:sessions.configured});
if(r.method==='OPTIONS')return new Response(null,{status:204,headers});
if(a==='session')return sessions.issue(r,json);
if(!Object.hasOwn(limits,a))return json(404,{error:'Ruta no disponible.'});
if(r.method!=='POST')return json(405,{error:'Método no permitido.'});
if(!e.QUOTAS)return json(503,{error:'Control de cuota no disponible.'});
const pilotEnabled=e.LOGISEARCH_LEGACY_PILOT_ENABLED==='true';
const pilotAuthorized=pilotEnabled&&await valid(r,e.LOGISEARCH_PILOT_TOKEN);
let sessionAuthorized=false;
try{sessionAuthorized=await sessions.authenticate(r);}catch{}
if(!pilotAuthorized&&!sessionAuthorized)return json(401,{error:'Acceso requerido.'});
if(!available(e,a))return json(503,{error:'Servicio en pausa: pendiente de verificar cuota gratuita sin cargos.'});
if(r.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return json(415,{error:'Se requiere JSON.'});
let d;try{const rd=r.body.getReader(),dec=new TextDecoder('utf-8',{fatal:true});let raw='',n=0;for(;;){const {done,value}=await rd.read();if(done)break;n+=value.byteLength;if(n>64000){await rd.cancel();return json(413,{error:'Solicitud demasiado larga.'});}raw+=dec.decode(value,{stream:true});}d=JSON.parse(raw+dec.decode());}catch{return json(400,{error:'Solicitud no válida.'});}
const text=(a==='search'||a==='datasets')?d?.query:d?.prompt,count=d?.maxResults??5;
if(typeof text!=='string'||!text.trim()||enc.encode(text).byteLength>size[a]||!Number.isInteger(count)||count<1||count>10)return json(400,{error:'Consulta no válida.'});
if(a==='datasets'&&(d?.publicQueryConsent!==true||count>5))return json(400,{error:'Confirma que la consulta es pública y limita a cinco resultados.'});
try{
 const date=new Date().toISOString().slice(0,10);
 // A single atomic upsert checks the current monthly sum and daily limit.
 // Failed provider attempts count towards caps; datasets uses its dedicated table.
 let q;
 if(a==='search'){
  const month=date.slice(0,7)+'-01';
  const next=new Date(Date.UTC(Number(date.slice(0,4)),Number(date.slice(5,7)),1)).toISOString().slice(0,10);
  q=await e.QUOTAS.prepare('INSERT INTO logisearch_quota (day,kind,calls) SELECT ?1,?2,1 WHERE (SELECT COALESCE(SUM(calls),0) FROM logisearch_quota WHERE day>=?4 AND day<?5 AND kind=?2) < ?6 ON CONFLICT(day,kind) DO UPDATE SET calls=calls+1 WHERE calls<?3 RETURNING calls').bind(date,a,limits[a],month,next,monthlySearchLimit).first();
 }else if(a==='datasets'){
  q=await e.QUOTAS.prepare('INSERT INTO logisearch_datasets_quota (day,kind,calls) VALUES (?1,?2,1) ON CONFLICT(day,kind) DO UPDATE SET calls=calls+1 WHERE calls<?3 RETURNING calls').bind(date,a,limits[a]).first();
 }else{
  q=await e.QUOTAS.prepare('INSERT INTO logisearch_quota (day,kind,calls) VALUES (?1,?2,1) ON CONFLICT(day,kind) DO UPDATE SET calls=calls+1 WHERE calls<?3 RETURNING calls').bind(date,a,limits[a]).first();
 }
 if(!q?.calls)return quotaReply(json);
}catch{return json(503,{error:'Cuota no disponible.'});}
try{
if(a==='datasets'){
 const url=new URL(datasetsEndpoint);url.search=new URLSearchParams({q:text.trim(),filters:'dataset',limit:String(count)}).toString();
 const upstream=await fetch(url.toString(),{method:'GET',headers:{accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(10000)});
 if(upstream.status===429)return json(429,{error:'El catálogo europeo limita temporalmente las consultas.'});
 if(!upstream.ok)return json(502,{error:'El catálogo europeo no ha respondido correctamente.'});
 const results=parseDatasets(await readJsonBounded(upstream),count);
 return json(200,{source:'data.europa.eu',scope:'catalogo-datasets',retrievedAt:new Date().toISOString(),results});
}
if(a==='generate'){const out=await e.AI.run(allowedTextModel,{messages:[{role:'system',content:'Eres un asistente de logística. Mantén el formato solicitado. No inventes tarifas, posiciones ni fuentes; distingue estimaciones de precios confirmados.'},{role:'user',content:text}],max_tokens:1100,temperature:0.15});if(!out?.response?.trim())throw Error();return json(200,{text:out.response});}
if(a==='image'){const out=await e.AI.run('@cf/black-forest-labs/flux-1-schnell',{prompt:text,steps:4});if(typeof out?.image!=='string'||out.image.length>8000000)throw Error();const b=Uint8Array.from(atob(out.image),c=>c.charCodeAt(0)),isPng=b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71,isJpeg=b[0]===255&&b[1]===216&&b[2]===255;if(!isPng&&!isJpeg)throw Error();return new Response(b,{headers:{...headers,'Content-Type':isPng?'image/png':'image/jpeg'}});}
const upstream=await fetch('https://api.tavily.com/search',{method:'POST',headers:{authorization:'Bearer '+e.LOGISEARCH_TAVILY_KEY,'Content-Type':'application/json'},body:JSON.stringify({query:text,max_results:count,search_depth:'basic',include_answer:false,include_raw_content:false,include_images:false}),redirect:'manual',signal:AbortSignal.timeout(22000)}).catch(err=>{const message=String(err?.message||'');const category=message.match(/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|certificate|TLS|DNS|blocked|not permitted|unsupported|restricted|timeout|redirect|network|connection/i)?.[0]?.toLowerCase()||'unclassified'; console.warn('LOGISEARCH_TAVILY_EGRESS',category);return null;});if(!upstream)return json(502,{error:'No se pudo conectar con Tavily.',upstream:'network'});if(upstream.status===429||upstream.status===432||upstream.status===402)return quotaReply(json);if(!upstream.ok)return json(502,{error:'Tavily rechazó la consulta.',upstream:upstream.status});const s=await upstream.json();if(!Array.isArray(s.results))return json(502,{error:'Formato de búsqueda no válido.',upstream:'shape'});return json(200,{results:s.results.map(({title,url,content,score})=>({title,url,content,score})),answer:typeof s.answer==='string'?s.answer:undefined,related_queries:[]});
}catch(err){const status=err?.status??err?.statusCode??err?.httpStatus;const msg=String(err?.message||'');if(status===429||status===402||/\b3036\b/.test(msg))return quotaReply(json);return json(502,{error:'El proveedor no ha respondido correctamente.'});}
}};