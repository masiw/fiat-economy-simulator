import express, { Request, Response } from 'express';
import cors from 'cors';
import { Economy, EconomyConfig } from './simulation/Economy';
import { listScenarios, getScenarioConfig, SCENARIOS } from './simulation/Scenario';

const app = express();
app.use(cors());
app.use(express.json());

let economy = new Economy();

// ── Dashboard ───────────────────────────────────────────────────────────────

app.get('/', (_req: Request, res: Response) => {
  res.type('html').send(dashboardHtml());
});

// ── REST API ────────────────────────────────────────────────────────────────

app.get('/api/state', (_req: Request, res: Response) => {
  res.json(economy.getState());
});

app.post('/api/step', (req: Request, res: Response) => {
  const count = Math.max(1, Math.min(Number(req.body?.count) || 1, 1000));
  for (let i = 0; i < count; i++) economy.step();
  res.json({ period: economy.getPeriod(), state: economy.getState() });
});

app.post('/api/reset', (req: Request, res: Response) => {
  const body = req.body || {};
  const { scenario, ...overrides } = body;
  let config: EconomyConfig;
  if (scenario && SCENARIOS[scenario]) {
    config = getScenarioConfig(scenario, overrides as Partial<EconomyConfig>);
  } else {
    config = overrides as EconomyConfig;
  }
  economy = new Economy(config);
  res.json({ message: 'Economy reset', scenario: scenario ?? 'custom', state: economy.getState() });
});

app.get('/api/history', (_req: Request, res: Response) => {
  res.json(economy.getHistory());
});

app.get('/api/scenarios', (_req: Request, res: Response) => {
  res.json(listScenarios());
});

// ── Dashboard HTML ──────────────────────────────────────────────────────────

function dashboardHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/>
<title>Fiat Economy Simulator</title>
<script src="https://cdn.jsdelivr.net/npm/chart.js@4/dist/chart.umd.min.js"></script>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:system-ui,-apple-system,sans-serif;background:#f8f9fa;color:#1a1a2e}
  header{background:#1a1a2e;color:#fff;padding:16px 24px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px}
  header h1{font-size:1.3rem;font-weight:600}
  .controls{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  .controls button{background:#3a86ff;color:#fff;border:none;border-radius:6px;padding:7px 16px;font-size:.85rem;cursor:pointer;transition:background .15s}
  .controls button:hover{background:#2667cc}
  .controls button.danger{background:#e63946}
  .controls button.danger:hover{background:#b92d38}
  .controls select{padding:7px 10px;border-radius:6px;border:1px solid #aaa;font-size:.85rem}
  .stats-bar{display:flex;gap:12px;padding:12px 24px;flex-wrap:wrap}
  .stat{background:#fff;border-radius:8px;padding:10px 16px;min-width:140px;box-shadow:0 1px 3px rgba(0,0,0,.08)}
  .stat .label{font-size:.72rem;text-transform:uppercase;color:#666;letter-spacing:.5px}
  .stat .value{font-size:1.25rem;font-weight:700;margin-top:2px}
  .charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:16px;padding:16px 24px}
  .chart-card{background:#fff;border-radius:10px;padding:16px;box-shadow:0 1px 3px rgba(0,0,0,.08)}
  .chart-card h3{font-size:.85rem;color:#444;margin-bottom:8px}
  canvas{width:100%!important;height:220px!important}
  footer{text-align:center;padding:16px;font-size:.75rem;color:#999}
</style>
</head>
<body>
<header>
  <h1>Fiat Economy Simulator</h1>
  <div class="controls">
    <select id="scenario">
      <option value="">Loading scenarios…</option>
    </select>
    <button class="danger" onclick="resetEco()">Reset</button>
    <button onclick="step(1)">Step 1</button>
    <button onclick="step(10)">Step 10</button>
    <button onclick="step(50)">Step 50</button>
    <span id="period" style="color:#aaa;font-size:.85rem">Period 0</span>
  </div>
</header>
<div class="stats-bar" id="statsBar"></div>
<div class="charts">
  <div class="chart-card"><h3>GDP</h3><canvas id="cGdp"></canvas></div>
  <div class="chart-card"><h3>Inflation</h3><canvas id="cInflation"></canvas></div>
  <div class="chart-card"><h3>Unemployment Rate</h3><canvas id="cUnemployment"></canvas></div>
  <div class="chart-card"><h3>Average Wage</h3><canvas id="cWage"></canvas></div>
  <div class="chart-card"><h3>Government Deficit</h3><canvas id="cDeficit"></canvas></div>
  <div class="chart-card"><h3>Bank Deposits &amp; Loans</h3><canvas id="cBanking"></canvas></div>
</div>
<footer>Fiat Economy Simulator &mdash; all money flows through a conservation-preserving ledger</footer>

<script>
const API = '';
let history = [];

const chartOpts = (yLabel) => ({
  responsive:true, maintainAspectRatio:false,
  animation:{duration:0},
  plugins:{legend:{display:true,labels:{boxWidth:12,font:{size:11}}}},
  scales:{x:{title:{display:true,text:'Period',font:{size:11}}},y:{title:{display:true,text:yLabel,font:{size:11}},beginAtZero:false}}
});
const mkDs = (label,color,data) => ({label,data,borderColor:color,backgroundColor:color+'22',borderWidth:2,pointRadius:0,fill:false,tension:.3});

const charts = {};
function initCharts(){
  charts.gdp         = new Chart(document.getElementById('cGdp'),        {type:'line',data:{labels:[],datasets:[mkDs('GDP','#3a86ff',[])]},options:chartOpts('$')});
  charts.inflation    = new Chart(document.getElementById('cInflation'),   {type:'line',data:{labels:[],datasets:[mkDs('Inflation','#e63946',[])]},options:chartOpts('%')});
  charts.unemployment = new Chart(document.getElementById('cUnemployment'),{type:'line',data:{labels:[],datasets:[mkDs('Unemployment','#ff9f1c',[])]},options:chartOpts('%')});
  charts.wage         = new Chart(document.getElementById('cWage'),        {type:'line',data:{labels:[],datasets:[mkDs('Avg Wage','#06d6a0',[])]},options:chartOpts('$')});
  charts.deficit      = new Chart(document.getElementById('cDeficit'),     {type:'line',data:{labels:[],datasets:[mkDs('Deficit','#8338ec',[])]},options:chartOpts('$')});
  charts.banking      = new Chart(document.getElementById('cBanking'),     {type:'line',data:{labels:[],datasets:[mkDs('Deposits','#118ab2',[]),mkDs('Loans','#ef476f',[])]},options:chartOpts('$')});
}

function updateCharts(){
  const labels = history.map(h=>h.period);
  function set(chart,datasets){
    chart.data.labels = labels;
    datasets.forEach((d,i)=> chart.data.datasets[i].data = d);
    chart.update();
  }
  set(charts.gdp,         [history.map(h=>h.gdp)]);
  set(charts.inflation,   [history.map(h=>+(h.inflation*100).toFixed(2))]);
  set(charts.unemployment,[history.map(h=>+(h.unemploymentRate*100).toFixed(2))]);
  set(charts.wage,        [history.map(h=>+h.averageWage.toFixed(2))]);
  set(charts.deficit,     [history.map(h=>h.governmentDeficit)]);
  set(charts.banking,     [history.map(h=>h.totalBankDeposits), history.map(h=>h.totalBankLoans)]);
}

function updateStats(s){
  if(!s) return;
  document.getElementById('period').textContent = 'Period ' + s.period;
  const bar = document.getElementById('statsBar');
  bar.innerHTML = [
    ['GDP','$'+fmt(s.gdp)],
    ['Inflation',(s.inflation*100).toFixed(2)+'%'],
    ['Unemployment',(s.unemploymentRate*100).toFixed(1)+'%'],
    ['Avg Wage','$'+fmt(s.averageWage)],
    ['Money Supply','$'+fmt(s.moneySupply)],
    ['Gov Deficit','$'+fmt(s.governmentDeficit)],
    ['Bank Deposits','$'+fmt(s.totalBankDeposits)],
    ['Ledger Total','$'+fmt(s.totalLedgerBalance)],
  ].map(([l,v])=>'<div class="stat"><div class="label">'+l+'</div><div class="value">'+v+'</div></div>').join('');
}

function fmt(n){return Math.round(n).toLocaleString()}

async function step(count){
  const r = await fetch(API+'/api/step',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({count})});
  const d = await r.json();
  const h = await (await fetch(API+'/api/history')).json();
  history = h;
  updateStats(d.state.stats);
  updateCharts();
}

async function resetEco(){
  const sel = document.getElementById('scenario');
  const scenario = sel.value || undefined;
  const body = scenario ? {scenario} : {};
  const r = await fetch(API+'/api/reset',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const d = await r.json();
  history = [];
  updateStats(d.state.stats);
  updateCharts();
}

async function loadScenarios(){
  const r = await fetch(API+'/api/scenarios');
  const list = await r.json();
  const sel = document.getElementById('scenario');
  sel.innerHTML = list.map(s=>'<option value="'+s.key+'">'+s.name+' — '+s.description+'</option>').join('');
}

async function init(){
  initCharts();
  await loadScenarios();
  const r = await fetch(API+'/api/state');
  const d = await r.json();
  updateStats(d.stats);
}
init();
</script>
</body>
</html>`;
}

export { app };
