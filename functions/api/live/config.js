const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
export async function onRequestGet({env}){const ready=Boolean(env.PLEZIAH_LIVE_PROVIDER&&env.PLEZIAH_LIVE_INGEST_URL&&env.PLEZIAH_LIVE_STREAM_KEY);return json({ok:true,ready,provider:ready?String(env.PLEZIAH_LIVE_PROVIDER):null});}
