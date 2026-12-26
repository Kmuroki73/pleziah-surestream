import {json,r2Prefix,requirePleziahAdmin} from '../../_lib/pleziah-r2.js';
const safeName=value=>String(value||'media').normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/-+/g,'-').replace(/^[-.]+|[-.]+$/g,'').slice(0,100)||'media';
const allowed=new Set(['video/mp4','video/quicktime','video/webm','video/x-m4v','image/jpeg','image/png','image/webp','image/avif']);
export async function onRequestPost({request,env}){
 try{
  if(!(await requirePleziahAdmin(request,env)))return json({ok:false,error:'Pleziah administrator access required.'},403);
  if(!env.PLEZIAH_R2)return json({ok:false,error:'PLEZIAH_R2 bucket is not connected.'},503);
  const form=await request.formData(),file=form.get('file'),lane=String(form.get('lane')||''),title=String(form.get('title')||'').trim().slice(0,160),caption=String(form.get('caption')||'').trim().slice(0,1000);
  if(!(file instanceof File)||!['models','shorts','toys'].includes(lane))return json({ok:false,error:'Choose a file and a valid media section.'},400);
  if(!allowed.has(file.type))return json({ok:false,error:'Use MP4, MOV, WebM, JPEG, PNG, WebP or AVIF media.'},415);
  const isImage=file.type.startsWith('image/');if(isImage&&lane!=='toys')return json({ok:false,error:'Images can be uploaded to Toys only. Model and Shorts lanes accept video.'},400);
  if(!isImage&&file.size>80*1024*1024)return json({ok:false,error:'Video file exceeds the 80 MB upload limit.'},413);
  if(isImage&&file.size>20*1024*1024)return json({ok:false,error:'Image file exceeds the 20 MB upload limit.'},413);
  const ext=(file.name.split('.').pop()||'').toLowerCase(),allowedExt=isImage?['jpg','jpeg','png','webp','avif']:['mp4','mov','webm','m4v'];
  if(!allowedExt.includes(ext))return json({ok:false,error:'File extension and content type do not match the accepted formats.'},415);
  const prefix=r2Prefix(env),key=prefix+lane+'/'+Date.now()+'-'+crypto.randomUUID().slice(0,8)+'-'+safeName(file.name);
  await env.PLEZIAH_R2.put(key,file.stream(),{httpMetadata:{contentType:file.type,cacheControl:'private, max-age=0, no-store'},customMetadata:{title:title||file.name.replace(/\.[^.]+$/,''),caption,lane,moderation:'approved',rightsConfirmed:String(form.get('rightsConfirmed')==='true'),uploadedBy:'admin'}});
  return json({ok:true,key,lane,title:title||file.name,contentType:file.type,size:file.size,moderation:'pending_review'});
 }catch(error){console.error('Pleziah media upload failed',error);return json({ok:false,error:error instanceof Error?error.message:'Could not upload the media.'},500)}
}
