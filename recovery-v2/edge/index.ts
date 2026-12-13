import {createEdgeHandler} from './handler.mjs';
import {createProviderService} from './providers.mjs';
import {createSupabaseAuthenticator} from './auth.mjs';
const required=(key:string):string=>{const val=Deno.env.get(key);if(!val)throw new Error('Missing configuration: '+key);return val};
const url=required('SUPABASE_URL');
const anon=required('SUPABASE_ANON_KEY');
const service=required('SUPABASE_SERVICE_ROLE_KEY');
const origin=required('LOGISEARCH_APP_ORIGIN');
if(new URL(origin).origin!==origin||!origin.startsWith('https://'))throw new Error('Invalid app origin');
const member=required('LOGISEARCH_ALLOWED_USER_ID');
const checkToken=createSupabaseAuthenticator({url,publicKey:anon});
const genKey=Deno.env.get('LOGISEARCH_OPENROUTER_KEY');
const searchKey=Deno.env.get('LOGISEARCH_TAVILY_KEY');
const imageKey=Deno.env.get('LOGISEARCH_POLLINATIONS_KEY');
async function image(prompt:string) {
  if(!imageKey)throw new Error('Image provider unavailable');
  const endpoint=new URL('https://gen.pollinations.ai/image/'+encodeURIComponent(prompt));
  endpoint.search=new URLSearchParams({width:'1024',height:'576'});
  const response=await fetch(endpoint,{headers:{authorization:'Bearer '+imageKey},signal:AbortSignal.timeout(24000),redirect:'error'});
  const type=response.headers.get('content-type')?.split(';')[0];
  if(!response.ok|| !type || !['image/png','image/jpeg','image/webp'].includes(type))throw new Error('Unexpected image response');
  const reader=response.body?.getReader();
  if(!reader)throw new Error('Empty image');
  let size=0; const chunks:Uint8Array[]=[];
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>6_000_000){await reader.cancel();throw new Error('Image too large');}chunks.push(value);}
  if(size===0)throw new Error('Empty image');
  const bytes=new Uint8Array(size);let offset=0;
  for(const part of chunks){bytes.set(part,offset);offset+=part.byteLength;}
  return {bytes,type};
}
const env={OPENROUTER_API_KEY:genKey, OPENROUTER_MODEL:'openrouter/free', TAVILY_API_KEY:searchKey};
// No retries across isolates. A quota record is consumed for every request that reaches a provider.
const providers=createProviderService({env, maxAttempts:1, sleep:async()=>{}, fetchImpl:(input:RequestInfo|URL, init?:RequestInit)=>fetch(input,{...init,signal:AbortSignal.timeout(6500)})});
const handle=createEdgeHandler({
 origin,providers:{...providers,image},features:{generate:!!genKey,search:!!searchKey,image:!!imageKey},
 authenticate:async (request:Request)=>{ const account=await checkToken(request);return account===member?account:null; },
 reserve:async (account:string,kind:string)=>{
   const response=await fetch(new URL('/rest/v1/rpc/logisearch_v2_reserve',url),{
     method:'POST', headers:{apikey:service,authorization:'Bearer '+service,'content-type':'application/json'},
     body:JSON.stringify({p_user:account,p_kind:kind}),signal:AbortSignal.timeout(3500),redirect:'error'
   });
   if(!response.ok)throw new Error('quota unavailable');
   return (await response.json())===true;
 }
});
Deno.serve(handle);
