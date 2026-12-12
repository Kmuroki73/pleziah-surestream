import {authorized,getConnection,json} from './_shared';
export async function onRequestGet({request,env}:any){if(!await authorized(request,env))return json({error:'Studio access denied.'},401);try{const row=await getConnection(env);return json({connected:Boolean(row?.refresh_token_encrypted),channel:row?.channel_title||null});}catch(e:any){return json({error:e.message},503);}}
