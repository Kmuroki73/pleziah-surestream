const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
async function serviceDb(env,path,init={}){const key=env.SUPABASE_SERVICE_ROLE_KEY,h={apikey:key,"content-type":"application/json",...(init.headers||{})};if(key&&!key.startsWith("sb_secret_"))h.authorization="Bearer "+key;const r=await fetch(env.SUPABASE_URL+path,{...init,headers:h}),t=await r.text();let d=null;try{d=t?JSON.parse(t):null}catch{}if(!r.ok)throw new Error(d?.message||"Reward funding record failed");return d}
export async function onRequestPost({request,env}){try{
 if(!env.SUPABASE_URL||!env.SUPABASE_ANON_KEY||!env.SUPABASE_SERVICE_ROLE_KEY)return json({ok:false,error:"Finance service is not configured."},503);
 const auth=request.headers.get("authorization")||"";if(!auth.startsWith("Bearer "))return json({ok:false,error:"Admin sign-in required."},401);
 const userResponse=await fetch(env.SUPABASE_URL+"/auth/v1/user",{headers:{apikey:env.SUPABASE_ANON_KEY,authorization:auth}});if(!userResponse.ok)return json({ok:false,error:"Your session expired."},401);
 const user=await userResponse.json(),adminResponse=await fetch(env.SUPABASE_URL+"/rest/v1/rpc/is_pleziah_admin",{method:"POST",headers:{apikey:env.SUPABASE_ANON_KEY,authorization:auth,"content-type":"application/json"},body:"{}"});
 if(!adminResponse.ok||await adminResponse.json()!==true)return json({ok:false,error:"Administrator access required."},403);
 const body=await request.json().catch(()=>({})),amount=Number(body.amountUsd),sourceType=String(body.sourceType||""),reference=String(body.sourceReference||"").trim();
 if(body.confirmed!==true||!Number.isFinite(amount)||amount<=0||amount>100000||!["sponsor","advertising","creator_revenue","owner_funding","other"].includes(sourceType)||reference.length<4||reference.length>180)return json({ok:false,error:"Enter a valid cleared-funds amount, source and reference, and confirm funds have settled."},400);
 const result=await serviceDb(env,"/rest/v1/rpc/pleziah_add_reward_funding",{method:"POST",body:JSON.stringify({p_source_type:sourceType,p_source_reference:reference,p_amount_usd:amount})});
 return json({ok:true,result,recordedBy:user.id});
 }catch(e){console.error("Pleziah reward funding admin action failed",e);return json({ok:false,error:e.message||"Could not record funding"},500)}}
