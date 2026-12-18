const money = n => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(n);
const $ = id => document.getElementById(id);

function sparkline(candles) {
  const values = candles.map(c => c.close), min = Math.min(...values), max = Math.max(...values);
  const points = values.map((v,i) => `${(i/(values.length-1))*300},${68-((v-min)/(max-min||1))*60}`).join(" ");
  return `<svg class="chart" viewBox="0 0 300 78" preserveAspectRatio="none"><polyline points="${points}"/></svg>`;
}
function mountTradingViewChart() {
  const host = $("tradingview_chart");
  if (!host) return;

  // Follow TradingView's official Advanced Chart embed structure:
  // outer container + widget mount node + external embed script.
  const container = document.createElement("div");
  container.className = "tradingview-widget-container";
  container.style.height = "100%";
  container.style.width = "100%";

  const widget = document.createElement("div");
  widget.className = "tradingview-widget-container__widget";
  widget.style.height = "calc(100% - 32px)";
  widget.style.width = "100%";
  container.appendChild(widget);

  const config = {
    autosize: true,
    symbol: $("tvSymbol").value,
    interval: $("tvInterval").value,
    timezone: "Asia/Kolkata",
    theme: "dark",
    style: "1",
    locale: "en",
    enable_publishing: false,
    allow_symbol_change: true,
    hide_top_toolbar: false,
    hide_legend: false,
    hide_side_toolbar: true,
    save_image: false,
    calendar: false,
    support_host: "https://www.tradingview.com",
    studies: ["STD;EMA", "STD;RSI", "STD;MACD"]
  };

  const script = document.createElement("script");
  script.type = "text/javascript";
  script.src = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
  script.async = true;
  script.textContent = JSON.stringify(config);

  container.appendChild(script);
  host.replaceChildren(container);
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
async function load() {
  $("connection").textContent = "Checking…";
  try {
    const [m,s] = await Promise.all([fetch("/api/market/overview"),fetch("/api/advisor/signals")]);
    if (!m.ok || !s.ok) throw new Error("API unavailable");
    const market = await m.json(), signals = await s.json();
    renderMarkets(market); renderSignals(signals);
    $("connection").textContent = "TradingView chart · demo calculations";
    $("dataNotice").textContent = "TradingView chart is display-only. The market cards and sample signals use synthetic demo data and must not be used for trading.";
  } catch (e) {
    $("connection").textContent = "Data unavailable";
    $("dataNotice").textContent = "Could not load market data. Check that the Node server is running.";
  }
}
$("refresh").addEventListener("click",load);
$("tvSymbol").addEventListener("change",mountTradingViewChart);
$("tvInterval").addEventListener("change",mountTradingViewChart);
mountTradingViewChart();
$("calculate").addEventListener("click",async()=>{
  const payload={capital:50000,riskPct:2,entryPremium:Number($("entry").value),stopPremium:Number($("stop").value),lotSize:Number($("lot").value),lots:1,estimatedCosts:Number($("costs").value)};
  const r=await fetch("/api/risk/calculate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
  const result=await r.json();
  $("riskResult").innerHTML=`<small>${result.allowed?"WITHIN RISK LIMIT":"RISK CHECK FAILED"}</small><strong>${money(result.plannedRisk)}</strong><p>Risk budget: ${money(result.riskBudget)} · Premium outlay: ${money(result.premiumOutlay)} · ${result.reason}</p>`;
  $("riskResult").style.borderColor=result.allowed?"#287d60":"#9b4654";
});
load();
