interface Env {
  PLEZIAH_ADULT_DISTRIBUTION_ENABLED?: string;
  PLEZIAH_ADULT_MARKETS?: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
}
const clean = (value: string | null, max = 120) => (value || '').trim().slice(0, max);
const json = (data: unknown, status = 200) => Response.json(data, {status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
async function isOwnerAdmin(request:Request,env:Env):Promise<boolean>{
  const base=String(env.SUPABASE_URL||'').trim().replace(/\/+$/,'');
  const key=String(env.SUPABASE_ANON_KEY||env.SUPABASE_PUBLISHABLE_KEY||'').trim();
  const authorization=request.headers.get('authorization')||'';
  if(!base||!key||!authorization.startsWith('Bearer '))return false;
  try{
    const auth=await fetch(base+'/auth/v1/user',{headers:{apikey:key,authorization}});
    if(!auth.ok)return false;
    const user=await auth.json() as {email?:string};
    if(String(user.email||'').toLowerCase()!=='owenroki73@gmail.com')return false;
    const admin=await fetch(base+'/rest/v1/rpc/is_pleziah_admin',{method:'POST',headers:{apikey:key,authorization,'content-type':'application/json',accept:'application/json'},body:'{}'});
    if(!admin.ok)return false;
    return (await admin.json())===true;
  }catch{return false;}
}
export const onRequestGet: PagesFunction<Env> = async ({request,env}) => {
  const incoming = new URL(request.url);
  const preview = incoming.searchParams.get('preview') === 'owner';
  const cf = (request as Request & {cf?:{country?:string}}).cf;
  const country = (cf?.country || '').toUpperCase();
  const allowed = (env.PLEZIAH_ADULT_MARKETS || '').split(',').map(x=>x.trim().toUpperCase()).filter(Boolean);

  // Private test access requires a valid Supabase session and the registered Pleziah admin owner.
  // It does not change or weaken the normal public market/age-assurance gate.
  if(preview){
    const owner=await isOwnerAdmin(request,env);
    if(!owner)return json({error:'Private test access is restricted to the registered Pleziah owner account.'},403);
  }else if (env.PLEZIAH_ADULT_DISTRIBUTION_ENABLED !== 'true' || !country || !allowed.includes(country)) {
    return json({error:'This catalogue is not enabled for this location. Adult distribution requires approved age assurance and market clearance.'},451);
  }

  const params = incoming.searchParams;
  const page = Math.max(1,Math.min(50,Number(params.get('page') || 1)));
  const perPage = Math.max(1,Math.min(24,Number(params.get('per_page') || 24)));
  const upstream = new URL('https://adultembed.com/api/v1/search');
  for (const key of ['query','tags','categories','performers','studios','orientation','content_type','sort','lang','min_duration','max_duration']) {
    const value = clean(params.get(key), key === 'query' ? 120 : 160);
    if (value) upstream.searchParams.set(key,value);
  }
  upstream.searchParams.set('quality','complete');
  upstream.searchParams.set('sort',clean(params.get('sort'),30)||'newest');
  upstream.searchParams.set('page',String(page));
  upstream.searchParams.set('per_page',String(perPage));
  const headers = new Headers({'Accept':'application/json','X-Site-URL':incoming.origin});
  try {
    const response = await fetch(upstream.toString(),{headers});
    const body = await response.text();
    return new Response(body,{status:response.status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff'}});
  } catch {
    return json({error:'Adult video catalogue is temporarily unavailable.'},502);
  }
};
