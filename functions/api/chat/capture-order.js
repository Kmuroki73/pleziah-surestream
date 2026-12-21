// Captures only a server-created Pleziah chat package order and activates credits once.
const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const base=(env)=>env.PAYPAL_ENV==="live"?"https://api-m.paypal.com":env.PAYPAL_ENV==="sandbox"?"https://api-m.sandbox.paypal.com":null;
async function token(env){const b=base(env);if(!b)throw new Error("PAYPAL_ENV must be sandbox or live");const r=await fetch(b+"/v1/oauth2/token",{method:"POST",headers:{authorization:"Basic "+btoa(env.PAYPAL_CLIENT_ID+":"+env.PAYPAL_CLIENT_SECRET),"content-type":"application/x-www-form-urlencoded"},body:"grant_type=client_credentials"});const d=await r.json().catch(()=>({}));if(!r.ok||!d.access_token)throw new Error("PayPal authentication failed");return d.access_token}
async function db(env,path,init={}){const key=env.SUPABASE_SERVICE_ROLE_KEY;const h={apikey:key,"content-type":"application/json",...(init.headers||{})};if(key&&!key.startsWith("sb_secret_"))h.authorization="Bearer "+key;const r=await fetch(env.SUPABASE_URL+path,{...init,headers:h});const t=await r.text();let d=null;try{d=t?JSON.parse(t):null}catch{}if(!r.ok)throw new Error(d?.message||"Database request failed");return d}
export async function onRequestPost({request,env}){
 try{
  if(env.PLEZIAH_PAYMENTS_APPROVED!=="true"||env.PLEZIAH_PAYPAL_APPROVED!=="true")return json({ok:false,error:"Payment activation is disabled pending written PayPal approval."},503);
  const required=["PAYPAL_CLIENT_ID","PAYPAL_CLIENT_SECRET","SUPABASE_URL","SUPABASE_ANON_KEY","SUPABASE_SERVICE_ROLE_KEY"];if(required.some(k=>!String(env[k]||"").trim()))return json({ok:false,error:"Payment configuration is incomplete."},503);
  const auth=request.headers.get("authorization")||"";if(!auth.startsWith("Bearer "))return json({ok:false,error:"Sign in to verify checkout."},401);
  const ur=await fetch(env.SUPABASE_URL+"/auth/v1/user",{headers:{apikey:env.SUPABASE_ANON_KEY,authorization:auth}});if(!ur.ok)return json({ok:false,error:"Your session expired."},401);const user=await ur.json();
  const body=await request.json().catch(()=>({})),orderId=String(body.orderId||"").trim();if(!/^[A-Z0-9-]{8,80}$/.test(orderId))return json({ok:false,error:"Invalid order reference."},400);
  const b=base(env),access=await token(env),headers={authorization:"Bearer "+access};
  let r=await fetch(b+"/v2/checkout/orders/"+encodeURIComponent(orderId),{headers});let order=await r.json().catch(()=>({}));if(!r.ok)throw new Error("Could not retrieve PayPal order");
  const unit=order.purchase_units?.[0],packageId=String(unit?.reference_id||"").replace("PLEZIAH_CHAT:","");
  if(unit?.custom_id!==user.id||!["starter","plus","pro"].includes(packageId))return json({ok:false,error:"Order does not belong to this account."},403);
  const packages=await db(env,"/rest/v1/pleziah_chat_packages?select=id,price_usd,message_credits&id=eq."+encodeURIComponent(packageId)+"&is_active=eq.true&limit=1");
  const pending=await db(env,"/rest/v1/pleziah_chat_purchases?select=id,user_id,package_id,status,amount_usd&provider_order_id=eq."+encodeURIComponent(orderId)+"&user_id=eq."+encodeURIComponent(user.id)+"&limit=1");
  const pkg=packages?.[0],purchase=pending?.[0];
  if(!pkg||!purchase||purchase.package_id!==packageId||Number(unit?.amount?.value)!==Number(pkg.price_usd)||Number(purchase.amount_usd)!==Number(pkg.price_usd))return json({ok:false,error:"PayPal order does not match a pending Pleziah package purchase."},409);
  if(order.status==="APPROVED"){r=await fetch(b+"/v2/checkout/orders/"+encodeURIComponent(orderId)+"/capture",{method:"POST",headers:{...headers,"content-type":"application/json","PayPal-Request-Id":"capture-"+orderId}});order=await r.json().catch(()=>({}));if(!r.ok&&r.status!==422)throw new Error(order.message||"PayPal capture failed");if(r.status===422){r=await fetch(b+"/v2/checkout/orders/"+encodeURIComponent(orderId),{headers});order=await r.json().catch(()=>({}));}}
  const captured=order.purchase_units?.[0],capture=captured?.payments?.captures?.[0];
  if(order.status!=="COMPLETED"||capture?.status!=="COMPLETED"||captured?.custom_id!==user.id||captured?.reference_id!=="PLEZIAH_CHAT:"+packageId||captured?.amount?.currency_code!=="USD"||capture?.amount?.currency_code!=="USD"||Number(captured?.amount?.value)!==Number(capture?.amount?.value))return json({ok:false,error:"PayPal has not confirmed the exact package payment."},409);
  const result=await db(env,"/rest/v1/rpc/pleziah_activate_chat_purchase",{method:"POST",body:JSON.stringify({p_user_id:user.id,p_package_id:packageId,p_provider:"PayPal",p_order_id:orderId,p_capture_id:capture.id,p_country_code:String(request.cf?.country||"ZZ").slice(0,2)})});
  return json({ok:true,packageId,credits:Number(result?.credits||0),duplicate:!!result?.duplicate});
 }catch(e){console.error("Pleziah capture failed",e);return json({ok:false,error:e.message||"Could not verify payment"},500)}
}
