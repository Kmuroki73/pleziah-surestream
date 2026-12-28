interface R2Body {
  body?:ReadableStream<Uint8Array>;
  size:number;
  httpMetadata?:{contentType?:string};
  httpEtag?:string;
}
interface Env {
  PLEZIAH_R2?: {
    get(key:string,options?:{range?:{offset:number;length:number}}):Promise<R2Body|null>;
  };
}
const mime=(key:string)=>{
  const ext=key.split('.').pop()?.toLowerCase();
  if(ext==='webm')return 'video/webm';
  if(ext==='mov')return 'video/quicktime';
  return 'video/mp4';
};
const rangeFor=(header:string,size:number)=>{
  const m=/^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if(!m||(!m[1]&&!m[2]))return null;
  let start:number,end:number;
  if(!m[1]){
    const suffix=Number(m[2]);
    if(!Number.isFinite(suffix)||suffix<=0)return null;
    start=Math.max(0,size-suffix);end=size-1;
  }else{
    start=Number(m[1]);end=m[2]?Math.min(Number(m[2]),size-1):size-1;
  }
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start)return null;
  return {offset:start,length:end-start+1};
};
export const onRequestGet:PagesFunction<Env>=async({request,env})=>{
  const key=new URL(request.url).searchParams.get('key')||'';
  if(!env.PLEZIAH_R2)return new Response('R2 media binding is not configured.',{status:503});
  if(!key.startsWith('shorts/')||key.includes('..')||key.includes('\\')||! /\.(mp4|m4v|webm|mov)$/i.test(key)){
    return new Response('Not found.',{status:404});
  }
  try{
    const rawRange=request.headers.get('Range');
    const range=rawRange?rangeFor(rawRange,Number.MAX_SAFE_INTEGER):null;
    // Determine full object metadata first so byte ranges are checked against its real size.
    const full=await env.PLEZIAH_R2.get(key);
    if(!full||!full.body)return new Response('Not found.',{status:404});
    const actualRange=rawRange?rangeFor(rawRange,full.size):null;
    if(rawRange&&!actualRange)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${full.size}`,'Accept-Ranges':'bytes'}});
    const object=actualRange?await env.PLEZIAH_R2.get(key,{range:actualRange}):full;
    if(!object||!object.body)return new Response('Not found.',{status:404});
    const headers=new Headers({
      'content-type':object.httpMetadata?.contentType||mime(key),
      'accept-ranges':'bytes',
      'cache-control':'public, max-age=86400',
      'x-content-type-options':'nosniff',
      'content-disposition':'inline'
    });
    if(object.httpEtag)headers.set('etag',object.httpEtag);
    if(actualRange){
      headers.set('content-length',String(actualRange.length));
      headers.set('content-range',`bytes ${actualRange.offset}-${actualRange.offset+actualRange.length-1}/${full.size}`);
      return new Response(object.body,{status:206,headers});
    }
    headers.set('content-length',String(full.size));
    return new Response(full.body,{status:200,headers});
  }catch{
    return new Response('R2 video could not be read.',{status:502});
  }
};
