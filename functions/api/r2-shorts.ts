interface R2VideoObject { key:string; size:number; uploaded?:Date|string }
interface Env {
  PLEZIAH_R2?: {
    list(options?:{limit?:number;cursor?:string}):Promise<{objects:R2VideoObject[];truncated:boolean;cursor?:string}>;
  };
}
const allowedCategories=['shorts','toys','models','stories','all'];
const videoPattern=/\.(mp4|m4v|webm|mov)$/i;
const categoryOf=(key:string)=>{
  const parts=key.split('/').filter(Boolean).map(part=>part.toLowerCase());
  const folders=parts.slice(0,-1);
  const name=parts[parts.length-1]||'';
  if(folders.some(part=>['toys','toy','shop','shops','products','product-videos'].includes(part))||/\b(toy|toys|product|products|wellness|shop)\b/.test(name))return 'toys';
  if(folders.some(part=>['models','model','creators','creator'].includes(part)))return 'models';
  if(folders.some(part=>['stories','story'].includes(part)))return 'stories';
  return 'shorts';
};
export const onRequestGet:PagesFunction<Env>=async({request,env})=>{
  const url=new URL(request.url);
  const category=(url.searchParams.get('category')||'shorts').toLowerCase();
  if(!allowedCategories.includes(category))return Response.json({configured:false,items:[],error:'Unknown media category.'},{status:400});
  if(!env.PLEZIAH_R2)return Response.json({configured:false,items:[]},{status:503,headers:{'cache-control':'no-store'}});
  try{
    const limit=Math.max(1,Math.min(100,Number(url.searchParams.get('limit')||100)));
    const cursor=url.searchParams.get('cursor')||undefined;
    const result=await env.PLEZIAH_R2.list({limit,...(cursor?{cursor}:{})});
    const items=(result.objects||[])
      .filter(o=>!o.key.includes('..')&&!o.key.includes('\\')&&videoPattern.test(o.key))
      .map(o=>({...o,category:categoryOf(o.key)}))
      .filter(o=>category==='all'||o.category===category)
      .sort((a,b)=>{
        const at=a.uploaded instanceof Date?a.uploaded.getTime():Date.parse(String(a.uploaded||''))||0;
        const bt=b.uploaded instanceof Date?b.uploaded.getTime():Date.parse(String(b.uploaded||''))||0;
        return bt-at;
      })
      .map(o=>{
        const name=o.key.split('/').pop()||'Pleziah Short';
        return {
          id:'r2-'+o.key,
          title:name.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' '),
          description:o.category==='toys'?'Pleziah product and wellness video.':'Pleziah original video.',
          category:o.category,
          tags:[o.category],
          url:'/api/r2-short?key='+encodeURIComponent(o.key),
          size:o.size,
          uploaded:o.uploaded instanceof Date?o.uploaded.toISOString():o.uploaded||null
        };
      });
    return Response.json({configured:true,category,items,count:items.length,hasMore:result.truncated,nextCursor:result.truncated?result.cursor:null},{headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
  }catch{
    return Response.json({configured:false,items:[],error:'R2 media catalogue unavailable.'},{status:502,headers:{'cache-control':'no-store'}});
  }
};
