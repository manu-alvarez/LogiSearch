const SITEVERIFY='https://challenges.cloudflare.com/turnstile/v0/siteverify';
const ttlMs=12*60_000;
const enc=new TextEncoder();
const json=(status,body,origin)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','Vary':'Origin',...(origin?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'POST, OPTIONS'}:{})}});
async function readChallenge(req){
 const reader=req.body?.getReader();
 if(!reader)throw Error('Missing body');
 const dec=new TextDecoder('utf-8',{fatal:true});let raw='',size=0;
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();throw Error('Large body');}raw+=dec.decode(value,{stream:true});}
 return JSON.parse(raw+dec.decode()).response;
}
const encode=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const decode=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
export function createSessions({secret,signingKey,origin,fetchImpl=globalThis.fetch,now=Date.now}){
 const configured=typeof secret==='string'&&secret.length>12&&typeof signingKey==='string'&&signingKey.length>=32;
 const key=()=>crypto.subtle.importKey('raw',enc.encode(signingKey),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
 const domain=new URL(origin).hostname;
 async function issue(req){
  if(req.headers.get('origin')!==origin)return json(403,{error:'Origen no autorizado.'});
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'}});
  if(req.method!=='POST')return json(405,{error:'Método no permitido.'},origin);
  if(!configured)return json(503,{error:'La verificación aún no está configurada.'},origin);
  let response;try{response=await readChallenge(req);}catch{return json(400,{error:'Verificación no válida.'},origin);}
  if(typeof response!=='string'||!response||response.length>2048)return json(400,{error:'Verificación no válida.'},origin);
  let check;try{
   const r=await fetchImpl(SITEVERIFY,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({secret,response}),signal:AbortSignal.timeout(6000),redirect:'manual'});
   if(!r.ok)throw Error('Verification unavailable');check=await r.json();
  }catch{return json(503,{error:'No se pudo confirmar la verificación.'},origin);}
  if(check.success!==true||check.hostname!==domain||check.action!=='logisearch_session')return json(403,{error:'La verificación ha caducado o no es válida.'},origin);
  const expires=now()+ttlMs;const id=crypto.randomUUID();
  const body='v1.'+expires+'.'+id;const signature=encode(await crypto.subtle.sign('HMAC',await key(),enc.encode(body)));
  return json(200,{token:body+'.'+signature,expires},origin);
 }
 async function authenticate(req){
  if(!configured||req.headers.get('origin')!==origin)return null;
  const raw=/^Bearer (v1\.([0-9]{13})\.([0-9a-f-]{36})\.([A-Za-z0-9_-]{43}))$/.exec(req.headers.get('authorization')||'');
  if(!raw)return null;const [,full,expiry,id,signature]=raw;
  const time=Number(expiry),current=now();if(!Number.isSafeInteger(time)||time<=current||time-current>ttlMs)return null;
  const ok=await crypto.subtle.verify('HMAC',await key(),decode(signature),enc.encode(full.slice(0,-44)));
  return ok?'visitor:'+id:null;
 }
 return {issue,authenticate,configured};
}
