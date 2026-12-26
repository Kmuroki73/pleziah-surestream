import {json,listR2VideoObjects,marketAllowed,r2Prefix,requirePleziahAdmin} from '../_lib/pleziah-r2.js';
const allowedExt=new Set(['mp4','m4v','mov','webm','jpg','jpeg','png','webp','avif']);
const mime=key=>{const ext=key.split('.').pop().toLowerCase();return ({mp4:'video/mp4',m4v:'video/x-m4v',mov:'video/quicktime',webm:'video/webm',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',avif:'image/avif'})[ext]||'application/octet-stream'};
function isToyKey(key,prefix){if(typeof key!=='string'||!key.startsWith(prefix+'toys/')||key.includes('..'))return false;return allowedExt.has(key.split('.').pop().toLowerCase())}
function isApproved(object){const meta=object.customMetadata||{};return meta.rightsConfirmed==='true'&&(!meta.moderation||meta.moderation==='approved')}
export async function onRequestGet({request,env}){
 try{
  if(!env.PLEZIAH_R2)return json({ok:false,error:'PLEZIAH_R2 bucket is not connected.'},503);
  const url=new URL(request.url),admin=url.searchParams.get('admin')==='1',key=url.searchParams.get('key'),prefix=r2Prefix(env);
  if(admin){if(!(await requirePleziahAdmin(request,env)))return json({ok:false,error:'Administrator access required.'},403)}
  else if(!marketAllowed(request,env))return json({ok:false,error:'Adult product media is not enabled for this market.'},451);
  if(key){
   if(!isToyKey(key,prefix))return json({ok:false,error:'Invalid product-media key.'},400);
   const metadata=await env.PLEZIAH_R2.head(key);if(!metadata)return json({ok:false,error:'Media not found.'},404);
   if(!admin&&!isApproved(metadata))return json({ok:false,error:'Media not found.'},404);
   const object=await env.PLEZIAH_R2.get(key);if(!object)return json({ok:false,error:'Media not found.'},404);
   const headers=new Headers({'content-type':object.httpMetadata?.contentType||mime(key),'cache-control':admin?'no-store':'public, max-age=0, must-revalidate','x-content-type-options':'nosniff','content-disposition':'inline'});
   if(object.size)headers.set('content-length',String(object.size));
   return new Response(object.body,{headers});
  }
  const objects=await listR2VideoObjects(env.PLEZIAH_R2,prefix+'toys/');
  const media=objects.filter(o=>isToyKey(o.key,prefix)).filter(isApproved).map(o=>({key:o.key,title:o.customMetadata?.title||o.key.split('/').pop(),caption:o.customMetadata?.caption||'',mediaType:o.key.match(/\.(mp4|m4v|mov|webm)$/i)?'video':'image',size:o.size||0,uploadedAt:o.uploaded?.toISOString?.()||null,url:'/api/toy-media?key='+encodeURIComponent(o.key)})).sort((a,b)=>String(b.uploadedAt||'').localeCompare(String(a.uploadedAt||'')));
  return json({ok:true,media});
 }catch(error){console.error('Pleziah toy media load failed',error);return json({ok:false,error:'Could not load product media.'},503)}
}
