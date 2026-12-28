/* app.js : หน้าจอ อ่านค่าจากผู้ใช้ เรียก engine.js แล้วแสดงผล */
{
const S = window.Solar, D = window.SOLAR, $ = (i) => document.getElementById(i);
const KEY = 'solar-worth-v2', MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const num = (v) => { const n = parseFloat(String(v ?? '').replace(/[, ]/g, '')); return isFinite(n) && n >= 0 ? n : 0; };
const fm = (n, d = 0) => (Object.is(n, -0) ? 0 : n).toLocaleString('th-TH', { maximumFractionDigits: d, minimumFractionDigits: 0 }).replace('-', '−');
const r3 = (n) => { if (!n) return 0; const p = 10 ** Math.max(0, Math.floor(Math.log10(Math.abs(n))) - 2); return Math.round(n / p) * p; };
const baht = (n) => { const a = Math.abs(n); return a >= 1e6 ? fm(n / 1e6, a >= 1e8 ? 0 : a >= 1e7 ? 1 : 2) + ' ล้านบาท' : fm(r3(n)) + ' บาท'; };
const both = (a, b, f) => { const x = f(a), y = f(b), u = x.split(' ').pop(); return x === y ? x : x.split(' ').length > 1 && u === y.split(' ').pop() ? x.slice(0, -u.length - 1) + ' ถึง ' + y : x + ' ถึง ' + y; };
const yrs = (p) => (p === null ? 'เกิน 25 ปี' : fm(p, 1) + ' ปี');

/* ---------- ค่าเริ่มต้น (ตัวอย่าง) ---------- */
const common = { prov: 'กรุงเทพมหานคร', unit: 'baht', bill: '', done: false, clsSet: false, ftSet: false, era: new Date() < new Date(2027, 1, 1) ? 'old' : 'new', onk: '', offk: '', wkon: '', wkall: '', tmc: '', roof: '', aspect: 'M', shade: '0', age: 'x', extra: '', price: '', taxRate: '0', sell: false, cit: false, vatRecover: false, kwp: 0, ppaDisc: '10', term: '7', ppaTerm: '15' };
const one = (o) => ({ ...common, months: Array(12).fill(''), quotes: [{ n: '', k: '', p: '', c: '' }], ...o });
const fresh = () => ({ type: 'home', step: 1, by: {
  home: one({ profile: 'homeIn', cls: 'r', ft: String(S.RATES.ft.home), disc: '5', rate: '2.5' }),
  building: one({ profile: 'office', cls: 'mmv', ft: String(S.RATES.ft.other), disc: '7', rate: '6' }),
  factory: one({ profile: 'fac1', cls: 'mmv', ft: String(S.RATES.ft.other), disc: '7', rate: '6', vatRecover: true }),
} });
const TYPES = { home: 'บ้าน', building: 'อาคาร', factory: 'โรงงาน' };
const CHIPS = { home: [1500, 3000, 5000, 8000, 12000, 20000], building: [20000, 100000, 300000, 600000, 1200000, 3000000], factory: [50000, 200000, 500000, 1000000, 3000000, 5000000] };
const PROFQ = { home: 'กลางวันที่บ้านใช้ไฟแค่ไหน', building: 'เป็นอาคารแบบไหน', factory: 'เดินเครื่องช่วงไหน' };
let st = fresh();
const cur = () => st.by[st.type];
const FIELDS = ['bill', 'unit', 'prov', 'cls', 'era', 'onk', 'offk', 'ft', 'roof', 'aspect', 'shade', 'age', 'extra', 'price', 'disc', 'taxRate', 'rate', 'term', 'ppaDisc', 'ppaTerm', 'wkon', 'wkall', 'tmc'];
const CHECKS = ['sell', 'vatRecover', 'cit'];
const CLS = { home: ['r', 'rtou'], building: ['s', 'stou', 'mlv', 'mmv', 'mhv'], factory: ['s', 'stou', 'mlv', 'mmv', 'mhv'] };

/* ---------- แปลงข้อมูลผู้ใช้เป็น input ของตัวคำนวณ ---------- */
function sunOf(c) {
  const p = D.prov.find((x) => x.n === c.prov) || D.prov[0], a = c.aspect;
  const month = p.S.map((v, m) => (a === 'M' ? (p.E[m] + p.W[m]) / 2 : p[a][m]) * (1 - num(c.shade)));
  const shape = p.shape.map((r) => { const o = Array(24).fill(0); r.forEach((v, i) => (o[i + D.h0] = v / 1000)); const t = o.reduce((x, y) => x + y, 0); return o.map((v) => v / t); });
  return { month, shape };
}
/* กิจการ: เลือกประเภทมิเตอร์จากค่าไฟให้เอง จนกว่าผู้ใช้จะเลือกเองในหัวข้อเพิ่มข้อมูล */
function autoClass() {
  const c = cur(); if (c.clsSet) return;
  const m = c.months.map(num), full = m.every((v) => v > 0), f = S.loadFacts(S.dayShapes(c.profile));
  c.cls = S.guessClass(st.type, full ? m.reduce((a, b) => a + b, 0) / 12 : num(c.bill), full ? 'kwh' : c.unit, f);
  if (!c.ftSet) c.ft = String(S.RATES.ft[S.RATES.classes[c.cls].ft]);
  if ($('cls').value !== c.cls) $('cls').value = c.cls;
  if (document.activeElement !== $('ft')) $('ft').value = c.ft;
}
/* จดมิเตอร์ 1 สัปดาห์: สัดส่วนไฟช่วงแพง ปรับด้วยวันทำงานจริงทั้งปี (245 จาก 261 วัน เพราะวันหยุดราชการคิดราคาถูก) */
function weekOn(c) {
  const a = num(c.wkon), b = num(c.wkall);
  return S.RATES.classes[c.cls].tiers && a > 0 && b > a ? Math.min(0.9, Math.max(0.05, (a / b) * (245 / 261))) : 0;
}
const MEA = ['กรุงเทพมหานคร', 'นนทบุรี', 'สมุทรปราการ'];
const util = (c) => (MEA.includes(c.prov) ? { k: 'mea', n: 'การไฟฟ้านครหลวง (MEA)', t: '1130' } : { k: 'pea', n: 'การไฟฟ้าส่วนภูมิภาค (PEA)', t: '1129' });
function build() {
  const c = cur(), tou = !S.RATES.classes[c.cls].tiers, on = num(c.onk), off = num(c.offk), touData = tou && on > 0 && off > 0;
  const wk = weekOn(c), shapes = S.dayShapes(c.profile, touData ? on / (on + off) : wk), facts = S.loadFacts(shapes);
  const ft = num(c.ft), m12 = c.months.map(num), full = m12.every((v) => v > 0);
  const billFt = S.RATES.classes[c.cls].ft === 'other' && c.era === 'old' ? S.RATES.ft.before2570 : ft;
  const one = touData ? on + off : c.unit === 'kwh' ? num(c.bill) : S.kwhFromBill(c.cls, num(c.bill), facts, billFt);
  const inp = { type: st.type, cls: c.cls, sun: sunOf(c), shapes, facts, monthKwh: full ? m12 : Array(12).fill(one), ft,
    roof: num(c.roof), price: num(c.price), extra: num(c.extra), disc: num(c.disc) / 100, taxRate: num(c.taxRate), sell: c.sell && st.type === 'home', vatRecover: c.vatRecover && st.type !== 'home', cit: c.cit };
  return { inp, one, full, touData, known: touData || wk > 0 };
}

/* ---------- ภาพหลังคา ---------- */
const panels = (k) => Math.ceil((k * 1000) / 580 - 1e-9); // แผงรุ่นปัจจุบันราว 580 วัตต์ต่อแผง
function scene(type, kwp) {
  const sx = type === 'home' ? 545 : 592;
  const pan = (x, y, w, h, sk) => `<path d="M${x} ${y}h${w}l${sk} ${h}h${-w}z" fill="#12407f"/><path d="M${x} ${y}h${w}l${sk * 0.4} ${h * 0.4}h${-w}z" fill="#3f7fd0"/><path d="M${x + sk / 2} ${y + h / 2}h${w}M${x + w / 2} ${y}l${sk} ${h}" stroke="#a9c9f3" stroke-width="1"/>`;
  const tree = (x, y, r) => `<rect x="${x - 4}" y="${y}" width="8" height="${240 - y}" fill="#6b4a2b"/><circle cx="${x}" cy="${y}" r="${r}" fill="#2c7a46"/><path d="M${x - r} ${y}a${r} ${r} 0 0 1 ${r} ${-r}a${r * 1.1} ${r * 1.1} 0 0 0 ${-r * 0.2} ${r * 1.7}a${r} ${r} 0 0 1 ${-r * 0.8} ${-r * 0.7}" fill="#4d9b5f"/>`;
  let s = `<rect width="640" height="250" rx="10" fill="#bfe3f5"/><circle cx="${sx}" cy="46" r="34" fill="#fff3b0"/><circle cx="${sx}" cy="46" r="25" fill="#ffb703"/><path d="M0 178q90-44 190-14t210-10 240 2v94H0z" fill="#9fd0b0"/><rect y="226" width="640" height="24" fill="#5f9f6f"/>`;
  const grid = (cols, rows, x0, y0, w, h, sk, n) => { let o = ''; for (let i = 0; i < Math.min(n, cols * rows); i++) { const r = Math.floor(i / cols), c = i % cols; o += pan(x0 + c * (w + 5) + r * (sk + 1), y0 + r * (h + 5), w, h, sk); } return o; };
  if (type === 'home') {
    s += tree(98, 158, 36) + `<path d="M178 138h270v92H178z" fill="#fffaf0"/><path d="M448 138h54v92h-54z" fill="#ded4bf"/><path d="M448 138l27-78 40 78z" fill="#efe6d3"/><path d="M196 58h282l-42 84H150z" fill="#b5533c"/><path d="M478 58l46 84h-14l-34-62-32 62h-10z" fill="#8c3b29"/>` +
      grid(6, 3, 212, 66, 34, 19, -9.5, Math.max(4, panels(kwp))) +
      `<rect x="206" y="160" width="58" height="38" fill="#7fb6d6"/><path d="M206 160h30l-20 38h-10z" fill="#b8dbec"/><rect x="292" y="160" width="58" height="38" fill="#7fb6d6"/><path d="M292 160h30l-20 38h-10z" fill="#b8dbec"/><rect x="382" y="158" width="36" height="72" fill="#7a5233"/>`;
  } else if (type === 'building') {
    let w = ''; for (let r = 0; r < 5; r++) for (let c = 0; c < 9; c++) w += `<rect x="${152 + c * 33}" y="${104 + r * 24}" width="23" height="14" fill="${(r * 3 + c) % 5 ? '#7fb6d6' : '#c5e3f1'}"/>`;
    s += tree(84, 176, 28) + `<path d="M138 90h312v140H138z" fill="#fffaf0"/><path d="M450 90l64-24v164h-64z" fill="#cfc6b2"/><path d="M138 90l64-42h312v18l-64 24z" fill="#e8dfcb"/>` + w + grid(8, 2, 212, 53, 31, 12, -17, Math.max(5, Math.round(3 + 2.2 * Math.log2(Math.max(2, kwp))))) + `<rect x="276" y="206" width="42" height="24" fill="#3d5a6b"/>` + tree(562, 190, 22);
  } else {
    s += `<path d="M96 128h400v102H96z" fill="#eef0ee"/><path d="M496 128l60-20v122h-60z" fill="#b9c0bd"/><path d="M96 128l70-64h390v44l-60 20z" fill="#8c989b"/><path d="M96 128h400v9H96z" fill="#6f7a7d"/>` + grid(10, 3, 178, 70, 31, 13, -14.5, Math.max(6, Math.round(4 + 2.6 * Math.log2(Math.max(2, kwp))))) +
      `<rect x="130" y="164" width="76" height="66" fill="#5b6b70"/><path d="M130 180h76M130 196h76M130 212h76" stroke="#8c9ba0" stroke-width="2"/><rect x="240" y="160" width="226" height="18" fill="#7fb6d6"/><path d="M240 160h90l-14 18h-76z" fill="#b8dbec"/><rect x="42" y="66" width="26" height="164" fill="#c9684a"/><rect x="42" y="66" width="10" height="164" fill="#e08a6c"/>`;
  }
  return s;
}
/* ภาพเล็กของแต่ละแบบการใช้ไฟ */
const MOON = '<path d="M66 8a11 11 0 1 0 10 16a9 9 0 0 1-10-16z" fill="#ffd21f" stroke="#17150f" stroke-width="2"/>', SUN = '<circle cx="68" cy="17" r="9" fill="#ffb703" stroke="#17150f" stroke-width="2"/>';
const HOUSE = (w) => `<path d="M12 34L36 12l24 22v28H12z" fill="#fffaf0" stroke="#17150f" stroke-width="2.500" stroke-linejoin="round"/><path d="M6 36L36 9l30 27" fill="none" stroke="#b5533c" stroke-width="6"/><rect x="28" y="36" width="16" height="14" fill="${w}" stroke="#17150f" stroke-width="2"/>`;
const BLD = (x) => `<rect x="14" y="10" width="44" height="52" fill="#fffaf0" stroke="#17150f" stroke-width="2.500"/>${x}`;
const FAC = (x) => `<path d="M8 62V34l16-10v10l16-10v10l16-10v38z" fill="#d6dcda" stroke="#17150f" stroke-width="2.500" stroke-linejoin="round"/><rect x="16" y="44" width="28" height="8" fill="#ffd21f" stroke="#17150f" stroke-width="2"/>${x}`;
const WIN = [0, 1, 2, 3, 4, 5].map((i) => `<rect x="${21 + (i % 3) * 11}" y="${18 + (i > 2) * 13}" width="7" height="8" fill="#7fb6d6"/>`).join('');
const PIC = { homeOut: HOUSE('#4a5563') + MOON, homeIn: HOUSE('#ffe27a') + SUN, homeAc: HOUSE('#ffe27a') + SUN + '<rect x="50" y="44" width="28" height="12" rx="2" fill="#fff" stroke="#17150f" stroke-width="2"/><path d="M55 60q3 3 0 6M64 60q3 3 0 6M73 60q3 3 0 6" fill="none" stroke="#257de0" stroke-width="2.500"/>',
  office: BLD(WIN + '<rect x="31" y="48" width="10" height="14" fill="#7a5233"/>'), hospital: BLD('<path d="M32 18h8v8h8v8h-8v8h-8v-8h-8v-8h8z" fill="#1b7a43"/><rect x="29" y="48" width="14" height="14" fill="#7fb6d6"/>'),
  shop: '<rect x="10" y="28" width="56" height="34" fill="#fffaf0" stroke="#17150f" stroke-width="2.500"/><path d="M6 12h64l4 18H2z" fill="#f47230" stroke="#17150f" stroke-width="2.500"/><path d="M20 12l-2 18h13l1-18zM44 12l1 18h13l-2-18z" fill="#fff"/><rect x="18" y="38" width="20" height="14" fill="#7fb6d6"/><rect x="46" y="38" width="12" height="24" fill="#7a5233"/>',
  hotel: BLD('<path d="M20 22v26M20 40h32v8M20 36h32a0 0 0 0 1 0 4" stroke="#17150f" stroke-width="3" fill="none"/><rect x="23" y="29" width="12" height="8" rx="2" fill="#7fb6d6"/>') + MOON, school: '<path d="M8 34h60v28H8z" fill="#fffaf0" stroke="#17150f" stroke-width="2.500"/><path d="M4 34L38 16l34 18z" fill="#b5533c" stroke="#17150f" stroke-width="2.500"/><path d="M38 16V2h14v7H38" fill="#257de0" stroke="#17150f" stroke-width="2"/><rect x="33" y="46" width="10" height="16" fill="#7a5233"/><path d="M15 44h10v8H15zM51 44h10v8H51z" fill="#7fb6d6"/>',
  fac1: FAC(SUN), fac2: FAC(SUN + '<path d="M82 34a8 8 0 1 0 1 12a7 7 0 0 1-1-12z" fill="#ffd21f" stroke="#17150f" stroke-width="2"/>'), fac24: FAC('<circle cx="70" cy="18" r="13" fill="#fff" stroke="#17150f" stroke-width="2.500"/><path d="M70 10v8l6 4" fill="none" stroke="#17150f" stroke-width="2.500"/>') };
const ICON = {
  yes: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#1b7a43"/><path d="M6.5 12.5l3.7 3.7 7.3-8" fill="none" stroke="#fff" stroke-width="2.6"/></svg>',
  maybe: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5l11 20.5H1z" fill="#8a5200"/><path d="M12 8.5v6.500M12 17v2.300" stroke="#fff" stroke-width="2.400"/></svg>',
  no: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#b42318"/><path d="M7.500 7.500l9 9m0-9l-9 9" stroke="#fff" stroke-width="2.600"/></svg>' };
const flagIcon = { ok: 'yes', warn: 'maybe', bad: 'no' };

/* ---------- กราฟ ---------- */
function hover(svg, w, x0, x1, n, html) {
  const box = svg.parentElement, tip = box.querySelector('.tip'), line = svg.querySelector('.cross');
  const mv = (e) => { const b = svg.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - b.left - x0) / (x1 - x0)) * (n - 1)))), x = x0 + ((x1 - x0) * i) / (n - 1);
    line.setAttribute('x1', x); line.setAttribute('x2', x); line.style.visibility = 'visible'; tip.innerHTML = html(i); tip.style.visibility = 'visible';
    tip.style.left = Math.max(0, x + 12 + tip.offsetWidth > w ? x - 12 - tip.offsetWidth : x + 12) + 'px'; };
  svg.onpointermove = mv; svg.onpointerdown = mv; svg.onpointerleave = () => { tip.style.visibility = line.style.visibility = 'hidden'; };
}
const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 2.5, 5, 10].find((k) => k * p >= v) * p; };
function drawCash(r) {
  const svg = $('cash'), w = svg.clientWidth || 340, h = 320, L = 52, R = 74, T = 14, B = 34;
  const all = ['cons', 'base', 'fav'].flatMap((k) => r[k].cum), hi = Math.max(...all, 0), lo = Math.min(...all, 0), step = nice((hi - lo) / 4);
  const y1 = Math.ceil(hi / step) * step, y0 = Math.floor(lo / step) * step, X = (i) => L + ((w - L - R) * i) / 25, Y = (v) => T + ((h - T - B) * (y1 - v)) / (y1 - y0);
  const u = Math.max(Math.abs(y1), Math.abs(y0)) >= 1e6 ? 1e6 : 1e3, path = (a) => a.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
  let g = ''; for (let v = y0; v <= y1 + step / 2; v += step) { const z = Math.abs(v) < step / 1e3; g += `<line x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(${z ? '--ink' : '--line'})"/><text x="${L - 8}" y="${Y(v) + 5}" text-anchor="end">${fm(z ? 0 : v / u, 2)}</text>`; }
  for (let i = 0; i <= 25; i += 5) g += `<text x="${X(i)}" y="${h - 10}" text-anchor="middle">${i ? (w < 460 ? i : 'ปีที่ ' + i) : w < 460 ? 'ปี 0' : 'เริ่ม'}</text>`;
  const ends = [['fav', 'ดี', '--s3'], ['base', 'ปกติ', '--s2'], ['cons', 'ระวัง', '--s1']].map(([k, n, c]) => ({ k, n, c, y: Y(r[k].cum[25]) }));
  for (let i = 1; i < 3; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 18);
  const pb = r.cons.payback;
  svg.innerHTML = g + `<text x="0" y="12" dy="-1"></text>` + ends.map((e) => `<path d="${path(r[e.k].cum)}" fill="none" stroke="var(${e.c})" stroke-width="${e.k === 'cons' ? 3.5 : 2}" stroke-linejoin="round"/><circle cx="${X(25)}" cy="${Y(r[e.k].cum[25])}" r="4" fill="var(${e.c})"/><text class="t" x="${X(25) + 10}" y="${e.y + 5}">${e.n}</text>`).join('') +
    (pb !== null ? `<circle cx="${X(pb)}" cy="${Y(0)}" r="6" fill="var(--s1)" stroke="var(--bg)" stroke-width="2"/><text class="t" x="${Math.min(X(pb) + 10, w - R - 70)}" y="${Y(0) + 22}">คืนทุน ${fm(pb, 1)} ปี</text>` : '') +
    `<line class="cross" y1="${T}" y2="${h - B}" stroke="var(--mute)" style="visibility:hidden"/>`;
  $('cashP').textContent = `เงินสะสมหลังหักค่าติดตั้งและค่าดูแล หน่วยเป็น${u === 1e6 ? 'ล้านบาท' : 'พันบาท'} เส้นหนาคือกรณีระวัง`;
  hover(svg, w, L, w - R, 26, (i) => `<b>${i ? 'สิ้นปีที่ ' + i : 'วันเริ่มลงทุน'}</b><br>ระวัง ${baht(r.cons.cum[i])}<br>ปกติ ${baht(r.base.cum[i])}<br>ดี ${baht(r.fav.cum[i])}`);
}
function drawDay(inp, r) {
  const svg = $('day'), w = svg.clientWidth || 340, h = 290, L = 46, R = 10, T = 10, B = 32;
  const load = inp.shapes.wd.map((v) => (v * inp.monthKwh.reduce((a, b) => a + b, 0)) / 365);
  const gen = Array.from({ length: 24 }, (_, k) => inp.sun.month.reduce((a, v, m) => a + v * r.kwp * inp.sun.shape[m][k], 0) / 365);
  const top = nice(Math.max(...load, ...gen) / 4) * 4, X = (i) => L + ((w - L - R) * i) / 23, Y = (v) => T + ((h - T - B) * (top - v)) / top, line = (a) => a.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
  let g = ''; for (let i = 0; i <= 4; i++) g += `<line x1="${L}" x2="${w - R}" y1="${Y((top * i) / 4)}" y2="${Y((top * i) / 4)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y((top * i) / 4) + 5}" text-anchor="end">${fm((top * i) / 4, 2)}</text>`;
  for (const i of [0, 6, 12, 18, 23]) g += `<text x="${X(i)}" y="${h - 10}" text-anchor="${i === 23 ? 'end' : 'middle'}">${i} น.</text>`;
  const both = gen.map((v, i) => Math.min(v, load[i]));
  svg.innerHTML = g + `<path d="${line(both)}L${X(23)} ${Y(0)}L${X(0)} ${Y(0)}z" fill="var(--s2)" opacity=".28"/><path d="${line(load)}" fill="none" stroke="var(--s1)" stroke-width="2.500"/><path d="${line(gen)}" fill="none" stroke="var(--s2)" stroke-width="2.500"/><line class="cross" y1="${T}" y2="${h - B}" stroke="var(--mute)" style="visibility:hidden"/>`;
  hover(svg, w, L, w - R, 24, (i) => `<b>${i}.00 น.</b><br>ใช้ไฟ ${fm(load[i], load[i] < 10 ? 2 : 0)} กิโลวัตต์<br>โซลาร์ ${fm(gen[i], gen[i] < 10 ? 2 : 0)} กิโลวัตต์`);
}

