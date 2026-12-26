const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
async function db(env,path){const key=String(env.SUPABASE_SERVICE_ROLE_KEY||'').trim(),h={apikey:key,'content-type':'application/json'};if(key&&!key.startsWith('sb_secret_'))h.authorization='Bearer '+key;const r=await fetch(env.SUPABASE_URL.replace(/\/+$/,'')+path,{headers:h}),t=await r.text();let d=null;try{d=t?JSON.parse(t):null}catch{}if(!r.ok)throw new Error(d?.message||'Subscription service unavailable');return d}
export async function onRequestPost({request,env}){
 try{
  if(!env.SUPABASE_URL||!env.SUPABASE_ANON_KEY||!env.SUPABASE_SERVICE_ROLE_KEY)return json({error:'Membership service is not configured.'},503);
  const auth=request.headers.get('authorization')||'';if(!auth.startsWith('Bearer '))return json({error:'Sign in first.'},401);
  const userResponse=await fetch(env.SUPABASE_URL+'/auth/v1/user',{headers:{apikey:env.SUPABASE_ANON_KEY,authorization:auth}});if(!userResponse.ok)return json({error:'Your session expired.'},401);const user=await userResponse.json();
  const body=await request.json().catch(()=>({})),id=String(body.subscriptionId||'').trim();
  if(!id||id.length>80||!/^[A-Za-z0-9_-]+$/.test(id))return json({error:'A valid PayPal subscription reference is required.'},400);
  const rows=await db(env,'/rest/v1/pleziah_chat_subscriptions?select=status,current_period_end,provider,package_id&user_id=eq.'+encodeURIComponent(user.id)+'&provider_subscription_id=eq.'+encodeURIComponent(id)+'&package_id=eq.basic-monthly&limit=1');
  const row=rows?.[0];if(!row)return json({error:'This subscription does not belong to your Pleziah account.'},404);
  const wallets=await db(env,'/rest/v1/pleziah_chat_wallets?select=chat_credits&user_id=eq.'+encodeURIComponent(user.id)+'&limit=1');
  const active=row.status==='active'&&(!row.current_period_end||Date.parse(row.current_period_end)>Date.now());
  return json({ok:true,status:active?'active':row.status,credits:Number(wallets?.[0]?.chat_credits||0),currentPeriodEnd:row.current_period_end||null});
 }catch(error){console.error('Pleziah subscription status failed',error);return json({error:'Could not verify subscription status.'},503)}
}
