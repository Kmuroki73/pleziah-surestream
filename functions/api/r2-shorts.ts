interface R2VideoObject { key:string; size:number; uploaded?:Date|string }
interface Env {
  PLEZIAH_R2?: {
    list(options?:{prefix?:string;limit?:number;cursor?:string}):Promise<{objects:R2VideoObject[];truncated:boolean;cursor?:string}>;
  };
}
const isVideo=(key:string)=>/\.(mp4|m4v|webm|mov)$/i.test(key);
export const onRequestGet:PagesFunction<Env>=async({env})=>{
  if(!env.PLEZIAH_R2){
    return Response.json({configured:false,items:[]},{status:503,headers:{'cache-control':'no-store'}});
  }
  try{
    const {objects=[]}=await env.PLEZIAH_R2.list({prefix:'shorts/',limit:100});
    const items=objects.filter(o=>o.key.startsWith('shorts/')&&!o.key.includes('..')&&isVideo(o.key))
      .sort((a,b)=>{
        const at=a.uploaded instanceof Date?a.uploaded.getTime():Date.parse(String(a.uploaded||''))||0;
        const bt=b.uploaded instanceof Date?b.uploaded.getTime():Date.parse(String(b.uploaded||''))||0;
        return bt-at;
      })
      .map(o=>({
        id:'r2-'+o.key,
        title:o.key.split('/').pop()?.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ')||'Pleziah Short',
        description:'Pleziah original Short.',
        url:'/api/r2-short?key='+encodeURIComponent(o.key),
        size:o.size,
        uploaded:o.uploaded instanceof Date?o.uploaded.toISOString():o.uploaded||null
      }));
    return Response.json({configured:true,items},{headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
  }catch{
    return Response.json({configured:false,items:[],error:'R2 media catalogue unavailable.'},{status:502,headers:{'cache-control':'no-store'}});
  }
};
