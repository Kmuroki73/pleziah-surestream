interface R2VideoObject { key:string; size:number; uploaded?:Date|string }
interface Env {
  PLEZIAH_R2?: {
    list(options?:{prefix?:string;limit?:number;cursor?:string}):Promise<{objects:R2VideoObject[];truncated:boolean;cursor?:string}>;
  };
}
const categories:Record<string,string|undefined>={shorts:'shorts/',toys:'toys/',models:'models/',stories:'stories/',all:undefined};
const videoPattern=/\.(mp4|m4v|webm|mov)$/i;
const categoryOf=(key:string)=>{
  const first=key.split('/')[0].toLowerCase();
  return ['shorts','toys','models','stories'].includes(first)?first:(key.includes('/')?'other':'shorts');
};
export const onRequestGet:PagesFunction<Env>=async({request,env})=>{
  const url=new URL(request.url);
  const category=(url.searchParams.get('category')||'shorts').toLowerCase();
  if(!(category in categories))return Response.json({configured:false,items:[],error:'Unknown media category.'},{status:400});
  if(!env.PLEZIAH_R2)return Response.json({configured:false,items:[]},{status:503,headers:{'cache-control':'no-store'}});
  try{
    const limit=Math.max(1,Math.min(100,Number(url.searchParams.get('limit')||100)));
    const cursor=url.searchParams.get('cursor')||undefined;
    const options:{prefix?:string;limit:number;cursor?:string}={limit};
    const prefix=categories[category];
    if(prefix)options.prefix=prefix;
    if(cursor)options.cursor=cursor;
    const result=await env.PLEZIAH_R2.list(options);
    const items=(result.objects||[])
      .filter(o=>!o.key.includes('..')&&!o.key.includes('\\')&&videoPattern.test(o.key))
      .filter(o=>category==='all'?categoryOf(o.key)!=='other':categoryOf(o.key)===category)
      .sort((a,b)=>{
        const at=a.uploaded instanceof Date?a.uploaded.getTime():Date.parse(String(a.uploaded||''))||0;
        const bt=b.uploaded instanceof Date?b.uploaded.getTime():Date.parse(String(b.uploaded||''))||0;
        return bt-at;
      })
      .map(o=>{
        const folder=categoryOf(o.key);
        const name=o.key.split('/').pop()||'Pleziah Short';
        return {
          id:'r2-'+o.key,
          title:name.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' '),
          description:'Pleziah original video.',
          category:folder,
          tags:[folder],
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
