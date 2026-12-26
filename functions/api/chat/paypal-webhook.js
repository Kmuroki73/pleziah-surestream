const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
const base=env=>env.PAYPAL_ENV==='live'?'https://api-m.paypal.com':env.PAYPAL_ENV==='sandbox'?'https://api-m.sandbox.paypal.com':null;
async function paypalToken(env){const b=base(env),r=await fetch(b+'/v1/oauth2/token',{method:'POST',headers:{authorization:'Basic '+btoa(env.PAYPAL_CLIENT_ID+':'+env.PAYPAL_CLIENT_SECRET),'content-type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials'});const d=await r.json().catch(()=>({}));if(!r.ok||!d.access_token)throw new Error('PayPal authentication unavailable');return d.access_token}
async function db(env,path,init={}){const k=env.SUPABASE_SERVICE_ROLE_KEY,h={apikey:k,'content-type':'application/json',...(init.headers||{})};if(k&&!k.startsWith('sb_secret_'))h.authorization='Bearer '+k;const r=await fetch(env.SUPABASE_URL+path,{...init,headers:h}),t=await r.text();let d=null;try{d=t?JSON.parse(t):null}catch{}if(!r.ok)throw new Error(d?.message||'Subscription record update failed');return d}
export async function onRequestPost({request,env}){
 try{
  if(env.PLEZIAH_PAYMENTS_APPROVED!=='true'||env.PLEZIAH_PAYPAL_APPROVED!=='true')return json({error:'PayPal approval is not enabled.'},503);
  if(!env.PAYPAL_WEBHOOK_ID||!env.PAYPAL_CLIENT_ID||!env.PAYPAL_CLIENT_SECRET)return json({error:'Webhook configuration is incomplete.'},503);
  const event=await request.json(),headers=request.headers,access=await paypalToken(env),verification={
   auth_algo:headers.get('paypal-auth-algo'),cert_url:headers.get('paypal-cert-url'),transmission_id:headers.get('paypal-transmission-id'),
   transmission_sig:headers.get('paypal-transmission-sig'),transmission_time:headers.get('paypal-transmission-time'),webhook_id:env.PAYPAL_WEBHOOK_ID,webhook_event:event
  };
  const verified=await fetch(base(env)+'/v1/notifications/verify-webhook-signature',{method:'POST',headers:{authorization:'Bearer '+access,'content-type':'application/json'},body:JSON.stringify(verification)});
  const check=await verified.json().catch(()=>({}));if(!verified.ok||check.verification_status!=='SUCCESS')return json({error:'Webhook signature verification failed.'},400);
  const resource=event.resource||{},subId=String(resource.billing_agreement_id||resource.id||resource.subscription_id||resource.billing_info?.subscription_id||'');
  if(event.event_type==='BILLING.SUBSCRIPTION.ACTIVATED'){
   await db(env,'/rest/v1/pleziah_chat_subscriptions?provider_subscription_id=eq.'+encodeURIComponent(resource.id),{method:'PATCH',headers:{prefer:'return=minimal'},body:JSON.stringify({status:'active',current_period_start:new Date().toISOString(),current_period_end:resource.billing_info?.next_billing_time||null,updated_at:new Date().toISOString()})});
  }else if(event.event_type==='PAYMENT.SALE.COMPLETED'&&subId){
   const amount=Number(resource.amount?.total||resource.amount?.value||0),currency=resource.amount?.currency||resource.amount?.currency_code;
   if(amount!==4.99||currency!=='USD')return json({error:'Subscription payment amount did not match.'},400);
   await db(env,'/rest/v1/rpc/pleziah_activate_chat_subscription',{method:'POST',body:JSON.stringify({p_subscription_id:subId,p_event_id:String(event.id),p_paid_at:resource.create_time||new Date().toISOString(),p_period_end:null})});
  }else if(['BILLING.SUBSCRIPTION.CANCELLED','BILLING.SUBSCRIPTION.SUSPENDED','BILLING.SUBSCRIPTION.EXPIRED'].includes(event.event_type)){
   const status=event.event_type.endsWith('CANCELLED')?'cancelled':event.event_type.endsWith('SUSPENDED')?'past_due':'expired';
   await db(env,'/rest/v1/rpc/pleziah_update_chat_subscription_status',{method:'POST',body:JSON.stringify({p_subscription_id:resource.id,p_status:status,p_period_end:resource.billing_info?.next_billing_time||null})});
  }
  return json({ok:true,received:true});
 }catch(e){console.error('Pleziah PayPal webhook failed',e);return json({error:'Webhook processing failed.'},500)}
}
