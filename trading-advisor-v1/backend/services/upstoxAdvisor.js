import {getUpstoxCandles,getUpstoxSpot,getUpstoxOptionChain} from "./upstox.js";
import {analyse} from "./indicators.js";
const CAPITAL=50000,RISK_PCT=2,MAX_RISK=1000;
function marketOpen(){
 const p=Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",weekday:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date()).map(x=>[x.type,x.value]));
 const m=Number(p.hour)*60+Number(p.minute);return !["Sat","Sun"].includes(p.weekday)&&m>=555&&m<=930;
}
function ema(v,p){if(v.length<p)return null;const k=2/(p+1);let x=v.slice(0,p).reduce((a,b)=>a+b,0)/p;for(let i=p;i<v.length;i++)x=v[i]*k+x*(1-k);return x;}
function stale(c,mins){const t=new Date(c.time).getTime();return !Number.isFinite(t)||Date.now()-t>Math.max(mins*2,20)*60000;}
function assess(candles,label,mins){
 if(candles.length<60)return {label,ready:false,action:"WAIT",score:0,reasons:["Insufficient Upstox candle history."]};
 const a=analyse(candles),last=candles.at(-1),closes=candles.map(c=>c.close);
 if(stale(last,mins))return {label,ready:false,action:"WAIT",score:0,reasons:["Latest candle is stale; no entry signal."]};
 const macd=ema(closes,12)-ema(closes,26),prev=ema(closes.slice(0,-1),12)-ema(closes.slice(0,-1),26);
 const vols=candles.slice(-21,-1).map(c=>c.volume).filter(x=>x>0),avgVol=vols.length?vols.reduce((s,x)=>s+x,0)/vols.length:0,vr=avgVol&&last.volume>0?last.volume/avgVol:null;
 const prior=candles.slice(-21,-1),up=last.close>Math.max(...prior.map(c=>c.high)),down=last.close<Math.min(...prior.map(c=>c.low));
 let score=0,reasons=[];
 if(a.trend==="BULLISH"){score+=25;reasons.push("EMA20 above EMA50; index price above EMA20.");}
 if(a.trend==="BEARISH"){score+=25;reasons.push("EMA20 below EMA50; index price below EMA20.");}
 if(a.trend==="BULLISH"&&macd>0&&macd>prev){score+=20;reasons.push("MACD momentum positive and improving.");}
 if(a.trend==="BEARISH"&&macd<0&&macd<prev){score+=20;reasons.push("MACD momentum negative and weakening.");}
 if(a.trend==="BULLISH"&&a.rsi14>=52&&a.rsi14<=70){score+=15;reasons.push("RSI confirms bullish momentum.");}
 if(a.trend==="BEARISH"&&a.rsi14>=30&&a.rsi14<=48){score+=15;reasons.push("RSI confirms bearish momentum.");}
 if(vr!==null&&vr>=1.2){score+=10;reasons.push("Volume exceeds 1.2× recent average.");}
 if(up&&a.trend==="BULLISH"){score+=15;reasons.push("Breakout above previous 20-candle high.");}
 if(down&&a.trend==="BEARISH"){score+=15;reasons.push("Breakdown below previous 20-candle low.");}
 const action=score>=65&&a.trend==="BULLISH"?"CALL":score>=65&&a.trend==="BEARISH"?"PUT":"WAIT";
 const dist=Math.max((a.atr14||0)*1.5,last.close*.002);
 return {label,ready:true,action,score:Math.min(score,100),analysis:a,volumeRatio:vr===null?null:+vr.toFixed(2),entry:action==="WAIT"?null:last.close,stop:action==="CALL"?last.close-dist:action==="PUT"?last.close+dist:null,target:action==="CALL"?last.close+2*dist:action==="PUT"?last.close-2*dist:null,candleTime:last.time,reasons:reasons.length?reasons:["Conditions are not aligned."]};
}
function selectContract(chain,direction,spot){
 const side=direction==="CALL"?"CE":"PE";
 return chain.contracts.map(row=>{
  const opt=side==="CE"?row.call_options:row.put_options,md=opt?.market_data||{},g=opt?.option_greeks||{};
  return {strike:Number(row.strike_price),side,tradingSymbol:opt?.instrument_key,ltp:Number(md.ltp),delta:Number(g.delta),volume:Number(md.volume),oi:Number(md.oi),bid:Number(md.bid_price),ask:Number(md.ask_price),lotSize:Number(opt?.lot_size||row.lot_size||0),expiry:row.expiry};
 }).filter(c=>c.tradingSymbol&&c.ltp>0&&Number.isFinite(c.delta)&&Math.abs(c.delta)>=.35&&Math.abs(c.delta)<=.65&&c.volume>0&&c.oi>0&&c.ask>=c.bid)
 .sort((a,b)=>Math.abs(a.strike-spot)-Math.abs(b.strike-spot)||b.volume-a.volume)[0]||null;
}
export async function buildUpstoxAdvisor({underlying="NIFTY",style="both"}={}){
 if(!["NIFTY","BANKNIFTY"].includes(underlying))throw new Error("Unsupported underlying.");
 if(!["intraday","swing","both"].includes(style))throw new Error("Unsupported style.");
 const [spot,optionData]=await Promise.all([getUpstoxSpot(underlying),getUpstoxOptionChain(underlying)]);
 const jobs=style==="both"?["intraday","swing"]:[style];
 const signals=await Promise.all(jobs.map(async label=>assess(await getUpstoxCandles(underlying,label),label,label==="intraday"?15:1440)));
 const open=marketOpen();let chosen=null;
 if(style==="both"){
  const i=signals.find(s=>s.label==="intraday"),s=signals.find(s=>s.label==="swing");
  if(i?.ready&&s?.ready&&i.action!=="WAIT"&&i.action===s.action)chosen=i;
  else signals.forEach(x=>{x.action="WAIT";x.reasons=[...(x.reasons||[]),"Intraday and swing directions are not aligned; no combined entry signal."];});
 }else chosen=signals.find(s=>s.ready&&s.action!=="WAIT");
 let contract=null,note="No qualifying setup or timeframe confirmation.";
 if(chosen&&open){contract=selectContract(optionData,chosen.action,spot.lastPrice);note=contract?"Contract candidate filtered by delta, liquidity, OI and strike proximity. Verify spread, lot size and charges.":"No option passed the delta, volume, OI and bid/ask filters.";}
 return {mode:"UPSTOX_LIVE_DATA",provider:"UPSTOX",broker:"GROWW (not connected; manual execution only)",underlying,style,capital:CAPITAL,riskPct:RISK_PCT,maxRiskINR:MAX_RISK,quote:spot,expiry:optionData.expiry,marketOpen:open,status:!open?"WAIT_MARKET_CLOSED":chosen&&!contract?"WAIT_NO_QUALIFYING_OPTION":chosen?"RESEARCH_SETUP":"WAIT_NO_SETUP",signals:signals.map(s=>({...s,action:!open?"WAIT":s.action,gate:!open?"Market closed; new entries disabled.":"Upstox market data received."})),optionContract:contract,optionContractNote:note,disclaimer:"Upstox market data for your private analysis only. Research signal, not a guaranteed recommendation. Verify live bid/ask, lot size, liquidity, charges and slippage. No orders are placed."};
}