/* ---------- โซลาร์ หรือมิเตอร์ TOU ---------- */
const mon = (y) => (y === null ? '' : y < 1 / 12 ? 'ไม่ถึงเดือน' : y < 2 ? `ราว ${fm(Math.ceil(y * 12))} เดือน` : ' ' + yrs(y));
function touView(b, r, v) {
  const c = cur(), u = util(c), cl = S.RATES.classes[c.cls], place = st.type === 'home' ? 'บ้านนี้' : 'ที่นี่', meter = num(c.tmc) || S.RATES.touMeter[u.k];
  const t = S.compareTou(b.inp, r.kwp, meter);
  $('dTou').hidden = !t; $('touMore').hidden = !t; $('touL').textContent = `ค่าเปลี่ยนมิเตอร์ (บาท) ไม่ใส่จะใช้ ${fm(S.RATES.touMeter[u.k])}`;
  if (!t) {
    const m = r.base.e.months, on = m.reduce((a, x) => a + x.on, 0), all = m.reduce((a, x) => a + x.on + x.off, 0);
    $('touH').textContent = 'กิจการขนาดนี้ใช้อัตรา TOU อยู่แล้ว';
    $('touP').innerHTML = `ค่าไฟช่วงแพง (จันทร์ถึงศุกร์ 9.00–22.00 น.) หน่วยละ ${cl.on.toFixed(2)} บาท ช่วงถูก ${cl.off.toFixed(2)} บาท ก่อน Ft และ VAT ผลด้านบนคิดด้วยอัตรานี้แล้ว`;
    $('touRows').innerHTML = `<p><b>ไฟจากโซลาร์ ${fm((on / all) * 100)}% ช่วยลดไฟในช่วงแพง</b> ดูหน่วย On Peak และ Off Peak ในบิล แล้วใส่ในหัวข้อ "เพิ่มข้อมูลให้แม่นขึ้น" ผลจะแม่นขึ้น</p>`;
    $('touGauge').innerHTML = ''; return { txt: 'กิจการขนาดนี้ใช้อัตรา TOU อยู่แล้ว ผลข้างต้นคิดตามอัตรา TOU' };
  }
  // เผื่อความคลาดเคลื่อนของรูปแบบใช้ไฟ: ยังไม่มีข้อมูลมิเตอร์จริง ต้องห่างจากจุดเท่ากันอย่างน้อย 4%
  const gap = (t.even - t.on) * (t.isTou ? -1 : 1), tol = b.known ? 0.01 : 0.04, ok = v !== 'no';
  const s = gap < -tol ? 'bad' : gap < tol || t.swPay === null || t.swPay > 3 ? 'near' : 'good', sw = t.isTou ? 'กลับไปอัตราปกติ' : 'เปลี่ยนมิเตอร์ TOU', big = t.sw >= t.solar * 0.5;
  const pick = s === 'good' ? (ok ? 'both' : 'tou') : ok ? 'solar' : 'none';
  const head = t.isTou
    ? { good: ok ? 'อัตราปกติถูกกว่า TOU และควรติดโซลาร์ด้วย' : 'อัตราปกติถูกกว่า TOU สำหรับ' + place, near: 'TOU กับอัตราปกติจ่ายใกล้เคียงกัน', bad: ok ? 'ใช้ TOU ต่อไป แล้วติดโซลาร์เสริม' : 'ใช้ TOU ต่อไป ดีอยู่แล้ว' }[s]
    : { good: !ok ? 'เปลี่ยนมิเตอร์ TOU ก่อน โซลาร์ยังไม่คุ้มตอนนี้' : big ? 'เริ่มจากมิเตอร์ TOU ก่อน แล้วค่อยติดโซลาร์' : 'ติดโซลาร์เป็นหลัก เสริมด้วยมิเตอร์ TOU', near: ok ? 'ติดโซลาร์ก่อน ส่วน TOU ต้องเช็กเพิ่ม' : 'TOU ยังก้ำกึ่ง เช็กก่อนเปลี่ยน', bad: ok ? 'ติดโซลาร์ดีกว่า อย่าเพิ่งเปลี่ยนเป็น TOU' : 'อยู่แบบเดิมดีที่สุดตอนนี้' }[s];
  $('touH').textContent = head;
  const T = S.RATES.classes[t.isTou ? c.cls : t.alt];
  $('touP').innerHTML = `<b>มิเตอร์ TOU</b> คิดค่าไฟตามเวลา จันทร์ถึงศุกร์ 9.00–22.00 น. แพง หน่วยละ ${T.on.toFixed(2)} บาท กลางคืนและวันหยุดถูก หน่วยละ ${T.off.toFixed(2)} บาท (ก่อน Ft และ VAT)`;
  const rows = [['none', 'อยู่แบบเดิม', 0, 'ไม่ต้องลงทุน'], ['tou', sw, t.sw, s === 'near' ? `จ่ายราว ${baht(meter)} ผลต่างน้อย เช็กก่อนเปลี่ยน` : t.sw > 0 ? `จ่ายราว ${baht(meter)} คืนทุน${mon(t.swPay)}` : 'ค่าไฟแพงขึ้น ไม่ควรเปลี่ยน'], ['solar', 'ติดโซลาร์', t.solar, `จ่าย ${baht(t.capex)} คืนทุน ${t.solarPay === null ? 'เกิน 25 ปี' : yrs(t.solarPay)}`], ['both', 'ทำทั้งคู่', t.both, `จ่าย ${baht(t.capex + meter)} คืนทุน ${t.bothPay === null ? 'เกิน 25 ปี' : yrs(t.bothPay)}`]];
  const wa = num(c.wkon), wb = num(c.wkall);
  $('wkMsg').textContent = t.isTou ? '' : wa && wb ? (wb > wa ? `ใช้ค่านี้แล้ว ไฟช่วงแพงราว ${fm(t.on * 100)}%` : 'หน่วยทั้งสัปดาห์ต้องมากกว่าหน่วยช่วง 9.00–22.00 น. ตรวจตัวเลขอีกครั้ง') : wa || wb ? 'ใส่ให้ครบทั้งสองช่อง แอปจึงจะคิดให้' : '';
  const mx = Math.max(...rows.map((x) => Math.abs(x[2])), 1);
  $('touRows').innerHTML = '<h3>ค่าไฟที่ลดได้ต่อเดือน</h3>' + rows.map(([k, n, x, d]) => `<div class="opt${k === pick ? ' on' : ''}" data-k="${k}"><b>${n}${k === pick ? ' <em>แนะนำ</em>' : ''}</b><b class="n">${x === 0 ? 'ลด 0 บาท' : `${x < 0 ? 'เพิ่ม' : 'ลด'} ${baht(Math.abs(x) / 12)}`}</b>${x ? `<span class="bar ${x < 0 ? 'neg' : ''}" style="width:${(Math.abs(x) / mx) * 100}%"></span>` : ''}<small>${d}</small></div>`).join('') + '<p class="hint">คิดปีแรก กรณีปกติ</p>';
  const p = (x) => fm(x * 100), extra = s === 'bad' && !t.isTou && t.both > t.solar ? ' หลังติดโซลาร์แล้ว TOU อาจกลับมาคุ้ม ให้คิดใหม่อีกครั้ง' : '';
  $('touGauge').innerHTML = `<h3>${place === 'บ้านนี้' ? 'บ้านนี้' : 'ที่นี่'}ใช้ไฟช่วงแพง${b.known ? '' : 'ราว'} ${p(t.on)}% ${t.on < t.even ? 'ยังไม่เกิน' : 'เกิน'}จุดตัดสิน ${p(t.even)}%</h3><div class="gauge" role="img" aria-label="ใช้ไฟช่วงแพง ${p(t.on)}% จุดตัดสิน ${p(t.even)}%"><i style="width:${t.on * 100}%"></i><u style="left:${t.even * 100}%"></u></div><p>ถ้าใช้ไฟช่วงแพงเกิน ${p(t.even)}% มิเตอร์ TOU จะแพงกว่าแบบปกติ${extra} ${b.known ? 'ตัวเลขนี้มาจากมิเตอร์ที่คุณจด' : 'ตัวเลขนี้ประมาณจากคำตอบข้อ 3 ควรจดมิเตอร์จริงก่อนเปลี่ยน'}</p>`;
  $('touList').innerHTML = [
    '<b>จดมิเตอร์ 1 สัปดาห์</b> วันจันทร์ถึงศุกร์ จดเลขตอน 9 โมงเช้าและ 4 ทุ่ม รวมส่วนต่าง 5 วัน แล้วเทียบกับหน่วยที่ใช้ทั้งสัปดาห์ ใส่ในช่องด้านล่าง แอปจะคิดใหม่ให้',
    `<b>ถามค่าเปลี่ยนมิเตอร์</b> ${u.k === 'pea' ? 'PEA ประกาศ 3,300 บาทสำหรับ 1 เฟส และ 3,750 บาทสำหรับ 3 เฟส ยังไม่รวม VAT' : 'MEA มีรายงานตั้งแต่ราว 3,350 ถึง 6,000 บาท ยังไม่ตรงกัน ต้องถามก่อน'}`,
    '<b>ถามเงื่อนไขเปลี่ยนกลับ</b> เอกสารอัตราค่าไฟ PEA ปี 2566 ระบุว่าต้องใช้ TOU อย่างน้อย 12 เดือนก่อนขอกลับอัตราปกติ',
    '<b>ย้ายงานที่ใช้ไฟมากไปหลัง 4 ทุ่มหรือวันหยุด</b> เช่น ชาร์จรถไฟฟ้า ซักผ้า ปั๊มน้ำ ทำได้จริงแค่ไหน ถ้ามีรถไฟฟ้าชาร์จกลางคืน TOU จะคุ้มขึ้น',
    '<b>ถ้าทำทั้งคู่</b> แจ้งการไฟฟ้าว่าจะใช้ TOU พร้อมขอเชื่อมต่อโซลาร์ และให้ช่างคิดค่าไฟที่ลดด้วยอัตรา TOU',
    `<b>ติดต่อ</b> ${u.n} โทร ${u.t}`].map((x) => `<li>${x}</li>`).join('');
  return { t, head, txt: `${head}\n• ${sw}: ${t.sw < 0 ? 'ค่าไฟเพิ่ม' : 'ลด'} ${baht(Math.abs(t.sw) / 12)} ต่อเดือน (ค่ามิเตอร์ราว ${baht(meter)})\n• ติดโซลาร์: ลด ${baht(t.solar / 12)} ต่อเดือน\n• ทำทั้งคู่: ลด ${baht(t.both / 12)} ต่อเดือน\n• ใช้ไฟช่วงแพง${b.known ? '' : 'ราว'} ${p(t.on)}% จุดที่ TOU เริ่มแพงกว่าคือ ${p(t.even)}%${b.known ? '' : ' (ประมาณจากรูปแบบใช้ไฟ ต้องจดมิเตอร์ยืนยัน)'}` };
}

