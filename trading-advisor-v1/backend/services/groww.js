const BASE = "https://api.groww.in/v1";
const TOKEN = process.env.GROWW_ACCESS_TOKEN;
function headers() {
  if (!TOKEN) throw new Error("Groww API is not connected. Add GROWW_ACCESS_TOKEN in Render Environment.");
  return { Accept:"application/json", Authorization:`Bearer ${TOKEN}`, "X-API-VERSION":"1.0" };
}
async function request(path) {
  const response = await fetch(`${BASE}${path}`, { headers:headers(), signal:AbortSignal.timeout(12000) });
  const body = await response.json().catch(()=>({}));
  if (!response.ok || body.status === "FAILURE") throw new Error(body?.error?.message || `Groww API request failed (${response.status})`);
  return body.payload ?? body;
}
function istString(date) {
  const d=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
  const t=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).format(date);
  return d+" "+t;
}
export function isGrowwConfigured(){return Boolean(TOKEN);}
export async function getGrowwCandles(underlying,interval){
  const days={"15minute":85,"60minute":170,"1day":700}[interval];
  if(!days)throw new Error("Unsupported candle interval");
  const end=new Date(),start=new Date(end.getTime()-days*86400000);
  const symbol=underlying==="BANKNIFTY"?"NSE-BANKNIFTY":"NSE-NIFTY";
  const q=new URLSearchParams({exchange:"NSE",segment:"CASH",groww_symbol:symbol,start_time:istString(start),end_time:istString(end),candle_interval:interval});
  const data=await request("/historical/candles?"+q);
  return (data.candles||[]).map(r=>({time:r[0],open:+r[1],high:+r[2],low:+r[3],close:+r[4],volume:+(r[5]||0)})).filter(c=>[c.open,c.high,c.low,c.close].every(Number.isFinite));
}
export async function getGrowwQuote(underlying){
  const q=new URLSearchParams({exchange:"NSE",segment:"CASH",trading_symbol:underlying});
  return request("/live-data/quote?"+q);
}
export async function getNearestExpiry(underlying){
  const now=new Date(), today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata"}).format(now);
  const months=[new Date(now.getFullYear(),now.getMonth(),1),new Date(now.getFullYear(),now.getMonth()+1,1)];
  const all=[];
  for(const date of months){
    const q=new URLSearchParams({exchange:"NSE",underlying_symbol:underlying,year:String(date.getFullYear()),month:String(date.getMonth()+1)});
    const data=await request("/historical/expiries?"+q);
    all.push(...(data.expiries||[]));
  }
  const expiry=all.filter(x=>x>=today).sort()[0];
  if(!expiry)throw new Error("No upcoming expiry returned by Groww.");
  return expiry;
}
export async function getGrowwOptionChain(underlying,expiry){
  return request("/option-chain/exchange/NSE/underlying/"+encodeURIComponent(underlying)+"?expiry_date="+encodeURIComponent(expiry));
}