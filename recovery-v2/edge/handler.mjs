const limits = { generate: 12_000, search: 1600, image: 500 };
const allowance = new Set(['/generate','/search','/image']);
export function createEdgeHandler({origin, authenticate, reserve, providers, features}) {
  if (!origin || typeof authenticate !== 'function' || typeof reserve !== 'function' || !providers) throw new Error('Invalid gateway configuration');
  return async request => {
    const sender = request.headers.get('origin');
    const headers = { 'Cache-Control':'no-store','Vary':'Origin','X-Content-Type-Options':'nosniff' };
    const json=(status,data,extra={})=>Response.json(data,{status,headers:{...headers,...extra}});
    if(sender!==origin && sender!==null) return json(403,{error:'Origen no autorizado.'});
    if(sender===origin) Object.assign(headers,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'});
    if(request.method==='OPTIONS') return new Response(null,{status:204,headers});
    // The host may prepend either its function slug or the complete edge path.
    const action=new URL(request.url).pathname.replace(/^\/(?:functions\/v1\/)?logisearch-v2(?=\/|$)/,'').replace(/\/$/,'');
    if(!allowance.has(action)) return json(404,{error:'Ruta no disponible.'});
    if(request.method!=='POST') return json(405,{error:'Método no permitido.'});
    if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return json(415,{error:'Se requiere JSON.'});
    const user=await authenticate(request).catch(()=>null);
    if(!user)return json(401,{error:'Inicia sesión para usar la búsqueda y la IA.'});
    const key=action.slice(1);
    if(!features[key])return json(503,{error:key==='search'?'La búsqueda web no está configurada.':key==='image'?'La generación de imágenes no está configurada.':'La IA no está configurada.'});
    let body;
    try{
      const reader=request.body?.getReader(); if(!reader)throw new Error();
      const d=new TextDecoder('utf-8',{fatal:true});let input='',bytes=0;
      for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>64_000){await reader.cancel();return json(413,{error:'Solicitud demasiado larga.'});}input+=d.decode(value,{stream:true});}
      body=JSON.parse(input+d.decode());
    }catch{return json(400,{error:'Solicitud no válida.'});}
    const input=key==='search'?body?.query:body?.prompt;
    const count=body?.maxResults??5;
    if(typeof input!=='string'||!input.trim()||input.length>limits[key]||!Number.isInteger(count)||count<1||count>10)return json(400,{error:'Consulta no válida.'});
    let available;
    try{available=await reserve(user,key);}catch{return json(503,{error:'No se pudo validar la cuota. Inténtalo más tarde.'});}
    if(!available)return json(429,{error:'Límite de uso alcanzado.'},{'Retry-After':'60'});
    try {
      if(key==='search')return json(200,await providers.search(input,count));
      if(key==='image'){
        const {bytes,type}=await providers.image(input);
        return new Response(bytes,{headers:{...headers,'Content-Type':type}});
      }
      const prompt='Si no tienes evidencia actual, no inventes tarifas, posiciones de contenedores ni fuentes. Distingue estimaciones de precios confirmados. Conserva el formato de salida solicitado.\n\n'+input;
      return json(200,{text:await providers.generate(prompt)});
    }catch{return json(502,{error:'El proveedor no ha respondido correctamente.'});}
  };
}
