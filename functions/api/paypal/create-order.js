const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
async function paypalToken(env){const response=await fetch('https://api-m.paypal.com/v1/oauth2/token',{method:'POST',headers:{authorization:'Basic '+btoa(env.PAYPAL_CLIENT_ID+':'+env.PAYPAL_CLIENT_SECRET),'content-type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials'});const data=await response.json().catch(()=>null);if(!response.ok||!data?.access_token)throw new Error('PayPal authentication failed. Check the live API credentials.');return data.access_token}
export async function onRequestPost({request,env}){
 try{
  const required=['PAYPAL_CLIENT_ID','PAYPAL_CLIENT_SECRET','SUPABASE_URL','SUPABASE_ANON_KEY'];
  if(env.PAYPAL_ENV!=='live'||required.some(key=>!String(env[key]||'').trim()))return json({ok:false,error:'PayPal Live and Supabase server settings are not configured.'},503);
  const authorization=request.headers.get('authorization')||'';if(!authorization.startsWith('Bearer '))return json({ok:false,error:'Sign in before purchasing VIP.'},401);
  const authResponse=await fetch(env.SUPABASE_URL+'/auth/v1/user',{headers:{apikey:env.SUPABASE_ANON_KEY,authorization}});
  if(!authResponse.ok)return json({ok:false,error:'Your session has expired. Sign in again.'},401);
  const user=await authResponse.json(),access=await paypalToken(env);
  const reference='PLZVIP-'+crypto.randomUUID().replace(/-/g,'').slice(0,18).toUpperCase();
  const response=await fetch('https://api-m.paypal.com/v2/checkout/orders',{method:'POST',headers:{authorization:'Bearer '+access,'content-type':'application/json','PayPal-Request-Id':reference},body:JSON.stringify({
   intent:'CAPTURE',
   purchase_units:[{reference_id:'PLEZIAH-VIP',custom_id:user.id,invoice_id:reference,description:'Pleziah VIP supporter membership',payee:{email_address:'owenroki73@gmail.com'},amount:{currency_code:'USD',value:'2.99'}}],
   payment_source:{paypal:{experience_context:{brand_name:'Pleziah',user_action:'PAY_NOW',shipping_preference:'NO_SHIPPING',return_url:'https://pleziah.top/?paypal=success',cancel_url:'https://pleziah.top/?paypal=cancelled'}}}
  })});
  const order=await response.json().catch(()=>null);if(!response.ok||!order?.id)throw new Error(order?.message||'PayPal could not create the order.');
  const approvalUrl=order.links?.find(link=>link.rel==='approve')?.href;if(!approvalUrl||!/^https:\/\/www\.paypal\.com\//i.test(approvalUrl))throw new Error('PayPal approval link was not returned.');
  return json({ok:true,orderID:order.id,approvalUrl});
 }catch(error){console.error('Pleziah PayPal create order failed',error);return json({ok:false,error:error.message||'Could not start PayPal checkout.'},500)}
}
