(() => {
/* Optional Google Apps Script sync. Leave config.js empty for a fully local tool (the default). */
const CFG = window.H2N_CONFIG || {};
const APPS_SCRIPT_URL = CFG.syncUrl || '';
const PROJECT_SHEET_URL = CFG.sheetUrl || '';
const SYNC_ON = Boolean(APPS_SCRIPT_URL);
'use strict';

/* ---------- Defaults ---------- */
const PITCHES = [
  ['flat',1.000,'Flat / 0–2'],['3/12',1.031],['4/12',1.054],['5/12',1.083],['6/12',1.118],['7/12',1.158],
  ['8/12',1.202],['9/12',1.250],['10/12',1.302],['11/12',1.357],['12/12',1.414],['14/12',1.537],['16/12',1.667]
];
const pitchFactor = p => (PITCHES.find(x => x[0] === p) || [0,1])[1];
const pitchRise = p => p === 'flat' ? 0 : parseInt(p, 10);

/* SAMPLE DATA: every unit cost below is an example figure for demonstration, not a real price list. */
const DEFAULT_PB = {
  tiers: [
    { key:'good',   label:'Good',   name:'3-Tab Shingles',                 bundle:32, warranty:'25-year limited manufacturer warranty' },
    { key:'better', label:'Better', name:'Architectural Shingles',         bundle:42, warranty:'Lifetime limited manufacturer warranty, 130 mph wind' },
    { key:'best',   label:'Best',   name:'Designer / Impact-Rated Shingles', bundle:68, warranty:'Lifetime limited warranty, Class 4 impact rating' }
  ],
  items: {
    underlayment:{ label:'Synthetic underlayment (10 sq roll)', unit:'roll', cost:95,  kind:'mat' },
    iceWater:    { label:'Ice & water shield (65 LF roll)',     unit:'roll', cost:85,  kind:'mat' },
    dripEdge:    { label:'Drip edge (10 ft piece)',             unit:'pc',   cost:9,   kind:'mat' },
    starter:     { label:'Starter strip (105 LF bundle)',       unit:'bdl',  cost:55,  kind:'mat' },
    ridgeCap:    { label:'Hip & ridge cap (30 LF bundle)',      unit:'bdl',  cost:65,  kind:'mat' },
    ridgeVent:   { label:'Ridge vent (4 ft piece)',             unit:'pc',   cost:22,  kind:'mat' },
    pipeBoot:    { label:'Pipe boot',                           unit:'ea',   cost:15,  kind:'mat' },
    boxVent:     { label:'Box / turtle vent',                   unit:'ea',   cost:28,  kind:'mat' },
    nails:       { label:'Coil nails (box, ~15 sq)',            unit:'box',  cost:50,  kind:'mat' },
    deckingMat:  { label:'OSB decking sheet (7/16")',           unit:'sheet',cost:38,  kind:'mat' },
    chimneyKit:  { label:'Chimney flashing kit',                unit:'ea',   cost:120, kind:'mat' },
    skylightKit: { label:'Skylight flashing kit',               unit:'ea',   cost:90,  kind:'mat' },
    install:     { label:'Install labor',                       unit:'sq',   cost:90,  kind:'lab' },
    tearOff:     { label:'Tear-off labor (per layer)',          unit:'sq',   cost:35,  kind:'lab' },
    steep1:      { label:'Steep charge 7/12–9/12',              unit:'sq',   cost:15,  kind:'lab' },
    steep2:      { label:'Steep charge 10/12+',                 unit:'sq',   cost:30,  kind:'lab' },
    story2:      { label:'2-story charge',                      unit:'sq',   cost:10,  kind:'lab' },
    story3:      { label:'3+ story charge',                     unit:'sq',   cost:20,  kind:'lab' },
    deckingLab:  { label:'Decking replacement labor',           unit:'sheet',cost:35,  kind:'lab' },
    chimneyLab:  { label:'Chimney flashing labor',              unit:'ea',   cost:175, kind:'lab' },
    skylightLab: { label:'Skylight flashing labor',             unit:'ea',   cost:150, kind:'lab' },
    dumpster:    { label:'Dumpster / disposal (~25 sq)',        unit:'ea',   cost:450, kind:'oth' },
    permit:      { label:'Permit',                              unit:'ea',   cost:150, kind:'oth' }
  }
};

const CATS = [
  { key:'roofing',  name:'Roofing',                 sub:'Measurements, shingles, tear-off' },
  { key:'repair',   name:'Small repair / handyman', sub:'Hourly labor, parts, trip charge' },
  { key:'siding',   name:'Siding & exterior trim',  sub:'Siding, fascia, soffit, wrap' },
  { key:'gutters',  name:'Gutters',                 sub:'Gutters, downspouts, guards' },
  { key:'windows',  name:'Windows & doors',         sub:'Replacement and install' },
  { key:'interior', name:'Interior / remodel',      sub:'Drywall, paint, flooring, tile' },
  { key:'other',    name:'Other / general',         sub:'Anything else — line items only' }
];
const catName = k => (CATS.find(c => c.key === k) || CATS[CATS.length-1]).name;

const DEFAULT_QUICK = [
  { cat:'any', desc:'Labor — lead tech', unit:'hr', price:65, kind:'lab' },
  { cat:'any', desc:'Labor — helper', unit:'hr', price:40, kind:'lab' },
  { cat:'any', desc:'Materials / supplies', unit:'ea', price:0, kind:'mat' },
  { cat:'any', desc:'Debris haul-off', unit:'ea', price:95, kind:'oth' },
  { cat:'any', desc:'Permit', unit:'ea', price:150, kind:'oth' },
  { cat:'roofing', desc:'Leak repair (minor)', unit:'ea', price:225, kind:'lab' },
  { cat:'roofing', desc:'Rafter / framing repair', unit:'hr', price:85, kind:'lab' },
  { cat:'roofing', desc:'Satellite dish detach & reset', unit:'ea', price:75, kind:'lab' },
  { cat:'repair', desc:'Faucet replacement (labor)', unit:'ea', price:125, kind:'lab' },
  { cat:'repair', desc:'Toilet replacement (labor)', unit:'ea', price:175, kind:'lab' },
  { cat:'repair', desc:'Light fixture swap', unit:'ea', price:95, kind:'lab' },
  { cat:'repair', desc:'Ceiling fan install', unit:'ea', price:150, kind:'lab' },
  { cat:'repair', desc:'Door adjust / repair', unit:'ea', price:85, kind:'lab' },
  { cat:'repair', desc:'Re-caulk tub / shower', unit:'ea', price:110, kind:'lab' },
  { cat:'repair', desc:'Wood rot repair', unit:'LF', price:18, kind:'lab' },
  { cat:'repair', desc:'Drywall patch (small)', unit:'ea', price:150, kind:'lab' },
  { cat:'repair', desc:'Pressure washing', unit:'sq ft', price:0.25, kind:'lab' },
  { cat:'siding', desc:'Vinyl siding', unit:'sq', price:450, kind:'oth' },
  { cat:'siding', desc:'House wrap', unit:'sq', price:45, kind:'mat' },
  { cat:'siding', desc:'Fascia board replacement', unit:'LF', price:12, kind:'oth' },
  { cat:'siding', desc:'Soffit replacement', unit:'LF', price:14, kind:'oth' },
  { cat:'siding', desc:'Siding repair patch', unit:'ea', price:275, kind:'oth' },
  { cat:'gutters', desc:'Seamless gutters 6"', unit:'LF', price:9, kind:'oth' },
  { cat:'gutters', desc:'Downspouts', unit:'LF', price:8, kind:'oth' },
  { cat:'gutters', desc:'Gutter guards', unit:'LF', price:7, kind:'oth' },
  { cat:'gutters', desc:'Gutter cleaning', unit:'ea', price:150, kind:'lab' },
  { cat:'gutters', desc:'Re-pitch / reseal gutters', unit:'LF', price:4, kind:'lab' },
  { cat:'windows', desc:'Vinyl window replacement', unit:'ea', price:650, kind:'oth' },
  { cat:'windows', desc:'Exterior door install', unit:'ea', price:450, kind:'lab' },
  { cat:'windows', desc:'Storm door install', unit:'ea', price:325, kind:'lab' },
  { cat:'windows', desc:'Window trim & caulk', unit:'ea', price:60, kind:'lab' },
  { cat:'interior', desc:'Drywall hang & finish', unit:'sq ft', price:3.5, kind:'oth' },
  { cat:'interior', desc:'Interior paint (walls)', unit:'sq ft', price:2.5, kind:'oth' },
  { cat:'interior', desc:'LVP flooring install', unit:'sq ft', price:4.5, kind:'oth' },
  { cat:'interior', desc:'Baseboard / trim', unit:'LF', price:6, kind:'oth' },
  { cat:'interior', desc:'Tile backsplash', unit:'sq ft', price:18, kind:'oth' }
];
DEFAULT_PB.quick = DEFAULT_QUICK;
DEFAULT_PB.trip = 75;
DEFAULT_PB.minimum = 250;

const DEFAULT_COMPANY = {
  name:'H2N Home Services', phone:'', email:'', address:'Huntsville, AL', license:'',
  terms:'Price includes all labor, materials, and cleanup for the work described above. If hidden damage is found once work begins (rot, water damage, or code issues), we will review it with you and price it before doing any additional work. Workmanship warranty: 1 year on repairs, 10 years on roof replacements. Balance due upon completion. Estimate valid for the number of days shown.'
};

const clone = o => JSON.parse(JSON.stringify(o));
const today = () => new Date().toISOString().slice(0,10);
const newEstNo = () => 'H2N-' + new Date().toISOString().slice(2,10).replace(/-/g,'') + '-' + Math.floor(100 + Math.random()*900);

function blankEstimate() {
  return {
    id: null,
    projectId: '',
    cat: 'roofing',
    job: { customer:'', phone:'', email:'', address:'', city:'', estNo:newEstNo(), date:today(), validDays:30, type:'Replacement', claim:'', desc:'', notes:'' },
    roof: { mode:'report', area:0, footprint:0, pitch:'6/12', waste:12, stories:'1', layers:'1',
            eaves:0, rakes:0, ridge:0, hip:0, valley:0, ridgeVent:0, pipes:0, vents:0, chimneys:0, skylights:0, decking:0 },
    tier: 'better',
    extras: [],
    money: { overhead:10, profit:20, tax:9, discount:0, deposit:30 },
    opts: { showTiers:true, detail:false, trip:false, minimum:false }
  };
}

/* ---------- Persistent storage (localStorage with in-memory fallback) ---------- */
let storageOK = false;
try { localStorage.setItem('__h2n_test__', '1'); localStorage.removeItem('__h2n_test__'); storageOK = true; } catch {}
const mem = {};
const store = {
  get(k, d) {
    if (storageOK) {
      try { const raw = localStorage.getItem(k); return raw != null ? JSON.parse(raw) : d; } catch {}
    }
    return k in mem ? clone(mem[k]) : d;
  },
  set(k, v) {
    mem[k] = clone(v);
    if (storageOK) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  }
};
let sheetProjects = [];

const S = {
  est: blankEstimate(),
  company: Object.assign(clone(DEFAULT_COMPANY), store.get('h2n.company', {})),
  pb: mergePB(store.get('h2n.pricebook', null)),
  saved: store.get('h2n.saved', [])
};
function mergePB(saved) {
  const pb = clone(DEFAULT_PB);
  if (!saved) return pb;
  if (Array.isArray(saved.tiers)) saved.tiers.forEach((t,i) => { if (pb.tiers[i] && t) { if (t.name != null) pb.tiers[i].name = String(t.name); if (t.warranty != null) pb.tiers[i].warranty = String(t.warranty); if (t.bundle != null) pb.tiers[i].bundle = n(t.bundle); } });
  if (Array.isArray(saved.quick)) pb.quick = saved.quick.filter(Boolean).map(q => ({ cat:String(q.cat || 'any'), desc:String(q.desc || ''), unit:String(q.unit || 'ea'), price:n(q.price), kind:['mat','lab','oth'].includes(q.kind) ? q.kind : 'oth' }));
  if (saved.trip != null) pb.trip = n(saved.trip);
  if (saved.minimum != null) pb.minimum = n(saved.minimum);
  if (saved.items) Object.keys(pb.items).forEach(k => { if (saved.items[k] && saved.items[k].cost != null) pb.items[k].cost = n(saved.items[k].cost); });
  return pb;
}
const persistSettings = () => { store.set('h2n.company', S.company); store.set('h2n.pricebook', S.pb); };
if (S.company && S.company.name === 'H2N Roofing & Construction') {
  S.company.name = 'H2N Home Services';
  persistSettings();
}


/* ---------- Helpers ---------- */
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const n = v => { const x = parseFloat(v); return isFinite(x) ? x : 0; };
const money = v => (v < 0 ? '-' : '') + '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
const money0 = v => '$' + Math.round(v).toLocaleString('en-US');
const fmt = (v, d=1) => (+v).toLocaleString('en-US', { maximumFractionDigits:d });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function getPath(obj, path) { return path.split('.').reduce((o,k) => o?.[k], obj); }
function setPath(obj, path, v) { const ks = path.split('.'); const last = ks.pop(); ks.reduce((o,k) => o[k], obj)[last] = v; }
function rootFor(key) { return key.startsWith('company.') ? { obj:S, path:key } : { obj:S.est, path:key }; }

/* ---------- Calculation engine ---------- */
function calc(est, tierKey) {
  const r = est.roof, I = S.pb.items;
  const tier = S.pb.tiers.find(t => t.key === (tierKey || est.tier)) || S.pb.tiers[1];
  const pf = pitchFactor(r.pitch);
  const isRoof = (est.cat || 'roofing') === 'roofing';
  const area = !isRoof ? 0 : r.mode === 'report' ? n(r.area) : n(r.footprint) * pf;
  const sq = area / 100;
  const orderSq = sq * (1 + n(r.waste) / 100);
  const layers = n(r.layers), stories = n(r.stories), rise = pitchRise(r.pitch);
  const lines = [];
  const add = (group, key, desc, qty, unit, unitCost, scope) => {
    if (!(qty > 0)) return;
    lines.push({ group, key, desc, qty, unit, unitCost, cost: qty * unitCost, kind: group === 'Materials' ? 'mat' : group === 'Labor' ? 'lab' : 'oth', scope });
  };
  const it = (k, qty, desc, scope) => add(I[k].kind === 'mat' ? 'Materials' : I[k].kind === 'lab' ? 'Labor' : 'Other', k, desc || I[k].label, qty, I[k].unit, n(I[k].cost), scope);

  if (sq > 0) {
    add('Materials','shingles', `${tier.name} (3 bdl/sq + ${fmt(n(r.waste),0)}% waste)`, Math.ceil(orderSq * 3), 'bdl', n(tier.bundle),
        `Install ${tier.name.toLowerCase()} — ${tier.warranty.toLowerCase()}`);
    it('underlayment', Math.ceil(orderSq / 10), null, 'Synthetic underlayment over entire roof deck');
    it('nails', Math.ceil(orderSq / 15), null, null);
  }
  if (isRoof) {
  const ice = n(r.eaves) + n(r.valley);
  it('iceWater', Math.ceil(ice / 65), null, 'Ice & water shield at eaves and valleys');
  it('dripEdge', Math.ceil((n(r.eaves) + n(r.rakes)) * 1.05 / 10), null, 'New drip edge at all eaves and rakes');
  it('starter', Math.ceil((n(r.eaves) + n(r.rakes)) / 105), null, 'Starter strip at eaves and rakes');
  it('ridgeCap', Math.ceil((n(r.ridge) + n(r.hip)) / 30), null, 'Matching hip and ridge cap');
  it('ridgeVent', Math.ceil(n(r.ridgeVent) / 4), null, `${fmt(n(r.ridgeVent),0)} LF of ridge vent`);
  it('pipeBoot', n(r.pipes), null, `Replace ${n(r.pipes)} pipe boot${n(r.pipes) === 1 ? '' : 's'}`);
  it('boxVent', n(r.vents), null, `Replace ${n(r.vents)} box vent${n(r.vents) === 1 ? '' : 's'}`);
  it('deckingMat', n(r.decking), null, `Replace ${n(r.decking)} sheet${n(r.decking) === 1 ? '' : 's'} of damaged decking`);
  it('chimneyKit', n(r.chimneys), null, null);
  it('skylightKit', n(r.skylights), null, null);

  if (sq > 0) {
    it('install', sq, null, null);
    if (layers > 0) it('tearOff', sq * layers, `Tear-off labor (${layers} layer${layers > 1 ? 's' : ''})`, `Tear off ${layers} layer${layers > 1 ? 's' : ''} of existing roofing down to the deck`);
    if (rise >= 10) it('steep2', sq); else if (rise >= 7) it('steep1', sq);
    if (stories >= 3) it('story3', sq); else if (stories === 2) it('story2', sq);
  }
  it('deckingLab', n(r.decking));
  it('chimneyLab', n(r.chimneys), null, 'Re-flash chimney');
  it('skylightLab', n(r.skylights), null, 'Re-flash skylight');
  if (sq > 0 && layers > 0) it('dumpster', Math.ceil(sq * layers / 25), null, 'Haul away all debris, magnetic nail sweep');
  if (sq > 0) it('permit', 1, null, 'Pull permit where required');
  }

  est.extras.forEach((x, i) => {
    const q = n(x.qty), p = n(x.price);
    if (q > 0 && x.desc) lines.push({ group:'Extras', key:'x'+i, desc:x.desc, qty:q, unit:x.unit || 'ea', unitCost:p, cost:q*p, kind:x.kind || 'oth', scope: (q === 1 && (x.unit || 'ea') === 'ea') ? x.desc : `${x.desc} — ${fmt(q,2)} ${x.unit || 'ea'}`, extra:true });
  });

  const matCost = lines.filter(l => l.kind === 'mat').reduce((a,l) => a + l.cost, 0);
  const labCost = lines.filter(l => l.kind === 'lab').reduce((a,l) => a + l.cost, 0);
  const othCost = lines.filter(l => l.kind === 'oth').reduce((a,l) => a + l.cost, 0);
  const tax = matCost * n(est.money.tax) / 100;
  const cost = matCost + labCost + othCost + tax;
  const overhead = cost * n(est.money.overhead) / 100;
  const profit = cost * n(est.money.profit) / 100;
  const sell = cost + overhead + profit;
  const factor = (matCost + labCost + othCost) > 0 ? sell / (matCost + labCost + othCost) : 1;
  const trip = est.opts.trip ? n(S.pb.trip) : 0;
  const sub0 = sell + trip;
  const minAdj = est.opts.minimum && sub0 > 0 && sub0 < n(S.pb.minimum) ? n(S.pb.minimum) - sub0 : 0;
  const sub = sub0 + minAdj;
  const discount = Math.min(n(est.money.discount), sub);
  const total = sub - discount;
  const grossProfit = total - cost;
  const margin = total > 0 ? grossProfit / total : 0;
  lines.forEach(l => l.price = l.cost * factor);
  return { isRoof, trip, minAdj, sub, tier, area, sq, orderSq, pf, lines, matCost, labCost, othCost, tax, cost, overhead, profit, sell, discount, total, grossProfit, margin,
           perSq: sq > 0 ? total / sq : 0, deposit: total * n(est.money.deposit) / 100 };
}

/* ---------- Render: build ---------- */
function renderPitch() {
  $('#pitchSel').innerHTML = PITCHES.map(p => `<option value="${p[0]}">${p[2] || p[0]}  (×${p[1].toFixed(3)})</option>`).join('');
}

function bindInputs() {
  $$('[data-k]').forEach(el => {
    const { obj, path } = rootFor(el.dataset.k);
    const v = getPath(obj, path);
    if (el.type === 'checkbox') el.checked = !!v; else el.value = v ?? '';
  });
  $$('.seg button').forEach(b => b.classList.toggle('on', b.dataset.mode === S.est.roof.mode));
  $('.mode-report').classList.toggle('hidden', S.est.roof.mode !== 'report');
  renderCats();
  $('.mode-footprint').classList.toggle('hidden', S.est.roof.mode !== 'footprint');
}

function renderCats() {
  const cat = S.est.cat || 'roofing';
  $('#catPick').innerHTML = CATS.map(c => `<button type="button" class="cat ${c.key === cat ? 'on' : ''}" data-cat="${c.key}" role="radio" aria-checked="${c.key === cat}"><b>${esc(c.name)}</b><span>${esc(c.sub)}</span></button>`).join('');
  $$('.roof-only').forEach(el => el.classList.toggle('hidden', cat !== 'roofing'));
  $('#liTitle').textContent = cat === 'roofing' ? 'Extra line items' : 'Line items';
  $('#liHint').textContent = cat === 'roofing'
    ? 'Gutters, repairs, or anything the roof measurements don’t cover. Quick add:'
    : 'Add each part of the job — labor hours, parts and materials, or flat-priced services. Quick add:';
  renderChips();
}
function renderChips() {
  const cat = S.est.cat || 'roofing';
  const list = S.pb.quick.map((q,i) => ({ q, i })).filter(({q}) => q.cat === cat || q.cat === 'any');
  list.sort((a,b) => (a.q.cat === 'any') - (b.q.cat === 'any'));
  $('#quickChips').innerHTML = list.map(({q,i}) => `<button class="chip" type="button" data-q="${i}">+ ${esc(q.desc)}</button>`).join('')
    || '<span class="hint">No saved items for this type yet — add some in the Price book.</span>';
}

function renderTiers() {
  const r = {};
  S.pb.tiers.forEach(t => r[t.key] = calc(S.est, t.key));
  $('#tierPick').innerHTML = S.pb.tiers.map(t => `
    <button class="tier ${S.est.tier === t.key ? 'on' : ''}" data-tier="${esc(t.key)}" type="button" aria-pressed="${S.est.tier === t.key}">
      <span class="tl">${esc(t.label)}</span>
      <span class="tn">${esc(t.name)}</span>
      <span class="tw">${esc(t.warranty)}</span>
      <span class="tp">${r[t.key].total > 0 ? money0(r[t.key].total) : '—'}</span>
    </button>`).join('');
}

function renderExtras() {
  const box = $('#extras');
  if (!S.est.extras.length) { box.innerHTML = '<div class="empty">No extra items yet. Use a quick-add chip or “+ Add item”.</div>'; return; }
  box.innerHTML = S.est.extras.map((x,i) => `
    <div class="extra" data-i="${i}">
      <label>Description<input data-x="desc" value="${esc(x.desc)}"></label>
      <label>Qty<input data-x="qty" type="number" min="0" inputmode="decimal" value="${esc(x.qty)}"></label>
      <label>Unit<input data-x="unit" value="${esc(x.unit)}"></label>
      <label>Unit cost<input data-x="price" type="number" min="0" inputmode="decimal" value="${esc(x.price)}"></label>
      <label>Type<select data-x="kind">
        <option value="oth" ${x.kind==='oth'?'selected':''}>Sub / other</option>
        <option value="mat" ${x.kind==='mat'?'selected':''}>Material (taxed)</option>
        <option value="lab" ${x.kind==='lab'?'selected':''}>Labor</option>
      </select></label>
      <button class="x" data-del="${i}" aria-label="Remove item" type="button">✕</button>
    </div>`).join('');
}

function renderSummary() {
  const c = calc(S.est);
  const r = S.est.roof;
  $('#areaStrip').innerHTML = `
    <span>Roof area <b>${fmt(c.area,0)} sq ft</b></span>
    <span>Squares <b>${fmt(c.sq,2)}</b></span>
    <span>Order w/ waste <b>${fmt(c.orderSq,2)} sq</b></span>
    ${r.mode === 'footprint' ? `<span>Pitch factor <b>×${c.pf.toFixed(3)}</b></span>` : ''}`;
  const pct = Math.max(0, Math.min(100, c.margin * 100));
  let flag = '';
  if (!c.isRoof) { if (!c.lines.length) flag = 'Add line items to start pricing.'; else if (pct < 20) flag = 'Gross margin is under 20% — check markup.'; }
  else if (c.sq === 0) flag = 'Enter a roof area to start pricing.';
  else if (pct < 20) flag = 'Gross margin is under 20% — check markup.';
  else if (n(r.eaves) + n(r.rakes) === 0) flag = 'No eave/rake footage entered — drip edge, starter, and ice & water are excluded.';
  $('#summary').innerHTML = `
    <div class="sum-label">Customer price · ${esc(c.tier.label)}</div>
    <div class="sum-total">${money(c.total)}</div>
    <div class="sum-per">${c.isRoof ? (c.sq > 0 ? money0(c.perSq) + ' per square · ' + fmt(c.sq,2) + ' sq' : 'No roof area yet') : esc(catName(S.est.cat)) + ' · ' + c.lines.length + ' line item' + (c.lines.length === 1 ? '' : 's')}</div>
    <div class="sum-rows">
      <div><span>Materials</span><span>${money(c.matCost)}</span></div>
      <div><span>Sales tax on materials (internal)</span><span>${money(c.tax)}</span></div>
      <div><span>Labor</span><span>${money(c.labCost)}</span></div>
      <div><span>Disposal, permit, other</span><span>${money(c.othCost)}</span></div>
      <div class="strong"><span>Total job cost</span><span>${money(c.cost)}</span></div>
      <div><span>Overhead (${fmt(n(S.est.money.overhead))}%)</span><span>${money(c.overhead)}</span></div>
      <div><span>Profit (${fmt(n(S.est.money.profit))}%)</span><span>${money(c.profit)}</span></div>
      ${c.trip > 0 ? `<div><span>Trip / service charge</span><span>${money(c.trip)}</span></div>` : ''}
      ${c.minAdj > 0 ? `<div><span>Minimum job adjustment</span><span>${money(c.minAdj)}</span></div>` : ''}
      ${c.discount > 0 ? `<div><span>Discount</span><span>-${money(c.discount)}</span></div>` : ''}
      <div class="strong"><span>Gross profit</span><span>${money(c.grossProfit)} · ${fmt(pct)}%</span></div>
    </div>
    <div class="margin-bar" aria-hidden="true"><i style="width:${pct}%"></i></div>
    ${flag ? `<div class="flag">${flag}</div>` : ''}`;

  const groups = ['Materials','Labor','Other','Extras'];
  let rows = `<thead><tr><th>Item</th><th class="num">Qty</th><th>Unit</th><th class="num">Unit cost</th><th class="num">Cost</th><th class="num">Sell price</th></tr></thead><tbody>`;
  if (!c.lines.length) rows += `<tr><td colspan="6"><div class="empty">${c.isRoof ? 'Line items appear here as you enter measurements.' : 'Line items appear here as you add them.'}</div></td></tr>`;
  groups.forEach(g => {
    const ls = c.lines.filter(l => l.group === g);
    if (!ls.length) return;
    rows += `<tr class="grp"><td colspan="6">${g}</td></tr>`;
    ls.forEach(l => rows += `<tr><td class="wrap">${esc(l.desc)}</td><td class="num">${fmt(l.qty,2)}</td><td>${esc(l.unit)}</td><td class="num">${money(l.unitCost)}</td><td class="num">${money(l.cost)}</td><td class="num">${money(l.price)}</td></tr>`);
  });
  if (c.lines.length) {
    rows += `<tr><td class="wrap">Sales tax on materials, internal (${fmt(n(S.est.money.tax),2)}%) — not on customer estimate</td><td></td><td></td><td></td><td class="num">${money(c.tax)}</td><td></td></tr>`;
    if (c.trip > 0) rows += `<tr><td>Trip / service charge</td><td></td><td></td><td></td><td></td><td class="num">${money(c.trip)}</td></tr>`;
    if (c.minAdj > 0) rows += `<tr><td>Minimum job adjustment</td><td></td><td></td><td></td><td></td><td class="num">${money(c.minAdj)}</td></tr>`;
    rows += `<tr class="tot"><td>Total</td><td></td><td></td><td></td><td class="num">${money(c.cost)}</td><td class="num">${money(c.sub)}</td></tr>`;
  }
  $('#lineTable').innerHTML = rows + '</tbody>';
  $('#tripAmt').textContent = money0(n(S.pb.trip));
  $('#minAmt').textContent = money0(n(S.pb.minimum)) + ' total';
  renderTiers();
}

/* ---------- Render: customer estimate ---------- */
function scopeList(c) {
  const out = [];
  c.lines.forEach(l => { if (l.scope && !out.includes(l.scope)) out.push(l.scope); });
  if (c.isRoof && c.sq > 0) {
    const I = S.pb.items, m = S.est.money;
    const rate = (n(I.deckingMat.cost) * (1 + n(m.tax)/100) + n(I.deckingLab.cost)) * (1 + (n(m.overhead) + n(m.profit))/100);
    out.push(`Additional rotted decking, if found: ${money(rate)} per sheet installed`);
  }
  return out;
}

function renderPaper() {
  const e = S.est, co = S.company, c = calc(e);
  const valid = e.job.date && n(e.job.validDays) ? new Date(new Date(e.job.date + 'T12:00').getTime() + n(e.job.validDays) * 864e5).toLocaleDateString('en-US') : '';
  const dateStr = e.job.date ? new Date(e.job.date + 'T12:00').toLocaleDateString('en-US', { month:'long', day:'numeric', year:'numeric' }) : '';
  const coLine = [co.address, co.phone, co.email].filter(Boolean).map(esc).join(' · ');
  const scope = scopeList(c);
  const tiers = S.pb.tiers.map(t => ({ t, c: calc(e, t.key) }));

  let itemized = '';
  if (e.opts.detail && c.lines.length) {
    itemized = `<div class="p-sec"><h4>Itemized pricing</h4><table><thead><tr><th>Item</th><th class="num">Qty</th><th>Unit</th><th class="num">Amount</th></tr></thead><tbody>
      ${c.lines.map(l => `<tr><td class="wrap">${esc(l.desc)}</td><td class="num">${fmt(l.qty,2)}</td><td>${esc(l.unit)}</td><td class="num">${money(l.price)}</td></tr>`).join('')}
      </tbody></table></div>`;
  }

  $('#paper').innerHTML = `
    <div class="p-head">
      <div class="p-co-block">
        <img class="p-logo" src="assets/logo-light.png" alt="H2N Home Services logo">
        <div>
          <div class="p-co">${esc(co.name)}</div>
          <div class="p-co-sub">${coLine}${co.license ? '<br>License / Ins. #' + esc(co.license) : ''}</div>
        </div>
      </div>
      <div class="p-doc">
        <div class="t">Estimate</div>
        <div>No. ${esc(e.job.estNo)}</div>
        <div>${dateStr}</div>
        ${valid ? `<div>Valid through ${valid}</div>` : ''}
      </div>
    </div>
    <div class="p-parties">
      <div><h4>Prepared for</h4>
        <div><b>${esc(e.job.customer) || '—'}</b></div>
        <div>${esc(e.job.phone)}${e.job.phone && e.job.email ? ' · ' : ''}${esc(e.job.email)}</div>
      </div>
      <div><h4>Project</h4>
        <div><b>${esc(e.job.address) || '—'}</b></div>
        <div>${esc(e.job.city)}</div>
        <div>${esc(catName(e.cat))} · ${esc(e.job.type)}${e.job.claim ? ' · ' + esc(e.job.claim) : ''}</div>
      </div>
    </div>
    ${c.isRoof && c.sq > 0 ? `<div class="p-sec"><h4>Roof summary</h4>
      <div>${fmt(c.sq,1)} squares (${fmt(c.area,0)} sq ft) · ${e.roof.pitch === 'flat' ? 'low slope' : esc(e.roof.pitch) + ' pitch'} · ${e.roof.stories === '3' ? '3+' : esc(e.roof.stories)}-story</div>
    </div>` : ''}
    <div class="p-sec"><h4>Scope of work</h4>
      ${e.job.desc ? `<div class="p-desc">${esc(e.job.desc)}</div>` : ''}
      ${scope.length ? `<ul class="p-scope">${scope.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : (e.job.desc ? '' : '<p class="hint">Scope will populate once line items are added.</p>')}
    </div>
    ${c.isRoof && e.opts.showTiers && c.sq > 0 ? `<div class="p-sec"><h4>Options</h4><div class="p-tiers">
      ${tiers.map(({t, c:tc}) => `<div class="p-tier ${t.key === e.tier ? 'sel' : ''}"><div class="tl">${esc(t.label)}${t.key === e.tier ? ' · Recommended' : ''}</div><div><b>${esc(t.name)}</b></div><div class="hint" style="margin:0">${esc(t.warranty)}</div><div class="tp">${money0(tc.total)}</div></div>`).join('')}
    </div></div>` : ''}
    ${itemized}
    <div class="p-total"><table>
      ${(c.discount > 0 || c.trip > 0 || c.minAdj > 0) ? `<tr><td>${e.opts.detail ? 'Line items' : 'Work described above'}</td><td class="num">${money(c.sell)}</td></tr>` : ''}
      ${c.trip > 0 ? `<tr><td>Trip / service charge</td><td class="num">${money(c.trip)}</td></tr>` : ''}
      ${c.minAdj > 0 ? `<tr><td>Minimum job charge adjustment</td><td class="num">${money(c.minAdj)}</td></tr>` : ''}
      ${c.discount > 0 ? `<tr><td>Discount</td><td class="num">-${money(c.discount)}</td></tr>` : ''}
      <tr class="big"><td>Total${c.isRoof && c.sq > 0 ? ' · ' + esc(c.tier.name) : ''}</td><td class="num">${money(c.total)}</td></tr>
      ${n(e.money.deposit) > 0 ? `<tr><td>Deposit due at signing (${fmt(n(e.money.deposit),0)}%)</td><td class="num">${money(c.deposit)}</td></tr><tr><td>Balance due on completion</td><td class="num">${money(c.total - c.deposit)}</td></tr>` : ''}
    </table></div>
    ${e.job.notes ? `<div class="p-sec"><h4>Notes</h4><div style="white-space:pre-wrap">${esc(e.job.notes)}</div></div>` : ''}
    <div class="p-sec"><h4>Terms</h4><div class="p-terms">${esc(co.terms)}</div></div>
    <div class="p-sign"><div>Customer signature</div><div>Date</div></div>
    <div class="p-sign"><div>${esc(co.name)} representative</div><div>Date</div></div>`;
}

/* ---------- PDF ---------- */
function loadImg(src) {
  return new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
async function downloadPDF() {
  if (!window.jspdf) { toast('PDF library still loading — try again in a moment.'); return; }
  const { jsPDF } = window.jspdf;
  const e = S.est, co = S.company, c = calc(e);
  const doc = new jsPDF({ unit:'pt', format:'letter' });
  const W = doc.internal.pageSize.getWidth(), M = 48;
  let y = M;
  try {
    const img = await loadImg('assets/logo-light.jpg');
    const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
    cv.getContext('2d').drawImage(img, 0, 0);
    const logoH = 92, logoW = logoH * (img.naturalWidth / img.naturalHeight);
    doc.addImage(cv.toDataURL('image/jpeg', .92), 'JPEG', M, y, logoW, logoH);
  } catch {}
  doc.setFont('helvetica','bold'); doc.setFontSize(18); doc.setTextColor(13,16,23);
  doc.text(co.name, M + 92, y + 26);
  doc.setFont('helvetica','normal'); doc.setFontSize(9); doc.setTextColor(95,99,102);
  const coLine = [co.address, co.phone, co.email].filter(Boolean).join('  ·  ');
  if (coLine) doc.text(coLine, M + 92, y + 42);
  if (co.license) doc.text('License / Ins. #' + co.license, M + 92, y + 55);
  doc.setFont('helvetica','bold'); doc.setFontSize(12); doc.setTextColor(31,91,196);
  doc.text('ESTIMATE', W - M, y + 20, { align:'right' });
  doc.setFont('helvetica','normal'); doc.setFontSize(9); doc.setTextColor(95,99,102);
  doc.text('No. ' + e.job.estNo, W - M, y + 34, { align:'right' });
  if (e.job.date) doc.text(new Date(e.job.date + 'T12:00').toLocaleDateString('en-US'), W - M, y + 46, { align:'right' });
  if (e.job.date && n(e.job.validDays)) doc.text('Valid through ' + new Date(new Date(e.job.date + 'T12:00').getTime() + n(e.job.validDays)*864e5).toLocaleDateString('en-US'), W - M, y + 58, { align:'right' });
  y += 80;
  doc.setDrawColor(13,16,23); doc.setLineWidth(2); doc.line(M, y, W - M, y); y += 22;

  const block = (title, lines, x) => {
    doc.setFont('helvetica','bold'); doc.setFontSize(8); doc.setTextColor(95,99,102); doc.text(title.toUpperCase(), x, y);
    doc.setFontSize(10); doc.setTextColor(29,32,35);
    lines.filter(Boolean).forEach((l, i) => { doc.setFont('helvetica', i === 0 ? 'bold' : 'normal'); doc.text(String(l), x, y + 14 + i * 13); });
  };
  block('Prepared for', [e.job.customer || '—', [e.job.phone, e.job.email].filter(Boolean).join('  ·  ')], M);
  block('Project', [e.job.address || '—', e.job.city, catName(e.cat) + '  ·  ' + e.job.type + (e.job.claim ? '  ·  ' + e.job.claim : '')], W/2);
  y += 58;
  doc.setFont('helvetica','normal'); doc.setFontSize(10);
  if (c.isRoof && c.sq > 0) doc.text(`Roof: ${fmt(c.sq,1)} squares (${fmt(c.area,0)} sq ft)  ·  ${e.roof.pitch === 'flat' ? 'low slope' : e.roof.pitch + ' pitch'}  ·  ${e.roof.stories === '3' ? '3+' : e.roof.stories}-story`, M, y);
  if (c.isRoof && c.sq > 0) y += 16;

  const scope = scopeList(c);
  const body = scope.map(s => ['•  ' + s]);
  if (e.job.desc) body.unshift([e.job.desc]);
  doc.autoTable({ startY:y, margin:{ left:M, right:M }, head:[['Scope of work']], body,
    theme:'plain', headStyles:{ fontSize:8, textColor:[95,99,102], fontStyle:'bold' }, styles:{ fontSize:10, cellPadding:{top:2,bottom:2,left:0,right:0} } });
  y = doc.lastAutoTable.finalY + 10;

  if (c.isRoof && e.opts.showTiers && c.sq > 0) {
    doc.autoTable({ startY:y, margin:{ left:M, right:M },
      head:[['Option','System','Warranty','Price']],
      body: S.pb.tiers.map(t => [t.label + (t.key === e.tier ? ' (Recommended)' : ''), t.name, t.warranty, money0(calc(e, t.key).total)]),
      theme:'grid', headStyles:{ fillColor:[13,16,23], fontSize:9 }, styles:{ fontSize:9 }, columnStyles:{ 3:{ halign:'right', fontStyle:'bold' } },
      didParseCell: d => { if (d.section === 'body' && S.pb.tiers[d.row.index]?.key === e.tier) d.cell.styles.fillColor = [225,234,250]; } });
    y = doc.lastAutoTable.finalY + 10;
  }
  if (e.opts.detail && c.lines.length) {
    doc.autoTable({ startY:y, margin:{ left:M, right:M }, head:[['Item','Qty','Unit','Amount']],
      body: c.lines.map(l => [l.desc, fmt(l.qty,2), l.unit, money(l.price)]),
      theme:'striped', headStyles:{ fillColor:[31,91,196], fontSize:9 }, styles:{ fontSize:9 }, columnStyles:{ 1:{halign:'right'}, 3:{halign:'right'} } });
    y = doc.lastAutoTable.finalY + 10;
  }
  const tot = [];
  if (c.discount > 0 || c.trip > 0 || c.minAdj > 0) tot.push([e.opts.detail ? 'Line items' : 'Work described above', money(c.sell)]);
  if (c.trip > 0) tot.push(['Trip / service charge', money(c.trip)]);
  if (c.minAdj > 0) tot.push(['Minimum job charge adjustment', money(c.minAdj)]);
  if (c.discount > 0) tot.push(['Discount', '-' + money(c.discount)]);
  tot.push(['Total' + (c.isRoof && c.sq > 0 ? '  ·  ' + c.tier.name : ''), money(c.total)]);
  if (n(e.money.deposit) > 0) { tot.push([`Deposit due at signing (${fmt(n(e.money.deposit),0)}%)`, money(c.deposit)]); tot.push(['Balance due on completion', money(c.total - c.deposit)]); }
  const bigRow = tot.findIndex(r => r[0].startsWith('Total'));
  doc.autoTable({ startY:y, margin:{ left:W/2 - 20, right:M }, body:tot, theme:'plain', styles:{ fontSize:10 },
    columnStyles:{ 1:{ halign:'right' } }, didParseCell: d => { if (d.row.index === bigRow) { d.cell.styles.fontStyle = 'bold'; d.cell.styles.fontSize = 13; } } });
  y = doc.lastAutoTable.finalY + 14;

  const para = (title, txt) => {
    if (!txt) return;
    const lines = doc.splitTextToSize(txt, W - 2*M);
    if (y + 20 + lines.length * 11 > doc.internal.pageSize.getHeight() - 90) { doc.addPage(); y = M; }
    doc.setFont('helvetica','bold'); doc.setFontSize(8); doc.setTextColor(95,99,102); doc.text(title.toUpperCase(), M, y);
    doc.setFont('helvetica','normal'); doc.setFontSize(9); doc.setTextColor(29,32,35); doc.text(lines, M, y + 13);
    y += 22 + lines.length * 11;
  };
  para('Notes', e.job.notes);
  para('Terms', co.terms);
  if (y > doc.internal.pageSize.getHeight() - 90) { doc.addPage(); y = M; }
  y += 30;
  doc.setDrawColor(29,32,35); doc.setLineWidth(.7);
  doc.line(M, y, M + 300, y); doc.line(M + 340, y, W - M, y);
  doc.setFontSize(8); doc.setTextColor(95,99,102);
  doc.text('Customer signature', M, y + 11); doc.text('Date', M + 340, y + 11);
  y += 48;
  if (y > doc.internal.pageSize.getHeight() - 40) { doc.addPage(); y = M + 30; }
  doc.setDrawColor(29,32,35); doc.setLineWidth(.7);
  doc.line(M, y, M + 300, y); doc.line(M + 340, y, W - M, y);
  doc.text((co.name || 'H2N Home Services') + ' representative', M, y + 11); doc.text('Date', M + 340, y + 11);

  const fname = `${(e.job.estNo || 'estimate')}-${(e.job.customer || 'customer').replace(/[^a-z0-9]+/gi,'-')}.pdf`;
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = fname; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('PDF downloaded');
}

/* ---------- Project Sheet sync ---------- */
function setSyncStatus(msg, cls = '', url) {
  const el = $('#syncStatus');
  if (!el) return;
  el.className = 'sync-status' + (cls ? ' ' + cls : '');
  if (url && msg) {
    el.innerHTML = esc(msg) + ' <a href="' + esc(url) + '" target="_blank" rel="noopener">Open Project Sheet</a>';
  } else {
    el.textContent = msg || '';
  }
}

function renderProjectPicker() {
  const sel = $('#projectPick');
  if (!sel) return;
  const cur = S.est.projectId || '';
  const opts = ['<option value="">New project (creates a new row)</option>'];
  sheetProjects.forEach(p => {
    const label = [p.projectId, p.propertyAddress || p.clientName || 'Untitled', p.clientName && p.propertyAddress ? p.clientName : '', p.status ? '(' + p.status + ')' : ''].filter(Boolean).join(' · ');
    opts.push(`<option value="${esc(p.projectId)}"${p.projectId === cur ? ' selected' : ''}>${esc(label)}</option>`);
  });
  if (cur && !sheetProjects.some(p => p.projectId === cur)) {
    opts.push(`<option value="${esc(cur)}" selected>${esc(cur)} (linked)</option>`);
  }
  sel.innerHTML = opts.join('');
}

function parseScriptJson(raw) {
  const s = String(raw || '').replace(/^\s+/, '');
  if (!s || s.charAt(0) !== '{') return null;
  try { return JSON.parse(s); } catch (e) { return null; }
}

async function loadSheetProjects(quiet = false) {
  if (!SYNC_ON) return;
  const btn = $('#refreshProjectsBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Loading…'; }
  try {
    const res = await fetch(APPS_SCRIPT_URL + '?action=estimatorProjects', { method: 'GET' });
    const data = parseScriptJson(await res.text());
    if (data && data.ok && Array.isArray(data.projects)) {
      sheetProjects = data.projects;
      if (data.sheetUrl) {
        const a = $('#openSheetLink');
        if (a) a.href = data.sheetUrl;
      }
      renderProjectPicker();
      if (!quiet) toast('Loaded ' + sheetProjects.length + ' project(s) from the Project Sheet');
    } else if (!quiet) {
      toast('Project Sheet connection will be available after the portal update is deployed.');
    }
  } catch (err) {
    if (!quiet) toast('Could not reach the Project Sheet. You can still save estimates on this device.');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Refresh'; }
  }
}

async function pushEstimateToSheet(estData, recId) {
  const c = calc(estData);
  const tierObj = S.pb.tiers.find(t => t.key === estData.tier) || S.pb.tiers[1] || {};
  const payload = {
    action: 'saveEstimateBuilder',
    projectId: estData.projectId || '',
    estNo: estData.job.estNo || '',
    date: estData.job.date || today(),
    customer: estData.job.customer || '',
    phone: estData.job.phone || '',
    email: estData.job.email || '',
    address: estData.job.address || '',
    city: estData.job.city || '',
    workType: estData.cat || 'roofing',
    workTypeLabel: catName(estData.cat || 'roofing'),
    jobType: estData.job.type || '',
    selectedTier: estData.cat === 'roofing' ? (tierObj.label || estData.tier || '') : '',
    description: estData.job.desc || '',
    notes: estData.job.notes || '',
    quoteAmount: Math.round(c.total * 100) / 100,
    materialCost: Math.round((c.matCost + c.tax) * 100) / 100,
    laborCost: Math.round((c.labCost + c.othCost) * 100) / 100,
    otherCost: Math.round(c.othCost * 100) / 100,
    totalCost: Math.round(c.cost * 100) / 100,
    grossProfit: Math.round((c.total - c.cost) * 100) / 100,
    deposit: Math.round(c.deposit * 100) / 100,
    lines: (c.lines || []).map(l => ({ desc: l.desc, qty: l.qty, unit: l.unit, unitCost: l.unitCost, cost: l.cost, price: l.price, kind: l.kind }))
  };
  const res = await fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  const out = parseScriptJson(await res.text());
  if (!out || !out.ok) throw new Error((out && out.error) || 'Project Sheet connection will be available after the portal update is deployed.');
  if (out.projectId) {
    estData.projectId = out.projectId;
    if (S.est.id === recId) S.est.projectId = out.projectId;
    const savedRec = S.saved.find(x => x.id === recId);
    if (savedRec) {
      savedRec.projectId = out.projectId;
      savedRec.syncedAt = new Date().toISOString();
      savedRec.data.projectId = out.projectId;
      store.set('h2n.saved', S.saved);
    }
    renderSaved();
    loadSheetProjects(true);
  }
  return out;
}

/* ---------- Saved estimates ---------- */
async function saveEstimate() {
  const c = calc(S.est);
  if (!S.est.id) S.est.id = 'e' + Date.now();
  const prev = S.saved.find(s => s.id === S.est.id);
  const rec = {
    id: S.est.id,
    savedAt: new Date().toISOString(),
    syncedAt: prev ? prev.syncedAt : null,
    projectId: S.est.projectId || (prev ? prev.projectId : ''),
    total: c.total,
    data: clone(S.est)
  };
  const i = S.saved.findIndex(s => s.id === rec.id);
  if (i >= 0) S.saved[i] = rec; else S.saved.unshift(rec);
  store.set('h2n.saved', S.saved);
  renderSaved();
  if (!SYNC_ON) { toast('Estimate saved on this device'); return; }

  const btn = $('#saveBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Syncing to sheet…'; }
  setSyncStatus('Saving to H2N Project Sheet…');
  try {
    const out = await pushEstimateToSheet(S.est, rec.id);
    const verb = out.updatedExisting ? 'Updated' : 'Added';
    const url = out.sheetUrl || out.trackerUrl || PROJECT_SHEET_URL;
    setSyncStatus(`Synced to Project Sheet (Project #${out.projectId})`, 'ok', url);
    toast(`Synced to Project Sheet (Project #${out.projectId})`);
  } catch (err) {
    setSyncStatus('Saved on this device. Could not reach the Project Sheet: ' + (err.message || 'offline'), 'err');
    toast('Saved on this device. Could not sync to the Project Sheet.');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Save & sync to sheet'; }
  }
}

function renderSaved() {
  $('#savedCount').textContent = S.saved.length;
  $('#storageNote').textContent = !SYNC_ON
    ? (storageOK
      ? 'Estimates are saved in this browser only. Use Export to back up your estimates and price book or to move to another device.'
      : 'This browser view can’t keep local data after it closes. Use Export to keep a copy of your estimates.')
    : (storageOK
      ? 'Estimates save in this browser and sync straight to your H2N Project Sheet. Use Export to back up your price book or move devices.'
      : 'This browser view can’t keep local data after it closes, but synced estimates stay in your H2N Project Sheet.');
  const box = $('#savedList');
  if (!S.saved.length) { box.innerHTML = '<div class="empty">No saved estimates yet. Build one and tap “' + (SYNC_ON ? 'Save &amp; sync to Project Sheet' : 'Save estimate') + '”.</div>'; return; }
  box.innerHTML = S.saved.map(s => {
    const pid = s.projectId || (s.data && s.data.projectId) || '';
    const badge = pid
      ? `<span class="sync-pill synced">${esc(pid)}</span>`
      : `<span class="sync-pill local">Local only</span>`;
    return `
    <div class="saved-item">
      <div class="meta"><b>${esc(s.data.job.customer || 'Unnamed customer')}${badge}</b>
        <span>${esc(catName(s.data.cat || 'roofing'))} · ${esc(s.data.job.estNo)} · ${esc(s.data.job.address || 'No address')} · saved ${new Date(s.savedAt).toLocaleString('en-US', { dateStyle:'medium', timeStyle:'short' })}</span></div>
      <div class="amt">${money(s.total)}</div>
      <div class="row-gap">
        <button class="btn sm" data-open="${esc(s.id)}">Open</button>
        <button class="btn sm" data-sync="${esc(s.id)}">${pid ? 'Re-sync' : 'Sync to sheet'}</button>
        <button class="btn sm" data-dup="${esc(s.id)}">Duplicate</button>
        <button class="btn ghost sm danger" data-rm="${esc(s.id)}">Delete</button>
      </div>
    </div>`;
  }).join('');
}

/* ---------- Price book ---------- */
function renderPB() {
  $$('[data-pb-s]').forEach(el => el.value = S.pb[el.dataset.pbS]);
  const catOpts = sel => [['any','All job types'], ...CATS.map(c => [c.key, c.name])].map(([k,v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(v)}</option>`).join('');
  $('#quickEdit').innerHTML = S.pb.quick.length ? S.pb.quick.map((q,i) => `
    <div class="q-row">
      <label>Job type<select data-qi="${i}" data-qf="cat">${catOpts(q.cat)}</select></label>
      <label>Description<input data-qi="${i}" data-qf="desc" value="${esc(q.desc)}"></label>
      <label>Unit<input data-qi="${i}" data-qf="unit" value="${esc(q.unit)}"></label>
      <label>Unit cost<input data-qi="${i}" data-qf="price" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(q.price)}"></label>
      <label>Type<select data-qi="${i}" data-qf="kind">
        <option value="oth" ${q.kind==='oth'?'selected':''}>Sub / other</option>
        <option value="mat" ${q.kind==='mat'?'selected':''}>Material (taxed)</option>
        <option value="lab" ${q.kind==='lab'?'selected':''}>Labor</option></select></label>
      <button class="x" type="button" data-qdel="${i}" aria-label="Delete saved item">✕</button>
    </div>`).join('') : '<div class="empty">No saved items. Click “+ Add saved item”.</div>';
  $('#tierEdit').innerHTML = S.pb.tiers.map((t,i) => `
    <div class="tier-row">
      <div class="tl">${esc(t.label)}</div>
      <label>Product name<input data-t="${i}" data-f="name" value="${esc(t.name)}"></label>
      <label>$ / bundle<input data-t="${i}" data-f="bundle" type="number" min="0" inputmode="decimal" value="${esc(t.bundle)}"></label>
      <label>Warranty line<input data-t="${i}" data-f="warranty" value="${esc(t.warranty)}"></label>
    </div>`).join('');
  const kinds = { mat:'Materials', lab:'Labor', oth:'Disposal & other' };
  let h = '<thead><tr><th>Item</th><th>Unit</th><th class="num">Your cost</th></tr></thead><tbody>';
  Object.entries(kinds).forEach(([k, name]) => {
    h += `<tr class="grp"><td colspan="3">${name}</td></tr>`;
    Object.entries(S.pb.items).filter(([,v]) => v.kind === k).forEach(([key, v]) => {
      h += `<tr><td>${esc(v.label)}</td><td>${esc(v.unit)}</td><td class="num"><input data-pb="${key}" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(v.cost)}" aria-label="${esc(v.label)} cost"></td></tr>`;
    });
  });
  $('#pbTable').innerHTML = h + '</tbody>';
}

