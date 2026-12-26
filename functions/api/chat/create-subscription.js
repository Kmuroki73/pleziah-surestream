const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
const base=env=>env.PAYPAL_ENV==='live'?'https://api-m.paypal.com':env.PAYPAL_ENV==='sandbox'?'https://api-m.sandbox.paypal.com':null;
async function token(env){const b=base(env);if(!b)throw new Error('PAYPAL_ENV must be sandbox or live');const r=await fetch(b+'/v1/oauth2/token',{method:'POST',headers:{authorization:'Basic '+btoa(env.PAYPAL_CLIENT_ID+':'+env.PAYPAL_CLIENT_SECRET),'content-type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials'});const d=await r.json().catch(()=>({}));if(!r.ok||!d.access_token)throw new Error('PayPal authentication failed');return d.access_token}
async function db(env,path,init={}){const k=env.SUPABASE_SERVICE_ROLE_KEY,h={apikey:k,'content-type':'application/json',...(init.headers||{})};if(k&&!k.startsWith('sb_secret_'))h.authorization='Bearer '+k;const r=await fetch(env.SUPABASE_URL+path,{...init,headers:h}),t=await r.text();let d=null;try{d=t?JSON.parse(t):null}catch{}if(!r.ok)throw new Error(d?.message||'Subscription database request failed');return d}
export async function onRequestPost({request,env}){
 try{
  if(env.PLEZIAH_PAYMENTS_APPROVED!=='true'||env.PLEZIAH_PAYPAL_APPROVED!=='true')return json({ok:false,error:'Pleziah subscriptions remain disabled until PayPal has approved this exact adult-content business model in writing.'},503);
  if(!env.PAYPAL_CLIENT_ID||!env.PAYPAL_CLIENT_SECRET||!env.PAYPAL_CHAT_PLAN_ID||!env.SUPABASE_URL||!env.SUPABASE_ANON_KEY||!env.SUPABASE_SERVICE_ROLE_KEY)return json({ok:false,error:'PayPal subscription configuration is incomplete.'},503);
  const authorization=request.headers.get('authorization')||'';if(!authorization.startsWith('Bearer '))return json({ok:false,error:'Sign in before subscribing.'},401);
  const ar=await fetch(env.SUPABASE_URL+'/auth/v1/user',{headers:{apikey:env.SUPABASE_ANON_KEY,authorization}});if(!ar.ok)return json({ok:false,error:'Your session expired.'},401);const user=await ar.json();
  const access=await token(env);
  const planResponse=await fetch(base(env)+'/v1/billing/plans/'+encodeURIComponent(env.PAYPAL_CHAT_PLAN_ID),{headers:{authorization:'Bearer '+access}});
  const plan=await planResponse.json().catch(()=>({}));
  const price=plan.billing_cycles?.find(c=>c.tenure_type==='REGULAR')?.pricing_scheme?.fixed_price;
  if(!planResponse.ok||plan.status!=='ACTIVE'||price?.currency_code!=='USD'||Number(price?.value)!==4.99)return json({ok:false,error:'Configured PayPal billing plan must charge exactly USD 4.99 per regular billing cycle.'},503);
  const ref='PLZ-SUB-'+crypto.randomUUID().replace(/-/g,'').slice(0,18).toUpperCase(),b=base(env);
  const r=await fetch(b+'/v1/billing/subscriptions',{method:'POST',headers:{authorization:'Bearer '+access,'content-type':'application/json','PayPal-Request-Id':ref},body:JSON.stringify({plan_id:env.PAYPAL_CHAT_PLAN_ID,custom_id:user.id,application_context:{brand_name:'Pleziah',user_action:'SUBSCRIBE_NOW',shipping_preference:'NO_SHIPPING',return_url:'https://pleziah.top/chat/checkout-return',cancel_url:'https://pleziah.top/chat/checkout-return?chat_payment=cancelled'}})});
  const data=await r.json().catch(()=>({}));if(!r.ok||!data.id)throw new Error(data.message||'PayPal could not create the subscription.');
  await db(env,'/rest/v1/pleziah_chat_subscriptions',{method:'POST',headers:{prefer:'return=minimal'},body:JSON.stringify({user_id:user.id,package_id:'basic-monthly',provider:'PayPal',provider_subscription_id:data.id,status:'pending'})});
  const approval=data.links?.find(x=>x.rel==='approve')?.href;if(!approval||!/^https:\/\/(www\.)?paypal\.com\//i.test(approval))throw new Error('PayPal approval URL was not returned');
  return json({ok:true,subscriptionId:data.id,approvalUrl:approval});
 }catch(e){console.error('Pleziah subscription creation failed',e);return json({ok:false,error:e.message||'Could not start subscription.'},500)}
}
