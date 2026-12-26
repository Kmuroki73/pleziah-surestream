const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
export async function onRequestPost({request,env}){try{
 const auth=request.headers.get('authorization')||'';if(!auth.startsWith('Bearer '))return json({error:'Sign in required.'},401);
 const base=String(env.SUPABASE_URL||'').replace(/\/+$/,''),anon=String(env.SUPABASE_ANON_KEY||''),key=String(env.SUPABASE_SERVICE_ROLE_KEY||'');
 const ar=await fetch(base+'/auth/v1/user',{headers:{apikey:anon,authorization:auth}});if(!ar.ok)return json({error:'Session expired.'},401);const user=await ar.json();
 const body=await request.json().catch(()=>({}));if(body.ageDeclared18Plus!==true||body.termsAccepted!==true)return json({error:'Age and terms confirmation required.'},400);
 const h={apikey:key,'content-type':'application/json',prefer:'resolution=merge-duplicates,return=minimal'};if(!key.startsWith('sb_secret_'))h.authorization='Bearer '+key;
 const r=await fetch(base+'/rest/v1/pleziah_member_consents',{method:'POST',headers:h,body:JSON.stringify({user_id:user.id,terms_version:'2026-12-26',privacy_version:'2026-12-26',age_declared_18_plus:true,accepted_at:new Date().toISOString(),source:'web'})});
 if(!r.ok)return json({error:'Could not save account consent.'},503);return json({ok:true});
}catch(e){console.error('Pleziah consent save failed',e);return json({error:'Could not save consent.'},500)}}