/* ---------- UI plumbing ---------- */
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400); }
function confirmBox(msg) {
  return new Promise(res => {
    $('#modalMsg').textContent = msg; $('#modal').classList.remove('hidden');
    const done = v => { $('#modal').classList.add('hidden'); $('#modalYes').onclick = $('#modalNo').onclick = null; res(v); };
    $('#modalYes').onclick = () => done(true); $('#modalNo').onclick = () => done(false);
  });
}
function show(view) {
  $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.view === view));
  $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
  if (view === 'preview') renderPaper();
  if (view === 'saved') renderSaved();
  if (view === 'pricebook') renderPB();
  window.scrollTo({ top:0 });
}
function loadEst(data) { S.est = Object.assign(blankEstimate(), clone(data)); bindInputs(); renderProjectPicker(); renderExtras(); renderSummary(); setSyncStatus(S.est.projectId ? 'Linked to ' + S.est.projectId : '', S.est.projectId ? 'ok' : ''); }

document.addEventListener('input', ev => {
  const el = ev.target;
  if (el.dataset.k) {
    const { obj, path } = rootFor(el.dataset.k);
    setPath(obj, path, el.type === 'checkbox' ? el.checked : el.value);
    if (el.dataset.k.startsWith('company.')) persistSettings();
    renderSummary();
  } else if (el.dataset.x) {
    const i = +el.closest('.extra').dataset.i; S.est.extras[i][el.dataset.x] = el.value; renderSummary();
  } else if (el.dataset.pb) {
    S.pb.items[el.dataset.pb].cost = n(el.value); persistSettings(); renderSummary();
  } else if (el.dataset.qi != null && el.dataset.qf) {
    const q = S.pb.quick[+el.dataset.qi]; q[el.dataset.qf] = el.dataset.qf === 'price' ? n(el.value) : el.value; persistSettings(); renderChips();
  } else if (el.dataset.pbS) {
    S.pb[el.dataset.pbS] = n(el.value); persistSettings(); renderSummary();
  } else if (el.dataset.t) {
    const t = S.pb.tiers[+el.dataset.t]; t[el.dataset.f] = el.dataset.f === 'bundle' ? n(el.value) : el.value; persistSettings(); renderSummary();
  }
});
document.addEventListener('change', ev => { if (ev.target.type === 'checkbox' && ev.target.dataset.k) ev.target.dispatchEvent(new Event('input', { bubbles:true })); });

