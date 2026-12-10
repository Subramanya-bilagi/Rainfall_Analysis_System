/* RainLens - shared shell, API calls, settings and chart helpers */
const ICONS = {
  logo: '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>',
  dashboard: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
  analysis: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  visualization: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
  prediction: '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
  risk: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  reports: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
  menu: '<line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>'
};
const icon = n => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]}</svg>`;
const NAV = [['dashboard','index.html','Dashboard'],['analysis','analysis.html','Data analysis'],['visualization','visualization.html','Visualization'],
             ['prediction','prediction.html','Prediction'],['risk','risk.html','Risk analysis'],['reports','reports.html','Reports']];
const C = {blue:'#1d6fb8', teal:'#0f9d9a', green:'#4caf7d', sky:'#7cc4e8', amber:'#f2a93b', red:'#e5575b', grey:'#9fb3c0'};
const DEFAULTS = {horizon:12, low:50, heavy:150, excessive:300, z:1.5};

const $ = (s, r = document) => r.querySelector(s);
const arr = x => x == null ? [] : [].concat(x);           // MATLAB JSON turns 1-item lists into scalars
const fmt = (n, d = 1) => (n == null || isNaN(n)) ? '-' : Number(n).toLocaleString(undefined, {minimumFractionDigits: d, maximumFractionDigits: d});
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const Settings = {
  get() { try { return {...DEFAULTS, ...JSON.parse(localStorage.getItem('rl_settings') || '{}')}; } catch (e) { return {...DEFAULTS}; } },
  set(v) { try { localStorage.setItem('rl_settings', JSON.stringify(v)); } catch (e) { /* storage blocked: settings last for this page only */ } }
};

const API = {
  async analyze(file, sample) {
    const fd = new FormData();
    if (file) fd.append('file', file);
    if (sample) fd.append('sample', '1');
    Object.entries(Settings.get()).forEach(([k, v]) => fd.append(k, v));
    const r = await fetch('/api/analyze', {method: 'POST', body: fd});
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Analysis failed.');
    return j;
  },
  async latest() {
    const r = await fetch('/api/results');
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('Could not load results from the server.');
    return r.json();
  },
  async health() { try { return await (await fetch('/api/health')).json(); } catch (e) { return null; } }
};

function normalize(D) {
  const fix = (o, keys) => keys.forEach(k => { o[k] = arr(o[k]); });
  fix(D.summary.annual, ['years','total','complete','monthsCovered','peakMonthly']);
  fix(D.summary.climatology, ['names','mean','std','max','min']);
  fix(D.summary.seasons, ['names','mean','share']);
  fix(D.summary.distribution, ['labels','counts']);
  fix(D.trend, ['line','movingAvg12','deviationPct']);
  fix(D.forecast, ['labels','values','lower','upper','fitted']);
  fix(D.risk, ['categoryNames','counts','percent','category','zScore']);
  fix(D.risk.anomalies, ['labels','values','z','type']);
  fix(D.monthly, ['labels','year','month','rainfall','filled','fitted','category','z']);
  fix(D.preview, ['date','rainfall','location']);
  return D;
}

function toast(msg, err) {
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' err' : '');
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 5000);
}
function busy(on, msg) {
  let b = $('#busy');
  if (!b) { b = document.createElement('div'); b.id = 'busy'; b.innerHTML = '<div class="spin"></div><p></p>'; document.body.appendChild(b); }
  $('p', b).textContent = msg || '';
  b.style.display = on ? 'flex' : 'none';
}

/* ---- Charts ---- */
Chart.defaults.font.family = 'Figtree, system-ui, sans-serif';
Chart.defaults.color = '#587084';
Chart.register({id: 'whiteBg', beforeDraw(c) { const x = c.ctx; x.save(); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.restore(); }});
const charts = {};
function draw(id, cfg) {
  const el = document.getElementById(id);
  if (!el) return;
  if (charts[id]) charts[id].destroy();
  charts[id] = new Chart(el, cfg);
}
const opt = (yTitle, extra = {}) => ({responsive: true, maintainAspectRatio: false, interaction: {mode: 'index', intersect: false},
  plugins: {legend: {position: 'bottom', labels: {usePointStyle: true, boxWidth: 8}}},
  scales: {x: {grid: {display: false}}, y: {beginAtZero: true, title: {display: !!yTitle, text: yTitle}, grid: {color: '#e6eef3'}}}, ...extra});
const donut = {responsive: true, maintainAspectRatio: false, plugins: {legend: {position: 'bottom', labels: {usePointStyle: true, boxWidth: 8}}}};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-png]');
  if (!b) return;
  const a = document.createElement('a');
  a.href = document.getElementById(b.dataset.png).toDataURL('image/png');
  a.download = b.dataset.png + '.png';
  a.click();
});

/* ---- Page shell and boot ---- */
let CUR = null, DATA = null;
function shell(page) {
  $('#app').innerHTML = `<aside class="side" id="side"><div class="brand">${icon('logo')}<div><b>RainLens</b><span>MATLAB rainfall analytics</span></div></div>
    <nav>${NAV.map(([k, h, t]) => `<a href="${h}" class="${k === page ? 'on' : ''}">${icon(k)}<span>${t}</span></a>`).join('')}</nav>
    <div class="side-f">The sample dataset is synthetic.<br>It is not real observation data.</div></aside>
    <div class="main"><header class="top"><button class="btn ghost sm menu" id="menu" aria-label="Menu">${icon('menu')}</button>
    <div><h1 id="ptitle"></h1><p id="psub"></p></div>
    <div class="chips"><span class="chip" id="chip-ds"></span><span class="chip" id="chip-eng"><i></i>Checking MATLAB</span></div></header><main id="view"></main></div>`;
  $('#menu').onclick = () => $('#side').classList.toggle('open');
}
function updateChips(h) {
  if (DATA) $('#chip-ds').textContent = `${DATA.summary.location}, ${DATA.summary.analysisPeriod}`;
  if (h) { const c = $('#chip-eng'); c.className = 'chip ' + (h.ready ? 'ok' : 'bad'); c.innerHTML = '<i></i>' + (h.ready ? esc(h.mode) : 'MATLAB not connected'); }
}
async function reanalyze(file, sample) {
  busy(true, 'MATLAB is analysing the data...');
  try {
    DATA = normalize(await API.analyze(file, sample));
    CUR.render(DATA, $('#view'));
    updateChips();
    toast('Analysis complete.');
  } catch (e) { toast(e.message, true); } finally { busy(false); }
}
async function boot() {
  const key = document.body.dataset.page;
  CUR = PAGES[key];
  shell(key);
  $('#ptitle').textContent = CUR.title;
  $('#psub').textContent = CUR.sub;
  const view = $('#view');
  view.innerHTML = '<div class="skeleton">Loading analysis...</div>';
  const health = await API.health();
  updateChips(health);
  try {
    let D = await API.latest();
    if (!D) { busy(true, 'Running MATLAB on the sample dataset...'); D = await API.analyze(null, true); }
    DATA = normalize(D);
  } catch (e) {
    view.innerHTML = `<section class="card"><h3>The analysis could not run</h3><p class="note">${esc(e.message)}</p></section>`;
    return;
  } finally { busy(false); }
  CUR.render(DATA, view);
  updateChips(health);
}
