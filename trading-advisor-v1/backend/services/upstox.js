const BASE="https://api.upstox.com";
const TOKEN=process.env.UPSTOX_ACCESS_TOKEN;
const INDEX_KEYS={NIFTY:"NSE_INDEX|Nifty 50",BANKNIFTY:"NSE_INDEX|Nifty Bank"};
function headers(){if(!TOKEN)throw new Error("Upstox access token is missing. Add UPSTOX_ACCESS_TOKEN in Render Environment.");return {Accept:"application/json","Content-Type":"application/json",Authorization:"Bearer "+TOKEN};}
async function request(path){
 const res=await fetch(BASE+path,{headers:headers(),signal:AbortSignal.timeout(15000)});
 const body=await res.json().catch(()=>({}));
 if(!res.ok||body.status==="error")throw new Error(body.errors?.[0]?.message||body.message||("Upstox API returned HTTP "+res.status));
 return body.data??body;
}
function dateInIndia(date){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(date);}
export function isUpstoxConfigured(){return Boolean(TOKEN);}
export async function getUpstoxCandles(underlying,style){
 const key=INDEX_KEYS[underlying];if(!key)throw new Error("Unsupported index.");
 const end=new Date(),from=new Date(end.getTime()-(style==="intraday"?29:700)*86400000);
 const unit=style==="intraday"?"minutes":"days",interval=style==="intraday"?"15":"1";
 const path="/v3/historical-candle/"+encodeURIComponent(key)+"/"+unit+"/"+interval+"/"+dateInIndia(end)+"/"+dateInIndia(from);
 const data=await request(path);
 return (data.candles||[]).map(r=>({time:r[0],open:Number(r[1]),high:Number(r[2]),low:Number(r[3]),close:Number(r[4]),volume:Number(r[5]||0),oi:Number(r[6]||0)})).filter(c=>[c.open,c.high,c.low,c.close].every(Number.isFinite));
}
export async function getUpstoxSpot(underlying){
 const key=INDEX_KEYS[underlying],q=new URLSearchParams({instrument_key:key});
 const data=await request("/v3/market-quote/ltp?"+q);
 const quote=Object.values(data)[0];
 if(!quote||!Number.isFinite(Number(quote.last_price)))throw new Error("Upstox returned no spot quote for "+underlying+".");
 return {lastPrice:Number(quote.last_price),fetchedAt:new Date().toISOString(),instrumentKey:key};
}
export async function getUpstoxOptionChain(underlying){
 const key=INDEX_KEYS[underlying],contractData=await request("/v2/option/contract?"+new URLSearchParams({instrument_key:key}));
 const today=dateInIndia(new Date());
 const expiry=[...new Set((contractData||[]).map(x=>x.expiry).filter(x=>x>=today))].sort()[0];
 if(!expiry)throw new Error("Upstox returned no upcoming option expiry for "+underlying+".");
 const chain=await request("/v2/option/chain?"+new URLSearchParams({instrument_key:key,expiry_date:expiry}));
 const lots=new Map((contractData||[]).filter(x=>x.expiry===expiry).map(x=>[x.instrument_key,Number(x.lot_size||x.minimum_lot||0)]));
 const contracts=(chain||[]).map(row=>({...row,call_options:row.call_options?{...row.call_options,lot_size:lots.get(row.call_options.instrument_key)||0}:row.call_options,put_options:row.put_options?{...row.put_options,lot_size:lots.get(row.put_options.instrument_key)||0}:row.put_options}));
 return {expiry,contracts};
}