document.addEventListener('click', async ev => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.classList.contains('tab')) return show(b.dataset.view);
  if (b.dataset.mode) { S.est.roof.mode = b.dataset.mode; bindInputs(); renderSummary(); return; }
  if (b.dataset.tier) { S.est.tier = b.dataset.tier; renderSummary(); return; }
  if (b.dataset.del != null) { S.est.extras.splice(+b.dataset.del, 1); renderExtras(); renderSummary(); return; }
  if (b.dataset.cat) { S.est.cat = b.dataset.cat;
    const dt = { roofing:'Replacement', repair:'Repair', interior:'Remodel', windows:'Replacement', siding:'Replacement', gutters:'New install' }[b.dataset.cat];
    if (dt) { S.est.job.type = dt; $('[data-k="job.type"]').value = dt; } renderCats(); renderSummary(); return; }
  if (b.dataset.qdel != null) { S.pb.quick.splice(+b.dataset.qdel, 1); persistSettings(); renderPB(); renderChips(); return; }
  if (b.dataset.q != null) { const q = S.pb.quick[+b.dataset.q]; S.est.extras.push({ desc:q.desc, qty:'', unit:q.unit, price:q.price, kind:q.kind }); renderExtras(); renderSummary();
    const rows = $$('.extra'); rows[rows.length-1]?.querySelector('[data-x="qty"]')?.focus(); return; }
  if (b.dataset.open) { const s = S.saved.find(x => x.id === b.dataset.open); loadEst(s.data); show('build'); toast('Estimate loaded'); return; }
  if (b.dataset.sync) {
    const s = S.saved.find(x => x.id === b.dataset.sync);
    if (!s) return;
    b.disabled = true; b.textContent = 'Syncing…';
    try {
      const out = await pushEstimateToSheet(s.data, s.id);
      toast((out.updatedExisting ? 'Updated ' : 'Added ') + out.projectId + ' in Project Sheet');
    } catch (err) {
      toast('Sync failed: ' + (err.message || 'could not reach sheet'));
    } finally { renderSaved(); }
    return;
  }
  if (b.id === 'refreshProjectsBtn') { loadSheetProjects(false); return; }
  if (b.dataset.dup) { const s = S.saved.find(x => x.id === b.dataset.dup); const d = clone(s.data); d.id = null; d.projectId = ''; d.job.estNo = newEstNo(); d.job.date = today(); loadEst(d); show('build'); toast('Copy created — save to keep it'); return; }
  if (b.dataset.rm) { if (await confirmBox('Delete this saved estimate?')) { S.saved = S.saved.filter(x => x.id !== b.dataset.rm); store.set('h2n.saved', S.saved); renderSaved(); } return; }
  switch (b.id) {
    case 'addQuick': S.pb.quick.unshift({ cat:S.est.cat || 'any', desc:'', unit:'ea', price:0, kind:'oth' }); persistSettings(); renderPB(); renderChips(); $('#quickEdit input')?.focus(); break;
    case 'addExtra': S.est.extras.push({ desc:'', qty:'', unit:'ea', price:'', kind:'oth' }); renderExtras(); renderSummary(); $$('.extra').pop()?.querySelector('input')?.focus(); break;
    case 'saveBtn': saveEstimate(); break;
    case 'toPreview': show('preview'); break;
    case 'backBuild': show('build'); break;
    case 'newBtn': if (await confirmBox('Start a new estimate? Unsaved changes to the current one will be cleared.')) { const keep = S.est.cat; const ne = blankEstimate(); ne.cat = keep; ne.job.type = { roofing:'Replacement', repair:'Repair', interior:'Remodel' }[keep] || 'Replacement'; loadEst(ne); toast('New estimate started'); } break;
    case 'pdfBtn': downloadPDF(); break;
    case 'printBtn': window.print(); break;
    case 'exportBtn': {
      const blob = new Blob([JSON.stringify({ saved:S.saved, company:S.company, pricebook:S.pb }, null, 2)], { type:'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'h2n-estimates-' + today() + '.json'; document.body.appendChild(a); a.click(); a.remove(); toast('Export downloaded'); break;
    }
    case 'resetPB': if (await confirmBox('Reset all shingle tiers and unit costs to the sample defaults?')) { S.pb = clone(DEFAULT_PB); persistSettings(); renderPB(); renderSummary(); toast('Price book reset'); } break;
  }
});

