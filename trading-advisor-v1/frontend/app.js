const money = n => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(n);
const $ = id => document.getElementById(id);

function sparkline(candles) {
  const values = candles.map(c => c.close), min = Math.min(...values), max = Math.max(...values);
  const points = values.map((v,i) => `${(i/(values.length-1))*300},${68-((v-min)/(max-min||1))*60}`).join(" ");
  return `<svg class="chart" viewBox="0 0 300 78" preserveAspectRatio="none"><polyline points="${points}"/></svg>`;
}
function updateTradingViewLinks() {
  const symbol = $("tvSymbol").value;
  const interval = $("tvInterval").value;
  const url = new URL("https://www.tradingview.com/chart/");
  url.searchParams.set("symbol", symbol);
  url.searchParams.set("interval", interval);
  const link = url.toString();
  $("openTradingView").href = link;
  $("openTradingViewSecondary").href = link;
  $("openTradingViewSecondary").textContent =
    `Launch ${symbol === "NSE:BANKNIFTY" ? "NIFTY BANK" : "NIFTY 50"} chart ↗`;
}

function renderMarkets(data) {
  $("markets").innerHTML = data.instruments.map(item => `
    <article class="market-card">
      <div class="card-top"><b>${item.label}</b><span>INDEX · ${data.mode.includes("DEMO")?"SAMPLE":"PROVIDER"}</span></div>
      <div class="price">${Number(item.last).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2})}</div>
      <div class="change ${item.changePct>=0?"positive":"negative"}">${item.changePct>=0?"+":""}${item.changePct}% indicative change</div>
      ${sparkline(item.candles)}
    </article>`).join("");
  $("updated").textContent = `Updated ${new Date(data.timestamp).toLocaleString("en-IN")}`;
}
function renderSignals(data) {
  $("signals").innerHTML = data.signals.map(s => `
    <article class="signal-card">
      <div class="card-top"><b>${s.instrument}</b><span class="tag">RESEARCH ONLY</span></div>
      <div class="signal-action">${s.action.replaceAll("_"," ")}</div>
      <div class="score">${s.score}<small> / 100 setup score · not win probability</small></div>
      <ul>${s.reasons.map(r=>`<li>${r}</li>`).join("")}</ul>
      <p class="muted">${s.disclaimer || "No option contract selected."}</p>
    </article>`).join("");
}

function renderLiveAdvisor(data) {
  const host=$("liveAdvisor");
  const rows=(data.signals||[]).map(s=>{
    const card=document.createElement("article"); card.className="live-signal-card";
    const action=document.createElement("div"); action.className="live-action "+(s.action==="CALL"?"positive":s.action==="PUT"?"negative":""); action.textContent=s.action==="CALL"?"BUY CALL SETUP":s.action==="PUT"?"BUY PUT SETUP":"WAIT";
    const title=document.createElement("b"); title.textContent=s.label.toUpperCase();
    const score=document.createElement("p"); score.textContent="Setup score: "+(s.score||0)+"/100 — not win probability";
    const why=document.createElement("ul"); (s.reasons||[]).forEach(x=>{const li=document.createElement("li");li.textContent=x;why.appendChild(li);});
    card.append(title,action,score,why);
    if(s.analysis){const detail=document.createElement("p");detail.textContent="Spot "+money(s.analysis.last)+" · RSI "+Number(s.analysis.rsi14).toFixed(1)+" · ATR "+money(s.analysis.atr14);card.appendChild(detail);}
    if(s.entry){const levels=document.createElement("p");levels.textContent="Underlying reference "+money(s.entry)+" · invalidation "+money(s.stop)+" · 2R reference "+money(s.target);card.appendChild(levels);}
    return card;
  });
  host.replaceChildren();
  const meta=document.createElement("div");meta.className="live-advisor-meta";meta.textContent=data.underlying+" · "+data.mode+" · "+data.status;host.appendChild(meta);
  const grid=document.createElement("div");grid.className="live-signal-grid";rows.forEach(x=>grid.appendChild(x));host.appendChild(grid);
  const note=document.createElement("p");note.className="muted";note.textContent=data.optionContract?("Option candidate: "+data.optionContract.tradingSymbol+" · LTP "+money(data.optionContract.ltp)+" · Delta "+Number(data.optionContract.delta).toFixed(2)+" · Volume "+data.optionContract.volume+" · OI "+data.optionContract.oi):data.optionContractNote;
  host.appendChild(note);
  const disclaimer=document.createElement("p");disclaimer.className="muted";disclaimer.textContent=data.disclaimer||"";host.appendChild(disclaimer);
}
async function runLiveAdvisor(){
  const host=$("liveAdvisor");host.textContent="Fetching Groww candles, live quote and option chain…";
  const q=new URLSearchParams({underlying:$("advisorUnderlying").value,style:$("advisorStyle").value});
  try{
    const response=await fetch("/api/advisor/live?"+q);const data=await response.json();
    if(!response.ok)throw new Error(data.error||"Live advisor unavailable");
    renderLiveAdvisor(data);
  }catch(error){
    const box=document.createElement("div");box.className="live-advisor-error";
    const title=document.createElement("b");title.textContent="Live signals are not enabled";
    const msg=document.createElement("p");msg.textContent=error.message;
    const help=document.createElement("p");help.textContent="Add GROWW_ACCESS_TOKEN in Render Environment. Never paste your token into GitHub or chat.";
    box.append(title,msg,help);host.replaceChildren(box);
  }
}

async function load() {
  $("connection").textContent = "Checking…";
  try {
    const [m,s] = await Promise.all([fetch("/api/market/overview"),fetch("/api/advisor/signals")]);
    if (!m.ok || !s.ok) throw new Error("API unavailable");
    const market = await m.json(), signals = await s.json();
    renderMarkets(market); renderSignals(signals);
    $("connection").textContent = "TradingView link · demo calculations";
    $("dataNotice").textContent = "TradingView chart is display-only. The market cards and sample signals use synthetic demo data and must not be used for trading.";
  } catch (e) {
    $("connection").textContent = "Data unavailable";
    $("dataNotice").textContent = "Could not load market data. Check that the Node server is running.";
  }
}
$("refresh").addEventListener("click",load);
$("runAdvisor").addEventListener("click",runLiveAdvisor);
runLiveAdvisor();
$("tvSymbol").addEventListener("change",updateTradingViewLinks);
$("tvInterval").addEventListener("change",updateTradingViewLinks);
updateTradingViewLinks();
$("calculate").addEventListener("click",async()=>{
  const payload={capital:50000,riskPct:2,entryPremium:Number($("entry").value),stopPremium:Number($("stop").value),lotSize:Number($("lot").value),lots:1,estimatedCosts:Number($("costs").value)};
  const r=await fetch("/api/risk/calculate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
  const result=await r.json();
  $("riskResult").innerHTML=`<small>${result.allowed?"WITHIN RISK LIMIT":"RISK CHECK FAILED"}</small><strong>${money(result.plannedRisk)}</strong><p>Risk budget: ${money(result.riskBudget)} · Premium outlay: ${money(result.premiumOutlay)} · ${result.reason}</p>`;
  $("riskResult").style.borderColor=result.allowed?"#287d60":"#9b4654";
});
load();
