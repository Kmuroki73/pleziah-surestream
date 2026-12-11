const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
async function paypalToken(env){const response=await fetch('https://api-m.paypal.com/v1/oauth2/token',{method:'POST',headers:{authorization:'Basic '+btoa(env.PAYPAL_CLIENT_ID+':'+env.PAYPAL_CLIENT_SECRET),'content-type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials'});const data=await response.json().catch(()=>null);if(!response.ok||!data?.access_token)throw new Error('PayPal authentication failed.');return data.access_token}
async function savePaid(env,userId,orderId,captureId){
 const headers={apikey:env.SUPABASE_SERVICE_ROLE_KEY,'content-type':'application/json',prefer:'resolution=merge-duplicates,return=minimal'};
 const payment=await fetch(env.SUPABASE_URL+'/rest/v1/pleziah_payments?on_conflict=paypal_order_id',{method:'POST',headers,body:JSON.stringify({user_id:userId,paypal_order_id:orderId,paypal_capture_id:captureId,amount:2.99,currency:'USD',recipient_email:'owenroki73@gmail.com',status:'COMPLETED'})});
 if(!payment.ok)throw new Error('Payment verified, but saving the membership failed. Contact Pleziah support.');
 const membership=await fetch(env.SUPABASE_URL+'/rest/v1/pleziah_memberships?on_conflict=user_id',{method:'POST',headers,body:JSON.stringify({user_id:userId,status:'active',paypal_order_id:orderId,amount:2.99,currency:'USD',updated_at:new Date().toISOString()})});
 if(!membership.ok)throw new Error('Payment verified, but activating VIP failed. Contact Pleziah support.');
}
export async function onRequestPost({request,env}){
 try{
  const required=['PAYPAL_CLIENT_ID','PAYPAL_CLIENT_SECRET','SUPABASE_URL','SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY'];
  if(env.PAYPAL_ENV!=='live'||required.some(key=>!String(env[key]||'').trim()))return json({ok:false,error:'PayPal Live and Supabase server settings are not configured.'},503);
  const authorization=request.headers.get('authorization')||'';if(!authorization.startsWith('Bearer '))return json({ok:false,error:'Sign in to verify VIP.'},401);
  const authResponse=await fetch(env.SUPABASE_URL+'/auth/v1/user',{headers:{apikey:env.SUPABASE_ANON_KEY,authorization}});
  if(!authResponse.ok)return json({ok:false,error:'Your session has expired.'},401);
  const user=await authResponse.json(),body=await request.json().catch(()=>({})),orderId=String(body.orderID||'').trim();
  if(!/^[A-Z0-9-]{8,80}$/.test(orderId))return json({ok:false,error:'Invalid PayPal order reference.'},400);
  const access=await paypalToken(env),headers={authorization:'Bearer '+access};
  let response=await fetch('https://api-m.paypal.com/v2/checkout/orders/'+encodeURIComponent(orderId),{headers});
  let order=await response.json().catch(()=>null);if(!response.ok)throw new Error('Could not retrieve the PayPal order.');
  if(order.status==='APPROVED'){
   response=await fetch('https://api-m.paypal.com/v2/checkout/orders/'+encodeURIComponent(orderId)+'/capture',{method:'POST',headers:{...headers,'content-type':'application/json','PayPal-Request-Id':'capture-'+orderId}});
   order=await response.json().catch(()=>null);if(!response.ok&&response.status!==422)throw new Error(order?.message||'PayPal capture failed.');
   if(response.status===422){const check=await fetch('https://api-m.paypal.com/v2/checkout/orders/'+encodeURIComponent(orderId),{headers});order=await check.json().catch(()=>null);if(!check.ok)throw new Error('Could not verify the existing capture.');}
  }
  const unit=order.purchase_units?.[0],capture=unit?.payments?.captures?.[0],payee=unit?.payee?.email_address;
  if(order.status!=='COMPLETED'||capture?.status!=='COMPLETED'||unit?.reference_id!=='PLEZIAH-VIP'||unit?.custom_id!==user.id||unit?.amount?.currency_code!=='USD'||Number(unit?.amount?.value)!==2.99||capture?.amount?.currency_code!=='USD'||Number(capture?.amount?.value)!==2.99||String(payee||'').toLowerCase()!=='owenroki73@gmail.com')return json({ok:false,error:'The PayPal transaction did not match the Pleziah VIP order.'},400);
  await savePaid(env,user.id,orderId,capture.id);
  return json({ok:true,status:'COMPLETED',vip:true});
 }catch(error){console.error('Pleziah PayPal capture failed',error);return json({ok:false,error:error.message||'Could not verify PayPal payment.'},400)}
}