/* ---------- เนื้อหาคงที่ ---------- */
const L = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
function sources(c, r) {
  const A = S.ASSUME, cl = S.RATES.classes[c.cls], y = r.base.e.gen / r.kwp, t = cl.tiers;
  const conf = { a: ['ok', 'หลายแหล่งตรงกัน'], b: ['warn', 'แหล่งเดียวหรือข่าว'], c: ['bad', 'สมมติฐานของแอป'] };
  return [
    ['แสงแดด', `${fm(y)} หน่วยต่อ 1 kWp ต่อปี`, D.conf, D.srcHtml],
    ['เทียบกับงานวิจัย', 'หลังคาสถานี BTS กรุงเทพฯ จำลองได้ 1,380 หน่วยต่อ kWp ต่อปี แอปนี้ได้ 1,368 เมื่อหันทิศใต้', 'b', L('https://ph01.tci-thaijo.org/index.php/lej/article/view/241210', 'วารสารวิชาการ ThaiJO') + ' (เป็นผลจำลอง ยังไม่ได้เทียบกับมิเตอร์จริง)'],
    ['ค่าไฟฐาน', t ? t.map((x) => fm(x[1], 4)).join(' / ') + ' บาท ตามขั้นการใช้' : `On Peak ${fm(cl.on, 4)} Off Peak ${fm(cl.off, 4)} บาท`, t && st.type === 'home' ? 'a' : 'b', st.type === 'home' ? L('https://region2.prd.go.th/th/content/category/detail/id/6/cid/9/iid/532031', 'ประกาศ PEA บิล ก.ย. 2569') : L('https://www.leonics.com/2026-09-28-thailand-electricity-tariff-tou-demand-charge-pea-mea.html', 'ตารางอัตรา ใช้ตั้งแต่ พ.ค. 2566')],
    ...(S.RATES.classes[c.cls].ft === 'home' ? [['อัตรามิเตอร์ TOU', `ช่วงแพง ${fm(S.RATES.classes.rtou.on, 4)} ช่วงถูก ${fm(S.RATES.classes.rtou.off, 4)} บาท`, 'b', L('https://capsolar.co.th/en/knowledge/thailand-electricity-tariff', 'ตารางอัตรา TOU 2569') + ' ' + L('https://www.pea.co.th/sites/default/files/documents/tariff/Electricity_Tariff_MAY_2023.pdf', 'เอกสารอัตราและเงื่อนไข 12 เดือน (PEA พ.ค. 2566)')],
      ['ค่าเปลี่ยนมิเตอร์ TOU', util(c).k === 'pea' ? 'ใช้ 4,013 บาท คือ 3 เฟส 3,750 บาท รวม VAT' : 'ใช้ 6,000 บาท เป็นค่าสูงสุดที่พบ ต้องถาม MEA', util(c).k === 'pea' ? 'a' : 'c', L('https://www.thansettakij.com/economy/energy/661325', 'ประกาศค่ามิเตอร์ TOU ของ PEA') + ' ' + L('https://www.posttoday.com/smart-city/743941', 'บทวิเคราะห์ค่ามิเตอร์ TOU ปี 2569')]] : []),
    ['ค่า Ft', `งวดนี้ ${c.ft} บาท ใช้ในกรณีดี กรณีปกติใช้ ${fm(r.base.ft, 4)} กรณีระวังใช้ ${fm(r.cons.ft, 4)}`, 'a', L('https://www.mea.or.th/public-relations/corporate-news-activities/announcement/mea-ft-electricity-tariff-jan-apr-2570', 'การไฟฟ้านครหลวง งวด ม.ค.-เม.ย. 2570')],
    ['ราคาติดตั้ง', `${fm(S.pricePerKwp(r.kwp, 1))} ถึง ${fm(S.pricePerKwp(r.kwp, 3))} บาทต่อ kWp`, 'b', L('https://pea-rangsit.com/systems/10kw/', 'ราคาบ้าน 10 kW') + ' ' + L('https://brighten-gen.com/blog/solar-cell-epc', 'ราคาโรงงาน')],
    ['แผงเสื่อมต่อปี', `${A.scen.fav.deg * 100}% / ${A.scen.base.deg * 100}% / ${A.scen.cons.deg * 100}%`, 'a', L('https://www.nrel.gov/pv/fleet-performance-data-initiative', 'NREL PV Fleet (เขตร้อน 0.88%)')],
    ['จำนวนแผง', 'แผงละราว 580 วัตต์ ใช้หลังคา 6 ตร.ม. ต่อ 1 kWp', 'c', 'ใช้ประมาณพื้นที่เท่านั้น ให้ผู้รับเหมาวัดจริง'],
    ['ค่าดูแลและเปลี่ยนอินเวอร์เตอร์', `ปีละ ${A.scen.base.om * 100} ถึง ${A.scen.cons.om * 100}% ของราคาระบบ เปลี่ยนอินเวอร์เตอร์ปีที่ ${A.scen.cons.invYr} ถึง ${A.scen.base.invYr}`, 'c', 'ควรแทนด้วยตัวเลขในใบเสนอราคา'],
    ['รูปแบบใช้ไฟรายชั่วโมง', 'ประมาณจากประเภทการใช้งาน', 'c', 'กรอกหน่วย On/Off Peak หรือใช้ข้อมูลมิเตอร์จริงเพื่อให้แม่นขึ้น'],
    ['ค่าไฟขึ้นต่อปี', 'ระวัง 0% ปกติ 1% ดี 2%', 'c', 'ไม่มีใครรู้ล่วงหน้า จึงแสดงเป็น 3 กรณี'],
    ['ลดคาร์บอน', '0.475 กก. ต่อหน่วย', 'a', L('https://www.nationthailand.com/news/policy/40059019', 'อบก. ใช้ตั้งแต่ ม.ค. 2569')],
    ...(st.type === 'home' ? [['ขายไฟและลดหย่อนภาษี', '2.20 บาท 10 ปี ไม่เกิน 5 kW / ลดหย่อนสูงสุด 200,000 บาท ถึงสิ้นปี 2571', 'b', L('https://mgronline.com/business/detail/9690000061688', 'กกพ. โซลาร์ภาคประชาชน') + ' ' + L('https://www.kasikornbank.com/th/kwealth/knowledge/a1257-t4-hyb_solar-rooftop-tax-savings', 'เงื่อนไขภาษี')]] : []),
  ].map(([a, b, k, s]) => `<tr><td>${a}</td><td>${b}</td><td class="${conf[k][0]}">${conf[k][1]}</td><td>${s}</td></tr>`).join('');
}
function todos(c, r) {
  const t = [], home = st.type === 'home', k = r.kwp;
  if (c.age === 'x') t.push('<b>หลังคา</b> ให้ผู้รับเหมาส่งผลตรวจโครงสร้างและจุดรั่วซึมก่อนติดตั้ง ถ้าอาคารอายุเกิน 30 ปี ต้องให้วิศวกรโยธาตรวจก่อน เพราะแผงอยู่บนหลังคาอีก 25 ปี');
  else if (c.age === '2') t.push('<b>อาคารอายุเกิน 30 ปี</b> ให้วิศวกรโยธาตรวจกำลังรับน้ำหนักและแรงลมของหลังคา และซ่อมกันซึมให้เสร็จก่อน เพราะแผงอยู่บนหลังคาอีก 25 ปี แล้วนำค่าซ่อมมาใส่ในช่อง "ค่าซ่อมหรือเสริมหลังคา"');
  else t.push('<b>หลังคา</b> ให้ผู้รับเหมาส่งผลตรวจโครงสร้างและจุดรั่วซึมก่อนติดตั้ง');
  t.push('<b>ใบอนุญาตอาคาร</b> แผงรวมอุปกรณ์ยึดที่หนักไม่เกิน 20 กก. ต่อ ตร.ม. ไม่ถือเป็นการดัดแปลงอาคารตามกฎกระทรวง ฉบับที่ 72 (พ.ศ. 2568) ให้ยืนยันกับสำนักงานเขตหรือเทศบาล');
  t.push(`<b>การไฟฟ้าและ กกพ.</b> ต้องได้รับอนุญาตเชื่อมต่อก่อนเปิดระบบ ${k >= 1000 ? 'ขนาดนี้อาจถึงเกณฑ์ 1,000 kVA ที่ต้องขอใบอนุญาตผลิตไฟฟ้า' : 'ขนาดต่ำกว่า 1,000 kVA ใช้การแจ้งยกเว้นใบอนุญาต'}${!home && k >= 200 ? ' และสอบถาม พพ. เรื่องใบอนุญาตผลิตพลังงานควบคุม (200 kVA ขึ้นไป)' : ''}`);
  t.push('<b>ความปลอดภัยจากไฟไหม้และไฟดูด</b> ระบุในสัญญาว่าแผงผ่าน IEC 61215 และ IEC 61730 อินเวอร์เตอร์ผ่าน IEC 62109 ติดตั้งตามมาตรฐาน วสท. มีระบบหยุดทำงานฉุกเฉิน (Rapid Shutdown) และมีป้ายเตือนให้นักดับเพลิง');
  if (c.profile === 'hospital') t.push('<b>โรงพยาบาล</b> ทำการประเมินความเสี่ยงก่อนก่อสร้าง (PCRA และ ICRA) ตามแนวทาง JCI หมวด FMS วางแผนดับไฟช่วงเชื่อมระบบไม่ให้กระทบพื้นที่วิกฤต และทดสอบร่วมกับเครื่องกำเนิดไฟฟ้า โซลาร์แบบนี้หยุดทำงานเมื่อไฟดับ จึงใช้แทนไฟสำรองตาม NFPA 99 ไม่ได้');
  else t.push('<b>ไฟดับ</b> โซลาร์แบบเชื่อมสายส่งจะหยุดทำงานเมื่อไฟดับ ไม่ใช่ไฟสำรอง');
  t.push('<b>รับประกัน</b> ขอเป็นลายลักษณ์อักษร: หน่วยไฟขั้นต่ำต่อปีพร้อมค่าชดเชย อายุประกันแผง อินเวอร์เตอร์ งานติดตั้งและรั่วซึม และเวลาเข้าแก้ไขเมื่อระบบหยุด');
  if (home && num(c.taxRate)) t.push('<b>ลดหย่อนภาษี</b> ขอใบกำกับภาษีอิเล็กทรอนิกส์ (e-Tax Invoice) และเชื่อมต่อการไฟฟ้าให้เสร็จในปีภาษีที่ใช้สิทธิ มีรายงานเงื่อนไขขนาดไม่เกิน 10 kWp ให้ตรวจกับกรมสรรพากร');
  if (!home) t.push('<b>สิทธิ BOI</b> มาตรการเดิมสำหรับติดตั้งโซลาร์หยุดรับคำขอตั้งแต่ 1 กรกฎาคม 2568 หากผู้รับเหมาอ้างสิทธินี้ให้ขอเอกสารยืนยัน');
  return t.map((x) => `<li>${x}</li>`).join('');
}

