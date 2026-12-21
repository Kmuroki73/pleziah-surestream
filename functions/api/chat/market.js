// Country-aware display currency. Checkout and accounting remain USD until a
// payment provider explicitly supports local settlement for the detected market.
const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{"content-type":"application/json; charset=utf-8","cache-control":"public, max-age=900"}});
export async function onRequestGet({request,env}){
 const country=String(request.cf?.country||"ZZ").toUpperCase().slice(0,2);
 try{
  const url=String(env.SUPABASE_URL||"").trim(),key=String(env.SUPABASE_SERVICE_ROLE_KEY||env.SUPABASE_ANON_KEY||"").trim();
  if(url&&key){
   const r=await fetch(url+"/rest/v1/pleziah_country_settings?select=country_code,country_name,currency_code,fx_to_usd,enabled,payout_methods&country_code=eq."+encodeURIComponent(country)+"&enabled=eq.true&limit=1",{headers:{apikey:key}});
   const rows=await r.json().catch(()=>[]),row=rows?.[0];
   if(row?.fx_to_usd)return json({ok:true,countryCode:country,countryName:row.country_name,currencyCode:row.currency_code,rate:Number(row.fx_to_usd),rateSource:"admin-verified",payoutMethods:row.payout_methods||[],checkoutCurrency:"USD"});
  }
  if(country==="ZZ")return json({ok:true,countryCode:country,currencyCode:"USD",rate:1,rateSource:"fallback",checkoutCurrency:"USD"});
  const [countryResponse,rateResponse]=await Promise.all([
   fetch("https://restcountries.com/v3.1/alpha/"+encodeURIComponent(country)+"?fields=name,currencies"),
   fetch("https://open.er-api.com/v6/latest/USD")
  ]);
  if(!countryResponse.ok||!rateResponse.ok)throw new Error("Currency lookup unavailable");
  const countryData=await countryResponse.json(),rateData=await rateResponse.json();
  const currencyCode=Object.keys(countryData?.currencies||{})[0]||"USD",rate=Number(rateData?.rates?.[currencyCode]||0);
  if(!rate)throw new Error("No FX rate for detected country");
  return json({ok:true,countryCode:country,countryName:countryData?.name?.common||country,currencyCode,rate,rateSource:"live-reference-rate",rateDate:rateData?.time_last_update_utc||null,checkoutCurrency:"USD"});
 }catch{return json({ok:true,countryCode:country,currencyCode:"USD",rate:1,rateSource:"fallback",checkoutCurrency:"USD"})}
}
