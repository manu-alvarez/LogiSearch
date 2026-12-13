import {createClient} from '@supabase/supabase-js';
const cfg=globalThis.LOGISEARCH_BACKEND;
const supabase=cfg?.url&&cfg?.key?createClient(cfg.url,cfg.key,{auth:{flowType:'pkce',detectSessionInUrl:true,persistSession:true,autoRefreshToken:true}}):null;
function memberLogin(){
  if(!supabase)throw Error('Conexión a IA pendiente de configurar.');
  let box=document.getElementById('logisearch-login');
  if(!box){
    box=document.createElement('dialog');
    box.id='logisearch-login';
    box.style.cssText='max-width:min(420px,90vw);border:1px solid #247a8b;border-radius:16px;background:#10202c;color:#edfaff;padding:1.4rem';
    box.innerHTML='<form><h2>Acceso a LogiSearch AI</h2><p>El acceso a búsqueda e IA requiere una cuenta autorizada.</p><label>Correo <input name="email" type="email" autocomplete="email" required></label><p><button type="submit">Enviar enlace de acceso</button> <button type="button" class="dismiss">Cerrar</button></p><p role="status" aria-live="polite"></p></form>';
    const form=box.querySelector('form');
    const status=box.querySelector('[role=status]');
    box.querySelector('.dismiss').addEventListener('click',()=>box.close());
    form.addEventListener('submit',async e=>{
      e.preventDefault();
      const email=new FormData(form).get('email');
      const submit=form.querySelector('button[type=submit]');
      submit.disabled=true;
      status.textContent='Enviando enlace…';
      try {
        const callback=new URL(location.pathname,location.origin).href;
        const {error}=await supabase.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:callback}});
        if(error)throw error;
        status.textContent='Consulta el enlace en tu correo. No se creará una cuenta nueva.';
      } catch {
        status.textContent='No se pudo iniciar el acceso. Comprueba el correo y que tu cuenta esté habilitada.';
      }finally{submit.disabled=false;}
    });
    document.body.append(box);
  }
  if(!box.open)box.showModal();
}
export async function gateway(action,payload){
  if(!supabase||!cfg.endpoint) throw Error('Búsqueda e IA: falta configurar el servidor.');
  const {data,error}=await supabase.auth.getSession();
  const token=data?.session?.access_token;
  if(error||!token){memberLogin();throw Error('Inicia sesión antes de usar la IA.');}
  const response=await fetch(cfg.endpoint.replace(/\/$/,'')+'/'+action,{
    method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token,'apikey':cfg.key},
    body:JSON.stringify(payload), cache:'no-store', signal:AbortSignal.timeout(27_000),
    credentials:'omit',redirect:'error'
  });
  if(action==='image'&&response.ok){
    if(!/^image\/(?:png|jpeg|webp)$/.test(response.headers.get('content-type')||''))throw Error('Formato de imagen inesperado.');
    return URL.createObjectURL(await response.blob());
  }
  const result=await response.json().catch(()=>({}));
  if(response.status===401){memberLogin();throw Error('Tu sesión ya no tiene acceso.');}
  if(!response.ok)throw Error(result.error||'El servicio no está disponible.');
  if(action==='generate'&&!result.text?.trim())throw Error('El proveedor devolvió una respuesta vacía.');
  if(action==='search'&&!Array.isArray(result.results))throw Error('Respuesta inesperada de la búsqueda.');
  return result;
}