$('#importFile').addEventListener('change', async ev => {
  const f = ev.target.files[0]; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (Array.isArray(d.saved)) { const ids = new Set(S.saved.map(s => s.id)); d.saved.forEach(s => { if (!ids.has(s.id)) S.saved.push(s); }); }
    if (d.company) Object.assign(S.company, d.company);
    if (d.pricebook) S.pb = mergePB(d.pricebook);
    store.set('h2n.saved', S.saved); persistSettings(); bindInputs(); renderSaved(); renderSummary();
    toast('Imported ' + (d.saved?.length || 0) + ' estimate(s)');
  } catch { toast('That file could not be read'); }
  ev.target.value = '';
});

$('#projectPick')?.addEventListener('change', ev => {
  const pid = ev.target.value || '';
  S.est.projectId = pid;
  if (!pid) { setSyncStatus(''); return; }
  const p = sheetProjects.find(x => x.projectId === pid);
  if (p) {
    if (p.clientName) S.est.job.customer = p.clientName;
    if (p.phone) S.est.job.phone = p.phone;
    if (p.email) S.est.job.email = p.email;
    if (p.propertyAddress) S.est.job.address = p.propertyAddress;
    if (p.city) S.est.job.city = p.city;
    if (p.scopeSummary && !S.est.job.desc) S.est.job.desc = p.scopeSummary;
    bindInputs();
    renderSummary();
    setSyncStatus('Linked to ' + pid, 'ok');
    toast('Loaded ' + pid + ' from Project Sheet');
  }
});

/* ---------- Init ---------- */
document.body.classList.toggle('no-sync', !SYNC_ON);
if (SYNC_ON) $('#saveBtn').textContent = 'Save & sync to Project Sheet';
renderPitch();
bindInputs();
renderProjectPicker();
renderExtras();
renderSummary();
renderSaved();
loadSheetProjects(true);
})();