/* ---------- แสดงผล ---------- */
function hint(b, year) {
  const c = cur();
  $('billHint').textContent = b.full ? `ใช้ข้อมูล 12 เดือนที่กรอกไว้ เฉลี่ย ${fm(year / 12)} หน่วยต่อเดือน` : b.touData ? `ใช้หน่วย On/Off Peak ที่กรอกไว้ รวม ${fm(b.one)} หน่วย` : !num(c.bill) ? 'ใช้ยอดรวมในบิลเดือนล่าสุด ไม่ต้องเป๊ะก็ได้' : !(b.one > 0) ? 'ยอดนี้น้อยกว่าค่าบริการขั้นต่ำ ลองตรวจอีกครั้ง' : c.unit === 'baht' ? `คิดเป็นประมาณ ${fm(r3(b.one))} หน่วยต่อเดือน` : 'จำนวนหน่วยดูได้จากบิลค่าไฟ';
}
let last = null;
function render() {
  autoClass();
  const c = cur(), b = build(), { inp } = b, ok = inp.monthKwh[0] > 0, year = inp.monthKwh.reduce((a, x) => a + x, 0), home = st.type === 'home';
  $('next').disabled = !ok;
  document.querySelectorAll('[data-bill]').forEach((x) => x.setAttribute('aria-pressed', c.unit === 'baht' && num(c.bill) === +x.dataset.bill));
  hint(b, year);
  if (st.step !== 4) return;
  const rec = ok ? S.recommend(inp) : { all: [], best: null }, e = $('verdict');
  $('mine').innerHTML = [[1, TYPES[st.type]], [2, b.full ? 'ไฟ 12 เดือน' : `${c.bill || '?'} ${c.unit === 'baht' ? 'บาท' : 'หน่วย'}ต่อเดือน`], [2, c.prov], [3, S.PROFILES[c.profile].name]].map(([n, x]) => `<button type="button" data-go="${n}" aria-label="แก้ ${esc(x)}">${esc(x)} ✎</button>`).join('');
  $('ans').hidden = !rec.best;
  if (!rec.best) {
    last = null; $('scene').innerHTML = scene(st.type, 2); $('roofQ').textContent = 'พื้นที่หลังคา'; $('roofP').textContent = '';
    e.innerHTML = `<div><h1 tabindex="-1">${ok ? 'พื้นที่หลังคาเล็กเกินไป' : 'ใส่ค่าไฟเพื่อดูคำตอบ'}</h1><p>${ok ? 'ต้องมีที่ว่างอย่างน้อยราว 12 ตร.ม.' : 'แตะปุ่มค่าไฟด้านบนเพื่อกลับไปใส่'}</p></div>`; return;
  }
  const kwp = c.kwp && rec.all.some((x) => x.kwp === c.kwp) ? c.kwp : rec.best.kwp;
  const r = S.evalSize(inp, kwp), v = S.verdict(r), auto = kwp === rec.best.kwp;
  const tou = touView(b, r, v);
  last = { inp, r, v, tou };
  $('scene').innerHTML = scene(st.type, kwp);
  // ราคาสูงสุดที่ยังคุ้มแม้คิดแบบระวัง ปัดลง 3 หลัก
  const mp0 = S.maxPrice(inp, kwp), q = 10 ** Math.max(0, Math.floor(Math.log10(mp0 || 1)) - 2), mp = Math.floor(mp0 / q) * q, low = S.pricePerKwp(kwp, 1) * kwp * (home || inp.vatRecover ? 1 : 1 + S.RATES.vat);
  const cap = mp >= r.cons.capex ? 'ช่วงราคาตลาด แพงกว่านี้ให้ต่อราคา' : mp >= low * 0.85 ? `ไม่ควรจ่ายเกิน ${baht(mp)}` : 'ราคาตลาดตอนนี้ยังสูงเกินไป', pay = [r.base.payback, r.cons.payback].map((x) => (x === null ? null : Math.max(1, Math.round(x))));
  const why = { yes: `แม้เจอราคาแพง แดดน้อย และค่าไฟไม่ขึ้นเลย เงินที่ลงก็ยังได้ผลตอบแทนเกินปีละ ${c.disc}%`,
    maybe: `ถ้าทุกอย่างเป็นไปตามปกติ ได้ผลตอบแทนเกินปีละ ${c.disc}% แต่ถ้าราคาแพงหรือค่าไฟถูกลงจะไม่ถึง ${mp >= low * 0.85 ? `ให้ต่อราคาให้ได้ไม่เกิน ${baht(mp)}` : 'ให้ขอราคาอย่างน้อย 3 เจ้าก่อนตัดสินใจ'}`,
    no: `ผลตอบแทนยังไม่ถึงปีละ ${c.disc}% ${r.base.selfUse < 0.6 ? 'เพราะใช้ไฟกลางวันน้อย ลองย้ายงานที่ใช้ไฟมากมาทำตอนกลางวัน เช่น ซักผ้า ปั๊มน้ำ ชาร์จรถ' : 'เพราะราคาติดตั้งต่อขนาดยังสูง'}` };
  e.innerHTML = ICON[v] + `<div><h1 tabindex="-1">${{ yes: 'คุ้ม', maybe: 'น่าจะคุ้ม แต่ต้องต่อราคา', no: 'ยังไม่คุ้มตอนนี้' }[v]}</h1><p>${why[v]}</p><p><b>${!auto ? 'คุณเลือก' : v === 'no' ? 'ตัวเลขนี้คิดจาก' : 'แนะนำ'}ขนาด ${fm(kwp)} กิโลวัตต์ (ราว ${fm(r3(panels(kwp)))} แผง)</b></p></div>`;
  $('kpi').innerHTML = [
    ['ค่าติดตั้ง', both(r.base.capex, r.cons.capex, baht), inp.price ? 'ตามราคาที่คุณใส่' : cap],
    ['ประหยัดค่าไฟเดือนละ', both(r.cons.save1 / 12, r.base.save1 / 12, baht), 'คิดจากปีแรก'],
    ['ระยะคืนทุน', pay[0] === null ? 'เกิน 25 ปี' : pay[1] === null ? `${pay[0]} ปีขึ้นไป` : both(pay[0], pay[1], (x) => x + ' ปี'), 'แผงใช้ได้ราว 25 ปี'],
    [r.cons.cum[25] >= 0 ? 'ครบ 25 ปี เงินเหลือ' : 'ครบ 25 ปี', r.cons.cum[25] >= 0 ? `อย่างน้อย ${baht(r.cons.cum[25])}` : 'อาจไม่ได้ทุนคืน', 'หักค่าติดตั้งและค่าดูแลแล้ว']].map(([a, x, t]) => `<div><dt>${a}</dt><dd><b>${x}</b><span>${t}</span></dd></div>`).join('');
  const p0 = r.base.payback ?? 99, p1 = r.cons.payback ?? 99;
  $('strip').innerHTML = `<div class="strip" role="img" aria-label="แถบ 25 ปี แสดงช่วงที่ยังไม่คืนทุน ช่วงที่น่าจะคืนทุน และช่วงกำไร">${Array.from({ length: 25 }, (_, i) => `<i class="${i >= p1 - 0.5 ? 'g' : i >= p0 - 0.5 ? 'm' : ''}"></i>`).join('')}</div><div class="ends"><span>ปีที่ 1</span><span>ปีที่ 25</span></div><div class="key"><span><i class="k0"></i>ยังไม่คืนทุน</span>${p0 < 25 && p1 - p0 > 0.5 ? '<span><i class="km"></i>น่าจะคืนทุนแล้ว</span>' : ''}${p1 < 25 ? '<span><i class="kg"></i>ช่วงกำไร</span>' : ''}</div>`;
  const m2 = kwp * S.ASSUME.m2PerKwp;
  $('roofQ').textContent = `หลังคามีที่ว่าง ${fm(m2)} ตร.ม. ไหม`;
  $('roofP').textContent = `${m2 > 1600 ? `ราว ${fm(m2 / 1600, 1)} ไร่` : `เท่าที่จอดรถราว ${fm(Math.max(1, Math.round(m2 / 12)))} คัน`} ต้องไม่มีเงาบังและหลังคาแข็งแรง`;

  $('cashT').textContent = r.cons.payback !== null ? `ครบ 25 ปี เงินเหลืออย่างน้อย ${baht(r.cons.cum[25])}` : 'กรณีระวังยังไม่คืนทุนใน 25 ปี';
  drawCash(r);
  $('dayT').textContent = `ไฟที่โซลาร์ผลิต ใช้เองได้ ${fm(r.base.selfUse * 100)}%`;
  $('dayP').textContent = `วันทำงานเฉลี่ยทั้งปี หน่วยเป็นกิโลวัตต์ โซลาร์ช่วยลดไฟที่ซื้อได้ ${fm(r.base.cover * 100)}%${!inp.sell && r.base.selfUse < 0.97 ? ' ส่วนที่เหลือไม่นับเป็นรายได้' : ''}`;
  drawDay(inp, r);

  const mx = Math.max(...rec.all.map((x) => Math.abs(x.cons.npv)), 1), i0 = rec.all.findIndex((x) => x.kwp === rec.best.kwp), i1 = Math.max(0, Math.min(rec.all.length - 7, i0 - 3));
  const shown = rec.all.filter((x, i) => (i >= i1 && i < i1 + 7) || x.kwp === kwp), mb = Math.max(...shown.map((x) => Math.abs(x.cons.npv)), mx / 50);
  $('sizes').innerHTML = shown.map((x) => `<button type="button" class="row" data-k="${x.kwp}" aria-pressed="${x.kwp === kwp}"><span>${fm(x.kwp)} kWp</span><span class="bar ${x.cons.npv < 0 ? 'neg' : ''}" style="width:${(Math.abs(x.cons.npv) / mb) * 100}%"></span><span>${x.cons.npv < 0 ? 'ขาดทุน ' : 'กำไร '}${baht(Math.abs(x.cons.npv))}</span></button>`).join('');

  const sens = (o) => S.evalScenario({ ...inp, ...o }, kwp, 'base'), sys = r.base.system;
  $('sens').innerHTML = [['ตามที่คาด', r.base], ['ราคาติดตั้งแพงขึ้น 20%', sens({ price: sys * 1.2 })], ['ค่าไฟถูกลง 15%', sens({ saveF: 0.85 })], ['ผลิตไฟได้น้อยลง 10%', sens({ sun: { ...inp.sun, month: inp.sun.month.map((x) => x * 0.9) } })], ['ใช้ไฟกลางวันน้อยลง 20%', sens({ useF: 0.8 })]]
    .map(([n, x], i) => `<tr><td>${n}</td><td class="n"><b>${yrs(x.payback)}</b></td><td class="n">${i ? (x.payback !== null && r.base.payback !== null ? 'ช้าลง ' + fm(x.payback - r.base.payback, 1) + ' ปี' : '') : ''}</td></tr>`).join('');

  const pts = [b.full, b.touData || !!S.RATES.classes[c.cls].tiers && b.full, num(c.roof) > 0, num(c.price) > 0].filter(Boolean).length;
  $('level').innerHTML = `<b>ความแม่นตอนนี้: ${['เบื้องต้น', 'พอใช้', 'ดี', 'ดีมาก', 'ดีมาก'][pts]}</b> ${[!b.full && 'หน่วยไฟ 12 เดือน', !b.touData && !S.RATES.classes[c.cls].tiers && 'หน่วย On/Off Peak', !num(c.roof) && 'พื้นที่หลังคา', !num(c.price) && 'ราคาจากผู้รับเหมา'].filter(Boolean).map((x, i) => (i ? '' : 'เพิ่มได้อีก: ') + x).join(', ')}`;

  const o = { rate: num(c.rate) / 100, term: Math.min(25, Math.max(1, Math.round(num(c.term)) || 1)), ppaDisc: Math.min(1, num(c.ppaDisc) / 100), ppaTerm: Math.min(25, Math.max(1, Math.round(num(c.ppaTerm)) || 1)) };
  const F = S.finance(r.cons, inp.disc, o), rowsF = [['ซื้อเงินสด', F.cash, 'มีเงินพร้อม อยากได้กำไรรวมสูงสุด'], [`กู้ ผ่อนเดือนละ ${baht(F.loan.pmt / 12)}`, F.loan, F.loan.y1 >= 0 ? 'ไม่อยากใช้เงินก้อน ค่าไฟที่ลดพอจ่ายค่างวด' : 'ไม่อยากใช้เงินก้อน แต่ต้องเติมเงินช่วงผ่อน'], ['PPA ผู้ลงทุนติดตั้งให้', F.ppa, home ? 'ผู้ลงทุนมักรับเฉพาะอาคารและโรงงาน ต้องสอบถามก่อน' : 'ไม่มีงบลงทุน หรือไม่อยากดูแลระบบเอง']];
  const bf = (home ? rowsF.slice(0, 2) : rowsF).reduce((a, x) => (x[1].npv > a[1].npv ? x : a));
  $('finT').textContent = `${bf === rowsF[0] ? 'ซื้อเงินสด' : bf === rowsF[1] ? 'การกู้' : 'PPA'}${bf[1].npv < 0 ? 'เสียน้อยที่สุด แต่ยังไม่ถึงผลตอบแทนที่ต้องการ' : home ? 'ให้มูลค่าสูงกว่าสำหรับบ้านนี้' : 'ให้มูลค่าสูงสุดในสามวิธี'}`;
  $('fin').innerHTML = rowsF.map(([n, f, w]) => `<tr><td>${n}</td><td class="n">${f.up ? baht(f.up) : 'ไม่มี'}</td><td class="n">${baht(f.y1)}</td><td class="n">${baht(f.total)}</td><td class="n"><b>${baht(f.npv)}</b></td><td>${w}</td></tr>`).join('');

  quoteOut();
  $('todo').innerHTML = todos(c, r);
  $('src').innerHTML = sources(c, r);
  const exp = new Date() > new Date(S.RATES.ftUntil + 'T23:59:59');
  $('srcP').innerHTML = exp ? '<span class="bad"><b>ค่า Ft ในแอปหมดงวดแล้ว</b> กรุณาใส่ค่า Ft ล่าสุดในหัวข้อการใช้ไฟและมิเตอร์</span>' : 'ตรวจข้อมูลล่าสุด 27 ธันวาคม 2569 ค่า Ft ใช้ได้ถึง 30 เมษายน 2570 จากนั้นต้องใส่ค่าใหม่';
  $('cfT').innerHTML = `<thead><tr><th>ปี</th><th class="n">ประหยัด</th><th class="n">ค่าดูแล</th><th class="n">สะสม ระวัง</th><th class="n">สะสม ปกติ</th><th class="n">สะสม ดี</th></tr></thead><tbody>${r.cons.cf.map((_, i) => `<tr><td>${i}</td><td class="n">${fm(r.cons.gross[i])}</td><td class="n">${fm(r.cons.cost[i])}</td><td class="n">${fm(r.cons.cum[i])}</td><td class="n">${fm(r.base.cum[i])}</td><td class="n">${fm(r.fav.cum[i])}</td></tr>`).join('')}</tbody>`;

  document.querySelectorAll('.stack').forEach((t) => { const h = [...t.tHead.rows[0].cells].map((x) => x.textContent); for (const tr of t.tBodies[0].rows) [...tr.cells].forEach((td, i) => (td.dataset.l = h[i])); });
  const pc = (x) => (x === null ? 'ไม่มี (ไม่คืนทุน)' : fm(x * 100, 1) + '%'), pl = S.PROFILES[c.profile].name;
  $('memo').textContent = `เรื่อง ผลประเมินเบื้องต้นการติดตั้งโซลาร์บนหลังคา ขนาด ${fm(kwp)} kWp

ข้อเสนอ: ${{ yes: 'ควรดำเนินการขั้นต่อไป คือสำรวจหลังคาและขอใบเสนอราคาอย่างน้อย 3 ราย', maybe: 'ให้เจรจาราคาและสำรวจหน้างานก่อน แล้วประเมินซ้ำ', no: 'ยังไม่ควรลงทุนในเงื่อนไขปัจจุบัน' }[v]}

สถานที่: ${home ? 'บ้าน' : st.type === 'building' ? 'อาคาร' : 'โรงงาน'} จังหวัด${c.prov} (${pl})
การใช้ไฟ: เฉลี่ย ${fm(r3(year / 12))} หน่วยต่อเดือน

ผลลัพธ์ (กรณีระวัง / กรณีปกติ)
• เงินลงทุน: ${baht(r.cons.capex)} / ${baht(r.base.capex)}${inp.extra ? ` รวมค่าปรับปรุงหลังคา ${baht(inp.extra)}` : ''}
• ประหยัดปีแรก: ${baht(r.cons.save1)} / ${baht(r.base.save1)}
• ระยะคืนทุน: ${yrs(r.cons.payback)} / ${yrs(r.base.payback)}
• NPV ที่ ${c.disc}%: ${baht(r.cons.npv)} / ${baht(r.base.npv)}
• IRR: ${pc(r.cons.irr)} / ${pc(r.base.irr)}
• ผลิตไฟปีแรก: ${fm(r3(r.cons.e.gen))} / ${fm(r3(r.base.e.gen))} หน่วย
• ลดคาร์บอนปีแรก: ${fm((r.cons.e.used * S.ASSUME.co2) / 1000, 1)} / ${fm((r.base.e.used * S.ASSUME.co2) / 1000, 1)} ตันคาร์บอนไดออกไซด์เทียบเท่า

เทียบกับมิเตอร์ TOU (กรณีปกติ)
${tou.txt}

ทางเลือกการลงทุน (NPV กรณีระวัง)
• เงินสด ${baht(F.cash.npv)}
• กู้ ${c.rate}% ${o.term} ปี ${baht(F.loan.npv)}
• PPA ลดค่าไฟ ${c.ppaDisc}% ${o.ppaTerm} ปี ${baht(F.ppa.npv)}

สมมติฐานสำคัญ
• กรณีระวัง: ค่าไฟไม่ขึ้นตลอด 25 ปี ค่า Ft ลดเหลือ ${fm(r.cons.ft, 4)} บาท ผลิตไฟต่ำกว่าคาด 8% ใช้ราคาติดตั้งด้านสูงของตลาด
• ${inp.sell ? 'รวมรายได้ขายไฟส่วนเกิน 2.20 บาทต่อหน่วย 10 ปี' : 'ไม่นับรายได้จากการขายไฟส่วนเกิน'}${home ? '' : ' และไม่นับการลดค่าความต้องการพลังไฟฟ้า (Demand Charge)'}
• ${home ? (num(c.taxRate) ? `รวมสิทธิลดหย่อนภาษีที่อัตรา ${num(c.taxRate) * 100}%` : 'ไม่นับสิทธิลดหย่อนภาษี') : (inp.vatRecover ? 'ตัวเลขไม่รวม VAT' : 'ตัวเลขรวม VAT') + (inp.cit ? ' หลังภาษีเงินได้นิติบุคคล' : ' ก่อนภาษีเงินได้นิติบุคคล')}

ข้อจำกัด: เป็นผลคัดกรองเบื้องต้น ความคลาดเคลื่อนหลักมาจากรูปแบบการใช้ไฟกลางวันและราคาติดตั้งจริง${c.age === '2' ? ' อาคารอายุเกิน 30 ปีต้องให้วิศวกรตรวจโครงสร้างหลังคาก่อน' : ''}
ข้อมูลอ้างอิง ณ 27 ธันวาคม 2569: ${D.srcText} อัตราค่าไฟ กฟน./กฟภ. และค่า Ft งวด ม.ค.-เม.ย. 2570`;
}

