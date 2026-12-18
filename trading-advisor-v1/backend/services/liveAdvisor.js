import {getGrowwCandles,getGrowwQuote,getNearestExpiry,getGrowwOptionChain} from "./groww.js";
import {analyse} from "./indicators.js";
const CAPITAL=50000,RISK_PCT=2,MAX_RISK=1000;
function marketOpen(){
 const p=Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",weekday:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date()).map(x=>[x.type,x.value]));
 const m=Number(p.hour)*60+Number(p.minute);
 return !["Sat","Sun"].includes(p.weekday)&&m>=555&&m<=930;
}
function isStale(time,mins){
 const raw=String(time),stamp=new Date(raw.includes("T")?raw+"+05:30":raw.replace(" ","T")+"+05:30").getTime();
 return !Number.isFinite(stamp)||Date.now()-stamp>Math.max(mins*2,20)*60000;
}
function ema(v,p){if(v.length<p)return null;const k=2/(p+1);let x=v.slice(0,p).reduce((a,b)=>a+b,0)/p;for(let i=p;i<v.length;i++)x=v[i]*k+x*(1-k);return x;}
function assess(candles,label,mins){
 if(candles.length<60)return {ready:false,label,action:"WAIT",score:0,reasons:["Insufficient candle history."]};
 const a=analyse(candles),last=candles.at(-1),closes=candles.map(c=>c.close);
 if(isStale(last.time,mins))return {ready:false,label,action:"WAIT",score:0,reasons:["Latest candle is stale; no entry signal."]};
 const macd=ema(closes,12)-ema(closes,26),prev=ema(closes.slice(0,-1),12)-ema(closes.slice(0,-1),26);
 const avgVol=candles.slice(-21,-1).reduce((s,c)=>s+c.volume,0)/20,volRatio=avgVol?last.volume/avgVol:0;
 const prior=candles.slice(-21,-1),up=last.close>Math.max(...prior.map(c=>c.high)),down=last.close<Math.min(...prior.map(c=>c.low));
 let score=0,reasons=[];
 if(a.trend==="BULLISH"){score+=25;reasons.push("EMA20 above EMA50; price above EMA20.");}
 if(a.trend==="BEARISH"){score+=25;reasons.push("EMA20 below EMA50; price below EMA20.");}
 if(a.trend==="BULLISH"&&macd>0&&macd>prev){score+=20;reasons.push("MACD momentum positive and improving.");}
 if(a.trend==="BEARISH"&&macd<0&&macd<prev){score+=20;reasons.push("MACD momentum negative and weakening.");}
 if(a.trend==="BULLISH"&&a.rsi14>=52&&a.rsi14<=70){score+=15;reasons.push("RSI confirms bullish momentum.");}
 if(a.trend==="BEARISH"&&a.rsi14>=30&&a.rsi14<=48){score+=15;reasons.push("RSI confirms bearish momentum.");}
 if(volRatio>=1.2){score+=15;reasons.push("Volume exceeds 1.2× recent average.");}
 if(up&&a.trend==="BULLISH"){score+=15;reasons.push("Breakout above previous 20-candle high.");}
 if(down&&a.trend==="BEARISH"){score+=15;reasons.push("Breakdown below previous 20-candle low.");}
 const direction=score>=65&&a.trend==="BULLISH"?"CALL":score>=65&&a.trend==="BEARISH"?"PUT":"WAIT";
 const dist=Math.max((a.atr14||0)*1.5,last.close*.002);
 return {ready:true,label,action:direction,score:Math.min(score,100),analysis:a,volumeRatio:+volRatio.toFixed(2),entry:direction==="WAIT"?null:last.close,stop:direction==="CALL"?last.close-dist:direction==="PUT"?last.close+dist:null,target:direction==="CALL"?last.close+2*dist:direction==="PUT"?last.close-2*dist:null,candleTime:last.time,reasons:reasons.length?reasons:["Conditions are not aligned."]};
}
function selectContract(chain,direction){
 const side=direction==="CALL"?"CE":"PE",spot=Number(chain.underlying_ltp);
 return Object.entries(chain.strikes||{}).map(([strike,legs])=>{
  const c=legs?.[side];return {strike:Number(strike),side,tradingSymbol:c?.trading_symbol,ltp:Number(c?.ltp),delta:Number(c?.greeks?.delta),volume:Number(c?.volume),oi:Number(c?.open_interest),iv:Number(c?.greeks?.iv)};
 }).filter(c=>c.tradingSymbol&&c.ltp>0&&Number.isFinite(c.delta)&&Math.abs(c.delta)>=.35&&Math.abs(c.delta)<=.65&&c.volume>0&&c.oi>0)
 .sort((a,b)=>Math.abs(a.strike-spot)-Math.abs(b.strike-spot)||b.volume-a.volume)[0]||null;
}
export async function buildLiveAdvisor({underlying="NIFTY",style="both"}={}){
 if(!["NIFTY","BANKNIFTY"].includes(underlying))throw new Error("Unsupported underlying.");
 if(!["intraday","swing","both"].includes(style))throw new Error("Unsupported style.");
 const jobs=[];
 if(style==="intraday"||style==="both")jobs.push(["intraday","15minute",15]);
 if(style==="swing"||style==="both")jobs.push(["swing","1day",1440]);
 const [quote,expiry]=await Promise.all([getGrowwQuote(underlying),getNearestExpiry(underlying)]);
 const tradeTime=Number(quote.last_trade_time||0),fresh=tradeTime>0&&Date.now()-tradeTime>=0&&Date.now()-tradeTime<180000;
 const signals=await Promise.all(jobs.map(async([label,interval,mins])=>assess(await getGrowwCandles(underlying,interval),label,mins)));
 const open=marketOpen();
 let chosen=null;
 if(style==="both"){
   const intraday=signals.find(s=>s.label==="intraday"),swing=signals.find(s=>s.label==="swing");
   if(intraday?.ready&&swing?.ready&&intraday.action!=="WAIT"&&intraday.action===swing.action) chosen=intraday;
   else signals.forEach(s=>{s.action="WAIT";s.reasons=[...(s.reasons||[]),"Intraday and swing directions are not both aligned; no combined entry signal."];});
 } else chosen=signals.find(s=>s.ready&&s.action!=="WAIT");
 let contract=null,note="No qualifying directional setup or timeframe confirmation.";
 if(chosen&&fresh&&open){contract=selectContract(await getGrowwOptionChain(underlying,expiry),chosen.action);note=contract?"Contract candidate filtered by delta, volume, OI and strike proximity. Verify lot size, spread and charges.":"No option passed the delta, volume and open-interest filters.";}
 return {mode:"GROWW_LIVE_DATA",underlying,style,capital:CAPITAL,riskPct:RISK_PCT,maxRiskINR:MAX_RISK,quote:{lastPrice:quote.last_price??null,lastTradeTime:tradeTime||null,fresh},expiry,marketOpen:open,status:!open?"WAIT_MARKET_CLOSED":!fresh?"WAIT_STALE_QUOTE":chosen&&!contract?"WAIT_NO_QUALIFYING_OPTION":chosen?"RESEARCH_SETUP":"WAIT_NO_SETUP",signals:signals.map(s=>({...s,action:!open||!fresh?"WAIT":s.action,gate:!open?"Market closed; new entries disabled.":!fresh?"Quote stale or unavailable.":"Live feed checked."})),optionContract:contract,optionContractNote:note,disclaimer:"Research signal only. Verify bid/ask spread, lot size, liquidity, charges and slippage. Paper-trade first. No orders are placed."};
}