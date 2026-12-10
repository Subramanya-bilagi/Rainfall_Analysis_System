/* RainLens - one renderer per page */
const CAT = {Low: C.amber, Normal: C.green, Heavy: C.blue, Excessive: C.red};
const kpi = (l, v, u, s, t, small) => `<div class="card kpi ${t}"><span class="kl">${l}</span><div class="kv${small ? ' sm' : ''}">${v}<small>${u}</small></div><span class="ks">${s}</span></div>`;
const chartCard = (id, t, s, cls = '') => `<section class="card ${cls}"><div class="card-h"><div><h3>${t}</h3><p>${s}</p></div><button class="btn ghost sm" data-png="${id}" title="Download as PNG">${icon('download')}PNG</button></div><div class="chart-box"><canvas id="${id}"></canvas></div></section>`;
const table = (head, rows, cls = '') => `<div class="tbl ${cls}"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const pill = c => `<span class="pill ${esc(c)}">${esc(c)}</span>`;

/* Reusable charts */
function annualChart(id, D) {
  const A = D.summary.annual;
  draw(id, {type: 'bar', data: {labels: A.years, datasets: [
    {label: 'Annual total (mm)', data: A.total, backgroundColor: A.complete.map(c => c ? C.teal : C.grey), borderRadius: 4},
    {type: 'line', label: 'Linear trend', data: D.trend.line, borderColor: C.amber, borderWidth: 2.5, pointRadius: 0}]}, options: opt('Rainfall (mm)')});
}
function forecastChart(id, D, back) {
  const F = D.forecast, M = D.monthly, s = Math.max(0, M.labels.length - back);
  const hl = M.labels.slice(s), pad = new Array(F.labels.length).fill(null), hpad = new Array(hl.length).fill(null);
  draw(id, {type: 'line', data: {labels: hl.concat(F.labels), datasets: [
    {label: 'Actual (historical)', data: M.rainfall.slice(s).concat(pad), borderColor: C.blue, backgroundColor: C.blue, borderWidth: 2, pointRadius: 0, tension: .25},
    {label: 'Model fit (historical)', data: M.fitted.slice(s).concat(pad), borderColor: C.green, borderWidth: 1.5, borderDash: [2, 3], pointRadius: 0, tension: .25},
    {label: 'Predicted', data: hpad.concat(F.values), borderColor: C.amber, backgroundColor: C.amber, borderWidth: 2.5, borderDash: [7, 4], pointRadius: 3, tension: .25},
    {label: 'Lower bound (about 95%)', data: hpad.concat(F.lower), borderColor: 'transparent', pointRadius: 0},
    {label: 'Upper bound (about 95%)', data: hpad.concat(F.upper), borderColor: 'transparent', pointRadius: 0, fill: '-1', backgroundColor: 'rgba(242,169,59,.2)'}]}, options: opt('Rainfall (mm)')});
}
function climChart(id, D) {
  const K = D.summary.climatology;
  draw(id, {type: 'bar', data: {labels: K.names, datasets: [{label: 'Average rainfall (mm)', data: K.mean, backgroundColor: C.blue, borderRadius: 4},
    {type: 'line', label: 'Highest recorded', data: K.max, borderColor: C.sky, pointRadius: 2, borderWidth: 1.5}]}, options: opt('Rainfall (mm)')});
}
function seasonChart(id, D, type) {
  const Z = D.summary.seasons, col = [C.sky, C.green, C.blue, C.amber];
  draw(id, {type, data: {labels: Z.names, datasets: [{label: 'Average seasonal rainfall (mm)', data: Z.mean, backgroundColor: col, borderRadius: 4}]}, options: type === 'bar' ? {...opt('Rainfall (mm)'), plugins: {legend: {display: false}}} : donut});
}

const PAGES = {};

PAGES.dashboard = {title: 'Dashboard', sub: 'Historical rainfall at a glance, calculated by MATLAB', render(D, v) {
  const S = D.summary, K = D.risk;
  v.innerHTML = `<div class="grid kpis">
    ${kpi('Total rainfall', fmt(S.totalRainfall, 0), 'mm', S.monthsAnalysed + ' months analysed', 'blue')}
    ${kpi('Average annual rainfall', fmt(S.annual.mean, 0), 'mm', 'Std. deviation ' + fmt(S.annual.std, 0) + ' mm', 'teal')}
    ${kpi('Wettest month', fmt(S.monthly.max, 1), 'mm', esc(S.monthly.maxLabel), 'green')}
    ${kpi('Driest month', fmt(S.monthly.min, 1), 'mm', esc(S.monthly.minLabel), 'sky')}
    ${kpi('Analysis period', esc(S.analysisPeriod), '', esc(S.location) + (S.monthsFilled ? ', ' + S.monthsFilled + ' missing months estimated' : ''), 'blue', 1)}
    ${kpi('Unusual months', K.anomalies.labels.length, '', 'Beyond ' + K.limits.z + ' standard deviations', 'amber')}</div>
    <div class="grid g2">${chartCard('c_annual', 'Annual rainfall and trend', 'Grey bars are partial years. ' + esc(D.trend.direction) + '.')}
    ${chartCard('c_clim', 'Average rainfall by month', 'Long-term average and highest value for each calendar month')}
    ${chartCard('c_season', 'Seasonal share', 'Average rainfall per season')}
    ${chartCard('c_fc', 'Recent history and forecast', 'Dashed orange is predicted, not observed data')}</div>`;
  annualChart('c_annual', D); climChart('c_clim', D); seasonChart('c_season', D, 'doughnut'); forecastChart('c_fc', D, 36);
}};

PAGES.analysis = {title: 'Data analysis', sub: 'Upload a dataset, then review statistics, trends and year comparisons', render(D, v) {
  const S = D.summary, T = D.trend, A = S.annual, P = D.preview, M = D.monthly;
  const cy = A.years.filter((y, i) => A.complete[i]), last = cy.length - 1;
  v.innerHTML = `<section class="card"><div class="card-h"><div><h3>Dataset</h3><p>Upload a CSV or Excel file with Date (or Year and Month) and Rainfall_mm columns. At least 36 months are needed.</p></div></div>
    <label class="drop" id="drop"><input type="file" id="file" accept=".csv,.xlsx,.xls" hidden>${icon('upload')}<b id="fname">Choose a file or drop it here</b><span>.csv, .xlsx or .xls, up to 20 MB</span></label>
    <div class="row"><button class="btn" id="go">Analyze with MATLAB</button><button class="btn ghost" id="sample">Use sample dataset</button><a class="btn ghost" href="/api/dataset/sample">${icon('download')}Sample CSV</a></div>
    <p class="note" style="margin-top:12px">Current source: ${esc(D.meta.source.split(/[\\/]/).pop())}. The sample file is synthetic and is not real meteorological data. ${D.meta.locationCount > 1 ? 'The file has several locations; only the most frequent one was analysed.' : ''}</p></section>
    <div class="grid g2"><section class="card"><div class="card-h"><div><h3>Statistics</h3><p>Monthly values use every month; annual values use complete years.</p></div></div>
    ${table(['Measure', 'Monthly (mm)', 'Annual (mm)'], [['Average', fmt(S.monthly.mean), fmt(A.mean)], ['Median', fmt(S.monthly.median), '-'], ['Standard deviation', fmt(S.monthly.std), fmt(A.std)],
      ['Maximum', fmt(S.monthly.max) + ' (' + esc(S.monthly.maxLabel) + ')', fmt(A.max) + ' (' + A.maxYear + ')'], ['Minimum', fmt(S.monthly.min) + ' (' + esc(S.monthly.minLabel) + ')', fmt(A.min) + ' (' + A.minYear + ')']])}</section>
    <section class="card"><div class="card-h"><div><h3>Rainfall trend</h3><p>Straight-line fit through annual totals of ${T.nYears} complete years.</p></div></div>
    <div class="kv sm">${esc(T.direction)}</div>
    ${table(['Measure', 'Value'], [['Change per year', fmt(T.slope, 1) + ' mm'], ['Change per year (%)', fmt(T.pctPerYear, 2) + '%'], ['R squared', fmt(T.r2, 2)], ['t-statistic', fmt(T.tStat, 2)]])}
    <p class="note" style="margin-top:10px">A trend is called clear only when |t| is at least 2 (approximate check). Short records can hide or exaggerate trends.</p></section></div>
    <section class="card"><div class="card-h"><div><h3>Compare two years</h3><p>Month-by-month rainfall for any two years.</p></div>
    <div class="row"><select id="ya">${A.years.map(y => `<option ${y === cy[Math.max(last - 1, 0)] ? 'selected' : ''}>${y}</option>`).join('')}</select><select id="yb">${A.years.map(y => `<option ${y === cy[last] ? 'selected' : ''}>${y}</option>`).join('')}</select></div></div>
    <div class="chart-box"><canvas id="c_cmp"></canvas></div></section>
    <section class="card"><div class="card-h"><div><h3>Annual summary</h3></div></div>
    ${table(['Year', 'Total (mm)', 'Versus average', 'Wettest month (mm)', 'Months'], A.years.map((y, i) => [y, fmt(A.total[i]), (D.trend.deviationPct[i] >= 0 ? '+' : '') + fmt(D.trend.deviationPct[i]) + '%', fmt(A.peakMonthly[i]), A.monthsCovered[i] + (A.complete[i] ? '' : ' (partial)')]))}</section>
    <div class="grid g2"><section class="card"><div class="card-h"><div><h3>Uploaded data (first ${P.date.length} rows)</h3></div></div>
    ${table(['Date', 'Rainfall (mm)', 'Location'], P.date.map((d, i) => [esc(d), P.rainfall[i] == null ? '<i>missing</i>' : fmt(P.rainfall[i]), esc(P.location[i])]))}</section>
    <section class="card"><div class="card-h"><div><h3>Cleaned monthly series</h3><p>Months marked estimated were missing and were filled by MATLAB.</p></div></div>
    ${table(['Month', 'Rainfall (mm)', 'Status'], M.labels.map((l, i) => [esc(l), fmt(M.rainfall[i]), M.filled[i] ? 'Estimated' : 'Measured']))}</section></div>`;

  const file = $('#file'), drop = $('#drop');
  file.onchange = () => { $('#fname').textContent = file.files[0] ? file.files[0].name : 'Choose a file or drop it here'; };
  ['dragover', 'dragenter'].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(e => drop.addEventListener(e, () => drop.classList.remove('over')));
  drop.addEventListener('drop', ev => { ev.preventDefault(); if (ev.dataTransfer.files[0]) { file.files = ev.dataTransfer.files; file.onchange(); } });
  $('#go').onclick = () => file.files[0] ? reanalyze(file.files[0]) : toast('Choose a file first.', true);
  $('#sample').onclick = () => reanalyze(null, true);

  const pick = y => Array.from({length: 12}, (_, m) => { const k = M.year.findIndex((yy, j) => yy === y && M.month[j] === m + 1); return k < 0 ? null : M.rainfall[k]; });
  const cmp = () => { const a = +$('#ya').value, b = +$('#yb').value;
    draw('c_cmp', {type: 'line', data: {labels: S.climatology.names, datasets: [
      {label: String(a), data: pick(a), borderColor: C.blue, backgroundColor: C.blue, tension: .3},
      {label: String(b), data: pick(b), borderColor: C.teal, backgroundColor: C.teal, tension: .3}]}, options: opt('Rainfall (mm)')}); };
  $('#ya').onchange = cmp; $('#yb').onchange = cmp; cmp();
}};

PAGES.visualization = {title: 'Visualization', sub: 'Monthly, annual, seasonal and long-term rainfall charts', render(D, v) {
  const S = D.summary, A = S.annual, M = D.monthly, dist = S.distribution;
  const cy = A.years.filter((y, i) => A.complete[i]);
  v.innerHTML = `<div class="grid g2">
    <section class="card"><div class="card-h"><div><h3>Monthly rainfall</h3><p>Choose a year to see its months.</p></div><div class="row"><select id="vy">${A.years.map(y => `<option ${y === cy[cy.length - 1] ? 'selected' : ''}>${y}</option>`).join('')}</select><button class="btn ghost sm" data-png="c_month">${icon('download')}PNG</button></div></div><div class="chart-box"><canvas id="c_month"></canvas></div></section>
    ${chartCard('c_annual', 'Annual rainfall', 'Yearly totals with the linear trend')}
    ${chartCard('c_season', 'Seasonal comparison', 'Average rainfall per season')}
    ${chartCard('c_dist', 'Distribution of monthly rainfall', 'How many months fall in each rainfall range (mm)')}
    ${chartCard('c_hist', 'Historical trend', 'Every month, with a 12-month moving average that removes the seasonal swing', 'wide')}</div>`;
  const mon = () => { const y = +$('#vy').value; const idx = M.year.map((yy, i) => yy === y ? i : -1).filter(i => i >= 0);
    draw('c_month', {type: 'bar', data: {labels: idx.map(i => S.climatology.names[M.month[i] - 1]), datasets: [{label: 'Rainfall ' + y + ' (mm)', data: idx.map(i => M.rainfall[i]), backgroundColor: idx.map(i => M.filled[i] ? C.grey : C.blue), borderRadius: 4}]}, options: {...opt('Rainfall (mm)'), plugins: {legend: {display: false}}}}); };
  $('#vy').onchange = mon; mon();
  annualChart('c_annual', D); seasonChart('c_season', D, 'bar');
  draw('c_dist', {type: 'bar', data: {labels: dist.labels, datasets: [{label: 'Number of months', data: dist.counts, backgroundColor: C.teal, borderRadius: 4}]}, options: {...opt('Months'), plugins: {legend: {display: false}}}});
  draw('c_hist', {type: 'line', data: {labels: M.labels, datasets: [
    {label: 'Monthly rainfall', data: M.rainfall, borderColor: C.sky, borderWidth: 1.3, pointRadius: 0},
    {label: '12-month moving average', data: D.trend.movingAvg12, borderColor: C.blue, borderWidth: 3, pointRadius: 0}]}, options: opt('Rainfall (mm)')});
}};

PAGES.prediction = {title: 'Rainfall prediction', sub: 'Forecast of future monthly rainfall computed in MATLAB', render(D, v) {
  const F = D.forecast, E = F.evaluation, st = Settings.get(), beat = E.rmse < E.baselineRmse, K = D.summary.climatology;
  v.innerHTML = `<section class="card"><div class="card-h"><div><h3>Prediction period</h3><p>Choose how many months to forecast. MATLAB runs again on the current dataset.</p></div></div>
    <div class="row"><select id="hz">${[6, 12, 24, 36, 48, 60].map(h => `<option value="${h}" ${Number(st.horizon) === h ? 'selected' : ''}>${h} months</option>`).join('')}</select><button class="btn" id="run">Run prediction</button></div></section>
    <div class="grid kpis">${kpi('Predicted total, next ' + F.horizon + ' months', fmt(F.horizonTotal, 0), 'mm', 'Statistical estimate', 'amber')}
    ${kpi('Hold-out error (MAE)', fmt(E.mae, 1), 'mm', 'Average miss over the last ' + E.testMonths + ' months', 'teal')}
    ${kpi('Hold-out error (RMSE)', fmt(E.rmse, 1), 'mm', 'Simple baseline: ' + fmt(E.baselineRmse, 1) + ' mm', 'green')}</div>
    ${chartCard('c_fc', 'Historical versus predicted', 'Blue and green are historical. Orange is predicted, with a shaded range of about 95%.', 'wide')}
    <div class="grid g2"><section class="card"><div class="card-h"><div><h3>How the prediction works</h3></div></div>
    <p>${esc(F.method)}</p><p class="note" style="margin-top:10px">The model was tested by hiding the last ${E.testMonths} months and predicting them. ${beat ? 'It had a lower error than repeating last year\'s values.' : 'It did not beat the simple baseline of repeating last year\'s values, so treat the forecast with extra caution.'} This is one test on one dataset, not scientific validation. Predictions are not guaranteed.</p></section>
    ${chartCard('c_vs', 'Predicted versus typical month', 'Forecast compared with the long-term average of the same calendar month')}</div>
    <section class="card"><div class="card-h"><div><h3>Predicted values</h3></div><a class="btn ghost sm" href="/api/download/forecast.csv">${icon('download')}CSV</a></div>
    ${table(['Month', 'Predicted (mm)', 'Lower (mm)', 'Upper (mm)'], F.labels.map((l, i) => [esc(l), fmt(F.values[i]), fmt(F.lower[i]), fmt(F.upper[i])]))}</section>`;
  forecastChart('c_fc', D, 48);
  const typ = F.labels.map(l => K.mean[+l.slice(5) - 1]);
  draw('c_vs', {type: 'bar', data: {labels: F.labels, datasets: [{label: 'Predicted (mm)', data: F.values, backgroundColor: C.amber, borderRadius: 3}, {label: 'Long-term average (mm)', data: typ, backgroundColor: C.sky, borderRadius: 3}]}, options: opt('Rainfall (mm)')});
  $('#run').onclick = () => { Settings.set({...Settings.get(), horizon: +$('#hz').value}); reanalyze(null, false); };
}};

PAGES.risk = {title: 'Risk analysis', sub: 'Rainfall categories and unusual months', render(D, v) {
  const K = D.risk, M = D.monthly, st = Settings.get(), L = K.limits;
  v.innerHTML = `<section class="card"><div class="card-h"><div><h3>Thresholds (mm per month)</h3><p>Low is below the first value. Normal runs up to Heavy. Heavy runs up to Excessive. Unusual months differ from the same calendar month in other years by at least the chosen number of standard deviations.</p></div></div>
    <div class="row"><label>Low below <input id="t1" type="number" min="0" value="${st.low}" style="width:90px"></label><label>Heavy from <input id="t2" type="number" min="1" value="${st.heavy}" style="width:90px"></label><label>Excessive from <input id="t3" type="number" min="1" value="${st.excessive}" style="width:90px"></label><label>Unusual at z <input id="tz" type="number" min="0.5" step="0.1" value="${st.z}" style="width:80px"></label><button class="btn" id="apply">Apply and re-run MATLAB</button></div>
    <p class="note" style="margin-top:12px">These categories are illustrative. Use official local standards before relying on them for decisions.</p></section>
    <div class="grid kpis">${K.categoryNames.map((n, i) => kpi(n + ' months', K.counts[i], '', fmt(K.percent[i], 1) + '% of all months', n === 'Low' ? 'amber' : n === 'Normal' ? 'green' : n === 'Heavy' ? 'blue' : 'red')).join('')}</div>
    <div class="grid g2">${chartCard('c_cat', 'Category share', 'Low below ' + L.low + ' mm, heavy from ' + L.heavy + ' mm, excessive from ' + L.excessive + ' mm')}
    ${chartCard('c_z', 'Anomaly score', 'Months outside the dashed lines (z = ' + L.z + ') are unusual for their calendar month')}</div>
    ${chartCard('c_cls', 'Monthly rainfall by category', 'Each bar is coloured by its category', 'wide')}
    <section class="card"><div class="card-h"><div><h3>Unusual months</h3><p>${K.anomalies.labels.length ? 'Highest and lowest relative to the same calendar month.' : 'No months crossed the anomaly limit.'}</p></div></div>
    ${K.anomalies.labels.length ? table(['Month', 'Rainfall (mm)', 'z-score', 'Type'], K.anomalies.labels.map((l, i) => [esc(l), fmt(K.anomalies.values[i]), fmt(K.anomalies.z[i], 2), pill(K.anomalies.type[i])])) : ''}</section>`;
  draw('c_cat', {type: 'doughnut', data: {labels: K.categoryNames, datasets: [{data: K.counts, backgroundColor: K.categoryNames.map(n => CAT[n])}]}, options: donut});
  const flat = x => M.labels.map(() => x);
  draw('c_z', {type: 'line', data: {labels: M.labels, datasets: [{label: 'z-score', data: M.z, borderColor: C.blue, borderWidth: 1.4, pointRadius: M.z.map(z => Math.abs(z) >= L.z ? 4 : 0), pointBackgroundColor: C.red},
    {label: '+limit', data: flat(L.z), borderColor: C.red, borderDash: [5, 4], pointRadius: 0, borderWidth: 1}, {label: '-limit', data: flat(-L.z), borderColor: C.amber, borderDash: [5, 4], pointRadius: 0, borderWidth: 1}]}, options: {...opt('z-score'), scales: {x: {grid: {display: false}}, y: {grid: {color: '#e6eef3'}}}}});
  draw('c_cls', {type: 'bar', data: {labels: M.labels, datasets: [{label: 'Rainfall (mm)', data: M.rainfall, backgroundColor: M.category.map(c => CAT[c])}]}, options: {...opt('Rainfall (mm)'), plugins: {legend: {display: false}}}});
  $('#apply').onclick = () => {
    const n = {low: +$('#t1').value, heavy: +$('#t2').value, excessive: +$('#t3').value, z: +$('#tz').value};
    if (!(n.low >= 0 && n.low < n.heavy && n.heavy < n.excessive) || !(n.z > 0)) return toast('Use low < heavy < excessive, and z above 0.', true);
    Settings.set({...Settings.get(), ...n}); reanalyze(null, false);
  };
}};

PAGES.reports = {title: 'Reports', sub: 'Summary, downloads and exports', render(D, v) {
  const S = D.summary, T = D.trend, F = D.forecast, K = D.risk, E = F.evaluation;
  const text = `Rainfall analysis for ${S.location}, ${S.analysisPeriod} (${S.monthsAnalysed} months${S.monthsFilled ? ', ' + S.monthsFilled + ' estimated' : ''}).\n\n` +
    `Total rainfall was ${fmt(S.totalRainfall, 0)} mm. Average annual rainfall was ${fmt(S.annual.mean, 0)} mm (standard deviation ${fmt(S.annual.std, 0)} mm). The wettest month was ${S.monthly.maxLabel} with ${fmt(S.monthly.max)} mm and the driest was ${S.monthly.minLabel} with ${fmt(S.monthly.min)} mm.\n\n` +
    `Trend: ${T.direction.toLowerCase()} (${fmt(T.slope, 1)} mm per year, R squared ${fmt(T.r2, 2)}, ${T.nYears} complete years).\n\n` +
    `Risk categories (illustrative): ${K.categoryNames.map((n, i) => K.counts[i] + ' ' + n.toLowerCase()).join(', ')}. ${K.anomalies.labels.length} months were unusual for their calendar month (|z| at least ${K.limits.z}).\n\n` +
    `Prediction: about ${fmt(F.horizonTotal, 0)} mm over the next ${F.horizon} months (${F.labels[0]} to ${F.labels[F.labels.length - 1]}). In a hold-out test on the last ${E.testMonths} months the average error was ${fmt(E.mae, 1)} mm (RMSE ${fmt(E.rmse, 1)} mm). This is a statistical estimate and is not guaranteed.\n\n` +
    `Generated ${D.meta.generated}. ${D.meta.disclaimer}`;
  v.innerHTML = `<section class="card"><div class="card-h"><div><h3>Analysis summary</h3><p>Written from the MATLAB results.</p></div>
    <div class="row"><button class="btn ghost sm" id="copy">Copy text</button><button class="btn ghost sm" id="print">Print or save as PDF</button></div></div><p class="sum">${esc(text)}</p></section>
    <section class="card"><div class="card-h"><div><h3>Downloads</h3><p>Files produced by MATLAB for this analysis.</p></div></div>
    <div class="row"><a class="btn" href="/api/download/analysis.csv">${icon('download')}Analysis CSV</a><a class="btn" href="/api/download/forecast.csv">${icon('download')}Forecast CSV</a><a class="btn ghost" href="/api/download/results.json">${icon('download')}Full results (JSON)</a></div></section>
    <div class="grid g2">${chartCard('c_annual', 'Annual rainfall and trend', 'Download as PNG for reports')}${chartCard('c_fc', 'Historical versus predicted', 'Download as PNG for reports')}</div>`;
  annualChart('c_annual', D); forecastChart('c_fc', D, 48);
  $('#print').onclick = () => window.print();
  $('#copy').onclick = () => navigator.clipboard.writeText(text).then(() => toast('Summary copied.'), () => toast('Copy is not available in this browser.', true));
}};

document.addEventListener('DOMContentLoaded', boot);