/* ---------- ใบเสนอราคา ---------- */
const priceWord = () => (st.type !== 'home' && cur().vatRecover ? 'ไม่รวม VAT' : 'รวม VAT');
function quoteForm() {
  const c = cur(), f = (i, k, l, v) => `<div><label for="q${i}${k}">${l}</label><input id="q${i}${k}" data-q="${i}" data-f="${k}" ${k === 'n' ? '' : 'inputmode="decimal"'} autocomplete="off" value="${esc(v)}"></div>`;
  $('quotes').innerHTML = c.quotes.map((q, i) => `<div class="quote">${f(i, 'n', 'ชื่อช่างหรือบริษัท', q.n)}<div class="f2" style="grid-template-columns:1fr 1fr">${f(i, 'k', 'ขนาด (กิโลวัตต์)', q.k)}${f(i, 'p', `ราคา ${priceWord()}`, q.p)}</div>${f(i, 'c', 'ช่างบอกว่าผลิตได้ปีละกี่หน่วย (ไม่ใส่ก็ได้)', q.c)}<div id="qo${i}" class="stackv" aria-live="polite"></div><div><button type="button" data-del="${i}">ลบใบนี้</button></div></div>`).join('');
  $('addQ').hidden = c.quotes.length >= 4;
}
function quoteOut() {
  if (!last) return;
  const c = cur(); let best = null;
  const out = c.quotes.map((q, i) => { const k = num(q.k), p = num(q.p); if (!k || !p) return null; const x = S.checkQuote(last.inp, { kwp: k, price: p, claim: num(q.c) }); if (!best || x.r.cons.npv > best.x.r.cons.npv) best = { x, i, n: q.n }; return x; });
  out.forEach((x, i) => { const el = $('qo' + i); if (!el) return;
    el.innerHTML = !x ? '<p class="hint">ใส่ขนาดและราคาเพื่อดูผล</p>' : x.flags.map(([k, t]) => `<div class="flag ${k}">${ICON[flagIcon[k]]}<span>${t}</span></div>`).join('') +
      `<table><tbody><tr><td>ราคาต่อ kWp</td><td class="n"><b>${fm(x.perKwp)}</b> บาท<br><span class="hint">ตลาด ${fm(r3(x.lo))} ถึง ${fm(r3(x.hi))}</span></td></tr><tr><td>หน่วยต่อ kWp ต่อปี</td><td class="n"><b>${x.y ? fm(x.y) : 'ไม่ระบุ'}</b><br><span class="hint">แอปคาด ${fm(x.yb)}</span></td></tr><tr><td>คืนทุนกรณีระวัง</td><td class="n"><b>${yrs(x.r.cons.payback)}</b></td></tr><tr><td>กำไรสุทธิ (NPV)</td><td class="n"><b>${baht(x.r.cons.npv)}</b></td></tr></tbody></table>`; });
  $('qP').textContent = best && out.filter(Boolean).length > 1 ? `${best.n || 'ใบที่ ' + (best.i + 1)} ให้กำไรสุทธิสูงสุดเมื่อคิดด้วยหน่วยผลิตชุดเดียวกัน ดูคำเตือนในแต่ละใบก่อนเลือก` : 'แอปคิดผลจากหน่วยผลิตของพื้นที่คุณ ไม่ใช่ตัวเลขที่ผู้รับเหมาบอก จึงเทียบกันได้ตรง ๆ';
}

