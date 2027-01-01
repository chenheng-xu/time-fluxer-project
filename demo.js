// Demo of the project page: forecasts of the trained models, computed once and read from demo/.
const MODELS = ['TiF-V', 'TiF-S', 'iTransformer', 'PatchTST'];
const COLOR = { 'TiF-V': '#5E9F45', 'TiF-S': '#D9578F', iTransformer: '#DC6F54', PatchTST: '#B98118', truth: '#1b1f24' };
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const $ = (id) => document.getElementById(id);
const get = (url, kind = 'json') =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return r[kind]();
  });
const two = (v) => String(v).padStart(2, '0');

/* ---------- line chart: one variable, the input window and the forecasts ---------- */
function chart(host, { x, lines, start, unit, cursor, onPick, format, tick }) {
  const W = Math.max(300, host.clientWidth), H = 262, m = { l: 48, r: 10, t: 24, b: 30 };
  const all = lines.flatMap((l) => l.y).filter((v) => v != null);
  let lo = Math.min(...all), hi = Math.max(...all);
  if (unit === '% of peak') { lo = 0; hi = Math.max(20, hi); }
  const pad = (hi - lo || 1) * 0.06;
  if (unit !== '% of peak') lo -= pad;
  hi += pad;
  const X = (v) => m.l + ((v - x[0]) / (x.at(-1) - x[0])) * (W - m.l - m.r);
  const Y = (v) => H - m.b - ((v - lo) / (hi - lo)) * (H - m.t - m.b);
  const raw = (hi - lo) / 4, p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= raw);
  const yt = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) yt.push(+v.toPrecision(6));
  const path = (l) => l.y.map((v, i) => (v == null ? '' : `${i && l.y[i - 1] != null ? 'L' : 'M'}${X(x[i]).toFixed(1)} ${Y(v).toFixed(1)}`)).join('');
  host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Input window and forecasts of the chosen variable">
    <rect x="${X(start)}" y="${m.t}" width="${W - m.r - X(start)}" height="${H - m.t - m.b}" fill="#f4f6f8"/>
    ${yt.map((v) => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e3e7eb"/><text x="${m.l - 7}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
    ${tick.map(([v, t]) => `<text x="${X(v)}" y="${H - 9}" text-anchor="${v === x[0] ? 'start' : v >= x.at(-1) ? 'end' : 'middle'}">${t}</text>`).join('')}
    <text x="${X(start) + 7}" y="15">forecast</text><text x="${X(start) - 7}" y="15" text-anchor="end">input</text>
    ${lines.map((l) => `<path d="${path(l)}" fill="none" stroke="${l.color}" stroke-width="2" stroke-linejoin="round"/>`).join('')}
    <line class="cross" y1="${m.t}" y2="${H - m.b}" stroke="#57606a" stroke-dasharray="3 3" visibility="hidden"/></svg><div class="tip" hidden></div>`;
  const svg = host.firstChild, cross = svg.querySelector('.cross'), tip = host.lastChild;
  const show = (i, hover) => {
    cross.setAttribute('x1', X(x[i])); cross.setAttribute('x2', X(x[i])); cross.setAttribute('visibility', 'visible');
    tip.hidden = !hover;
    if (!hover) return;
    tip.innerHTML = `<b>${format(x[i])}</b>` + lines.filter((l) => l.y[i] != null).map((l) => `<span><i style="background:${l.color}"></i>${l.name}<em>${+l.y[i].toPrecision(3)}</em></span>`).join('');
    const left = X(x[i]) + 12;
    tip.style.left = `${left + tip.offsetWidth > W ? X(x[i]) - tip.offsetWidth - 12 : left}px`;
  };
  const at = (e) => {
    const v = x[0] + ((e.clientX - svg.getBoundingClientRect().left - m.l) / (W - m.l - m.r)) * (x.at(-1) - x[0]);
    return x.reduce((b, u, i) => (Math.abs(u - v) < Math.abs(x[b] - v) ? i : b), 0);
  };
  const rest = () => (cursor == null ? (cross.setAttribute('visibility', 'hidden'), (tip.hidden = true)) : show(cursor, false));
  svg.onpointermove = (e) => show(at(e), true);
  svg.onpointerleave = rest;
  if (onPick) svg.onclick = (e) => onPick(at(e));
  rest();
}
const legend = (host, lines) => (host.innerHTML = lines.map((l) => `<span><i style="background:${l.color}"></i>${l.name}</span>`).join(''));

/* ---------- Solar on the map ---------- */
const solar = { day: 1, hour: 1, t: 66, plant: 0, cache: {} };
const N = 48, ROWS = ['past', 'truth', ...MODELS];
const ramp = Array.from({ length: 256 }, (_, i) => {
  const stops = [[226, 231, 236], [250, 214, 137], [240, 146, 45], [176, 61, 16]], v = Math.min(1, i / 235) * 3, k = Math.min(2, Math.floor(v));
  return `rgb(${stops[k].map((a, c) => Math.round(a + (stops[k + 1][c] - a) * (v - k))).join()})`;
});
const minutes = (t) => -475 + 10 * t; // minutes from the start of the forecast at position t
const clock = (t) => {
  const v = (solar.meta.starts[solar.w][3] * 60 + minutes(t) + 1440) % 1440;
  return `${two(Math.floor(v / 60))}:${two(v % 60)}`;
};
const at = (row, plant, t) => {
  const d = solar.cache[solar.w], C = solar.meta.lat.length;
  return t < N ? d[plant * N + t] : d[(ROWS.indexOf(row) * C + plant) * N + t - N];
};

function project(lat, lon) {
  const r = Math.PI / 180, [p1, p2, p0, l0] = [29.5, 45.5, 37.5, -96].map((v) => v * r), n = (Math.sin(p1) + Math.sin(p2)) / 2;
  const rho = (p) => Math.sqrt(Math.cos(p1) ** 2 + 2 * n * Math.sin(p1) - 2 * n * Math.sin(p)) / n;
  const a = rho(lat * r), th = n * (lon * r - l0);
  return [a * Math.sin(th), rho(p0) - a * Math.cos(th)];
}

async function windowData(w) {
  if (solar.cache[w]) return;
  const packed = await get(`demo/solar_${w}.bin`, 'blob');
  const d = new Uint8Array(await new Response(packed.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  for (let i = 0; i < d.length; i++) if (i % N) d[i] += d[i - 1]; // differences in time -> values
  solar.cache[w] = d;
}

function drawMap(canvas, row) {
  const w = canvas.clientWidth, h = Math.round(w * 0.64), q = Math.min(2, devicePixelRatio || 1);
  canvas.width = w * q; canvas.height = h * q; canvas.style.height = `${h}px`;
  const { box, xy, states } = solar, s = Math.min((w - 8) / (box[1] - box[0]), (h - 8) / (box[3] - box[2]));
  const ox = (w - s * (box[1] - box[0])) / 2, oy = (h - s * (box[3] - box[2])) / 2;
  const X = (v) => ox + s * (v - box[0]), Y = (v) => h - oy - s * (v - box[2]);
  canvas.at = (px, py) => {
    let best = 0, dist = Infinity;
    xy.forEach(([x, y], i) => { const d = (X(x) - px) ** 2 + (Y(y) - py) ** 2; if (d < dist) [best, dist] = [i, d]; });
    return best;
  };
  const c = canvas.getContext('2d');
  c.scale(q, q);
  c.strokeStyle = '#c3cad1'; c.lineWidth = 0.7; c.beginPath();
  for (const line of states) line.forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))));
  c.stroke();
  const r = Math.max(1.1, w / 210);
  for (let i = 0; i < xy.length; i++) { c.fillStyle = ramp[at(row, i, solar.t)]; c.fillRect(X(xy[i][0]) - r, Y(xy[i][1]) - r, 2 * r, 2 * r); }
  const [x, y] = xy[solar.plant];
  c.strokeStyle = '#1b1f24'; c.lineWidth = 2; c.beginPath(); c.arc(X(x), Y(y), 6, 0, 7); c.stroke();
}

function drawSolar() {
  const names = ['truth', $('model1').value, $('model2').value], t = solar.t;
  names.forEach((n, i) => {
    drawMap($(`map${i}`), n);
    if (i) $(`mse${i}`).textContent = `MSE in this window ${solar.meta.models[n].window_mse[solar.w].toFixed(3)}`;
  });
  const gap = Math.abs(minutes(t)), when = `${gap >= 60 ? `${Math.floor(gap / 60)} h ` : ''}${gap % 60} min`;
  $('when').textContent = `${clock(t)} · ${t < N ? `input, ${when} before the forecast starts` : `forecast, ${when} ahead`}`;
  $('time').value = t;
  const x = Array.from({ length: 2 * N }, (_, i) => minutes(i) / 60), k = solar.plant, pct = (v) => Math.round(v / 2.5);
  const series = (row, past) => x.map((_, i) => (i < N && !past ? null : pct(at(row, k, i))));
  const lines = [
    { name: names[2], color: COLOR[names[2]], y: series(names[2]) },
    { name: names[1], color: COLOR[names[1]], y: series(names[1]) },
    { name: 'Ground truth', color: COLOR.truth, y: series('truth', true) },
  ];
  const { lat, lon, mw } = solar.meta;
  $('plant').textContent = `Plant at ${lat[k].toFixed(2)}° N, ${(-lon[k]).toFixed(2)}° W${mw[k] ? `, ${mw[k]} MW` : ''}. Power in % of its peak.`;
  legend($('key'), [...lines].reverse());
  chart($('line'), {
    x, lines, start: 0, unit: '% of peak', cursor: t, onPick: (i) => { solar.t = i; drawSolar(); },
    format: (v) => clock(Math.round((v * 60 + 475) / 10)),
    tick: [-6, -4, -2, 0, 2, 4, 6].map((v) => [v, `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)} h`]),
  });
}

async function chooseWindow() {
  solar.w = solar.day * 4 + solar.hour;
  $('status').textContent = 'Loading…';
  try { await windowData(solar.w); $('status').textContent = ''; drawSolar(); } catch (e) { $('status').textContent = `The forecasts could not be loaded (${e.message}).`; }
}

function segments(host, labels, key, then) {
  host.innerHTML = labels.map((l, i) => `<button type="button" aria-pressed="${i === solar[key]}">${l}</button>`).join('');
  [...host.children].forEach((b, i) => (b.onclick = () => { [...host.children].forEach((o, j) => o.setAttribute('aria-pressed', i === j)); solar[key] = i; then(); }));
}

async function startSolar() {
  [solar.meta, solar.states] = await Promise.all([get('demo/solar.json'), get('demo/states.json')]);
  const { lat, lon, starts } = solar.meta;
  solar.xy = lat.map((v, i) => project(v, lon[i]));
  const e = [0, 1].map((a) => solar.states.flat().map((p) => p[a]));
  solar.box = e.flatMap((v) => [Math.min(...v), Math.max(...v)]);
  solar.plant = solar.meta.plant ?? 0;
  segments($('day'), [0, 4, 8].map((i) => `${MONTH[starts[i][0] - 1]} ${starts[i][1]}`), 'day', chooseWindow);
  segments($('hour'), starts.slice(0, 4).map((s) => `${two(s[3])}:00`), 'hour', chooseWindow);
  for (const [i, pick] of [[1, 'TiF-V'], [2, 'iTransformer']]) {
    $(`model${i}`).innerHTML = MODELS.map((m) => `<option${m === pick ? ' selected' : ''}>${m}</option>`).join('');
    $(`model${i}`).onchange = drawSolar;
  }
  for (const i of [0, 1, 2]) $(`map${i}`).onclick = (ev) => { const b = ev.target.getBoundingClientRect(); solar.plant = ev.target.at(ev.clientX - b.left, ev.clientY - b.top); drawSolar(); };
  $('time').oninput = (ev) => { solar.t = +ev.target.value; drawSolar(); };
  let timer = null;
  const stop = () => { clearInterval(timer); timer = null; $('play').textContent = 'Play'; };
  $('play').onclick = () => {
    if (timer) return stop();
    $('play').textContent = 'Pause';
    timer = setInterval(() => { solar.t = (solar.t + 1) % (2 * N); drawSolar(); }, 110);
  };
  await chooseWindow();
}

/* ---------- the other datasets ---------- */
const other = { cache: {} };
async function drawOther() {
  const name = $('dataset').value;
  const d = (other.cache[name] ??= await get(`demo/${name}.json`));
  if (other.name !== name) {
    other.name = name;
    $('variable').innerHTML = d.names.map((v, i) => `<option value="${i}">${v}</option>`).join('');
    $('window').innerHTML = d.starts.map((s, i) => `<option value="${i}">${MONTH[s[0] - 1]} ${s[1]}, ${two(s[3])}:00</option>`).join('');
    $('variable').value = 5; $('window').value = 1;
  }
  const v = +$('variable').value, w = d.windows[+$('window').value], rival = $('rival').value, L = 96;
  const x = Array.from({ length: 2 * L }, (_, i) => i - L), ahead = (y) => [...Array(L - 1).fill(null), w.past[v][L - 1], ...y[v]];
  const lines = [rival, 'TiF-V'].map((m) => ({ name: m, color: COLOR[m], y: ahead(w[m]) }));
  lines.push({ name: 'Ground truth', color: COLOR.truth, y: [...w.past[v], ...w.truth[v]] });
  legend($('key2'), [...lines].reverse());
  $('about').textContent = `${d.C.toLocaleString('en-US')} variables, one step is ${d.step}. Test MSE over all variables and windows: TiF-V ${d.models['TiF-V'].test_mse.toFixed(3)}, ${rival} ${d.models[rival].test_mse.toFixed(3)}.`;
  chart($('line2'), { x, lines, start: 0, unit: '', format: (s) => (s < 0 ? `${-s} steps before` : `step ${s + 1}`), tick: [-96, -48, 0, 48, 95].map((s) => [s, s < 0 ? `−${-s}` : s === 0 ? '0' : s === 95 ? '96 steps' : s]) });
}

const fail = (id) => (e) => ($(id).textContent = `The forecasts could not be loaded (${e.message}).`);
const begin = () => {
  startSolar().catch(fail('status'));
  for (const id of ['dataset', 'variable', 'window', 'rival']) $(id).onchange = () => drawOther().catch(fail('about'));
  drawOther().catch(fail('about'));
  let wait;
  addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => { if (solar.cache[solar.w]) drawSolar(); if (other.name) drawOther(); }, 120); });
};
const watch = new IntersectionObserver((e) => { if (e.some((v) => v.isIntersecting)) { watch.disconnect(); begin(); } }, { rootMargin: '600px' });
watch.observe($('demo'));
