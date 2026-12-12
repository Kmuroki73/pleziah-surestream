const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
async function paypalToken(env){const r=await fetch('https://api-m.paypal.com/v1/oauth2/token',{method:'POST',headers:{authorization:'Basic '+btoa(env.PAYPAL_CLIENT_ID+':'+env.PAYPAL_CLIENT_SECRET),'content-type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials'});const d=await r.json().catch(()=>null);if(!r.ok||!d?.access_token)throw new Error('PayPal authentication failed.');return d.access_token}
export async function onRequestPost({request,env}){
 try{
  const required=['PAYPAL_CLIENT_ID','PAYPAL_CLIENT_SECRET','SUPABASE_URL','SUPABASE_ANON_KEY'];
  if(env.PAYPAL_ENV!=='live'||required.some(k=>!String(env[k]||'').trim()))return json({error:'PayPal Live and Supabase settings are not configured.'},503);
  const authorization=request.headers.get('authorization')||'';if(!authorization.startsWith('Bearer '))return json({error:'Sign in before continuing.'},401);
  const auth=await fetch(env.SUPABASE_URL+'/auth/v1/user',{headers:{apikey:env.SUPABASE_ANON_KEY,authorization}});if(!auth.ok)return json({error:'Your session has expired. Sign in again.'},401);
  const user=await auth.json(),body=await request.json().catch(()=>({})),kind=body.kind==='feed_pass'?'feed_pass':'creator_dm',creatorId=String(body.creatorId||'').trim();
  if(kind==='creator_dm'&&!/^[0-9a-f-]{36}$/i.test(creatorId))return json({error:'Choose a valid creator.'},400);
  const access=await paypalToken(env),reference='PLZ-'+kind.toUpperCase()+'-'+crypto.randomUUID().replace(/-/g,'').slice(0,16).toUpperCase();
  const response=await fetch('https://api-m.paypal.com/v2/checkout/orders',{method:'POST',headers:{authorization:'Bearer '+access,'content-type':'application/json','PayPal-Request-Id':reference},body:JSON.stringify({intent:'CAPTURE',purchase_units:[{reference_id:'PLEZIAH-'+kind.toUpperCase(),custom_id:user.id,invoice_id:reference,description:kind==='feed_pass'?'Pleziah one-dollar feed pass':'Pleziah creator DM access',payee:{email_address:'owenroki73@gmail.com'},amount:{currency_code:'USD',value:'1.00'},items:[{name:kind==='feed_pass'?'Pleziah feed pass':'Creator DM access',quantity:'1',unit_amount:{currency_code:'USD',value:'1.00'}}]}],payment_source:{paypal:{experience_context:{brand_name:'Pleziah',user_action:'PAY_NOW',shipping_preference:'NO_SHIPPING',return_url:'https://pleziah.top/?paypal=dm-success',cancel_url:'https://pleziah.top/?paypal=cancelled'}}}})});
  const order=await response.json().catch(()=>null);if(!response.ok||!order?.id)throw new Error(order?.message||'PayPal could not create the order.');
  const approvalUrl=order.links?.find(x=>x.rel==='approve')?.href;if(!approvalUrl||!/^https:\/\/www\.paypal\.com\//i.test(approvalUrl))throw new Error('PayPal approval link was not returned.');
  return json({ok:true,orderID:order.id,approvalUrl,kind,creatorId});
 }catch(e){console.error('Pleziah $1 PayPal order failed',e);return json({error:e.message||'Could not start PayPal checkout.'},500)}
}