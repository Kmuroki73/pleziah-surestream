const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const encoder=new TextEncoder();
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const b64=b=>btoa(String.fromCharCode(...b));
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function sha(value){return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value))))}
async function passwordFor(phone,pin,pepper){const key=await crypto.subtle.importKey('raw',encoder.encode(pepper),{name:'HMAC',hash:'SHA-256'},false,['sign']);return 'PZ!'+hex(new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(phone+'|'+pin))))+'p9'}
async function pinHash(phone,pin,pepper,salt){const key=await crypto.subtle.importKey('raw',encoder.encode(pepper+'|'+phone+'|'+pin),'PBKDF2',false,['deriveBits']);return b64(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:310000},key,256)))}
const constantTime=(a,b)=>{const x=encoder.encode(a),y=encoder.encode(b);if(x.length!==y.length)return false;let n=0;for(let i=0;i<x.length;i++)n|=x[i]^y[i];return n===0};
function serviceHeaders(env){const k=String(env.SUPABASE_SERVICE_ROLE_KEY||'').trim();return {apikey:k,...(!k.startsWith('sb_secret_')?{authorization:'Bearer '+k}:{}),'content-type':'application/json'};}
async function db(env,path,init={}){const r=await fetch(env.SUPABASE_URL.replace(/\/+$/,'')+path,{...init,headers:{...serviceHeaders(env),...(init.headers||{})}});const t=await r.text();let d=null;try{d=t?JSON.parse(t):null}catch{}if(!r.ok)throw new Error(d?.message||d?.error||'Account database unavailable.');return d}
export async function onRequestPost({request,env}){
 try{
  const required=['SUPABASE_URL','SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY','PLEZIAH_PHONE_AUTH_PEPPER'];
  if(required.some(k=>!String(env[k]||'').trim())||String(env.PLEZIAH_PHONE_AUTH_PEPPER).length<32)return json({error:'Phone sign-in is not configured on the server.'},503);
  const body=await request.json().catch(()=>({})),mode=String(body.mode||''),phone=String(body.phone||'').trim(),pin=String(body.pin||''),name=String(body.displayName||'Pleziah member').trim().slice(0,80);
  if(!['signin','signup'].includes(mode)||!/^\+[1-9][0-9]{7,14}$/.test(phone)||!/^\d{4}$/.test(pin)||body.consentAccepted!==true)return json({error:'Use a valid international phone number, four-digit PIN and accept the account terms.'},400);
  const pepper=String(env.PLEZIAH_PHONE_AUTH_PEPPER),rateHash=await sha('pleziah-phone-rate-v1|'+phone);
  const rate=await db(env,'/rest/v1/rpc/pleziah_consume_phone_auth_attempt',{method:'POST',body:JSON.stringify({p_phone_hash:rateHash})});
  if(rate!==true)return json({error:'Too many attempts. Please wait 15 minutes and try again.'},429);
  const account=await db(env,'/rest/v1/pleziah_phone_accounts?select=auth_user_id,pin_salt,pin_hash&phone_e164=eq.'+encodeURIComponent(phone)+'&limit=1');
  const email='p_'+await sha('pleziah-phone-account-v1|'+phone)+'@phone.pleziah.invalid',password=await passwordFor(phone,pin,pepper);
  let userId=account?.[0]?.auth_user_id;
  if(mode==='signup'){
   if(userId)return json({error:'An account already exists for this phone. Please sign in.'},409);
   const salt=crypto.getRandomValues(new Uint8Array(16)),hash=await pinHash(phone,pin,pepper,salt);
   const create=await fetch(env.SUPABASE_URL.replace(/\/+$/,'')+'/auth/v1/admin/users',{method:'POST',headers:serviceHeaders(env),body:JSON.stringify({email,password,email_confirm:true,user_metadata:{display_name:name,phone_e164:phone,auth_method:'phone_pin'}})});
   const created=await create.json().catch(()=>({}));if(!create.ok||!created.id)throw new Error(created.msg||created.message||'Could not create the phone account.');
   userId=created.id;
   try{await db(env,'/rest/v1/pleziah_phone_accounts',{method:'POST',headers:{prefer:'return=minimal'},body:JSON.stringify({phone_e164:phone,auth_user_id:userId,pin_salt:b64(salt),pin_hash:hash})});}
   catch(error){await fetch(env.SUPABASE_URL.replace(/\/+$/,'')+'/auth/v1/admin/users/'+encodeURIComponent(userId),{method:'DELETE',headers:serviceHeaders(env)});throw error;}
  }else{
   const row=account?.[0];if(!row||!constantTime(await pinHash(phone,pin,pepper,unb64(row.pin_salt)),row.pin_hash))return json({error:'Phone number or PIN is incorrect.'},401);
  }
  await db(env,'/rest/v1/pleziah_member_consents',{method:'POST',headers:{prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({user_id:userId,terms_version:'2026-12-26',privacy_version:'2026-12-26',age_declared_18_plus:true,accepted_at:new Date().toISOString(),source:'phone_pin'})});
  const login=await fetch(env.SUPABASE_URL.replace(/\/+$/,'')+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:env.SUPABASE_ANON_KEY,'content-type':'application/json'},body:JSON.stringify({email,password})});
  const session=await login.json().catch(()=>({}));if(!login.ok||!session.access_token||!session.refresh_token)throw new Error('Phone authentication could not create a session.');
  return json({ok:true,session,user:session.user});
 }catch(error){console.error('Pleziah phone authentication failed',error);return json({error:error instanceof Error?error.message:'Phone authentication failed.'},500)}
}
