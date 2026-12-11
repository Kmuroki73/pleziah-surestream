export async function onRequestGet({request,env}) {
  const headers={'content-type':'application/json; charset=utf-8','cache-control':'public, max-age=30, s-maxage=60'};
  const key=String(env.SPORTSRC_API_KEY||'').trim();
  if(!key)return new Response(JSON.stringify({error:'Live football data is not connected yet. Add SPORTSRC_API_KEY to Cloudflare Pages.'}),{status:503,headers});
  const url=new URL(request.url),date=url.searchParams.get('date')||new Date().toISOString().slice(0,10),sport=(url.searchParams.get('sport')||'football').toLowerCase(),allowed=['football','basketball','cricket','boxing','mma','tennis','motorsport','rugby'];
  if(!allowed.includes(sport))return new Response(JSON.stringify({error:'Unsupported sport.'}),{status:400,headers});
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return new Response(JSON.stringify({error:'date must use YYYY-MM-DD'}),{status:400,headers});
  try{
    const statuses=['inprogress','notstarted','finished'];
    const responses=await Promise.all(statuses.map(status=>{
      const api=new URL('https://api.sportsrc.org/v3/');
      api.searchParams.set('type','matches');api.searchParams.set('sport',sport);api.searchParams.set('status',status);api.searchParams.set('date',date);
      return fetch(api.toString(),{headers:{'X-API-KEY':key,Accept:'application/json'}});
    }));
    const failed=responses.find(r=>!r.ok);
    if(failed)return new Response(JSON.stringify({error:'The live football data provider rejected the request.',providerStatus:failed.status}),{status:failed.status===429?429:502,headers});
    const bodies=await Promise.all(responses.map(r=>r.json())),rows=[];
    for(const body of bodies)for(const group of Array.isArray(body?.data)?body.data:[])for(const match of Array.isArray(group?.matches)?group.matches:[]){
      const status=String(match.status||'').toLowerCase(),score=match.score||{};
      rows.push({id:String(match.id),competition:String(group.league?.name||'Football'),home:String(match.teams?.home?.name||''),away:String(match.teams?.away?.name||''),kickoff:Number(match.timestamp)?new Date(Number(match.timestamp)*1000).toISOString():null,status:/progress|live|playing/.test(status)?'LIVE':/finish|ended|complete/.test(status)?'FINISHED':'SCHEDULED',minute:match.minute??null,homeScore:typeof score.home==='number'?score.home:null,awayScore:typeof score.away==='number'?score.away:null});
    }
    const unique=Array.from(new Map(rows.filter(x=>x.home&&x.away).map(x=>[x.id,x])).values()).sort((a,b)=>{const order={LIVE:0,SCHEDULED:1,FINISHED:2};return order[a.status]-order[b.status]||String(a.kickoff||'').localeCompare(String(b.kickoff||''));});
    return new Response(JSON.stringify({matches:unique,sport,provider:'SportSRC',updatedAt:new Date().toISOString(),liveCount:unique.filter(x=>x.status==='LIVE').length}),{status:200,headers});
  }catch{return new Response(JSON.stringify({error:'Could not reach the live football data provider.'}),{status:502,headers});}
}
