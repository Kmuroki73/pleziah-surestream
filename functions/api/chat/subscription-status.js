const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
async function db(env,path){const key=String(env.SUPABASE_SERVICE_ROLE_KEY||'').trim(),h={apikey:key,'content-type':'application/json'};if(!key.startsWith('sb_secret_'))h.authorization='Bearer '+key;const r=await fetch(String(env.SUPABASE_URL).replace(/\/+$/,'')+path,{headers:h}),t=await r.text();let d=null;try{d=t?JSON.parse(t):null}catch{}if(!r.ok)throw new Error(d?.message||'Subscription service unavailable');return d}
async function member(request,env){
 const auth=request.headers.get('authorization')||'';
 if(!auth.startsWith('Bearer '))return {response:json({error:'Sign in first.'},401)};
 const base=String(env.SUPABASE_URL||'').replace(/\/+$/,'');
 const userResponse=await fetch(base+'/auth/v1/user',{headers:{apikey:env.SUPABASE_ANON_KEY,authorization:auth}});
 if(!userResponse.ok)return {response:json({error:'Your session expired.'},401)};
 return {user:await userResponse.json()};
}
async function statusFor(user,env,id=''){
 const filters='/rest/v1/pleziah_chat_subscriptions?select=provider_subscription_id,status,current_period_end,provider,package_id,created_at&user_id=eq.'+encodeURIComponent(user.id)+'&provider=eq.PayPal&package_id=eq.basic-monthly'+(id?'&provider_subscription_id=eq.'+encodeURIComponent(id):'&order=created_at.desc')+'&limit=1';
 const rows=await db(env,filters),row=rows?.[0];
 if(!row)return json({ok:true,status:'inactive',credits:0,subscriptionId:null,currentPeriodEnd:null});
 const wallets=await db(env,'/rest/v1/pleziah_chat_wallets?select=chat_credits&user_id=eq.'+encodeURIComponent(user.id)+'&limit=1');
 const periodValid=!row.current_period_end||Date.parse(row.current_period_end)>Date.now();
 const active=row.status==='active'&&periodValid;
 return json({ok:true,status:active?'active':row.status,credits:Number(wallets?.[0]?.chat_credits||0),subscriptionId:row.provider_subscription_id,currentPeriodEnd:row.current_period_end||null});
}
async function handle(request,env,id=''){
 if(!env.SUPABASE_URL||!env.SUPABASE_ANON_KEY||!env.SUPABASE_SERVICE_ROLE_KEY)return json({error:'Membership service is not configured.'},503);
 const auth=await member(request,env);if(auth.response)return auth.response;
 return statusFor(auth.user,env,id);
}
export async function onRequestGet({request,env}){try{return await handle(request,env)}catch(error){console.error('Pleziah subscription status GET failed',error);return json({error:'Could not verify subscription status.'},503)}}
export async function onRequestPost({request,env}){try{
 const body=await request.json().catch(()=>({})),id=String(body.subscriptionId||'').trim();
 if(!id||id.length>80||!/^[A-Za-z0-9_-]+$/.test(id))return json({error:'A valid PayPal subscription reference is required.'},400);
 return await handle(request,env,id);
}catch(error){console.error('Pleziah subscription status POST failed',error);return json({error:'Could not verify subscription status.'},503)}}
