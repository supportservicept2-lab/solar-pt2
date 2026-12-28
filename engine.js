/*
 * engine.js : ตัวคำนวณความคุ้มทุนโซลาร์เซลล์ (On-grid ไม่มีแบตเตอรี่)
 * เป็นฟังก์ชันล้วน ไม่แตะหน้าจอ จึงทดสอบด้วย Node ได้ (ดู test/engine.test.js)
 * ค่าไฟหรือกติกาเปลี่ยน ให้แก้ที่ RATES และ ASSUME ด้านบนเท่านั้น
 */
(function (root) {
  'use strict';

  /* ---------- 1. อัตราค่าไฟ (บาท ยังไม่รวม VAT) ---------- */
  const RATES = {
    asOf: '2026-12-27',
    ftUntil: '2027-04-30', // ค่า Ft งวดนี้ใช้ถึงวันที่
    vat: 0.07,
    ft: { home: 0.1623, other: 1.0334, before2570: 0.1623, low2569: 0.0972 },
    classes: {
      r:    { name: 'บ้าน อัตราปกติ', ft: 'home', svc: 24.62, tiers: [[200, 3.0], [400, 4.1584], [Infinity, 4.3583]] },
      rtou: { name: 'บ้าน มิเตอร์ TOU', ft: 'home', svc: 24.62, on: 5.7982, off: 2.6369 },
      s:    { name: 'กิจการขนาดเล็ก อัตราปกติ (ประเภท 2.1)', ft: 'home', svc: 33.29, tiers: [[150, 3.2484], [400, 4.2218], [Infinity, 4.4217]] },
      stou: { name: 'กิจการขนาดเล็ก TOU (ประเภท 2.2)', ft: 'home', svc: 33.29, on: 5.7982, off: 2.6369 },
      mlv:  { name: 'ขนาดกลาง/ใหญ่ TOU แรงดันต่ำกว่า 22 kV', ft: 'other', svc: 312.24, on: 4.3297, off: 2.6369, dem: 210.0 },
      mmv:  { name: 'ขนาดกลาง/ใหญ่ TOU แรงดัน 22-33 kV', ft: 'other', svc: 312.24, on: 4.1839, off: 2.6037, dem: 132.93 },
      mhv:  { name: 'ขนาดกลาง/ใหญ่ TOU แรงดัน 69 kV ขึ้นไป', ft: 'other', svc: 312.24, on: 4.1025, off: 2.5849, dem: 74.14 },
    },
    // ค่าเปลี่ยนเป็นมิเตอร์ TOU แรงต่ำ รวม VAT ใช้ด้านสูงไว้ก่อน: PEA 3 เฟส 3,750 + VAT (ประกาศ 12 มิ.ย. 2569) / MEA ยังไม่พบประกาศ ใช้ค่าสูงสุดที่พบในบทความ
    touMeter: { pea: 4013, mea: 6000 },
    export: { price: 2.2, years: 10, maxKw: 5 }, // โซลาร์ภาคประชาชน เฉพาะบ้าน
  };

  /* ---------- 2. สมมติฐาน 3 กรณี ---------- */
  const ASSUME = {
    years: 25,
    m2PerKwp: 6,
    co2: 0.475, // kgCO2e ต่อหน่วย (อบก. Scope 2)
    scen: {
      cons: { name: 'ระมัดระวัง', yield: 0.92, deg: 0.0088, om: 0.02,  invYr: 10, invPct: 0.15, esc: 0,    ft: 'low', scHome: 0.90, scBiz: 0.97 },
      base: { name: 'กลาง',       yield: 1.0,  deg: 0.0075, om: 0.015, invYr: 12, invPct: 0.12, esc: 0.01, ft: 'mid', scHome: 0.95, scBiz: 1 },
      fav:  { name: 'ดี',         yield: 1.05, deg: 0.005,  om: 0.01,  invYr: 13, invPct: 0.10, esc: 0.02, ft: 'now', scHome: 1.0,  scBiz: 1 },
    },
    // ราคาติดตั้ง บาทต่อ kWp ตามขนาด [kWp, ต่ำ, กลาง, สูง]
    // บ้าน: ถือว่ารวม VAT แล้ว / ธุรกิจ: ยังไม่รวม VAT
    price: [
      [2, 45000, 55000, 65000], [3, 40000, 50000, 60000], [5, 30000, 35000, 40000],
      [10, 29000, 32500, 36000], [20, 25000, 29000, 34000], [50, 18000, 24000, 30000],
      [100, 17000, 20000, 25000], [500, 15000, 17500, 20000], [1000, 15000, 17000, 20000],
    ],
    sizes: {
      home: [2, 3, 5, 8, 10, 15, 20],
      biz: [5, 10, 20, 30, 50, 75, 100, 150, 200, 300, 400, 500, 750, 990, 1500, 2000, 3000, 5000],
    },
  };

  /* วันทำงาน / เสาร์ / อาทิตย์+วันหยุดราชการ : TOU คิด On Peak เฉพาะวันทำงาน 9-22 น. */
  const DAYS = { wd: 245 / 365, sat: 52 / 365, sun: 68 / 365 };
  const MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const isOn = (h) => h >= 9 && h < 22;
  /* วันเมฆมาก / ปกติ / แดดจัด : เฉลี่ยถ่วงน้ำหนักได้ 1 พอดี (จากข้อมูล NASA รายชั่วโมงช่วงเที่ยง) */
  const CLOUD = [[0.25, 0.74], [0.5, 1.03], [0.25, 1.2]];

  /* ---------- 3. รูปแบบการใช้ไฟรายชั่วโมง (สัดส่วน) ---------- */
  const P = {
    homeOut: { g: 'home', name: 'กลางวันไม่ค่อยมีคนอยู่', wd: [9,8.5,8,7.5,7.5,7,6,4.5,3,2.5,2.5,2.5,2.7,2.7,2.7,2.8,3.2,4.5,6.5,8,9.5,10.5,10.5,9.8], we: [9.5,9,8.5,8,7.5,7,5.5,5,5,5.2,5.5,6,6.5,7,7,6.8,6.2,6,7,8,9.5,10.5,10.5,10] },
    homeIn:  { g: 'home', name: 'มีคนอยู่บ้านกลางวัน', wd: [8,7.5,7,6.5,6.5,6,5,4.5,4.5,5,5.2,5.5,6,6.2,6.2,6,5.5,5.5,6.5,7.5,8.5,9.2,9.2,8.6], we: [8.5,8,7.5,7,6.8,6,5.2,5,5.2,5.6,6,6.4,7,7.2,7.2,7,6.4,6,6.8,7.8,9,9.6,9.6,9] },
    homeAc:  { g: 'home', name: 'เปิดแอร์กลางวันเกือบทุกวัน', wd: [7.5,7,6.5,6,6,5.5,5,5.5,6.5,7.5,8.2,8.6,9,9.2,9.2,9,8.2,7,6.8,7.4,8.2,8.6,8.6,8], we: [7.5,7,6.5,6,6,5.5,5,5.5,6.5,7.5,8.4,9,9.4,9.6,9.6,9.2,8.4,7.2,7,7.6,8.4,8.8,8.8,8.2] },
    office:  { g: 'building', name: 'สำนักงาน จันทร์-ศุกร์', vat: true, wd: [2,2,2,2,2,2.2,3.5,7,10,11,11.2,11.2,10.6,11.2,11.4,11.2,10.6,8.5,5,3.5,2.8,2.4,2.2,2], sat: 0.45, sun: 0.22 },
    hospital:{ g: 'building', name: 'โรงพยาบาล ใช้ไฟ 24 ชม.', vat: false, wd: [6.4,6.2,6.1,6,6,6.2,6.8,8,9.4,10,10.2,10.3,10.2,10.3,10.3,10.1,9.6,8.8,8.2,7.9,7.6,7.2,6.8,6.6], sat: 0.93, sun: 0.86 },
    shop:    { g: 'building', name: 'ร้านค้า ห้าง เปิดทุกวัน', vat: true, wd: [2,2,2,2,2,2,2.2,3,5,8.5,10.8,11.4,11.6,11.8,11.8,11.6,11.5,11.4,11.4,11.2,10.6,7.5,3.5,2.4], sat: 1.04, sun: 1.05 },
    hotel:   { g: 'building', name: 'โรงแรม หอพัก', vat: false, wd: [8,7.6,7.3,7,6.9,7,7.4,7.4,7,6.6,6.5,6.6,6.8,7,7,7,7.1,7.6,8.6,9.4,9.8,9.8,9.4,8.7], sat: 1.03, sun: 1.02 },
    school:  { g: 'building', name: 'โรงเรียน สถานศึกษา', vat: false, wd: [1.8,1.8,1.8,1.8,1.8,2,3,7,10.5,11.4,11.6,11.4,10.8,11.4,11.6,10.8,8,5,3.4,2.6,2.2,2,1.9,1.8], sat: 0.35, sun: 0.22 },
    fac1:    { g: 'factory', name: 'กะกลางวัน จันทร์-เสาร์', vat: true, wd: [1.8,1.8,1.8,1.8,1.8,2,4,9.5,12,12.4,12.5,12,10,12.2,12.5,12.4,11.5,7,4,2.8,2.2,2,1.9,1.8], sat: 0.95, sun: 0.18 },
    fac2:    { g: 'factory', name: 'สองกะ จันทร์-เสาร์', vat: true, wd: [2.5,2.2,2.2,2.2,2.4,4,8,10.5,11,11.2,11.2,10.8,9.8,11,11.2,11.2,10.8,10,10,9.8,9.6,9,7,3.5], sat: 0.95, sun: 0.2 },
    fac24:   { g: 'factory', name: 'เดินเครื่อง 24 ชม. ทุกวัน', vat: true, wd: [9.4,9.3,9.3,9.2,9.2,9.3,9.6,10,10.4,10.6,10.7,10.6,10.4,10.6,10.7,10.6,10.4,10.1,9.9,9.8,9.8,9.7,9.6,9.5], sat: 0.98, sun: 0.94 },
  };

  /* แปลงเป็นค่าใช้ไฟเฉลี่ยต่อชั่วโมง (kW) ต่อ 1 หน่วยไฟที่ใช้ต่อวัน แยก 3 ชนิดวัน */
  function dayShapes(id, onShare) {
    const p = P[id];
    const wd = p.wd.slice();
    const sat = p.we ? p.we.slice() : p.wd.map((v) => v * p.sat);
    const sun = p.we ? p.we.slice() : p.wd.map((v) => v * p.sun);
    let s = { wd, sat, sun };
    const sum = (a) => a.reduce((x, y) => x + y, 0);
    const total = () => sum(s.wd) * DAYS.wd + sum(s.sat) * DAYS.sat + sum(s.sun) * DAYS.sun;
    if (onShare > 0 && onShare < 1) { // ผู้ใช้มีหน่วย On/Off Peak จริงจากบิล ปรับรูปให้ตรง
      const on = s.wd.reduce((a, v, h) => a + (isOn(h) ? v : 0), 0) * DAYS.wd;
      const t = total();
      const a = (onShare * t) / on;
      const b = ((1 - onShare) * t) / (t - on);
      s = { wd: s.wd.map((v, h) => v * (isOn(h) ? a : b)), sat: s.sat.map((v) => v * b), sun: s.sun.map((v) => v * b) };
    }
    const t = total();
    for (const k in s) s[k] = s[k].map((v) => v / t);
    return s;
  }

  /* สัดส่วน On Peak และความต้องการไฟฟ้าสูงสุดต่อหน่วยไฟรายเดือน */
  function loadFacts(shapes) {
    const on = shapes.wd.reduce((a, v, h) => a + (isOn(h) ? v : 0), 0) * DAYS.wd;
    const peak = Math.max(...shapes.wd.filter((_, h) => isOn(h)));
    return { onShare: on, kwPerKwh: (peak / 30.4) * 1.15 }; // เผื่อยอดพีคจริงสูงกว่าค่าเฉลี่ยรายชั่วโมง 15%
  }

  /* ---------- 4. ค่าไฟ ---------- */
  function energyCost(cls, on, off, ft) {
    const c = RATES.classes[cls];
    const kwh = on + off;
    if (c.tiers) {
      let left = kwh, prev = 0, cost = 0;
      for (const [cap, price] of c.tiers) {
        const use = Math.min(left, cap - prev);
        cost += use * price; left -= use; prev = cap;
        if (left <= 1e-9) break;
      }
      return cost + kwh * ft;
    }
    return on * c.on + off * c.off + kwh * ft;
  }
  function bill(cls, kwh, facts, ft) {
    const c = RATES.classes[cls];
    const e = energyCost(cls, kwh * facts.onShare, kwh * (1 - facts.onShare), ft);
    return (e + c.svc + (c.dem || 0) * kwh * facts.kwPerKwh) * (1 + RATES.vat);
  }
  function kwhFromBill(cls, baht, facts, ft) {
    let lo = 0, hi = 1000;
    while (bill(cls, hi, facts, ft) < baht && hi < 1e9) hi *= 2;
    for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (bill(cls, m, facts, ft) < baht) lo = m; else hi = m; }
    return lo;
  }

  /* ---------- 5. พลังงาน 1 ปี ---------- */
  // sun = { month:[12] หน่วยต่อ kWp ต่อเดือน, shape:[12][24] สัดส่วนรายชั่วโมงรวมเป็น 1 }
  function energyYear(o) {
    const { sun, shapes, monthKwh, kwp, yieldF = 1, scF = 1, exportCapKw = 0 } = o;
    const months = [];
    for (let m = 0; m < 12; m++) {
      const d = MDAYS[m], load = monthKwh[m] / d;
      const gen = (sun.month[m] * kwp * yieldF) / d;
      let on = 0, off = 0, exp = 0;
      for (const k of ['wd', 'sat', 'sun']) for (let h = 0; h < 24; h++) {
        const g0 = gen * sun.shape[m][h];
        if (!g0) continue;
        const l = load * shapes[k][h];
        for (const [w, f] of CLOUD) {
          const g = Math.min(g0 * f, kwp), u = Math.min(g, l) * scF, q = w * DAYS[k] * d;
          if (k === 'wd' && isOn(h)) on += u * q; else off += u * q;
          exp += Math.min(g - u, exportCapKw) * q;
        }
      }
      months.push({ gen: gen * d, on, off, used: on + off, exp });
    }
    const tot = (k) => months.reduce((a, x) => a + x[k], 0);
    return { months, gen: tot('gen'), used: tot('used'), exp: tot('exp') };
  }

  /* ---------- 6. ราคาและการเงิน ---------- */
  function pricePerKwp(kwp, col) { // col: 1 ต่ำ 2 กลาง 3 สูง ; ประมาณค่าระหว่างจุดบนสเกล log
    const t = ASSUME.price;
    if (kwp <= t[0][0]) return t[0][col];
    for (let i = 1; i < t.length; i++) if (kwp <= t[i][0]) {
      const a = t[i - 1], b = t[i], x = Math.log(kwp / a[0]) / Math.log(b[0] / a[0]);
      return a[col] + (b[col] - a[col]) * x;
    }
    return t[t.length - 1][col];
  }
  const npv = (r, cf) => cf.reduce((a, v, i) => a + v / (1 + r) ** i, 0);
  function irr(cf) {
    if (!(cf[0] < 0) || cf.reduce((a, b) => a + b, 0) <= 0) return null;
    let lo = 0, hi = 10;
    for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (npv(m, cf) > 0) lo = m; else hi = m; }
    return lo;
  }
  function payback(cf) { // ปีที่เงินสะสมกลับมาเป็นบวกและไม่ติดลบอีก
    let c = 0, at = null;
    cf.forEach((v, i) => {
      const before = c; c += v;
      if (c >= 0 && at === null) at = i === 0 ? 0 : i - 1 + -before / v;
      if (c < 0) at = null;
    });
    return at;
  }

  /* ประเมิน 1 ขนาด 1 กรณี */
  function evalScenario(inp, kwp, sk) {
    const A = ASSUME.scen[sk], c = RATES.classes[inp.cls], home = inp.type === 'home';
    const vatF = inp.vatRecover ? 1 : 1 + RATES.vat;
    // Ft ประกาศทีละ 4 เดือน: ระวัง = ต่ำสุดของปี 2569, กลาง = กึ่งกลางระหว่างงวดนี้กับก่อนแยกกลุ่ม, ดี = เท่างวดนี้ตลอด
    const ft = A.ft === 'low' ? Math.min(RATES.ft.low2569, inp.ft) : A.ft === 'mid' ? (inp.ft + Math.min(RATES.ft.before2570, inp.ft)) / 2 : inp.ft;
    const e = energyYear({
      sun: inp.sun, shapes: inp.shapes, monthKwh: inp.monthKwh, kwp, yieldF: A.yield,
      scF: (home ? A.scHome : A.scBiz) * (inp.useF || 1), exportCapKw: inp.sell && home ? RATES.export.maxKw : 0,
    });
    // ประหยัด = ค่าไฟก่อนติด - ค่าไฟหลังติด (คิดตามขั้นบันไดจริง ไม่ใช้ราคาเฉลี่ย)
    let save = 0;
    const saveM = e.months.map((x, m) => {
      const k = inp.monthKwh[m], on = k * inp.facts.onShare, off = k - on;
      const s = (inp.saveF || 1) * (energyCost(inp.cls, on, off, ft) - energyCost(inp.cls, Math.max(0, on - x.on), Math.max(0, off - x.off), ft)) * vatF;
      save += s; return s;
    });
    const sellY = inp.sell && home ? e.exp * RATES.export.price : 0;
    const col = sk === 'cons' ? 3 : sk === 'base' ? 2 : 1;
    const system = inp.price > 0 ? inp.price : pricePerKwp(kwp, col) * kwp * (home ? 1 : vatF);
    const capex = system + (inp.extra || 0);
    const cf = [-capex], gross = [0], cost = [0];
    for (let y = 1; y <= ASSUME.years; y++) {
      const d = (1 - A.deg) ** (y - 1), g = (1 + A.esc) ** (y - 1);
      const s = save * d * g + (y <= RATES.export.years ? sellY * d : 0);
      const om = system * A.om + (y === A.invYr ? system * A.invPct : 0) + (y === A.invYr * 2 && y < 23 ? system * A.invPct : 0);
      let net = s - om;
      if (y === 1 && home && inp.taxRate && kwp <= 10) net += Math.min(200000, system) * inp.taxRate; // ลดหย่อนภาษีบุคคลธรรมดา
      if (!home && inp.cit) net -= 0.2 * (s - om - (y <= 5 ? capex / 5 : 0)); // ภาษีนิติบุคคล 20% ค่าเสื่อม 5 ปี
      gross.push(s); cost.push(om); cf.push(net);
    }
    let run = 0;
    const cum = cf.map((v) => (run += v));
    return {
      sk, kwp, system, capex, e, saveM, save1: save + sellY, sell1: sellY, cf, gross, cost, cum, ft,
      npv: npv(inp.disc, cf), irr: irr(cf), payback: payback(cf),
      selfUse: e.gen ? e.used / e.gen : 0, cover: e.used / inp.monthKwh.reduce((a, b) => a + b, 0),
    };
  }
  const evalSize = (inp, kwp) => ({ kwp, cons: evalScenario(inp, kwp, 'cons'), base: evalScenario(inp, kwp, 'base'), fav: evalScenario(inp, kwp, 'fav') });

  function sizeList(inp) {
    const max = inp.roof > 0 ? Math.floor(inp.roof / ASSUME.m2PerKwp) : Infinity;
    const l = ASSUME.sizes[inp.type === 'home' ? 'home' : 'biz'].filter((s) => s <= max);
    if (max >= 1 && max < 5000 && !l.includes(max) && (inp.type !== 'home' || max < 20)) l.push(max);
    return l;
  }
  /* ขนาดแนะนำ: ขนาดเล็กที่สุดที่ได้กำไรสุทธิ (NPV) กรณีระมัดระวังอย่างน้อย 90% ของขนาดที่ดีที่สุด
     เพื่อไม่ลงเงินเพิ่มมากแลกกำไรนิดเดียว ถ้าติดลบทุกขนาดให้ดูกรณีกลาง */
  function recommend(inp) {
    const all = sizeList({ ...inp }).map((k) => evalSize({ ...inp, price: 0 }, k));
    if (!all.length) return { all, best: null };
    const top = (k) => all.reduce((a, b) => (b[k].npv > a[k].npv ? b : a));
    const lean = (k) => { const m = top(k); return m[k].npv > 0 ? all.filter((x) => x.kwp <= m.kwp && x[k].npv >= 0.9 * m[k].npv).reduce((a, b) => (b.kwp < a.kwp ? b : a)) : m; };
    let best = lean('cons');
    if (best.cons.npv < 0) best = lean('base');
    return { all, best };
  }
  const verdict = (r) => (r.cons.npv >= 0 ? 'yes' : r.base.npv >= 0 ? 'maybe' : 'no');

  /* ราคาระบบสูงสุดที่ยังคุ้มแม้คิดแบบระมัดระวัง (NPV = 0) ใช้บอกผู้ใช้ว่า "ไม่ควรจ่ายเกิน" */
  function maxPrice(inp, kwp) {
    const f = (p) => evalScenario({ ...inp, price: p }, kwp, 'cons').npv;
    if (f(1) <= 0) return 0;
    let lo = 1, hi = kwp * 200000;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; }
    return lo;
  }
  /* เดาประเภทมิเตอร์ของกิจการจากค่าไฟ: ความต้องการไฟฟ้าสูงสุดไม่ถึง 30 kW = กิจการขนาดเล็ก (ประเภท 2.1) นอกนั้น = ขนาดกลาง/ใหญ่ 22-33 kV */
  function guessClass(type, amount, unit, facts) {
    if (type === 'home') return 'r';
    const kwh = unit === 'kwh' ? amount : kwhFromBill('s', amount, facts, RATES.ft.home);
    return kwh * facts.kwPerKwh < 30 ? 's' : 'mmv';
  }

  /* เทียบ 4 ทาง: อยู่แบบเดิม / สลับมิเตอร์ (ปกติ <-> TOU) / โซลาร์ / ทำทั้งคู่ ใช้กรณีกลาง
     คิดค่าไฟใหม่ทั้งบิลทุกกรณี เพราะติดโซลาร์แล้วสัดส่วนไฟช่วงแพงเปลี่ยน จึงบวกกันตรง ๆ ไม่ได้
     คืน null เมื่อเป็นกิจการขนาดกลาง/ใหญ่ ซึ่งใช้อัตรา TOU อยู่แล้ว */
  function compareTou(inp, kwp, meter) {
    const alt = { r: 'rtou', rtou: 'r', s: 'stou', stou: 's' }[inp.cls];
    if (!alt) return null;
    const vatF = inp.vatRecover ? 1 : 1 + RATES.vat, isTou = !RATES.classes[inp.cls].tiers, tou = isTou ? inp.cls : alt, flat = isTou ? alt : inp.cls;
    const now = evalScenario(inp, kwp, 'base'), sun = evalScenario({ ...inp, cls: alt }, kwp, 'base');
    const cost = (cls, on) => inp.monthKwh.reduce((a, k) => a + energyCost(cls, k * on, k * (1 - on), now.ft), 0) * vatF;
    const on = inp.facts.onShare, sw = cost(inp.cls, on) - cost(alt, on), ref = cost(flat, on);
    let lo = 0, hi = 1; // สัดส่วนไฟช่วงแพงที่ทำให้ TOU กับอัตราปกติจ่ายเท่ากัน
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (cost(tou, m) < ref) lo = m; else hi = m; }
    const cf = sun.cf.map((v, y) => (y ? v + sw * (1 + ASSUME.scen.base.esc) ** (y - 1) : v - meter));
    return { alt, isTou, on, even: lo, meter, sw, solar: now.save1, both: sw + sun.save1, swPay: sw > 0 ? meter / sw : null, solarPay: now.payback, bothPay: payback(cf), capex: now.capex };
  }

  /* ---------- 7. เทียบวิธีลงทุน (กรณีเดียวกัน ต่างที่ใครออกเงิน) ---------- */
  function finance(s, disc, o) {
    const Y = ASSUME.years;
    const pack = (cf) => { let r = 0; const cum = cf.map((v) => (r += v)); return { cf, cum, up: -Math.min(0, cf[0]), npv: npv(disc, cf), total: cum[Y], low: Math.min(...cum), y1: cf[1] }; };
    const pmt = o.rate > 0 ? (s.capex * o.rate) / (1 - (1 + o.rate) ** -o.term) : s.capex / o.term;
    const loan = s.cf.map((v, y) => (y === 0 ? 0 : v - (y <= o.term ? pmt : 0)));
    const ppa = s.cf.map((v, y) => (y === 0 ? 0 : y <= o.ppaTerm ? s.gross[y] * o.ppaDisc : v));
    return { cash: pack(s.cf), loan: { ...pack(loan), pmt }, ppa: pack(ppa) };
  }

  /* ---------- 8. ตรวจใบเสนอราคา ---------- */
  function checkQuote(inp, q) {
    const r = evalSize({ ...inp, price: q.price }, q.kwp);
    const perKwp = q.price / q.kwp, vatF = inp.type === 'home' || inp.vatRecover ? 1 : 1 + RATES.vat;
    const lo = pricePerKwp(q.kwp, 1) * vatF, hi = pricePerKwp(q.kwp, 3) * vatF;
    const y = q.claim ? q.claim / q.kwp : null, yb = r.base.e.gen / q.kwp, yf = r.fav.e.gen / q.kwp;
    const flags = [];
    if (perKwp > hi * 1.05) flags.push(['bad', 'ราคาสูงกว่าช่วงตลาด ขอให้แจกแจงรายการ']);
    else if (perKwp < lo * 0.85) flags.push(['bad', 'ราคาต่ำผิดปกติ ตรวจยี่ห้อ มอก./IEC และขอบเขตงาน']);
    if (y && y > yf * 1.03) flags.push(['bad', 'หน่วยผลิตที่อ้างสูงเกินค่าดีที่สุดของพื้นที่นี้ ขอผลจำลอง PVsyst']);
    else if (y && y < yb * 0.85) flags.push(['warn', 'หน่วยผลิตที่อ้างต่ำกว่าปกติ อาจมีเงาบังหรือทิศไม่ดี']);
    if (r.cons.selfUse < 0.5 && !inp.sell) flags.push(['warn', 'ระบบใหญ่เกินการใช้ไฟกลางวัน ไฟที่ผลิตเหลือทิ้งมาก']);
    if (!flags.length) flags.push(['ok', 'ราคาและหน่วยผลิตอยู่ในช่วงปกติ']);
    return { r, perKwp, lo, hi, y, yb, yf, flags, v: verdict(r) };
  }

  const api = { RATES, ASSUME, PROFILES: P, MDAYS, DAYS, dayShapes, loadFacts, energyCost, bill, kwhFromBill, energyYear, pricePerKwp, npv, irr, payback, evalScenario, evalSize, recommend, verdict, maxPrice, guessClass, compareTou, finance, checkQuote };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Solar = api;
})(typeof self !== 'undefined' ? self : this);