/* ---------- ผูกค่ากับหน้าจอ ---------- */
function sync() {
  const c = cur(), t = st.type, home = t === 'home';
  $('types').innerHTML = Object.keys(TYPES).map((k) => `<button type="button" data-type="${k}"><svg viewBox="${k === 'home' ? '60 8 540 224' : '34 0 598 248'}" aria-hidden="true">${scene(k, { home: 5, building: 100, factory: 300 }[k])}</svg><span>${TYPES[k]}</span></button>`).join('');
  $('chips').innerHTML = CHIPS[t].map((v) => `<button type="button" data-bill="${v}">${baht(v).replace(/ ?บาท$/, '')}</button>`).join('');
  $('profQ').textContent = PROFQ[t];
  $('profile').innerHTML = Object.entries(S.PROFILES).filter(([, p]) => p.g === t).map(([k, p]) => `<button type="button" data-p="${k}" aria-pressed="${c.done && k === c.profile}"><svg viewBox="0 0 90 70" aria-hidden="true">${PIC[k]}</svg><span>${p.name}</span></button>`).join('');
  $('cls').innerHTML = CLS[t].map((k) => `<option value="${k}">${S.RATES.classes[k].name}</option>`).join('');
  $('wTax').hidden = $('wSell').hidden = !home; $('wVat').hidden = $('wCit').hidden = home;
  FIELDS.forEach((k) => ($(k).value = c[k])); CHECKS.forEach((k) => ($(k).checked = c[k]));
  c.months.forEach((v, i) => ($('mo' + i).value = v));
  gates(); quoteForm();
}
function gates() {
  const c = cur(), cl = S.RATES.classes[c.cls];
  $('wOn').hidden = $('wOff').hidden = !!cl.tiers; $('wEra').hidden = cl.ft !== 'other' || c.unit !== 'baht';
  $('priceL').textContent = `ราคาระบบทั้งหมด ${priceWord()} (บาท)`;
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* ใช้งานต่อได้แม้บันทึกไม่ได้ */ } window.claude?.hot?.snapshot(() => st); };
/* เปลี่ยนข้อ: 1 สถานที่ 2 ค่าไฟ 3 ช่วงใช้ไฟ 4 คำตอบ ใช้ # ในลิงก์เพื่อให้ปุ่มย้อนกลับของเครื่องใช้ได้ */
const HASH = ['', 'q1', 'q2', 'q3', 'answer'];
const allow = (n) => (n > 2 && !(build().inp.monthKwh[0] > 0) ? 2 : n === 4 && !cur().done ? 3 : n);
function show(n, move) {
  st.step = allow(n);
  for (let i = 1; i < 5; i++) $('s' + i).hidden = i !== st.step;
  $('guide').hidden = st.step === 2 || st.step === 3;
  render(); save();
  if (!move) return;
  if (location.hash.slice(1) !== HASH[st.step]) location.hash = HASH[st.step];
  scrollTo(0, 0); $('s' + st.step).querySelector('h1')?.focus({ preventScroll: true });
}
function brief() {
  const c = cur(), { r, v } = last;
  return `ผลประเมินโซลาร์: ${{ yes: 'คุ้ม', maybe: 'น่าจะคุ้ม แต่ต้องต่อราคา', no: 'ยังไม่คุ้มตอนนี้' }[v]}
${TYPES[st.type]} จังหวัด${c.prov} ค่าไฟเดือนละ ${c.bill} ${c.unit === 'baht' ? 'บาท' : 'หน่วย'}
ขนาด ${fm(r.kwp)} กิโลวัตต์ ค่าติดตั้ง ${both(r.base.capex, r.cons.capex, baht)}
ประหยัดเดือนละ ${both(r.cons.save1 / 12, r.base.save1 / 12, baht)}
คืนทุน ${yrs(r.base.payback)} (กรณีระวัง ${yrs(r.cons.payback)})
${last.tou.head ? `เทียบมิเตอร์ TOU: ${last.tou.head}\n` : ''}เป็นผลเบื้องต้น ต้องให้วิศวกรสำรวจก่อนติดตั้งจริง
ลองประเมินเอง: https://solar-pt2.vercel.app`;
}
const COPY = 'คัดลอกแล้ว วางใน LINE หรืออีเมลได้เลย';
let raf = 0;
const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(render); save(); };

