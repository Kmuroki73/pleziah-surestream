interface Env {
  ADULTEMBED_API_KEY?: string;
  PLEZIAH_ADULT_DISTRIBUTION_ENABLED?: string;
  PLEZIAH_ADULT_MARKETS?: string;
}
export const onRequestGet: PagesFunction<Env> = async ({request,env}) => {
  const incoming=new URL(request.url);
  const cf=(request as Request & {cf?:{country?:string}}).cf;
  const country=(cf?.country||'').toUpperCase();
  const allowed=(env.PLEZIAH_ADULT_MARKETS||'ZA').split(',').map(x=>x.trim().toUpperCase()).filter(Boolean);
  if(env.PLEZIAH_ADULT_DISTRIBUTION_ENABLED!=='true'||!country||!allowed.includes(country)){
    return Response.json({error:'This catalogue is not enabled for this location. Adult distribution is activated market by market after legal and age-assurance approval.'},{status:451,headers:{'cache-control':'no-store'}});
  }
  const query=(incoming.searchParams.get('query')||'').slice(0,120);
  const page=Math.max(1,Math.min(50,Number(incoming.searchParams.get('page')||1)));
  const upstream=new URL('https://adultembed.com/api/v1/search');
  if(query)upstream.searchParams.set('query',query);
  upstream.searchParams.set('quality','complete');
  upstream.searchParams.set('page',String(page));
  upstream.searchParams.set('per_page','24');
  const headers=new Headers({'Accept':'application/json','X-Site-URL':incoming.origin});
  if(env.ADULTEMBED_API_KEY)headers.set('X-API-Key',env.ADULTEMBED_API_KEY);
  try{
    const response=await fetch(upstream.toString(),{headers});
    const body=await response.text();
    return new Response(body,{status:response.status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'public, max-age=300','access-control-allow-origin':incoming.origin}});
  }catch{
    return Response.json({error:'Adult video catalogue is temporarily unavailable.'},{status:502});
  }
};
