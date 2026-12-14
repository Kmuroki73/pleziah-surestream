interface Env {
  PLEZIAH_ADULT_DISTRIBUTION_ENABLED?: string;
  PLEZIAH_ADULT_MARKETS?: string;
}
const clean = (value: string | null, max = 120) => (value || '').trim().slice(0, max);
export const onRequestGet: PagesFunction<Env> = async ({request,env}) => {
  const incoming = new URL(request.url);
  const cf = (request as Request & {cf?:{country?:string}}).cf;
  const country = (cf?.country || '').toUpperCase();
  const allowed = (env.PLEZIAH_ADULT_MARKETS || '').split(',').map(x=>x.trim().toUpperCase()).filter(Boolean);
  if (env.PLEZIAH_ADULT_DISTRIBUTION_ENABLED !== 'true' || !country || !allowed.includes(country)) {
    return Response.json({error:'This catalogue is not enabled for this location. Adult distribution requires approved age assurance and market clearance.'},{status:451,headers:{'cache-control':'no-store'}});
  }
  const params = incoming.searchParams;
  const page = Math.max(1,Math.min(50,Number(params.get('page') || 1)));
  const upstream = new URL('https://adultembed.com/api/v1/search');
  for (const key of ['query','tags','categories','performers','studios','orientation','content_type','sort','lang','min_duration','max_duration']) {
    const value = clean(params.get(key), key === 'query' ? 120 : 160);
    if (value) upstream.searchParams.set(key,value);
  }
  upstream.searchParams.set('quality','complete');
  upstream.searchParams.set('page',String(page));
  upstream.searchParams.set('per_page','24');
  const headers = new Headers({'Accept':'application/json','X-Site-URL':incoming.origin});
  try {
    const response = await fetch(upstream.toString(),{headers});
    const body = await response.text();
    return new Response(body,{status:response.status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'public, max-age=300','x-content-type-options':'nosniff'}});
  } catch {
    return Response.json({error:'Adult video catalogue is temporarily unavailable.'},{status:502,headers:{'cache-control':'no-store'}});
  }
};