function start(saved) {
  try { const s = saved && saved.by ? saved : JSON.parse(localStorage.getItem(KEY)); if (s && s.by) { const f = fresh(); for (const k in f.by) f.by[k] = { ...f.by[k], ...s.by[k] }; f.step = s.step || 1; f.type = f.by[s.type] ? s.type : 'home'; st = f; } } catch { /* เริ่มจากค่าตัวอย่าง */ }
  $('prov').innerHTML = D.prov.map((p) => `<option>${p.n}</option>`).join('');
  $('months').innerHTML = MON.map((m, i) => `<div><label for="mo${i}" class="hint">${m}</label><input id="mo${i}" data-m="${i}" inputmode="decimal" autocomplete="off"></div>`).join('');
  document.addEventListener('input', (e) => {
    const t = e.target, c = cur(); if (!t.id) return;
    if (t.dataset.q) { c.quotes[t.dataset.q][t.dataset.f] = t.value; quoteOut(); save(); return; }
    if (t.dataset.m) c.months[t.dataset.m] = t.value;
    else if (CHECKS.includes(t.id)) c[t.id] = t.checked;
    else if (FIELDS.includes(t.id)) c[t.id] = t.value; else return;
    if (t.id === 'ft') c.ftSet = true;
    if (t.id === 'cls') { c.clsSet = true; c.ftSet = false; c.ft = String(S.RATES.ft[S.RATES.classes[t.value].ft]); $('ft').value = c.ft; }
    if (t.id === 'vatRecover') quoteForm();
    if (['bill', 'unit', 'prov', 'cls', 'roof'].includes(t.id)) c.kwp = 0;
    gates(); later();
  });
  document.addEventListener('change', (e) => { const t = e.target; if (t.inputMode !== 'decimal' || !t.value || ['ft', 'disc', 'rate', 'ppaDisc'].includes(t.id)) return; const n = num(t.value); if (n >= 1000) { t.value = fm(n, 2); t.dispatchEvent(new Event('input', { bubbles: true })); } });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return; const c = cur();
    if (t.dataset.type) { st.type = t.dataset.type; sync(); show(cur().done ? 4 : 2, true); }
    else if (t.dataset.go) show(+t.dataset.go, true);
    else if (t.dataset.bill) { c.bill = fm(+t.dataset.bill); c.unit = 'baht'; c.kwp = 0; $('bill').value = c.bill; $('unit').value = 'baht'; gates(); later(); }
    else if (t.dataset.p) { if (!c.done || c.profile !== t.dataset.p) { c.vatRecover = !!S.PROFILES[t.dataset.p].vat; c.kwp = 0; } c.profile = t.dataset.p; c.done = true; sync(); show(4, true); }
    else if (t.dataset.open) { const d = $(t.dataset.open); d.open = true; d.scrollIntoView({ block: 'start' }); d.querySelector('summary').focus({ preventScroll: true }); }
    else if (t.id === 'share') { const x = brief(), cp = () => navigator.clipboard.writeText(x).then(() => ($('shared').textContent = COPY), () => { const d = $('dMemo'); d.open = true; d.scrollIntoView(); $('copied').textContent = 'คัดลอกอัตโนมัติไม่ได้ กดค้างที่ข้อความด้านล่างเพื่อคัดลอก'; }); navigator.share && self === top ? navigator.share({ text: x }).catch((e) => e.name !== 'AbortError' && cp()) : cp(); }
    else if (t.dataset.k) { c.kwp = +t.dataset.k; later(); requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector(`[data-k="${c.kwp}"]`)?.focus())); }
    else if (t.dataset.del) { c.quotes.splice(+t.dataset.del, 1); quoteForm(); quoteOut(); save(); }
    else if (t.id === 'addQ') { c.quotes.push({ n: '', k: '', p: '', c: '' }); quoteForm(); quoteOut(); save(); $('q' + (c.quotes.length - 1) + 'n').focus(); }
    else if (t.id === 'reset') { st = fresh(); sync(); document.querySelectorAll('details[open]').forEach((d) => (d.open = false)); show(1, true); }
    else if (t.id === 'copy') navigator.clipboard.writeText($('memo').textContent).then(() => ($('copied').textContent = 'คัดลอกแล้ว วางใน Word หรืออีเมลได้เลย'), () => { getSelection().selectAllChildren($('memo')); $('copied').textContent = 'เลือกข้อความให้แล้ว กด Ctrl+C หรือแตะค้างเพื่อคัดลอก'; });
  });
  // ไม่ใช้การส่งฟอร์ม เพราะบางที่ที่ฝังแอปไว้ปิดการส่งฟอร์ม
  const go = () => { if (!$('next').disabled) show(cur().done ? 4 : 3, true); };
  $('next').onclick = go;
  $('basic').addEventListener('submit', (e) => e.preventDefault());
  $('bill').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  addEventListener('hashchange', () => { const n = HASH.indexOf(location.hash.slice(1)); if (n > 0 && n !== st.step) { show(n); scrollTo(0, 0); } else if (!location.hash) show(1); });
  sync(); const h = HASH.indexOf(location.hash.slice(1)); show(h > 0 ? h : st.step);
  const ro = new ResizeObserver(() => { if (last) { drawCash(last.r); drawDay(last.inp, last.r); } }); ro.observe($('cash')); ro.observe($('day'));
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
