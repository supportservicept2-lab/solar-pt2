/* app.js : หน้าจอ อ่านค่าจากผู้ใช้ เรียก engine.js แล้วแสดงผล */
{
const S = window.Solar, D = window.SOLAR, $ = (i) => document.getElementById(i);
const KEY = 'solar-worth-v1', MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const num = (v) => { const n = parseFloat(String(v ?? '').replace(/[, ]/g, '')); return isFinite(n) && n >= 0 ? n : 0; };
const fm = (n, d = 0) => (Object.is(n, -0) ? 0 : n).toLocaleString('th-TH', { maximumFractionDigits: d, minimumFractionDigits: 0 }).replace('-', '−');
const r3 = (n) => { if (!n) return 0; const p = 10 ** Math.max(0, Math.floor(Math.log10(Math.abs(n))) - 2); return Math.round(n / p) * p; };
const baht = (n) => { const a = Math.abs(n); return a >= 1e6 ? fm(n / 1e6, a >= 1e8 ? 0 : a >= 1e7 ? 1 : 2) + ' ล้านบาท' : fm(r3(n)) + ' บาท'; };
const yrs = (p) => (p === null ? 'เกิน 25 ปี' : fm(p, 1) + ' ปี');

/* ---------- ค่าเริ่มต้น (ตัวอย่าง) ---------- */
const common = { prov: 'กรุงเทพมหานคร', unit: 'baht', era: new Date() < new Date(2027, 1, 1) ? 'old' : 'new', onk: '', offk: '', months: Array(12).fill(''), roof: '', aspect: 'M', shade: '0', age: '0', extra: '', price: '', taxRate: '0', sell: false, cit: false, kwp: 0, ppaDisc: '10', touched: false };
const fresh = () => ({ type: 'home', by: {
  home: { ...common, months: [...common.months], bill: '4,500', profile: 'homeIn', cls: 'r', ft: '0.1623', vatRecover: false, disc: '5', rate: '2.5', term: '7', ppaTerm: '15',
    quotes: [{ n: 'ผู้รับเหมา ก (ตัวอย่าง)', k: '5', p: '175,000', c: '6,800' }, { n: 'ผู้รับเหมา ข (ตัวอย่าง)', k: '5', p: '149,000', c: '8,500' }] },
  building: { ...common, months: [...common.months], bill: '1,200,000', profile: 'hospital', cls: 'mmv', ft: '1.0334', vatRecover: false, disc: '7', rate: '6', term: '7', ppaTerm: '15', age: '2',
    quotes: [{ n: 'ผู้รับเหมา ก (ตัวอย่าง)', k: '300', p: '6,300,000', c: '405,000' }, { n: 'ผู้รับเหมา ข (ตัวอย่าง)', k: '300', p: '5,400,000', c: '495,000' }] },
  factory: { ...common, months: [...common.months], bill: '800,000', profile: 'fac1', cls: 'mmv', ft: '1.0334', vatRecover: true, disc: '7', rate: '6', term: '7', ppaTerm: '15',
    quotes: [{ n: 'ผู้รับเหมา ก (ตัวอย่าง)', k: '300', p: '5,700,000', c: '405,000' }, { n: 'ผู้รับเหมา ข (ตัวอย่าง)', k: '300', p: '8,400,000', c: '400,000' }] },
} });
let st = fresh();
const cur = () => st.by[st.type];
const FIELDS = ['bill', 'unit', 'prov', 'profile', 'cls', 'era', 'onk', 'offk', 'ft', 'roof', 'aspect', 'shade', 'age', 'extra', 'price', 'disc', 'taxRate', 'rate', 'term', 'ppaDisc', 'ppaTerm'];
const CHECKS = ['sell', 'vatRecover', 'cit'];
const CLS = { home: ['r', 'rtou'], building: ['s', 'stou', 'mlv', 'mmv', 'mhv'], factory: ['s', 'stou', 'mlv', 'mmv', 'mhv'] };

/* ---------- แปลงข้อมูลผู้ใช้เป็น input ของตัวคำนวณ ---------- */
function sunOf(c) {
  const p = D.prov.find((x) => x.n === c.prov) || D.prov[0], a = c.aspect;
  const month = p.S.map((v, m) => (a === 'M' ? (p.E[m] + p.W[m]) / 2 : p[a][m]) * (1 - num(c.shade)));
  const shape = p.shape.map((r) => { const o = Array(24).fill(0); r.forEach((v, i) => (o[i + D.h0] = v / 1000)); const t = o.reduce((x, y) => x + y, 0); return o.map((v) => v / t); });
  return { month, shape };
}
function build() {
  const c = cur(), tou = !S.RATES.classes[c.cls].tiers, on = num(c.onk), off = num(c.offk), touData = tou && on > 0 && off > 0;
  const shapes = S.dayShapes(c.profile, touData ? on / (on + off) : 0), facts = S.loadFacts(shapes);
  const ft = num(c.ft), m12 = c.months.map(num), full = m12.every((v) => v > 0);
  const billFt = S.RATES.classes[c.cls].ft === 'other' && c.era === 'old' ? S.RATES.ft.before2570 : ft;
  const one = touData ? on + off : c.unit === 'kwh' ? num(c.bill) : S.kwhFromBill(c.cls, num(c.bill), facts, billFt);
  const inp = { type: st.type, cls: c.cls, sun: sunOf(c), shapes, facts, monthKwh: full ? m12 : Array(12).fill(one), ft,
    roof: num(c.roof), price: num(c.price), extra: num(c.extra), disc: num(c.disc) / 100, taxRate: num(c.taxRate), sell: c.sell && st.type === 'home', vatRecover: c.vatRecover && st.type !== 'home', cit: c.cit };
  return { inp, one, full, touData };
}

/* ---------- ภาพหลังคา ---------- */
function scene(type, kwp) {
  const pan = (x, y, w, h, sk) => `<path d="M${x} ${y}h${w}l${sk} ${h}h${-w}z" fill="#12407f"/><path d="M${x} ${y}h${w}l${sk * 0.4} ${h * 0.4}h${-w}z" fill="#3f7fd0"/><path d="M${x + sk / 2} ${y + h / 2}h${w}M${x + w / 2} ${y}l${sk} ${h}" stroke="#a9c9f3" stroke-width="1"/>`;
  const tree = (x, y, r) => `<rect x="${x - 4}" y="${y}" width="8" height="${240 - y}" fill="#6b4a2b"/><circle cx="${x}" cy="${y}" r="${r}" fill="#2c7a46"/><path d="M${x - r} ${y}a${r} ${r} 0 0 1 ${r} ${-r}a${r * 1.1} ${r * 1.1} 0 0 0 ${-r * 0.2} ${r * 1.7}a${r} ${r} 0 0 1 ${-r * 0.8} ${-r * 0.7}" fill="#4d9b5f"/>`;
  let s = `<rect width="640" height="250" rx="10" fill="#bfe3f5"/><circle cx="545" cy="58" r="34" fill="#fff3b0"/><circle cx="545" cy="58" r="25" fill="#ffb703"/><path d="M0 178q90-44 190-14t210-10 240 2v94H0z" fill="#9fd0b0"/><rect y="226" width="640" height="24" fill="#5f9f6f"/>`;
  const grid = (cols, rows, x0, y0, w, h, sk, n) => { let o = ''; for (let i = 0; i < Math.min(n, cols * rows); i++) { const r = Math.floor(i / cols), c = i % cols; o += pan(x0 + c * (w + 5) + r * (sk + 1), y0 + r * (h + 5), w, h, sk); } return o; };
  if (type === 'home') {
    s += tree(98, 158, 36) + `<path d="M178 138h270v92H178z" fill="#fffaf0"/><path d="M448 138h54v92h-54z" fill="#ded4bf"/><path d="M448 138l27-78 40 78z" fill="#efe6d3"/><path d="M196 58h282l-42 84H150z" fill="#b5533c"/><path d="M478 58l46 84h-14l-34-62-32 62h-10z" fill="#8c3b29"/>` +
      grid(6, 3, 212, 66, 34, 19, -9.5, Math.max(4, Math.round(kwp * 1.7))) +
      `<rect x="206" y="160" width="58" height="38" fill="#7fb6d6"/><path d="M206 160h30l-20 38h-10z" fill="#b8dbec"/><rect x="292" y="160" width="58" height="38" fill="#7fb6d6"/><path d="M292 160h30l-20 38h-10z" fill="#b8dbec"/><rect x="382" y="158" width="36" height="72" fill="#7a5233"/>`;
  } else if (type === 'building') {
    let w = ''; for (let r = 0; r < 5; r++) for (let c = 0; c < 9; c++) w += `<rect x="${152 + c * 33}" y="${104 + r * 24}" width="23" height="14" fill="${(r * 3 + c) % 5 ? '#7fb6d6' : '#c5e3f1'}"/>`;
    s += tree(84, 176, 28) + `<path d="M138 90h312v140H138z" fill="#fffaf0"/><path d="M450 90l64-24v164h-64z" fill="#cfc6b2"/><path d="M138 90l64-42h312v18l-64 24z" fill="#e8dfcb"/>` + w + grid(8, 2, 212, 53, 31, 12, -17, Math.max(5, Math.round(3 + 2.2 * Math.log2(Math.max(2, kwp))))) + `<rect x="276" y="206" width="42" height="24" fill="#3d5a6b"/>` + tree(562, 190, 22);
  } else {
    s += `<path d="M96 128h400v102H96z" fill="#eef0ee"/><path d="M496 128l60-20v122h-60z" fill="#b9c0bd"/><path d="M96 128l70-64h390v44l-60 20z" fill="#8c989b"/><path d="M96 128h400v9H96z" fill="#6f7a7d"/>` + grid(10, 3, 178, 70, 31, 13, -14.5, Math.max(6, Math.round(4 + 2.6 * Math.log2(Math.max(2, kwp))))) +
      `<rect x="130" y="164" width="76" height="66" fill="#5b6b70"/><path d="M130 180h76M130 196h76M130 212h76" stroke="#8c9ba0" stroke-width="2"/><rect x="240" y="160" width="226" height="18" fill="#7fb6d6"/><path d="M240 160h90l-14 18h-76z" fill="#b8dbec"/><rect x="42" y="66" width="26" height="164" fill="#c9684a"/><rect x="42" y="66" width="10" height="164" fill="#e08a6c"/>`;
  }
  $('scene').innerHTML = s;
}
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
  const ends = [['fav', 'ดี', '--s3'], ['base', 'กลาง', '--s2'], ['cons', 'ระวัง', '--s1']].map(([k, n, c]) => ({ k, n, c, y: Y(r[k].cum[25]) }));
  for (let i = 1; i < 3; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 18);
  const pb = r.cons.payback;
  svg.innerHTML = g + `<text x="0" y="12" dy="-1"></text>` + ends.map((e) => `<path d="${path(r[e.k].cum)}" fill="none" stroke="var(${e.c})" stroke-width="${e.k === 'cons' ? 3.5 : 2}" stroke-linejoin="round"/><circle cx="${X(25)}" cy="${Y(r[e.k].cum[25])}" r="4" fill="var(${e.c})"/><text class="t" x="${X(25) + 10}" y="${e.y + 5}">${e.n}</text>`).join('') +
    (pb !== null ? `<circle cx="${X(pb)}" cy="${Y(0)}" r="6" fill="var(--s1)" stroke="var(--bg)" stroke-width="2"/><text class="t" x="${Math.min(X(pb) + 10, w - R - 70)}" y="${Y(0) + 22}">คืนทุน ${fm(pb, 1)} ปี</text>` : '') +
    `<line class="cross" y1="${T}" y2="${h - B}" stroke="var(--mute)" style="visibility:hidden"/>`;
  $('cashP').textContent = `เงินสะสมหลังหักค่าติดตั้งและค่าดูแล หน่วยเป็น${u === 1e6 ? 'ล้านบาท' : 'พันบาท'} เส้นหนาคือกรณีระมัดระวัง`;
  hover(svg, w, L, w - R, 26, (i) => `<b>${i ? 'สิ้นปีที่ ' + i : 'วันเริ่มลงทุน'}</b><br>ระมัดระวัง ${baht(r.cons.cum[i])}<br>กลาง ${baht(r.base.cum[i])}<br>ดี ${baht(r.fav.cum[i])}`);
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

/* ---------- เนื้อหาคงที่ ---------- */
const L = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
function sources(c, r) {
  const A = S.ASSUME, cl = S.RATES.classes[c.cls], y = r.base.e.gen / r.kwp, t = cl.tiers;
  const conf = { a: ['ok', 'หลายแหล่งตรงกัน'], b: ['warn', 'แหล่งเดียวหรือข่าว'], c: ['bad', 'สมมติฐานของแอป'] };
  return [
    ['แสงแดด', `${fm(y)} หน่วยต่อ 1 kWp ต่อปี`, D.conf, D.srcHtml],
    ['เทียบกับงานวิจัย', 'หลังคาสถานี BTS กรุงเทพฯ จำลองได้ 1,380 หน่วยต่อ kWp ต่อปี แอปนี้ได้ 1,368 เมื่อหันทิศใต้', 'b', L('https://ph01.tci-thaijo.org/index.php/lej/article/view/241210', 'วารสารวิชาการ ThaiJO') + ' (เป็นผลจำลอง ยังไม่ได้เทียบกับมิเตอร์จริง)'],
    ['ค่าไฟฐาน', t ? t.map((x) => fm(x[1], 4)).join(' / ') + ' บาท ตามขั้นการใช้' : `On Peak ${fm(cl.on, 4)} Off Peak ${fm(cl.off, 4)} บาท`, t && st.type === 'home' ? 'a' : 'b', st.type === 'home' ? L('https://region2.prd.go.th/th/content/category/detail/id/6/cid/9/iid/532031', 'ประกาศ PEA บิล ก.ย. 2569') : L('https://www.leonics.com/2026-09-28-thailand-electricity-tariff-tou-demand-charge-pea-mea.html', 'ตารางอัตรา ใช้ตั้งแต่ พ.ค. 2566')],
    ['ค่า Ft', `งวดนี้ ${c.ft} บาท ใช้ในกรณีดี กรณีกลางใช้ ${fm(r.base.ft, 4)} กรณีระมัดระวังใช้ ${fm(r.cons.ft, 4)}`, 'a', L('https://www.mea.or.th/public-relations/corporate-news-activities/announcement/mea-ft-electricity-tariff-jan-apr-2570', 'การไฟฟ้านครหลวง งวด ม.ค.-เม.ย. 2570')],
    ['ราคาติดตั้ง', `${fm(S.pricePerKwp(r.kwp, 1))} ถึง ${fm(S.pricePerKwp(r.kwp, 3))} บาทต่อ kWp`, 'b', L('https://pea-rangsit.com/systems/10kw/', 'ราคาบ้าน 10 kW') + ' ' + L('https://brighten-gen.com/blog/solar-cell-epc', 'ราคาโรงงาน')],
    ['แผงเสื่อมต่อปี', `${A.scen.fav.deg * 100}% / ${A.scen.base.deg * 100}% / ${A.scen.cons.deg * 100}%`, 'a', L('https://www.nrel.gov/pv/fleet-performance-data-initiative', 'NREL PV Fleet (เขตร้อน 0.88%)')],
    ['ค่าดูแลและเปลี่ยนอินเวอร์เตอร์', `ปีละ ${A.scen.base.om * 100} ถึง ${A.scen.cons.om * 100}% ของราคาระบบ เปลี่ยนอินเวอร์เตอร์ปีที่ ${A.scen.cons.invYr} ถึง ${A.scen.base.invYr}`, 'c', 'ควรแทนด้วยตัวเลขในใบเสนอราคา'],
    ['รูปแบบใช้ไฟรายชั่วโมง', 'ประมาณจากประเภทการใช้งาน', 'c', 'กรอกหน่วย On/Off Peak หรือใช้ข้อมูลมิเตอร์จริงเพื่อให้แม่นขึ้น'],
    ['ค่าไฟขึ้นต่อปี', 'ระมัดระวัง 0% กลาง 1% ดี 2%', 'c', 'ไม่มีใครรู้ล่วงหน้า จึงแสดงเป็น 3 กรณี'],
    ['ลดคาร์บอน', '0.475 กก. ต่อหน่วย', 'a', L('https://www.nationthailand.com/news/policy/40059019', 'อบก. ใช้ตั้งแต่ ม.ค. 2569')],
    ...(st.type === 'home' ? [['ขายไฟและลดหย่อนภาษี', '2.20 บาท 10 ปี ไม่เกิน 5 kW / ลดหย่อนสูงสุด 200,000 บาท ถึงสิ้นปี 2571', 'b', L('https://mgronline.com/business/detail/9690000061688', 'กกพ. โซลาร์ภาคประชาชน') + ' ' + L('https://www.kasikornbank.com/th/kwealth/knowledge/a1257-t4-hyb_solar-rooftop-tax-savings', 'เงื่อนไขภาษี')]] : []),
  ].map(([a, b, k, s]) => `<tr><td>${a}</td><td>${b}</td><td class="${conf[k][0]}">${conf[k][1]}</td><td>${s}</td></tr>`).join('');
}
function todos(c, r) {
  const t = [], home = st.type === 'home', k = r.kwp;
  if (c.age === '2') t.push('<b>อาคารอายุเกิน 30 ปี</b> ให้วิศวกรโยธาตรวจกำลังรับน้ำหนักและแรงลมของหลังคา และซ่อมกันซึมให้เสร็จก่อน เพราะแผงอยู่บนหลังคาอีก 25 ปี แล้วนำค่าซ่อมมาใส่ในช่อง "ค่าซ่อมหรือเสริมหลังคา"');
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
let last = null;
function render() {
  const c = cur(), b = build(), { inp } = b, ok = inp.monthKwh[0] > 0;
  const rec = ok ? S.recommend(inp) : { all: [], best: null };
  const e = $('verdict');
  if (!rec.best) {
    e.innerHTML = `<div><h2>${ok ? 'พื้นที่หลังคาเล็กเกินไป' : 'ใส่ค่าไฟเพื่อดูคำตอบ'}</h2><p>${ok ? 'ต้องมีพื้นที่ว่างอย่างน้อยราว 12 ตร.ม.' : 'ดูยอดเงินหรือจำนวนหน่วยได้จากบิลค่าไฟ'}</p></div>`; $('kpi').innerHTML = ''; return;
  }
  const kwp = c.kwp && rec.all.some((x) => x.kwp === c.kwp) ? c.kwp : rec.best.kwp;
  const r = S.evalSize(inp, kwp), v = S.verdict(r), home = st.type === 'home', year = inp.monthKwh.reduce((a, x) => a + x, 0);
  last = { inp, r };
  scene(st.type, kwp);
  const why = { yes: `ลงทุน ${baht(r.cons.capex)} กรณีระมัดระวังยังมีกำไรสุทธิ ${baht(r.cons.npv)} เมื่อคิดผลตอบแทนที่ต้องการ ${c.disc}% ต่อปีแล้ว`,
    maybe: `กรณีกลางมีกำไร แต่กรณีระมัดระวังต่ำกว่าผลตอบแทนที่ต้องการอยู่ ${baht(-r.cons.npv)} ควรต่อรองราคาหรือลดความเสี่ยงก่อนตัดสินใจ`,
    no: `แม้กรณีกลาง ผลตอบแทนยังต่ำกว่า ${c.disc}% ต่อปี ${r.base.selfUse < 0.6 ? 'สาเหตุหลักคือใช้ไฟกลางวันน้อย' : 'สาเหตุหลักคือราคาติดตั้งต่อขนาดยังสูง'}` };
  e.innerHTML = ICON[v] + `<div><h2>${{ yes: 'คุ้ม แม้คิดแบบระมัดระวัง', maybe: 'คุ้มแบบมีเงื่อนไข', no: 'ยังไม่คุ้มตอนนี้' }[v]}</h2><p>${why[v]}</p></div>`;
  const auto = kwp === rec.best.kwp;
  $('kpi').innerHTML = [
    [auto ? 'ขนาดที่แนะนำ' : 'ขนาดที่คุณเลือก', fm(kwp) + ' kWp', `ใช้หลังคาราว ${fm(kwp * S.ASSUME.m2PerKwp)} ตร.ม.${!inp.roof && !home ? ' ใส่พื้นที่จริงด้านล่าง' : ''}`],
    ['เงินลงทุน', baht(r.cons.capex), inp.price ? 'ตามราคาที่คุณใส่' : `กรณีกลาง ${baht(r.base.capex)}`],
    ['ประหยัดต่อเดือน ปีแรก', baht(r.cons.save1 / 12), `กรณีกลาง ${baht(r.base.save1 / 12)}`],
    ['คืนทุนภายใน', yrs(r.cons.payback), `กรณีกลาง ${yrs(r.base.payback)}`]].map(([a, x, s]) => `<div><dt>${a}</dt><dd><b>${x}</b><span>${s}</span></dd></div>`).join('');

  $('billHint').textContent = b.full ? `ใช้ข้อมูล 12 เดือนที่กรอกไว้ เฉลี่ย ${fm(year / 12)} หน่วยต่อเดือน` : b.touData ? `ใช้หน่วย On/Off Peak ที่กรอกไว้ รวม ${fm(b.one)} หน่วย` : c.unit === 'baht' ? `ยอดรวม VAT ในบิล คิดเป็นประมาณ ${fm(r3(b.one))} หน่วยต่อเดือน` : 'จำนวนหน่วยดูได้จากบิลค่าไฟ';
  $('sample').hidden = c.touched;
  $('cashT').textContent = r.cons.payback !== null ? `ครบ 25 ปี เงินเหลืออย่างน้อย ${baht(r.cons.cum[25])}` : 'กรณีระมัดระวังยังไม่คืนทุนใน 25 ปี';
  drawCash(r);
  $('dayT').textContent = `ไฟที่โซลาร์ผลิต ใช้เองได้ ${fm(r.base.selfUse * 100)}%`;
  $('dayP').textContent = `วันทำงานเฉลี่ยทั้งปี หน่วยเป็นกิโลวัตต์ โซลาร์ช่วยลดไฟที่ซื้อได้ ${fm(r.base.cover * 100)}%${!inp.sell && r.base.selfUse < 0.97 ? ' ส่วนที่เหลือไม่นับเป็นรายได้' : ''}`;
  drawDay(inp, r);

  const mx = Math.max(...rec.all.map((x) => Math.abs(x.cons.npv)), 1), i0 = rec.all.findIndex((x) => x.kwp === rec.best.kwp), i1 = Math.max(0, Math.min(rec.all.length - 7, i0 - 3));
  const shown = rec.all.filter((x, i) => (i >= i1 && i < i1 + 7) || x.kwp === kwp), m2 = Math.max(...shown.map((x) => Math.abs(x.cons.npv)), mx / 50);
  $('sizes').innerHTML = shown.map((x) => `<button type="button" class="row" data-k="${x.kwp}" aria-pressed="${x.kwp === kwp}"><span>${fm(x.kwp)} kWp</span><span class="bar ${x.cons.npv < 0 ? 'neg' : ''}" style="width:${(Math.abs(x.cons.npv) / m2) * 100}%"></span><span>${x.cons.npv < 0 ? 'ขาดทุน ' : 'กำไร '}${baht(Math.abs(x.cons.npv))}</span></button>`).join('');

  const sens = (o) => S.evalScenario({ ...inp, ...o }, kwp, 'base'), sys = r.base.system;
  $('sens').innerHTML = [['ตามที่คาด', r.base], ['ราคาติดตั้งแพงขึ้น 20%', sens({ price: sys * 1.2 })], ['ค่าไฟถูกลง 15%', sens({ saveF: 0.85 })], ['ผลิตไฟได้น้อยลง 10%', sens({ sun: { ...inp.sun, month: inp.sun.month.map((x) => x * 0.9) } })], ['ใช้ไฟกลางวันน้อยลง 20%', sens({ useF: 0.8 })]]
    .map(([n, x], i) => `<tr><td>${n}</td><td class="n"><b>${yrs(x.payback)}</b></td><td class="n">${i ? (x.payback !== null && r.base.payback !== null ? 'ช้าลง ' + fm(x.payback - r.base.payback, 1) + ' ปี' : '') : ''}</td></tr>`).join('');

  const pts = [b.full, b.touData || !!S.RATES.classes[c.cls].tiers && b.full, num(c.roof) > 0, num(c.price) > 0].filter(Boolean).length;
  $('level').innerHTML = `<b>ระดับข้อมูลตอนนี้: ${['เบื้องต้น', 'พอใช้', 'ดี', 'ดีมาก', 'ดีมาก'][pts]}</b> ${[!b.full && 'หน่วยไฟ 12 เดือน', !b.touData && !S.RATES.classes[c.cls].tiers && 'หน่วย On/Off Peak', !num(c.roof) && 'พื้นที่หลังคา', !num(c.price) && 'ราคาจากผู้รับเหมา'].filter(Boolean).map((x, i) => (i ? '' : 'เพิ่มได้อีก: ') + x).join(', ')}`;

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
  $('cfT').innerHTML = `<thead><tr><th>ปี</th><th class="n">ประหยัด</th><th class="n">ค่าดูแล</th><th class="n">สะสม ระวัง</th><th class="n">สะสม กลาง</th><th class="n">สะสม ดี</th></tr></thead><tbody>${r.cons.cf.map((_, i) => `<tr><td>${i}</td><td class="n">${fm(r.cons.gross[i])}</td><td class="n">${fm(r.cons.cost[i])}</td><td class="n">${fm(r.cons.cum[i])}</td><td class="n">${fm(r.base.cum[i])}</td><td class="n">${fm(r.fav.cum[i])}</td></tr>`).join('')}</tbody>`;

  document.querySelectorAll('.stack').forEach((t) => { const h = [...t.tHead.rows[0].cells].map((x) => x.textContent); for (const tr of t.tBodies[0].rows) [...tr.cells].forEach((td, i) => (td.dataset.l = h[i])); });
  const pc = (x) => (x === null ? 'ไม่มี (ไม่คืนทุน)' : fm(x * 100, 1) + '%'), pl = S.PROFILES[c.profile].name;
  $('memo').textContent = `เรื่อง ผลประเมินเบื้องต้นการติดตั้งโซลาร์บนหลังคา ขนาด ${fm(kwp)} kWp

ข้อเสนอ: ${{ yes: 'ควรดำเนินการขั้นต่อไป คือสำรวจหลังคาและขอใบเสนอราคาอย่างน้อย 3 ราย', maybe: 'ให้เจรจาราคาและสำรวจหน้างานก่อน แล้วประเมินซ้ำ', no: 'ยังไม่ควรลงทุนในเงื่อนไขปัจจุบัน' }[v]}

สถานที่: ${home ? 'บ้าน' : st.type === 'building' ? 'อาคาร' : 'โรงงาน'} จังหวัด${c.prov} (${pl})
การใช้ไฟ: เฉลี่ย ${fm(r3(year / 12))} หน่วยต่อเดือน

ผลลัพธ์ (กรณีระมัดระวัง / กรณีกลาง)
• เงินลงทุน: ${baht(r.cons.capex)} / ${baht(r.base.capex)}${inp.extra ? ` รวมค่าปรับปรุงหลังคา ${baht(inp.extra)}` : ''}
• ประหยัดปีแรก: ${baht(r.cons.save1)} / ${baht(r.base.save1)}
• ระยะคืนทุน: ${yrs(r.cons.payback)} / ${yrs(r.base.payback)}
• NPV ที่ ${c.disc}%: ${baht(r.cons.npv)} / ${baht(r.base.npv)}
• IRR: ${pc(r.cons.irr)} / ${pc(r.base.irr)}
• ผลิตไฟปีแรก: ${fm(r3(r.cons.e.gen))} / ${fm(r3(r.base.e.gen))} หน่วย
• ลดคาร์บอนปีแรก: ${fm((r.cons.e.used * S.ASSUME.co2) / 1000, 1)} / ${fm((r.base.e.used * S.ASSUME.co2) / 1000, 1)} ตันคาร์บอนไดออกไซด์เทียบเท่า

ทางเลือกการลงทุน (NPV กรณีระมัดระวัง)
• เงินสด ${baht(F.cash.npv)}
• กู้ ${c.rate}% ${o.term} ปี ${baht(F.loan.npv)}
• PPA ลดค่าไฟ ${c.ppaDisc}% ${o.ppaTerm} ปี ${baht(F.ppa.npv)}

สมมติฐานสำคัญ
• กรณีระมัดระวัง: ค่าไฟไม่ขึ้นตลอด 25 ปี ค่า Ft ลดเหลือ ${fm(r.cons.ft, 4)} บาท ผลิตไฟต่ำกว่าคาด 8% ใช้ราคาติดตั้งด้านสูงของตลาด
• ${inp.sell ? 'รวมรายได้ขายไฟส่วนเกิน 2.20 บาทต่อหน่วย 10 ปี' : 'ไม่นับรายได้จากการขายไฟส่วนเกิน'}${home ? '' : ' และไม่นับการลดค่าความต้องการพลังไฟฟ้า (Demand Charge)'}
• ${home ? (num(c.taxRate) ? `รวมสิทธิลดหย่อนภาษีที่อัตรา ${num(c.taxRate) * 100}%` : 'ไม่นับสิทธิลดหย่อนภาษี') : (inp.vatRecover ? 'ตัวเลขไม่รวม VAT' : 'ตัวเลขรวม VAT') + (inp.cit ? ' หลังภาษีเงินได้นิติบุคคล' : ' ก่อนภาษีเงินได้นิติบุคคล')}

ข้อจำกัด: เป็นผลคัดกรองเบื้องต้น ความคลาดเคลื่อนหลักมาจากรูปแบบการใช้ไฟกลางวันและราคาติดตั้งจริง${c.age === '2' ? ' อาคารอายุเกิน 30 ปีต้องให้วิศวกรตรวจโครงสร้างหลังคาก่อน' : ''}
ข้อมูลอ้างอิง ณ 27 ธันวาคม 2569: ${D.srcText} อัตราค่าไฟ กฟน./กฟภ. และค่า Ft งวด ม.ค.-เม.ย. 2570`;
}

/* ---------- ใบเสนอราคา ---------- */
const priceWord = () => (st.type !== 'home' && cur().vatRecover ? 'ไม่รวม VAT' : 'รวม VAT');
function quoteForm() {
  const c = cur(), f = (i, k, l, v) => `<div><label for="q${i}${k}">${l}</label><input id="q${i}${k}" data-q="${i}" data-f="${k}" ${k === 'n' ? '' : 'inputmode="decimal"'} autocomplete="off" value="${esc(v)}"></div>`;
  $('quotes').innerHTML = c.quotes.map((q, i) => `<div class="quote">${f(i, 'n', 'ชื่อผู้รับเหมา', q.n)}<div class="f2" style="grid-template-columns:1fr 1fr">${f(i, 'k', 'ขนาด (kWp)', q.k)}${f(i, 'p', `ราคา ${priceWord()}`, q.p)}</div>${f(i, 'c', 'หน่วยไฟต่อปีที่ผู้รับเหมาบอก', q.c)}<div id="qo${i}" class="stackv" aria-live="polite"></div><div><button type="button" data-del="${i}">ลบใบนี้</button></div></div>`).join('');
  $('addQ').hidden = c.quotes.length >= 4;
}
function quoteOut() {
  if (!last) return;
  const c = cur(); let best = null;
  const out = c.quotes.map((q, i) => { const k = num(q.k), p = num(q.p); if (!k || !p) return null; const x = S.checkQuote(last.inp, { kwp: k, price: p, claim: num(q.c) }); if (!best || x.r.cons.npv > best.x.r.cons.npv) best = { x, i, n: q.n }; return x; });
  out.forEach((x, i) => { const el = $('qo' + i); if (!el) return;
    el.innerHTML = !x ? '<p class="hint">ใส่ขนาดและราคาเพื่อดูผล</p>' : x.flags.map(([k, t]) => `<div class="flag ${k}">${ICON[flagIcon[k]]}<span>${t}</span></div>`).join('') +
      `<table><tbody><tr><td>ราคาต่อ kWp</td><td class="n"><b>${fm(x.perKwp)}</b> บาท<br><span class="hint">ตลาด ${fm(r3(x.lo))} ถึง ${fm(r3(x.hi))}</span></td></tr><tr><td>หน่วยต่อ kWp ต่อปี</td><td class="n"><b>${x.y ? fm(x.y) : 'ไม่ระบุ'}</b><br><span class="hint">แอปคาด ${fm(x.yb)}</span></td></tr><tr><td>คืนทุนกรณีระมัดระวัง</td><td class="n"><b>${yrs(x.r.cons.payback)}</b></td></tr><tr><td>กำไรสุทธิ (NPV)</td><td class="n"><b>${baht(x.r.cons.npv)}</b></td></tr></tbody></table>`; });
  $('qP').textContent = best && out.filter(Boolean).length > 1 ? `${best.n || 'ใบที่ ' + (best.i + 1)} ให้กำไรสุทธิสูงสุดเมื่อคิดด้วยหน่วยผลิตชุดเดียวกัน ดูคำเตือนในแต่ละใบก่อนเลือก` : 'แอปคิดผลจากหน่วยผลิตของพื้นที่คุณ ไม่ใช่ตัวเลขที่ผู้รับเหมาบอก จึงเทียบกันได้ตรง ๆ';
}

/* ---------- ผูกค่ากับหน้าจอ ---------- */
function sync() {
  const c = cur(), t = st.type, home = t === 'home';
  document.querySelectorAll('[data-type]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.type === t));
  $('profile').innerHTML = Object.entries(S.PROFILES).filter(([, p]) => p.g === t).map(([k, p]) => `<option value="${k}">${p.name}</option>`).join('');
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
let raf = 0;
const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(render); save(); };

function start(saved) {
  try { const s = saved && saved.by ? saved : JSON.parse(localStorage.getItem(KEY)); if (s && s.by) { const f = fresh(); for (const k in f.by) f.by[k] = { ...f.by[k], ...s.by[k] }; f.type = f.by[s.type] ? s.type : 'home'; st = f; } } catch { /* เริ่มจากค่าตัวอย่าง */ }
  $('prov').innerHTML = D.prov.map((p) => `<option>${p.n}</option>`).join('');
  $('months').innerHTML = MON.map((m, i) => `<div><label for="mo${i}" class="hint">${m}</label><input id="mo${i}" data-m="${i}" inputmode="decimal" autocomplete="off"></div>`).join('');
  document.addEventListener('input', (e) => {
    const t = e.target, c = cur(); if (!t.id) return;
    if (t.dataset.q) { c.quotes[t.dataset.q][t.dataset.f] = t.value; quoteOut(); save(); return; }
    if (t.dataset.m) c.months[t.dataset.m] = t.value;
    else if (CHECKS.includes(t.id)) c[t.id] = t.checked;
    else if (FIELDS.includes(t.id)) c[t.id] = t.value; else return;
    c.touched = true;
    if (t.id === 'profile') { c.vatRecover = !!S.PROFILES[t.value].vat; $('vatRecover').checked = c.vatRecover; }
    if (t.id === 'cls') { c.ft = String(S.RATES.ft[S.RATES.classes[t.value].ft]); $('ft').value = c.ft; }
    if (['profile', 'vatRecover'].includes(t.id)) quoteForm();
    if (['bill', 'unit', 'prov', 'profile', 'cls', 'roof'].includes(t.id)) c.kwp = 0;
    gates(); later();
  });
  document.addEventListener('change', (e) => { const t = e.target; if (t.inputMode !== 'decimal' || !t.value || ['ft', 'disc', 'rate', 'ppaDisc'].includes(t.id)) return; const n = num(t.value); if (n >= 1000) { t.value = fm(n, 2); t.dispatchEvent(new Event('input', { bubbles: true })); } });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return; const c = cur();
    if (t.dataset.type) { st.type = t.dataset.type; sync(); later(); }
    else if (t.dataset.k) { c.kwp = +t.dataset.k; later(); requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector(`[data-k="${c.kwp}"]`)?.focus())); }
    else if (t.dataset.del) { c.quotes.splice(+t.dataset.del, 1); quoteForm(); quoteOut(); save(); }
    else if (t.id === 'addQ') { c.quotes.push({ n: '', k: '', p: '', c: '' }); quoteForm(); quoteOut(); save(); $('q' + (c.quotes.length - 1) + 'n').focus(); }
    else if (t.id === 'reset') { const ty = st.type; st.by[ty] = fresh().by[ty]; sync(); later(); }
    else if (t.id === 'copy') navigator.clipboard.writeText($('memo').textContent).then(() => ($('copied').textContent = 'คัดลอกแล้ว วางใน Word หรืออีเมลได้เลย'), () => { getSelection().selectAllChildren($('memo')); $('copied').textContent = 'เลือกข้อความให้แล้ว กด Ctrl+C หรือแตะค้างเพื่อคัดลอก'; });
  });
  sync(); render();
  const ro = new ResizeObserver(() => { if (last) { drawCash(last.r); drawDay(last.inp, last.r); } }); ro.observe($('cash'));
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
