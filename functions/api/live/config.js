const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
export async function onRequestGet({env}){
 const providerConfigured=Boolean(env.PLEZIAH_LIVE_PROVIDER&&env.PLEZIAH_LIVE_INGEST_URL&&env.PLEZIAH_LIVE_STREAM_KEY);
 return json({
  ok:true,
  providerConfigured,
  broadcastEnabled:false,
  provider:providerConfigured?String(env.PLEZIAH_LIVE_PROVIDER):null,
  status:providerConfigured?'ready_for_provider':'provider_required',
  requirements:['provider_session_creation','creator_authorization','secure_ingest','viewer_playback']
 });
}
