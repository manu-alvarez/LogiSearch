import {createEdgeHandler} from '../edge/handler.mjs';
import {createProviderService} from '../edge/providers.mjs';
import {createSessions} from './sessions.mjs';

const origin='https://manuelalvarez.dev';
const textModel='@cf/meta/llama-3.1-8b-instruct-fp8-fast';
const imageModel='@cf/black-forest-labs/flux-1-schnell';
const quotaLimit={generate:60,search:33,image:4};
const formatBase64=(b64)=>{
  if(typeof b64!=='string'||b64.length>8_000_000||!/^[A-Za-z0-9+/]+={0,2}$/.test(b64))throw new Error('Invalid image');
  const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
  const isPng=bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71;
  const isJpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  if(!isPng&&!isJpeg)throw new Error('Unexpected image MIME');
  return {bytes,type:isPng?'image/png':'image/jpeg'};
};
const encoder = new TextEncoder();
const hash = async input => new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(input)));
async function pilotAuthorized(key,request) {
  const match=/^Bearer ([\w-]{32,120})$/.exec(request.headers.get('authorization')??'');
  if(!match||typeof key!=='string'||key.length<32)return null;
  const [a,b]=await Promise.all([hash(key),hash(match[1])]);
  let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];
  return diff===0?'pilot-owner':null;
}
export function createWorker(env) {
  if(!env.AI||!env.QUOTAS){
    return () => Response.json({error:'Servidor de pruebas sin activar.'},{status:503,headers:{'Cache-Control':'no-store'}});
  }
  const tavily=createProviderService({env:{TAVILY_API_KEY:env.LOGISEARCH_TAVILY_KEY}});
  const sessions=createSessions({secret:env.LOGISEARCH_TURNSTILE_SECRET,signingKey:env.LOGISEARCH_SESSION_SIGNING_KEY,origin});
  const handler=createEdgeHandler({
    origin,
    features:{generate:true,image:true,search:!!env.LOGISEARCH_TAVILY_KEY},
    authenticate:async request=>(await sessions.authenticate(request))??pilotAuthorized(env.LOGISEARCH_PILOT_TOKEN,request),
    reserve:async (_user,kind)=>{
      const key=new Date().toISOString().slice(0,10);
      const result=await env.QUOTAS.prepare(`INSERT INTO logisearch_quota (day,kind,calls) VALUES (?1,?2,1) ON CONFLICT(day,kind) DO UPDATE SET calls=calls+1 WHERE calls<?3 RETURNING calls`).bind(key,kind,quotaLimit[kind]).first();
      return !!result?.calls;
    },
    providers:{
      generate:async prompt=>{
        const out=await env.AI.run(textModel,{messages:[{role:'system',content:'Eres un asistente de logística. Mantén el formato solicitado y distingue datos de estimaciones.'},{role:'user',content:prompt}],max_tokens:1100,temperature:0.15});
        if(typeof out?.response!=='string'||!out.response.trim())throw new Error('Empty generation');
        return out.response;
      },
      search:tavily.search,
      image:async prompt=>formatBase64((await env.AI.run(imageModel,{prompt,steps:4})).image)
    }
  });
  return request=>{
    const path=new URL(request.url).pathname;
    if(path==='/session')return sessions.issue(request);
    if(path==='/health'&&request.method==='GET')return Response.json({service:'logisearch-v2',ai:true,quotas:true,pilot:!!env.LOGISEARCH_PILOT_TOKEN,search:!!env.LOGISEARCH_TAVILY_KEY,sessions:sessions.configured},{headers:{'Cache-Control':'no-store'}});
    return handler(request);
  };
}
export default {fetch(request,env){return createWorker(env)(request)}};
