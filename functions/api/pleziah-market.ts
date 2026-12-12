interface Env { PLEZIAH_ADULT_DISTRIBUTION_ENABLED?: string; PLEZIAH_ADULT_MARKETS?: string }
export const onRequestGet: PagesFunction<Env> = async ({request,env}) => {
  const cf=(request as Request & {cf?:{country?:string}}).cf;
  const country=(cf?.country||'').toUpperCase();
  const allowed=(env.PLEZIAH_ADULT_MARKETS||'ZA').split(',').map(x=>x.trim().toUpperCase()).filter(Boolean);
  const enabled=env.PLEZIAH_ADULT_DISTRIBUTION_ENABLED==='true'&&!!country&&allowed.includes(country);
  return Response.json({enabled,country:country||'unknown',market:enabled?'approved-market':'restricted'},{headers:{'cache-control':'no-store'}});
};
