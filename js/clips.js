/* Knihovna animací: pózy a výrazy obou postav */
(function (K) {
  'use strict';
  const T = window.THREE, G = K.G, PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min;
  const seg = (t, a, b) => G.clamp((t - a) / (b - a), 0, 1), ez = (k) => k * k * (3 - 2 * k), hop = (k) => 4 * k * (1 - k);
  const ZERO = { y: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, sx: 0, sy: 0, sz: 0, hx: 0, hy: 0, hz: 0, aLf: 0.08, aLo: 0.14, aLt: 0, aRf: 0.08, aRo: 0.14, aRt: 0, eL: 0.25, eR: 0.25, lLf: 0, lLo: 0.05, lRf: 0, lRo: 0.05, kL: 0, kR: 0, sq: 1, brow: 0, bang: 0, lid: 0.12, eye: 1, pup: 1, px: 0, py: 0, mo: 0, wide: 0, tong: 0 };
  const KEYS = Object.keys(ZERO), FACE = new Set(['brow', 'bang', 'lid', 'eye', 'pup', 'px', 'py', 'mo', 'wide', 'tong']);

  // ------------------------------------------------------------ ČASOVÁNÍ
  const es = (t, a, b) => ez(seg(t, a, b)); // plynulý přechod 0→1
  const win = (t, a, b, r) => es(t, a, a + (r || 0.2)) * (1 - es(t, b - (r || 0.2), b)); // okno s měkkými kraji
  const bump = (t, m, w) => { const k = 1 - min(1, abs(t - m) / w); return ez(k); }; // hrb se středem v m
  // klíčové snímky [čas, hodnota, nájezd]: a = zrychluje, d = dobrzdí, o = přejede a vrátí se, l = rovnoměrně
  const EASE = { a: (k) => k * k, d: (k) => 1 - (1 - k) * (1 - k), o: (k) => 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * (k - 1) * (k - 1), l: (k) => k };
  const kf = (t, a) => { if (t <= a[0][0]) return a[0][1]; for (let i = 1; i < a.length; i++) if (t < a[i][0]) { const p = a[i - 1], q = a[i]; return p[1] + (q[1] - p[1]) * (EASE[q[2]] || ez)((t - p[0]) / (q[0] - p[0])); } return a[a.length - 1][1]; };
  // pružina po nárazu: rozkmitá se od nuly a utlumí
  const spr = (t, t0, a, w, z) => (t <= t0 ? 0 : a * Math.exp(-(z || 7) * (t - t0)) * sin((w || 18) * (t - t0)));
  const wob = (t, f, s) => (sin(t * f + (s || 0)) + 0.6 * sin(t * f * 1.618 + (s || 0) * 2.3 + 1) - 0.6 * sin((s || 0) * 2.3 + 1) * Math.exp(-t * 2)) / 1.6; // nepravidelné vlnění
  const rnd = (i, s) => { const v = sin(i * 127.1 + s * 311.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
  // pohled těkající z místa na místo: přejede a podrží (první cíl je vždy výrazný)
  const glance = (t, per, s, mv) => { if (t < 0) return 0; const i = Math.floor(t / per), v = (n) => (n < 0 ? 0 : (n % 2 ? -1 : 1) * (0.55 + 0.45 * abs(rnd(n, s)))); return v(i - 1) + (v(i) - v(i - 1)) * es(t - i * per, 0, mv || 0.32); };
  const count = (t) => Math.floor(t) + ez(min(1, (t - Math.floor(t)) * 1.9)); // krok po kroku, hladce
  // uzavřená křivka přes fázi u (0..1): klíče [u, hodnota]
  const cyc = (u, a) => {
    const n = a.length; let i = n - 1; for (let j = 0; j < n; j++) if (u < a[j][0]) { i = j - 1; break; }
    const at = (j) => { const w = Math.floor(j / n), q = a[j - w * n]; return [q[0] + w, q[1]]; }; if (i < 0 && u < a[0][0]) { i = n - 1; u += 1; }
    const A = at(i - 1), B = at(i), D = at(i + 1), E = at(i + 2), h = D[0] - B[0], s = (u - B[0]) / h, m0 = (D[1] - A[1]) / (D[0] - A[0]) * h, m1 = (E[1] - B[1]) / (E[0] - B[0]) * h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * B[1] + (s3 - 2 * s2 + s) * m0 + (3 * s2 - 2 * s3) * D[1] + (s3 - s2) * m1;
  };
  const frac = (x) => x - Math.floor(x);

  // ------------------------------------------------------------ TĚLO: míry kostry, dosah rukou, nohy na zemi
  const DIM = {
    maz: { ax: 0.275, ay: 0.55, ul: 0.34, fe: 0.42, ny: 0.68, hs: 1.33, lx: 0.18, bt: 0.24 },
    pl: { ax: 0.215, ay: 0.462, ul: 0.285, fe: 0.36, ny: 0.612, hs: 0.83, lx: 0.098, bt: 0.17 }
  };
  const dim = (c) => (c && c.maz === false ? DIM.pl : DIM.maz), TH = 0.41, SH = 0.345, FT = 0.13; // stehno, holeň po kotník, kotník nad podrážkou
  const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), v4 = new T.Vector3(), q1 = new T.Quaternion(), eu = new T.Euler();
  const rot = (x, y, z, o) => q1.setFromEuler(eu.set(x, y, z, o));
  // převod bodu do soustavy hrudníku: s = hrudník, h = hlava, b = pánev, r = podlaha pod postavou
  const toSpine = (p, D, v, fr) => {
    if (fr === 'h') { v.multiplyScalar(D.hs).applyQuaternion(rot(p.hx, p.hy, p.hz, 'YXZ')); v.y += D.ny; v.z += 0.01; return v; }
    if (fr === 'r') { v.y -= 0.93 + p.y; v.applyQuaternion(rot(p.rx, p.ry, p.rz, 'YXZ').conjugate()); fr = 'b'; }
    if (fr === 'b') { v.y -= 0.06; v.applyQuaternion(rot(p.sx, p.sy, p.sz, 'XYZ').conjugate()); }
    return v;
  };
  let dep = 0; const wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));
  // ruka S ('L'/'R') sáhne dlaní na bod (x, y, z); pole = kam míří loket (x ven od těla)
  const reach = (p, c, S, x, y, z, fr, pole) => {
    const D = dim(c), d = S === 'L' ? 1 : -1, n = toSpine(p, D, v1.set(x, y, z), fr || 's'); n.x -= D.ax * d; n.y -= D.ay;
    const M = (D.ul + D.fe) * 0.995, m = M * 0.88; let L = max(n.length(), 0.24); if (L > m) L = m + (M - m) * (1 - Math.exp((m - L) / (M - m))); n.normalize(); // měkký doraz, loket necvakne
    const e = pole || [0.55, -1, -0.35], q = v2.set(e[0] * d, e[1], e[2]); q.addScaledVector(n, -q.dot(n)).normalize();
    const ca = (D.ul * D.ul + L * L - D.fe * D.fe) / (2 * D.ul * L), u = v3.copy(n).multiplyScalar(ca).addScaledVector(q, Math.sqrt(max(0, 1 - ca * ca)));
    const ce = G.clamp((L * L - D.ul * D.ul - D.fe * D.fe) / (2 * D.ul * D.fe), -1, 1), Z = v4.copy(q).addScaledVector(u, -q.dot(u)).normalize().negate();
    // matice ramene má osy X = Y×Z, Y = −u, Z = směr ohybu lokte
    const Yx = -u.x, Yy = -u.y, Yz = -u.z, Xx = Yy * Z.z - Yz * Z.y; let b = Math.asin(G.clamp(Z.x, -1, 1)), a = Math.atan2(-Z.y, Z.z), g = Math.atan2(-Yx, Xx);
    // totéž natočení mají dvě trojice úhlů: vybere tu méně zkroucenou a pak se jí v rámci klipu drží
    let f = wrap(-a), t = b, o = g, f2 = wrap(PI - a); const t2 = PI * Math.sign(b || 1) - b, o2 = wrap(g + PI), id = S + dep + (fr || 's') + (pole || ''), mem = c && c.arm && (c.arm[id] || c.arm[S]), pen = (F, O, W) => abs(W) + abs(O) * 0.7 + (F < -1.3 ? 2 : 0) + abs(F) * 0.2 + (mem ? 3 * (abs(F - mem[0]) + abs(O - mem[1]) + abs(W - mem[2])) : 0);
    if (f < -1.9) f += 2 * PI; if (f2 < -1.9) f2 += 2 * PI; if (pen(f2, o2, t2) < pen(f, o, t)) { f = f2; t = t2; o = o2; } if (c && c.arm) c.arm[S] = c.arm[id] = [f, o, t];
    p['a' + S + 'f'] = f; p['a' + S + 't'] = d * t; p['a' + S + 'o'] = d * o - 0.16 * max(0, 1 - abs(f) * 0.6); p['e' + S] = Math.acos(ce);
  };
  const both = (p, c, x, y, z, fr, pole) => { reach(p, c, 'L', x, y, z, fr, pole); reach(p, c, 'R', -x, y, z, fr, pole); };
  // kotník S na bod (z dopředu, y od kyčle) v soustavě pánve
  const leg = (p, S, z, y) => { const b = SH, L = G.clamp(Math.hypot(z, y), 0.2, TH + b - 0.002), k = Math.acos(G.clamp((L * L - TH * TH - b * b) / (2 * TH * b), -1, 1)); p['k' + S] = k; p['l' + S + 'f'] = Math.atan2(z, -y) + Math.atan2(b * sin(k), TH + b * cos(k)); };
  // poloha bodu holeně v soustavě pánve
  const shin = (p, c, S, y, z, out) => { const d = S === 'L' ? 1 : -1, k = p['k' + S], f = p['l' + S + 'f'], o = p['l' + S + 'o'] * d, y1 = y * cos(k) - z * sin(k) - TH, z1 = y * sin(k) + z * cos(k), y2 = y1 * cos(o); return out.set(-y1 * sin(o) + dim(c).lx * d, y2 * cos(f) + z1 * sin(f) - 0.06, -y2 * sin(f) + z1 * cos(f)); };
  // výška pánve, při které leží nejnižší chodidlo (nebo koleno či zadek) přesně na zemi
  const ground = (p, c) => {
    const D = dim(c), s = sin(p.rz), k = cos(p.rz), sx = sin(p.rx), cx = cos(p.rx), h = (v) => (v.x * s + v.y * k) * cx - v.z * sx; let m = -0.01 * k * cx - D.bt;
    for (const S of ['L', 'R']) m = min(m, h(shin(p, c, S, -SH, 0, v1)) - FT, h(shin(p, c, S, 0, 0, v1)) - FT);
    p.y = -0.93 - m;
  };
  // přimíchá jinou pózu (fn dostane kopii) podle váhy k
  const pool = [];
  const blend = (p, k, fn) => { if (k <= 0) return; const q = pool[dep] || (pool[dep] = {}); Object.assign(q, p); q.yaw = p.yaw; q.snap = p.snap; dep++; fn(q); dep--; for (const n of KEYS) p[n] += (q[n] - p[n]) * k; if (q.yaw !== undefined) p.yaw = p.yaw === undefined ? q.yaw : p.yaw + (q.yaw - p.yaw) * k; p.snap += (q.snap - p.snap) * k; };
  const soft = (p, t, s, a, d) => { p.snap = (a || 10) + (s - (a || 10)) * es(t, 0, d || 0.25); }; // měkký nástup do klipu

  // ------------------------------------------------------------ OBLIČEJE
  const F = {
    angry: (p) => { p.bang = 0.55; p.brow = -0.5; p.lid = 0.1; p.mo = 0.45; p.wide = 0.5; p.pup = 0.75; },
    shock: (p) => { p.brow = 1; p.eye = 1.45; p.pup = 0.45; p.lid = -0.2; p.mo = 1; p.wide = -0.3; },
    sad: (p) => { p.bang = -0.5; p.brow = 0.25; p.lid = 0.35; p.mo = 0.35; p.wide = -0.2; p.py = -0.5; },
    happy: (p) => { p.brow = 0.5; p.lid = 0.22; p.mo = 0.4; p.wide = 0.8; },
    sus: (p) => { p.bang = 0.3; p.brow = -0.2; p.lid = 0.5; p.mo = 0.05; },
    dizzy: (p, t) => { p.px = cos(t * 6) * 0.9; p.py = sin(t * 6) * 0.9; p.lid = 0.3; p.mo = 0.3; p.tong = 1; p.brow = 0.4; }
  };
  const base = (p, c) => { Object.assign(p, ZERO); if (!c || c.maz !== false) { p.bang = -0.3; p.lid = 0.18; p.brow = 0.1; } else { p.bang = 0.1; p.lid = 0.34; } };
  // ------------------------------------------------------------ STAVEBNÍ KAMENY PÓZ
  const sit = (p, y) => { p.y = -0.4 + (y || 0); p.lLf = p.lRf = 1.45; p.kL = p.kR = 1.4; };
  const arms = (p, f, o, e) => { p.aLf = p.aRf = f; p.aLo = p.aRo = o; p.eL = p.eR = e; };
  const bend = (p, a, b) => { p.lLf = p.kL = a; p.lRf = p.kR = b === undefined ? a : b; }; // pokrčená kolena, chodidla naplocho
  const lean = (p, s) => { p.rz += 0.045 * s; p.lLo -= 0.045 * s; p.lRo += 0.045 * s; p.sz -= 0.085 * s; p.hz += 0.03 * s; bend(p, p.lLf + 0.3 * max(0, -s), p.lRf + 0.3 * max(0, s)); }; // přenesení váhy (+ vlevo)
  const breathe = (p, t, a) => { const b = sin(t * 1.9) * (a || 1); p.sx += b * 0.018; p.aLo += b * 0.018; p.aRo += b * 0.015; p.hx -= b * 0.012; };
  const kneel = (p, a, o) => { p.lLf = a; p.kL = a + 1.62; p.lRf = a * 0.85; p.kR = a * 0.85 + 1.62; p.lLo = p.lRo = o === undefined ? 0.12 : o; };
  const lieY = (th, back) => 0.945 * (cos(th) - 1) + (back ? 0.29 : 0.32) * sin(th); // výška pánve při pádu přes chodidla
  const flips = 8 * PI; // natočení nad 7 rad jde do motion.js rovnou, bez hledání nejkratší cesty

  // Hrubý krok nohou; přesné došlapy, odval chodidla a výšku pánve dopočítá motion.js. a = 0: levá pata dopadá.
  const step = (p, a, A, K, o) => { const u = cos(a), l = max(0, -sin(a)), r = max(0, sin(a)); p.lLf = o + A * u + K * 0.4 * l; p.lRf = o - A * u + K * 0.4 * r; p.kL = o * 1.6 + 0.1 + K * l; p.kR = o * 1.6 + 0.1 + K * r; };

  // ------------------------------------------------------------ ANIMACE  (p = póza, t = čas od začátku klipu, c = kontext: maz, ph = fáze kroku)
  // Fáze kroku podle motion.js: levá pata dopadá v ph = π/2, pravá v 3π/2.
  const C = K.CLIPS = {
    idle(p, t, c) {
      const g = glance(t, 2.3, 1), g1 = glance(t - 0.12, 2.3, 1), w = wob(t, 0.55, 0), m = c.maz;
      p.sx = m ? 0.09 : 0.03; p.hx = m ? -0.03 : 0; lean(p, w * 0.9); breathe(p, t, 1);
      p.px = glance(t + 0.1, 2.3, 1) * 0.55; p.hy = g * (m ? 0.3 : 0.38); p.hx += abs(g) * 0.05; p.sy = g1 * 0.09; p.hz += g * 0.05;
      p.aLf += 0.05 * wob(t, 0.8, 2) + (m ? 0.1 : 0); p.aRf += 0.05 * wob(t, 0.7, 4) + (m ? 0.06 : 0); p.eL = 0.32 + 0.05 * wob(t, 0.9, 1); p.eR = 0.38 + 0.05 * wob(t, 0.75, 3);
      if (!m) { const k = bump(frac(t / 5.3) * 5.3, 3.4, 0.35) + bump(frac(t / 5.3) * 5.3, 3.95, 0.35); bend(p, p.lLf + k * 0.28, p.lRf + k * 0.28); p.aLo += k * 0.12; p.aRo += k * 0.12; } // nedočkavě se zhoupne
      ground(p, c);
    },
    walk(p, t, c) {
      const a = c.ph - PI / 2, m = c.maz, C1 = cos(a), S1 = sin(a), b2 = cos(2 * a - 0.5);
      p.ry = -0.13 * C1; p.rz = 0.05 * S1; p.lLo = 0.05 - p.rz; p.lRo = 0.05 + p.rz;
      step(p, a, 0.55, 0.75, 0.06);
      const g = m ? glance(t, 1.9, 3, 0.4) : glance(t, 2.6, 5, 0.4) * 0.5;
      if (m) { // těžký, shrbený, podezřívavý
        p.sx = 0.2 + 0.035 * b2; p.sy = 0.3 * cos(a - 0.15); p.sz = -0.15 * sin(a - 0.1); p.hx = -0.13 - 0.05 * cos(2 * a - 1.2); p.hy = -0.17 * cos(a - 0.15) + g * 0.22; p.hz = 0.09 * sin(a - 0.35); p.px = g * 0.5;
        p.aLf = 0.22 - 0.5 * cos(a - 0.4); p.aRf = 0.22 + 0.5 * cos(a - 0.4); p.eL = 0.42 - 0.2 * cos(a - 0.9); p.eR = 0.42 + 0.2 * cos(a - 0.9); p.aLo = 0.2 - 0.05 * S1; p.aRo = 0.2 + 0.05 * S1;
      } else { // lehký a pružný
        p.sx = 0.07 + 0.025 * b2; p.sy = 0.3 * cos(a - 0.1); p.sz = -0.09 * S1; p.hx = -0.02 - 0.035 * cos(2 * a - 1.1); p.hy = -0.17 * cos(a - 0.1) + g * 0.2; p.hz = 0.05 * sin(a - 0.3);
        p.aLf = 0.08 - 0.72 * cos(a - 0.3); p.aRf = 0.08 + 0.72 * cos(a - 0.3); p.eL = 0.62 - 0.3 * cos(a - 0.7); p.eR = 0.62 + 0.3 * cos(a - 0.7);
      }
      p.snap = 28;
    },
    stompwalk(p, t, c) {
      const a = c.ph - PI / 2, C1 = cos(a), S1 = sin(a), hit = Math.pow(0.5 + 0.5 * cos(2 * a - 0.55), 3);
      p.ry = -0.15 * C1; p.rz = 0.07 * S1; p.lLo = 0.09 - p.rz; p.lRo = 0.09 + p.rz; p.sq = 1.012 - 0.04 * hit;
      step(p, a, 0.55, 1.25, 0.08);
      p.sx = 0.27 + 0.07 * hit; p.sy = 0.32 * cos(a - 0.1); p.sz = -0.19 * sin(a - 0.1); p.hx = -0.2 + 0.1 * Math.pow(0.5 + 0.5 * cos(2 * a - 1.2), 2); p.hy = -0.18 * cos(a - 0.1); p.hz = 0.1 * sin(a - 0.3);
      p.aLf = 0.35 - 0.62 * cos(a - 0.25); p.aRf = 0.35 + 0.62 * cos(a - 0.25); p.aLo = p.aRo = 0.36; p.eL = 1.65 - 0.3 * cos(a - 0.6); p.eR = 1.65 + 0.3 * cos(a - 0.6); F.angry(p); p.mo = 0.35 + 0.25 * hit; p.snap = 30;
    },
    run(p, t, c) {
      const a = c.ph - PI / 2, m = c.maz, C1 = cos(a), S1 = sin(a), air = 0.5 - 0.5 * cos(2 * a - 0.15 * PI);
      p.ry = -0.2 * C1; p.rz = 0.05 * S1; p.lLo = 0.05 - p.rz; p.lRo = 0.05 + p.rz;
      step(p, a, 0.7, 1.4, 0.15);
      const u = frac(a / PI), fl = hop(seg(u, 0.72, 1)); p.sq = 1 + 0.03 * fl - 0.03 * bump(u, 0.36, 0.3);
      p.sx = (m ? 0.3 : 0.26) + 0.06 * cos(2 * a - 0.8); p.sy = 0.36 * cos(a - 0.1); p.sz = -0.1 * sin(a - 0.1); p.hx = -0.2 - 0.05 * cos(2 * a - 1.4); p.hy = -0.17 * cos(a - 0.1); p.hz = 0.06 * sin(a - 0.4);
      p.aLf = 0.25 - 1.0 * cos(a - 0.2); p.aRf = 0.25 + 1.0 * cos(a - 0.2); p.aLo = p.aRo = m ? 0.24 : 0.16; p.eL = 1.55 - 0.35 * cos(a - 0.6); p.eR = 1.55 + 0.35 * cos(a - 0.6); p.brow = 0.3; p.mo = 0.15 + 0.15 * air; p.snap = 34;
    },
    chase(p, t, c) {
      C.run(p, t, c); const a = c.ph - PI / 2, w = es(t, 0, 0.3); // pravou mává pálkou, levou po něm hmatá
      p.sx += 0.05; p.aRf = 2.2 + 0.4 * cos(a - 0.2) + 0.2 * wob(t, 3, 1); p.aRo = 0.4; p.eR = 1.0 + 0.35 * cos(a - 0.7); p.aLf = 1.35 - 0.4 * cos(a - 0.2); p.aLo = 0.1; p.eL = 0.6 - 0.35 * cos(a - 0.5) + 0.25 * sin(t * 6); p.hz += 0.08 * wob(t, 2.6, 3);
      blend(p, w, F.angry); p.mo = 0.55 + 0.35 * abs(sin(t * 5.3)); p.eye = 1.22;
    },
    sneak(p, t, c) {
      const a = c.ph - PI / 2, C1 = cos(a), S1 = sin(a), g = glance(t, 1.15, 7, 0.28); // tiché kroky po špičkách, hlava stále hlídá
      p.ry = -0.12 * C1; p.rz = 0.05 * S1; p.lLo = 0.06 - p.rz; p.lRo = 0.06 + p.rz;
      step(p, a, 0.45, 0.85, 0.45);
      p.sx = 0.46 + 0.05 * cos(2 * a - 0.6); p.sy = 0.16 * cos(a - 0.2) + g * 0.08; p.sz = -0.12 * S1; p.hx = -0.38 - 0.05 * cos(2 * a - 1.2); p.hy = -0.05 * C1 + g * 0.45; p.px = glance(t + 0.1, 1.15, 7, 0.28) * 0.7; p.hz = 0.06 * sin(a - 0.4);
      arms(p, 1.05, 0.22, 1.65); p.aLf -= 0.26 * cos(a - 0.3); p.aRf += 0.26 * cos(a - 0.3); p.eL += 0.16 * sin(a); p.eR -= 0.16 * sin(a); p.lid = 0.05; if (c.maz) F.sus(p); p.snap = 24;
    },
    sneakidle(p, t, c) {
      const g = glance(t, 1.5, 9, 0.28), w = wob(t, 0.8, 0); bend(p, 0.92, 0.84); p.sx = 0.42; p.hx = -0.3; lean(p, w * 0.8); breathe(p, t, 1.3); arms(p, 1.05, 0.2, 1.7); p.aLf += w * 0.08; p.aRf -= wob(t, 0.9, 2) * 0.1; p.eL += 0.1 * wob(t, 1.3, 1); p.eR += 0.1 * wob(t, 1.1, 3);
      p.hy = g * 0.6; p.sy = glance(t - 0.13, 1.5, 9, 0.28) * 0.16; p.px = glance(t + 0.1, 1.5, 9, 0.28) * 0.7; p.lid = 0.02; ground(p, c);
    },
    ladder(p, t, c) { // ruka a protější noha: hmát, přitáhnout, vystřídat
      const a = t * 8, u = frac(a / (2 * PI)), R = [[0, 1.75], [0.18, 2.45], [0.34, 2.62], [0.5, 2.5], [0.75, 2.15]], E = [[0, 1.3], [0.2, 0.75], [0.36, 0.45], [0.55, 0.65], [0.8, 1.1]], L = [[0, 0.75], [0.2, 1.4], [0.36, 1.32], [0.6, 0.85], [0.85, 0.45]], N = [[0, 0.85], [0.18, 1.7], [0.36, 1.55], [0.6, 0.95], [0.85, 0.5]], v = frac(u + 0.5);
      p.aLf = cyc(u, R); p.eL = cyc(u, E); p.aRf = cyc(v, R); p.eR = cyc(v, E); p.aLo = p.aRo = 0.1; p.lRf = cyc(u, L); p.kR = cyc(u, N); p.lLf = cyc(v, L); p.kL = cyc(v, N); p.lLo = p.lRo = 0.12;
      p.rz = 0.05 * sin(a - 0.4); p.sz = -0.12 * sin(a - 0.4); p.sy = 0.12 * sin(a); p.hx = -0.25; p.hy = 0.3 * glance(t, 1.1, 2); p.y = 0.02 + 0.025 * cos(2 * a); p.snap = 24;
    },
    vault(p, t, c) { // opře se rukama, přehoupne kolena a hledá zem
      const k = es(t, 0, 0.3), s = es(t, 0.3, 0.7), d = es(t, 0.75, 1.1); p.rx = 0.18 * k - 0.12 * s; p.sx = 0.45 * k + 0.1 * s - 0.25 * d; p.sz = 0.16 * k - 0.16 * d; p.hx = -0.3 * k; p.aLf = 1.5 * k - 0.4 * d; p.aLo = 0.2; p.eL = 0.25 + 0.3 * s; p.aRf = 1.65 * k - 1.1 * s; p.aRo = 0.2 + 0.75 * s; p.eR = 0.5;
      p.lLf = 1.5 * k - 0.95 * d; p.kL = 1.65 * k - 0.95 * d; p.lRf = -0.35 * k + 1.75 * s - 0.85 * d; p.kR = 1.0 * k + 0.7 * s - 1.1 * d; p.lRo = 0.05 + 0.35 * win(t, 0.25, 0.9); p.brow = 0.4; p.mo = 0.15; p.snap = 20;
    },

    // ================================================================ PRÁCE A ZÁBAVA
    tinker(p, t, c) { // levá drží, pravá šroubuje; občas zkontroluje, co to dělá
      const T1 = frac(t / 2.9) * 2.9, w = 1 - win(T1, 1.75, 2.9, 0.3), a = t * 9.5, m = c.maz, g = glance(t, 2.9, 4); lean(p, 0.5 * wob(t, 0.7, 1)); bend(p, p.lLf + 0.12, p.lRf + 0.1); p.sx = 0.26 + 0.05 * w - 0.14 * (1 - w); p.sz += 0.03 * sin(a * 0.5) * w; p.hx = 0.22 * w; p.hz += 0.26 * (1 - w) * (m ? 1 : 0.6); p.hy = m ? -0.12 : -0.85 * (1 - w) * (g > 0 ? 1 : 0.25);
      const H = m ? 1 : 0.8; reach(p, c, 'L', 0.13 * H, 0.27 * H + 0.05 * (1 - w), 0.56 * H, 's', [1, -0.6, -0.3]); reach(p, c, 'R', (-0.1 + 0.05 * cos(a) * w) * H - 0.05 * (1 - w), (0.31 + 0.055 * sin(a) * w) * H + 0.14 * (1 - w), (0.6 + 0.02 * sin(a * 0.5)) * H, 's', [1.1, -0.5, -0.3]);
      F.sus(p); p.tong = 0.7 * w; p.brow += 0.6 * (1 - w); p.snap = 22; ground(p, c);
    },
    rummage(p, t, c) { // hrabe střídavě oběma rukama a hází věci za sebe
      const a = t * 9, k = es(t, 0, 0.18), u = sin(a), v = sin(a + PI + 0.3); bend(p, 0.55 * k, 0.42 * k); p.sx = 0.85 * k + 0.04 * cos(2 * a); p.sz = 0.1 * u; p.sy = 0.24 * u; p.hx = -0.1; p.hy = -0.16 * u; p.hz = 0.08 * v;
      reach(p, c, 'L', 0.16, 0.2 + 0.13 * v, 0.44 + 0.1 * cos(a), 's', [1, -0.2, -0.6]); reach(p, c, 'R', -0.16, 0.2 + 0.13 * u, 0.44 - 0.1 * cos(a), 's', [1, -0.2, -0.6]); p.tong = 0.6; p.brow = 0.3; p.snap = 26; ground(p, c);
    },
    type(p, t, c) { // datluje dvěma prsty v dávkách, pak vítězně praští do Enteru
      const T1 = frac(t / 3.4) * 3.4, on = 1 - win(T1, 2.1, 3.4, 0.25), g = glance(t, 1.3, 3), up = es(T1, 2.15, 2.5) * (1 - seg(T1, 2.56, 2.66)), hit = spr(T1, 2.66, 0.1, 22, 7), a = t * 11, tap = (q) => Math.pow(max(0, sin(q)), 2);
      lean(p, 0.5 * wob(t, 0.6, 2)); p.sx = 0.3 + 0.06 * g - 0.1 * up + 0.12 * es(T1, 2.56, 2.66) * (1 - es(T1, 2.8, 3.3)); p.hx = 0.02 + 0.04 * tap(a * 0.5) - 0.1 * up + hit; p.hy = g * 0.24; p.hz += 0.05 * g; p.sy = 0.05 * g + 0.12 * up;
      reach(p, c, 'L', 0.17 + 0.05 * g, 1.0 + 0.07 * tap(a) * on, 0.86, 'r', [1, -0.7, -0.4]); reach(p, c, 'R', -0.17 + 0.06 * g, 1.0 + 0.07 * tap(a * 0.87 + 1.7) * on + 0.42 * up, 0.86 - 0.14 * up, 'r', [1, -0.7, -0.4]); p.sz += 0.03 * (tap(a) - tap(a * 0.87 + 1.7)) * on;
      F.sus(p); p.snap = 28; ground(p, c);
    },
    inspect(p, t, c) { // očima i prstem projíždí jeden telefon po druhém, druhou si mne bradu
      const g = glance(t, 1.25, 2, 0.4), h = glance(t + 0.5, 1.7, 5, 0.4), n = bump(frac(t / 1.25) * 1.25, 0.72, 0.16); lean(p, -g * 0.8); p.sx = 0.24 + 0.05 * wob(t, 0.9, 1) + 0.04 * n; p.sy = -0.1 + g * 0.16; p.hy = g * 0.3 - 0.05; p.hx = -0.08 - 0.12 * h; p.hz += 0.14 * h;
      reach(p, c, 'R', -0.22 + 0.24 * g, 1.75 + 0.2 * h, 0.86 + 0.08 * n, 'r', [1, -0.6, -0.2]); reach(p, c, 'L', 0.07, -0.1 + 0.02 * sin(t * 4), 0.4, 'h', [0.8, -1, 0]); F.sus(p); p.px = g * 0.5; ground(p, c);
    },
    tune(p, t, c) { // pravou natáčí anténu, levou knoflík, uchem hledá signál
      const s = wob(t, 1.5, 0), n = glance(t, 1.2, 6, 0.5); lean(p, s * 0.7); p.sx = 0.12 + 0.05 * n; p.sz -= 0.05 * s; p.hz += s * 0.24; p.hx = -0.18; p.hy = 0.12 * n;
      reach(p, c, 'R', -0.3 + 0.14 * s, 2.12 + 0.05 * sin(t * 2.6), 0.72, 'r', [1, -0.8, 0]); reach(p, c, 'L', 0.2 + 0.03 * cos(n * 3), 1.62 + 0.05 * n, 0.82, 'r', [1, -0.6, 0]); p.tong = 0.8; p.lid = 0.45; p.brow = 0.25 + 0.3 * n; p.mo = 0.1; ground(p, c);
    },
    checkphone(p, t, c) { // telefon před obličejem, palcem posouvá stránku
      const u = frac(t / 0.95), sw = cyc(u, [[0, -0.05], [0.22, 0.07], [0.42, 0.08], [0.7, -0.02], [0.85, -0.06]]), g = glance(t, 2.4, 3); lean(p, 0.8 * wob(t, 0.6, 1)); breathe(p, t); p.sx += 0.1; p.hx = 0.34 + 0.03 * sin(t * 1.4); p.hy = -0.08 + 0.05 * g; p.hz += 0.09 * g;
      reach(p, c, 'R', -0.12, 0.47, 0.56, 's', [1, -1, 0]); reach(p, c, 'L', 0.04 + sw * 0.5, 0.52 + sw, 0.62, 's', [1, -0.8, 0]); p.py = -0.5; p.lid = 0.25; p.mo = 0.1; p.brow = 0.25 * g; ground(p, c);
    },
    drink(p, t, c) { // zakloní se, polyká, spokojeně si otře pusu a říhne
      const k = kf(t, [[0, 0], [0.25, -0.08], [0.85, 1, 'o'], [2.7, 1], [3.2, 0]]), gl = win(t, 0.95, 2.7) * sin(t * 13), w = win(t, 3.35, 4.3, 0.22), b = bump(t, 4.85, 0.25), k1 = max(0, k); lean(p, 0.5 * wob(t, 0.7, 0)); p.sx = 0.06 - k * 0.24 + b * 0.12; p.hx = 0.02 - k * 0.46 + gl * 0.03 - b * 0.18; p.hy = -0.25 * w; p.sq = 1 + b * 0.03;
      reach(p, c, 'R', -0.14 + 0.11 * k1, 0.42 - 0.38 * (1 - k1), 0.42, 's', [1, -1, 0]); blend(p, k1, (q) => reach(q, c, 'R', -0.02, 0.05, 0.42, 'h', [1, -0.35, 0]));
      blend(p, w, (q) => reach(q, c, 'L', -0.05 + 0.16 * sin((t - 3.35) * 6.6), 0.06, 0.36, 'h', [1, -0.1, 0.2])); p.lid = 0.12 + k1 * 0.7; p.mo = k1 * 0.45 + b; blend(p, es(t, 3.3, 3.8) * (1 - b), F.happy); ground(p, c);
    },
    sit(p, t, c) { // rozvalený, přemýšlí: hladí si vousy a podupává
      const g = glance(t, 2.6, 2, 0.5), w = win(frac((t + 0.6) / 6) * 6, 1.2, 4.6, 0.5), j = win(frac(t / 4.2) * 4.2, 0.4, 2.8, 0.4); sit(p); breathe(p, t, 1.4); p.sx -= 0.15; p.hx = 0.08 - 0.05 * g; p.hy = 0.2 * g; p.hz = 0.08 * g; p.sz = 0.03 * g; p.lLo = 0.16; p.lRo = 0.12; p.kR = 1.4 + sin(t * 9) * 0.05 * j; p.lRf = 1.45 + sin(t * 9) * 0.03 * j;
      both(p, c, 0.25, 0.86, 0.4, 'r', [1, -0.3, -0.4]); blend(p, w, (q) => reach(q, c, 'R', -0.03, -0.12 - 0.09 * (0.5 + 0.5 * sin(t * 3)), 0.4, 'h', [0.8, -1, 0.1])); p.px = g * 0.4; p.py = 0.25; p.lid = 0.42;
    },
    rock(p, t, c) { // houpe se, hlava se opožďuje, oči se klíží
      const a = t * 2.3; sit(p); p.rx = sin(a) * 0.12; p.sx = -0.13 - 0.03 * sin(a - 0.5); p.hx = 0.1 - sin(a - 0.8) * 0.1 + 0.08 * es(t, 3, 6); p.hz = 0.06 * wob(t, 0.7, 1); p.lLf = 1.45 + sin(a) * 0.1; p.lRf = 1.42 + sin(a) * 0.1; p.kL = 1.4 - sin(a) * 0.03; p.kR = 1.34 - sin(a) * 0.03; p.lLo = p.lRo = 0.13; both(p, c, 0.36, 0.32, 0.38, 'b', [1, -0.3, -0.4]); F.happy(p); p.lid = 0.6 + 0.15 * sin(a * 0.5); p.mo = 0.05;
    },
    watch(p, t, c) { // založené ruce, kývá se a občas se uchechtne
      const T1 = frac(t / 3.6) * 3.6, l = win(T1, 1.5, 2.9, 0.25), h = sin(t * 13) * l, g = glance(t, 1.9, 6, 0.4); lean(p, 0.9 * wob(t, 0.7, 1)); breathe(p, t); p.sx += 0.1 - 0.1 * l + h * 0.02; p.hx = 0.05 - 0.2 * l + h * 0.03; p.hy = 0.12 * g; p.hz += 0.12 * g * (1 - l); p.sq = 1 + h * 0.008;
      reach(p, c, 'L', -0.17, 0.2, 0.42, 's', [1, -0.7, 0]); reach(p, c, 'R', 0.17, 0.27, 0.46, 's', [1, -0.7, 0.1]); p.lid = 0.25 + 0.3 * l; p.mo = 0.12 + 0.35 * l; p.wide = 0.6 * l; p.brow = 0.5 * l; ground(p, c);
    },
    sleep(p, t) { const b = sin(t * 1.7), s = bump(frac(t / 4.7) * 4.7, 3.5, 0.5); p.rx = -PI / 2; p.y = -0.1; p.lid = 1; p.mo = 0.28 + b * 0.24; p.sx = b * 0.035; p.sq = 1 + b * 0.006; p.aLf = 0.45 + b * 0.03; p.aLo = -0.1; p.eL = 1.5; p.aRf = 0.1; p.aRo = 0.1 + s * 0.12; p.eR = 0.2; p.hx = 0.25 - b * 0.025; p.hz = 0.14 + s * 0.1; p.lLf = 0.06 + s * 0.12; p.kL = 0.1 + s * 0.25; },
    theorize(p, t, c) { // prstem spojuje body na zdi, ustoupí, dojde mu to
      const g = glance(t, 0.95, 4, 0.42), h = glance(t + 0.4, 1.35, 8, 0.42), A = bump(frac(t / 4.4) * 4.4, 3.9, 0.45); lean(p, -g * 0.9); p.sx = 0.1 - 0.12 * A; p.sy = g * 0.2; p.hy = g * 0.22; p.hx = -0.15 - 0.1 * h - 0.12 * A; p.hz += 0.1 * h;
      reach(p, c, 'R', -0.18 + 0.34 * g, 1.92 + 0.24 * h + 0.15 * A, 0.76 - 0.1 * A, 'r', [1, -0.8, -0.1]); reach(p, c, 'L', 0.08, -0.12, 0.42, 'h', [0.7, -1, 0]); p.brow = 0.5 + 0.5 * A; p.eye = 1.12 + 0.15 * A; p.mo = 0.12 + 0.25 * A; p.px = g * 0.5; ground(p, c);
    },
    count(p, t, c) { // odškrtává prstem disk za diskem odspodu nahoru
      const T1 = frac(t / 3.6) * 3.6, i = count(min(T1, 3.05) * 2) / 6 * (1 - es(T1, 3.05, 3.6)), n = bump(frac(T1 * 2), 0.5, 0.3) * (1 - es(T1, 2.9, 3.1)); bend(p, 0.35 * (1 - i)); lean(p, 0.5 * wob(t, 0.8, 1)); p.sx = 0.3 - 0.25 * i; p.sy = 0.06; p.hx = 0.12 - 0.42 * i + n * 0.07; p.hy = 0.05;
      reach(p, c, 'R', -0.12, 0.85 + 1.15 * i, 0.74 + 0.1 * n, 'r', [1, -0.6, -0.1]); reach(p, c, 'L', 0.34, 0.03, 0.12, 's', [1, 0, -0.8]); p.mo = 0.06 + n * 0.28; p.brow = 0.2 + 0.3 * i; p.py = -0.4 + i * 0.8; ground(p, c);
    },
    draw(p, t, c) { // píše řádek zleva doprava, pak odstoupí a zkoumá, co to vlastně napsal
      const T1 = frac(t / 3.3) * 3.3, x = kf(T1, [[0, -1], [2.1, 1, 'l'], [2.7, 0.2], [3.3, -1]]), on = es(T1, 0, 0.12) * (1 - es(T1, 2, 2.2)), st = win(T1, 2.1, 3.3, 0.35); lean(p, -x * 0.7); p.sx = 0.12 - 0.12 * st; p.sy = -0.05 - x * 0.1; p.hy = -x * 0.14; p.hx = -0.12 - 0.05 * st; p.hz += 0.24 * st;
      reach(p, c, 'R', -0.1 - x * 0.28, 1.86 + 0.07 * sin(t * 12) * on - 0.2 * st, 0.78 - 0.2 * st, 'r', [1, -0.8, -0.1]); reach(p, c, 'L', 0.06, 0.06, -0.33, 's', [1, -0.2, -0.6]); F.sus(p); p.tong = 0.6 * on; p.brow += 0.6 * st; p.snap = 20; ground(p, c);
    },
    buttons(p, t, c) { // přejíždí nad pultem a mačká tu jedno, tu druhé tlačítko
      const u = frac(t / 0.9), v = frac(t / 0.9 + 0.5), L = bump(u, 0.55, 0.2), R = bump(v, 0.55, 0.2), g = glance(t, 0.9, 3, 0.35), h = glance(t + 0.45, 0.9, 6, 0.35); lean(p, 0.6 * (L - R)); p.sx = 0.25 + 0.05 * (L + R); p.sy = 0.09 * (R - L); p.hx = 0.06 + 0.05 * (L + R); p.hy = 0.16 * (L - R) + 0.08 * g; p.hz += 0.05 * h;
      reach(p, c, 'L', 0.24 + 0.09 * g, 1.24 - 0.13 * L, 0.78 + 0.05 * L, 'r', [1, -0.4, -0.3]); reach(p, c, 'R', -0.24 + 0.09 * h, 1.24 - 0.13 * R, 0.78 + 0.05 * R, 'r', [1, -0.4, -0.3]); F.sus(p); p.lid = 0.3; p.brow = 0.2 * (L + R); p.snap = 20; ground(p, c);
    },
    shoes(p, t, c) { // na jedné noze si tahá pantofel; škubne, zavrávorá
      const k = es(t, 0, 0.45), u = frac(t / 1.15), pull = cyc(u, [[0, 0], [0.3, 0.25], [0.48, 1], [0.62, 0.35], [0.8, 0]]), w = wob(t, 2.6, 0); p.rz = 0.07 * w * k; p.lRo = 0.05 + 0.07 * w * k; bend(p, 0, 0.3 * k + 0.08 * pull); p.lLf = 1.28 * k + 0.1 * pull; p.kL = 1.5 * k + 0.12 * pull; p.lLo = -0.1 * k; p.sx = 0.72 * k - 0.1 * pull; p.sz = 0.1 * k - 0.1 * w; p.hx = 0.05 - 0.15 * pull; p.hz = 0.08 * w; ground(p, c);
      if (k > 0) blend(p, k, (q) => { const f = shin(q, c, 'L', -0.34, 0.2, new T.Vector3()); reach(q, c, 'L', f.x + 0.1, f.y + 0.06 + 0.03 * pull, f.z, 'b', [1, -0.2, -0.2]); reach(q, c, 'R', f.x - 0.12, f.y + 0.08 + 0.03 * pull, f.z + 0.02, 'b', [1, -0.2, 0]); }); p.tong = 0.6; p.bang = 0.2; p.lid = 0.3 + 0.3 * pull; p.snap = 20;
    },
    record(p, t, c) { // vysílá: vykládá oběma rukama, kývá, občas ukáže přímo do kamery
      p.yaw = 0; const g = glance(t, 0.85, 5, 0.38), h = glance(t + 0.3, 1.1, 9, 0.42), pt = win(frac(t / 4.3) * 4.3, 2.6, 4, 0.25), nod = sin(t * 7.3); lean(p, 0.8 * wob(t, 0.9, 1)); breathe(p, t); p.sx += 0.05 + 0.1 * pt; p.sy = 0.1 * g; p.hy = 0.14 * h; p.hz += 0.08 * g; p.hx = 0.03 * nod + 0.05 * abs(g);
      reach(p, c, 'R', -0.4 - 0.07 * g, 0.36 + 0.13 * h, 0.44, 's', [0.8, -1, 0]); reach(p, c, 'L', 0.4 + 0.08 * h, 0.32 - 0.14 * g, 0.44, 's', [0.8, -1, 0]); blend(p, pt, (q) => reach(q, c, 'R', -0.14, 0.6 + 0.04 * sin(t * 9), 0.74, 's', [1, -0.8, 0]));
      p.brow = 0.45 + 0.45 * h; p.mo = 0.18 + 0.3 * abs(sin(t * 6.1) * sin(t * 3.7 + 1)); p.wide = 0.25 * g; ground(p, c);
    },
    wipe(p, t, c) { // drhne podrážky: třikrát pravou, třikrát levou
      const T1 = frac(t / 3.4) * 3.4, r = win(T1, 0.05, 1.65, 0.25), l = win(T1, 1.75, 3.35, 0.25), a = t * 9.2, d = sin(a); lean(p, 1.4 * (r - l)); bend(p, 0.12, 0.12); p.lRf += r * (0.22 + 0.3 * d); p.kR += r * (0.42 - 0.12 * cos(a)); p.lLf += l * (0.22 + 0.3 * d); p.kL += l * (0.42 - 0.12 * cos(a)); p.sx = 0.12 + 0.03 * d; p.sy = 0.09 * d * (r - l); p.hx = 0.28; p.hz += 0.05 * d; p.aLo = 0.42 + 0.1 * l; p.aRo = 0.42 + 0.1 * r; p.aLf = 0.1 + 0.18 * d; p.aRf = 0.1 - 0.18 * d; p.eL = p.eR = 0.5; p.lid = 0.35; p.py = -0.6; p.snap = 22; ground(p, c);
    },
    crank(p, t, c) { // točí klikou celým tělem a druhou rukou napíná ucho k nebi
      const a = t * 4.6; bend(p, 0.3 - 0.13 * sin(a), 0.25 - 0.1 * sin(a)); p.sx = 0.2 - 0.12 * sin(a); p.sy = 0.16 + 0.1 * cos(a); p.sz = 0.04 * cos(a); p.hx = -0.2 + 0.06 * sin(a - 0.5); p.hz = 0.2 + 0.06 * wob(t, 1.1, 1); p.hy = 0.12 * wob(t, 0.8, 2);
      reach(p, c, 'R', -0.2, 1.32 + 0.17 * sin(a), 0.62 + 0.17 * cos(a), 'r', [1, -0.5, -0.4]); reach(p, c, 'L', 0.33, 0.27, 0.08, 'h', [1, -0.3, 0.2]); p.lid = 0.55; p.brow = 0.4; p.mo = 0.12; p.snap = 20; ground(p, c);
    },
    wcsit(p, t, c) { // hlava v dlaních, chvílemi tlačí
      p.yaw = 0; const T1 = frac(t / 3.3) * 3.3, s = win(T1, 1.1, 2.4, 0.35), j = sin(t * 15) * s; sit(p, 0.06); p.sx = 0.42 + 0.08 * s + j * 0.008; p.hx = -0.12 + 0.12 * s; p.hz = 0.05 * wob(t, 0.8, 1); p.lLo = p.lRo = 0.15; p.lLf = p.lRf = 1.45 + 0.05 * s; p.sq = 1 - 0.015 * s + j * 0.004; both(p, c, 0.15, 0.03, 0.33, 'h', [0.75, -1, 0.35]); p.lid = 0.35 + 0.6 * s; p.bang = -0.3 + 0.8 * s; p.brow = 0.1 - 0.5 * s; p.mo = 0.06 + 0.12 * s; p.wide = 0.9 * s; p.px = 0.4 * glance(t, 1.6, 2);
    },
    meditate(p, t, c) { // klečí na patách, dlaně na kolenou, pobrukuje óm
      p.yaw = 0; const b = sin(t * 1.6); kneel(p, 1.0, 0.42); p.kL = 2.86; p.kR = 2.78; p.sx = -0.02 + 0.03 * b; p.sz = 0.05 * wob(t, 0.8, 0); p.hx = 0.06 - 0.04 * b; p.hz = 0.05 * wob(t, 0.8, 0); ground(p, c); both(p, c, 0.4, 0.62 + 0.012 * b, 0.42, 'r', [1, -0.2, -0.3]); p.lid = 1; p.mo = 0.14 + 0.08 * sin(t * 3.2); p.wide = -0.2; p.brow = 0.35;
    },
    ride(p, t, c) { // šlape: chodidla opisují kruh pedálů, trup se přelévá ze strany na stranu
      const a = t * (c.fast || 7); p.y = -0.02 + 0.012 * sin(2 * a); p.lLo = p.lRo = 0.06; leg(p, 'L', 0.2 + 0.14 * sin(a), -0.5 + 0.14 * cos(a)); leg(p, 'R', 0.2 - 0.14 * sin(a), -0.5 - 0.14 * cos(a)); p.sx = 0.52 + 0.025 * sin(2 * a); p.sz = 0.07 * cos(a); p.sy = 0.05 * sin(a); p.hz = -0.05 * cos(a); p.hx = -0.33; p.hy = 0.12 * glance(t, 2.1, 2); arms(p, 1.05, 0.12, 0.28); p.aLf += 0.04 * cos(a); p.aRf -= 0.04 * cos(a); p.mo = 0.25 + 0.12 * sin(a); p.snap = 28;
    },
    measure(p, t, c) { // zapichuje sondy do brambor a odečítá
      const u = frac(t / 1.3), v = frac(t / 1.3 + 0.45), L = bump(u, 0.45, 0.18), R = bump(v, 0.45, 0.18), g = glance(t, 1.3, 4, 0.4); lean(p, g * 0.6); bend(p, p.lLf + 0.15, p.lRf + 0.15); p.sx = 0.42 + 0.05 * (L + R); p.hx = 0.05; p.hy = 0.16 * g; p.hz += 0.12 * g; p.sy = 0.05 * (R - L); reach(p, c, 'L', 0.2 + 0.06 * g, 1.3 - 0.12 * L, 0.86, 'r', [1, -0.4, -0.3]); reach(p, c, 'R', -0.17 + 0.08 * g, 1.3 - 0.12 * R, 0.86, 'r', [1, -0.4, -0.3]); F.sus(p); p.brow += 0.4 * R; ground(p, c);
    },
    cool(p, t, c) { // nastaví větráku podpaží a slastně se vlní
      const w = wob(t, 1.4, 0); lean(p, w); p.sx = -0.1 + 0.03 * sin(t * 2.4); p.sy = 0.12 * wob(t, 1.0, 2); p.hx = -0.28; p.hz += -0.16 * w; p.hy = 0.2 * wob(t, 0.9, 3); p.aLo = 1.25 + 0.14 * w; p.aRo = 1.25 - 0.14 * w; p.aLf = p.aRf = 0.15; p.eL = 0.7 + 0.14 * sin(t * 2.2); p.eR = 0.7 + 0.14 * sin(t * 2 + 1); F.happy(p); p.mo = 0.35; p.lid = 0.85; ground(p, c);
    },
    read(p, t, c) { // čte řádek po řádku, hlava jede s textem, uznale pokývá
      const T1 = frac(t / 1.7) * 1.7, x = kf(T1, [[0, -1], [1.35, 1, 'l'], [1.7, -1]]), n = bump(frac(t / 5.1) * 5.1, 4.2, 0.3); lean(p, 0.7 * wob(t, 0.7, 1)); breathe(p, t); p.sx += 0.05; p.hx = 0.26 + 0.12 * n; p.hy = -x * 0.13; p.px = -x * 0.5; p.py = -0.4; reach(p, c, 'L', 0.17, 0.42, 0.56, 's', [1, -1, 0]); reach(p, c, 'R', -0.13, 0.42, 0.56, 's', [1, -1, 0]); p.mo = 0.08 + 0.1 * abs(sin(t * 5.3)); p.lid = 0.25; p.brow = 0.1 + 0.6 * n; ground(p, c);
    },
    wash(p, t, c) { // nabere vodu, chrstne si ji do obličeje a drhne
      const T1 = frac(t / 2.3) * 2.3, up = kf(T1, [[0, 0], [0.55, 0], [1.0, 1, 'o'], [1.95, 1], [2.3, 0]]), rub = sin(t * 13) * win(T1, 1.05, 1.95, 0.15), sp = bump(T1, 1.04, 0.16), k = G.clamp(up, 0, 1); bend(p, 0.3, 0.24); p.sx = 0.62 - 0.12 * k + 0.08 * bump(T1, 0.45, 0.25); p.hx = 0.18 + 0.1 * k - 0.25 * sp; p.hz = 0.08 * rub; p.sz = 0.02 * rub;
      reach(p, c, 'L', 0.13, 1.14 - 0.08 * bump(T1, 0.45, 0.25), 0.78, 'r', [1, -0.3, -0.2]); reach(p, c, 'R', -0.13, 1.14 - 0.08 * bump(T1, 0.45, 0.25), 0.78, 'r', [1, -0.3, -0.2]); blend(p, k, (q) => { reach(q, c, 'L', 0.13, 0.22 + 0.07 * rub, 0.36, 'h', [1, -0.5, 0.2]); reach(q, c, 'R', -0.13, 0.22 - 0.07 * rub, 0.36, 'h', [1, -0.5, 0.2]); }); p.lid = 0.15 + 0.85 * k; p.mo = 0.1 + 0.5 * sp; p.wide = 0.5 * k; p.snap = 22; ground(p, c);
    },
    polish(p, t, c) { // krouží hadrem, dýchne na sklo, dokrouží
      const T1 = frac(t / 3.5) * 3.5, h = win(T1, 2.2, 3.1, 0.25), a = t * 5.6, w = 1 - h; lean(p, 0.8 * cos(a) * w * 0.6); bend(p, p.lLf + 0.14, p.lRf + 0.14); p.sx = 0.24 + 0.14 * h; p.sy = 0.1 * cos(a) * w; p.hx = 0.02 + 0.06 * sin(a - 0.4) * w; p.hy = 0.06 * cos(a) * w; p.hz += 0.1 * h;
      reach(p, c, 'R', -0.12 + 0.24 * cos(a) * w, 1.26 + 0.17 * sin(a) * w - 0.08 * h, 0.82, 'r', [1, -0.4, -0.2]); reach(p, c, 'L', 0.35, 0.02, 0.1, 's', [1, 0, -0.9]); F.happy(p); p.mo = 0.1 + 0.55 * h; p.wide = 0.8 - 1.1 * h; p.snap = 20; ground(p, c);
    },

    // ================================================================ PODEZŘENÍ
    listen(p, t, c) { // ztuhne, natočí ucho, naslouchá
      const j = bump(t, 0.09, 0.09), k = es(t, 0.1, 0.4), g = glance(t - 0.35, 0.65, 3, 0.2); p.sq = 1 + 0.05 * j; lean(p, -0.9 * k); p.sx = 0.03 + 0.12 * k; p.sz -= 0.1 * k; p.hy = 0.35 * k + 0.12 * g; p.hz += -0.2 * k; p.hx = -0.08 * j; reach(p, c, 'R', -0.38, 0.27, 0.12, 'h', [1, -0.35, 0.15]); p.aLo = 0.3; p.aLf = 0.15; p.eL = 0.6 + 0.4 * k; F.sus(p); p.brow = 0.3; p.px = g * 0.9; p.lid = 0.3; p.snap = 18; ground(p, c);
    },
    look(p, t, c) { // ruka nad očima, hledí po dílech ze strany na stranu
      const g = glance(t, 0.9, 2, 0.3), g1 = glance(t - 0.1, 0.9, 2, 0.3); lean(p, g1 * 0.9); bend(p, p.lLf + 0.12, p.lRf + 0.12); p.sx = 0.24; p.sy = g1 * 0.22; p.hy = g * 0.6; p.hx = -0.08; p.px = glance(t + 0.1, 0.9, 2, 0.3) * 0.8; reach(p, c, 'R', -0.1, 0.45, 0.33, 'h', [1, -0.5, 0.25]); p.aLf = 0.25 - 0.1 * g; p.aLo = 0.35; p.eL = 0.9; F.sus(p); p.eye = 1.15; p.snap = 18; ground(p, c);
    },

    // ================================================================ REAKCE NA LOTROVINY
    shock(p, t, c) { // přikrčení → výskok → dopad, pak strnulý údiv
      p.yaw = 0; const j = hop(seg(t, 0.07, 0.43)), up = es(t, 0.05, 0.2), set = es(t, 0.45, 1), q = sin(t * 17) * Math.exp(-3 * max(0, t - 0.4)) * up; p.wy = j * 0.5; p.sq = 1 - 0.09 * bump(t, 0.05, 0.06) + 0.12 * bump(t, 0.2, 0.14) - spr(t, 0.43, 0.16, 20, 8);
      bend(p, 0.35 * bump(t, 0.05, 0.07) + 0.4 * bump(t, 0.5, 0.12) + 0.12 * set, 0.35 * bump(t, 0.05, 0.07) + 0.36 * bump(t, 0.52, 0.13) + 0.08 * set); p.kL += 0.75 * j; p.lLf += 0.3 * j; p.kR += 0.35 * j; p.lRf -= 0.1 * j; p.lLo = p.lRo = 0.05 + 0.24 * up;
      p.sx = -0.12 * up - 0.06 * set; p.hx = -0.14 * up + 0.1 * spr(t, 0.43, 1, 16, 6); p.hz = 0.08 * q; p.aLo = 0.14 + 1.62 * up - 0.42 * set; p.aRo = 0.14 + 1.75 * es(t, 0.08, 0.23) - 0.3 * set; p.aLf = 0.1 + 0.25 * set; p.aRf = 0.1 + 0.15 * set; p.eL = 0.35 + 0.65 * set + 0.12 * q; p.eR = 0.4 + 0.5 * set - 0.12 * q;
      blend(p, up, F.shock); p.mo = up * (1 - 0.35 * set); const y = p.wy; ground(p, c); p.wy = y; soft(p, t, 30, 18, 0.12);
    },
    countfast(p, t, c) { // horečně přepočítává na prstech, tempo stoupá
      p.yaw = 0; const a = t * 9 + t * t * 1.4, n = abs(sin(a)), g = glance(t, 0.55, 3, 0.2), k = es(t, 0, 0.25); lean(p, 0.8 * g); bend(p, p.lLf + 0.16, p.lRf + 0.12); p.sx = 0.12 + 0.05 * n; p.hx = 0.2 + 0.07 * n; p.hy = 0.14 * g; p.hz += 0.06 * g; p.sq = 1 - 0.012 * n;
      reach(p, c, 'L', 0.1, 0.4 + 0.015 * n, 0.54, 's', [1, -1, 0]); reach(p, c, 'R', -0.02 + 0.06 * sin(a * 0.5), 0.47 + 0.11 * (1 - n), 0.62, 's', [1, -0.7, 0]); p.brow = 0.75 + 0.2 * g; p.bang = -0.4; p.eye = 1 + 0.25 * k; p.px = g * 0.5; p.py = -0.4; p.mo = 0.12 + 0.35 * n; p.snap = 26; ground(p, c);
    },
    faint(p, t, c) {
      if (c.maz) { // hřbet ruky na čelo, zavrávorá, padá jako prkno
        p.yaw = 0; const s = es(t, 0, 0.3), f = Math.pow(seg(t, 0.24, 0.54), 2), th = PI / 2 * f, b = t > 0.54 ? abs(spr(t, 0.54, 0.16, 15, 5.5)) : 0, up = bump(t, 0.72, 0.2); p.rx = -th; p.y = lieY(th, true) + b * 0.6; p.wz = -0.3 * f; p.sz = 0.16 * s * (1 - f); p.sx = -0.14 * s * (1 - f) + 0.02 * sin(t * 2) * f; p.hx = -0.25 * s * (1 - f) + 0.12 * f + b * 0.8; p.hz = 0.2 * s * (1 - f) + 0.3 * f;
        reach(p, c, 'R', -0.05, 0.42, 0.33, 'h', [1, -0.2, 0.2]); p.aLo = 0.3 + 0.25 * s; const o = es(t, 0.42, 0.72); p.aRf += (-0.05 - p.aRf) * o; p.aRo += (1.35 - p.aRo) * o; p.aRt *= 1 - o; p.eR += (0.35 - p.eR) * o; p.aLf = 0.08 - 0.13 * o; p.aLo += (1.15 - p.aLo) * o; p.lLf = 0.75 * up + 0.05; p.kL = 0.4 * up + 0.05; p.lRf = 0.5 * bump(t, 0.78, 0.2); p.kR = 0.3 * bump(t, 0.78, 0.2); p.lLo = 0.05 + 0.25 * o; p.lRo = 0.05 + 0.2 * o;
        p.lid = es(t, 0, 0.25); p.mo = 0.3 + 0.2 * f + 0.1 * sin(t * 2) * f; p.tong = es(t, 0.5, 0.62); p.snap = 12 + 16 * es(t, 0.1, 0.35);
      } else { // Wuandelle po dopadu z výkopu: rozpláclý na zádech, nohy ještě dopadnou
        p.yaw = 0; t -= c.t0; const b = abs(spr(t, 0.02, 0.34, 11, 4.5)), up = bump(t, 0.22, 0.24), g = es(t, 1.4, 2.2) * sin(t * 1.9); p.rx = -PI / 2; p.y = lieY(PI / 2, true) + b * 0.8; p.sx = 0.12 * up; p.hx = 0.1 + 0.3 * up; p.hz = 0.28 + 0.1 * g; p.aLf = 0.5 * up - 0.05; p.aRf = 0.3 * up - 0.05; p.aLo = 1.35; p.aRo = 1.2; p.eL = 0.3; p.eR = 0.5; p.lLf = 0.9 * up; p.lRf = 0.65 * bump(t, 0.3, 0.26); p.kL = 0.5 * up; p.kR = 0.4 * up; p.lLo = 0.3; p.lRo = 0.24; F.dizzy(p, t); p.lid = 0.55; p.snap = 24;
      }
    },
    answermany(p, t, c) { // všechny telefony naráz: přehazuje je mezi ušima, čím dál rychleji
      p.yaw = 0; const a = t * 5.2 + t * t * 0.35, s = G.clamp(sin(a) * 1.9, -1, 1), k = ez((s + 1) / 2), n = 1 - k, a2 = a - 0.45, s2 = G.clamp(sin(a2) * 1.9, -1, 1), tw = abs(cos(a)); lean(p, -s * 0.9); bend(p, p.lLf + 0.12 + 0.08 * tw, p.lRf + 0.12 + 0.08 * tw); p.sx = 0.05; p.sy = 0.14 * s2; p.hy = 0.3 * s2; p.hz += -0.2 * s2;
      reach(p, c, 'L', 0.5, 0.3 + 0.06 * tw, 0.5, 's', [1, -0.8, 0]); blend(p, k, (q) => reach(q, c, 'L', 0.36, 0.22, 0.1, 'h', [1, -0.6, 0.1])); reach(p, c, 'R', -0.5, 0.3 + 0.06 * tw, 0.5, 's', [1, -0.8, 0]); blend(p, n, (q) => reach(q, c, 'R', -0.36, 0.22, 0.1, 'h', [1, -0.6, 0.1]));
      F.shock(p); p.px = s * 0.7; p.mo = 0.2 + 0.6 * abs(sin(t * 7.7)); p.snap = 24; ground(p, c);
    },
    spin(p, t, c) { // nabere obrátky, ruce vylétnou odstředivkou
      const k = es(t, 0, 0.35); p.yaw = flips + kf(t, [[0, 0], [0.4, 3.4, 'a'], [1.15, 14.6, 'l'], [1.5, 6 * PI, 'd']]); p.aLo = 0.3 + 1.25 * k; p.aRo = 0.3 + 1.15 * k; p.aLf = 0.12; p.aRf = -0.1; p.eL = p.eR = 0.3; p.rz = 0.06 * k; p.sz = -0.08 * k; p.lLo = 0.02; p.lRf = 0.3 * k; p.kR = 1.0 * k; F.dizzy(p, t); p.hz = 0.2 * k; ground(p, c); p.snap = 24;
    },
    dizzy(p, t, c) { // motá se dokola nad vlastníma nohama; umí se i zvednout ze země
      p.yaw = 0; const a = t * 3.5, k = es(t, 0.1, 0.8), up = 1 - es(t, 0.05, 0.6); p.rz = sin(a) * 0.12 * k; p.rx = cos(a) * 0.05 * k; p.sz = sin(a - 0.6) * 0.1 * k; p.sx = 0.12 + cos(a - 0.6) * 0.06 + 0.35 * up; p.hz = sin(a - 1.2) * 0.32 * k; p.hx = 0.05 + cos(a - 1.2) * 0.17 * k; bend(p, 0.2 + 0.18 * max(0, sin(a + 0.4)) + 0.75 * up, 0.2 + 0.18 * max(0, -sin(a + 0.4)) + 0.6 * up); p.lLf += 0.12 * cos(a); p.lRf -= 0.12 * cos(a); p.lLo = 0.14 - p.rz; p.lRo = 0.14 + p.rz;
      p.aLf = 0.15 + 0.22 * cos(a - 0.9); p.aRf = 0.15 - 0.22 * cos(a - 0.5); p.aLo = 0.42 + 0.22 * sin(a - 0.7); p.aRo = 0.42 - 0.22 * sin(a - 0.7); p.eL = 0.45; p.eR = 0.55; F.dizzy(p, t); ground(p, c); soft(p, t, 15, 5, 0.7);
    },
    melt(p, t, c) { // rozněžní se: spojené dlaně u tváře, kolena k sobě, nožka vzadu
      p.yaw = 0; const k = es(t, 0, 0.45), w = sin(t * 2.7), f = win(frac((t + 0.5) / 2.4) * 2.4, 0.9, 2.2, 0.3), s = -1; lean(p, -1.2 * f + 0.4 * w * (1 - f)); p.lLo = p.lRo = -0.02; p.lLf += 0.12; p.kL += 0.2; p.lRf += 0.1; p.kR += 0.2; p.lLf -= 0.2 * f; p.kL += 1.15 * f; p.sx = -0.03; p.sz += 0.08 * w; p.sy = 0.1 * w; p.hz += (0.24 + 0.06 * w) * k; p.hy = 0.12 * w; p.hx = -0.04;
      const u = 0.02 * sin(t * 5.4); reach(p, c, 'L', 0.24, 0.02 + u, 0.32, 'h', [1, -0.9, 0]); reach(p, c, 'R', 0.08, -0.02 + u, 0.4, 'h', [1, -0.9, 0]); F.happy(p); p.eye = 1 + 0.35 * k; p.pup = 1 + 0.6 * k; p.bang = -0.4; p.brow = 0.6; p.snap = 13; ground(p, c);
    },
    stomp(p, t, c) { // dupe střídavě: zdvih, podržet, prásk
      p.yaw = 0; const a = t * 8.6, u = frac(a / (2 * PI)), v = frac(u + 0.5), L = [[0, 0], [0.14, 0.7], [0.27, 1], [0.37, 0.82], [0.5, 0.02], [0.75, 0]], l = max(0, cyc(u, L)), r = max(0, cyc(v, L)), hit = bump(frac(2 * u), 0.08, 0.14), k = es(t, 0, 0.25); lean(p, (r - l) * 1.1); p.lLf = 0.1 + 1.05 * l * k; p.kL = 0.14 + 1.45 * l * k + 0.12 * hit; p.lRf = 0.1 + 1.05 * r * k; p.kR = 0.14 + 1.45 * r * k + 0.12 * hit; p.sq = 1 - 0.045 * hit; p.sx = 0.1 + 0.1 * hit; p.sy = 0.14 * (l - r); p.hx = -0.05 + 0.14 * hit; p.hz += 0.07 * (r - l);
      p.aLo = 0.45; p.aRo = 0.45; p.aLf = 0.35 - 0.6 * l + 0.5 * r; p.aRf = 0.35 - 0.6 * r + 0.5 * l; p.eL = 1.75 + 0.3 * r - 0.35 * hit; p.eR = 1.75 + 0.3 * l - 0.35 * hit; F.angry(p); p.mo = 0.35 + 0.4 * hit; p.snap = 28; ground(p, c);
    },
    rage(p, t, c) { // skáče vzteky a mlátí pěstmi do vzduchu, každou jinak
      p.yaw = 0; const u = frac(t / 0.5), j = hop(seg(u, 0.24, 0.92)), s = 1 - min(1, abs(u < 0.5 ? u - 0.08 : u - 1.08) / 0.2), sq = ez(max(0, s)), w = sin(t * 2 * PI + 0.5), k = es(t, 0, 0.25); p.wy = j * 0.34 * k; bend(p, 0.12 + 0.5 * sq, 0.12 + 0.42 * sq); p.kL += j * (0.85 + 0.3 * w); p.lLf += j * 0.42; p.kR += j * (0.85 - 0.3 * w); p.lRf += j * 0.3; p.sq = 1 - 0.09 * sq + 0.05 * j; ground(p, c); p.sx = 0.12 * sq - 0.08 * j; p.sz = 0.1 * w; p.hx = -0.15 + 0.16 * sq - 0.1 * j; p.hz = -0.1 * w;
      p.aLf = 2.5 + 0.35 * w - 0.55 * sq; p.aRf = 2.5 - 0.35 * w - 0.55 * sq; p.aLo = p.aRo = 0.42; p.eL = 1.05 - 0.45 * j + 0.3 * w; p.eR = 1.05 - 0.45 * j - 0.3 * w; F.angry(p); p.mo = 0.65 + 0.4 * j; p.snap = 28;
    },
    scratch(p, t, c) { // drbe se na temeni a převaluje hlavu z hádanky na hádanku
      p.yaw = 0; const s = es(t, 0.75, 1.05), k = es(t, 0, 0.3), a = sin(t * 14) * (0.55 + 0.45 * sin(t * 3)); lean(p, 0.9 - 1.8 * s); p.sx = 0.07; p.hx = 0.04; p.hz += (0.2 - 0.4 * s) * k; p.hy = -0.08 + 0.2 * s; reach(p, c, 'R', -0.13 + 0.045 * a, 0.62 - 0.01 * a, 0.06, 'h', [1, -0.1, 0.35]); reach(p, c, 'L', 0.36, 0.02, 0.1, 's', [1, 0, -0.9]); F.sus(p); p.brow = 0.6 - 0.4 * s; p.lid = 0.22; p.px = 0.6 - 1.2 * s; p.py = 0.5; p.mo = 0.12; p.wide = -0.3; p.snap = 20; ground(p, c);
    },
    swat(p, t, c) { // plíží se za myší: nápřah, plesk pantoflem, zklamaně zvedne a znovu
      p.yaw = 0; const T1 = t / 0.56, u = frac(T1), up = kf(u, [[0, 0.1], [0.4, 1, 'o'], [0.48, 1.04], [0.75, -0.04], [0.83, 0], [1, 0.1]]), hit = bump(u, 0.76, 0.12), v = cos(t * 2.2), d = 1 - up; p.wx = sin(t * 2.2) * 0.8; lean(p, 0.9 * v); bend(p, 0.2 + 0.4 * d + 0.12 * max(0, sin(t * 11)), 0.2 + 0.4 * d + 0.12 * max(0, -sin(t * 11))); p.lLo += 0.12 * max(0, sin(t * 11)) + 0.08; p.lRo += 0.12 * max(0, -sin(t * 11)) + 0.08; p.sq = 1 - 0.05 * hit + 0.025 * up; p.sx = -0.08 + 0.72 * d; p.sy = -0.16 * up + 0.12 * d; p.hx = -0.1 + 0.1 * d; p.hy = 0.25 * v;
      p.aRf = 1.0 + 1.85 * up; p.aRo = 0.12 + 0.12 * up; p.eR = 0.25 + 0.65 * up; p.aLf = 0.7 + 1.3 * up - 0.2 * hit; p.aLo = 0.3 + 0.3 * up; p.eL = 0.9; F.angry(p); p.lid = 0.1 + 0.6 * hit; p.mo = 0.3 + 0.4 * hit; p.px = v * 0.6; p.py = -0.5; p.snap = 30; ground(p, c);
    },
    embarrassed(p, t, c) { // „to jsem nebyl já“: kolena k sobě, ruce vzadu, oči utíkají; s každým prdem sebou cukne
      p.yaw = 0; const g = glance(t, 0.6, 2, 0.22), f = bump(t, 0.02, 0.14) + bump(t, 0.86, 0.17) + bump(t, 1.64, 0.17), k = es(t, 0, 0.3); lean(p, 0.8 * wob(t, 1.8, 0)); bend(p, p.lLf + 0.2, p.lRf + 0.24); p.lLo = p.lRo = -0.05; p.wy = 0.07 * f; p.sq = 1 + 0.06 * f; p.sx = 0.03 - 0.12 * f; p.hy = g * 0.4 * k; p.hx = 0.1 - 0.12 * f; p.hz += 0.08 * g; reach(p, c, 'L', 0.13, -0.05, -0.36, 'b', [1, 0, -0.7]); reach(p, c, 'R', -0.09, 0.0, -0.38, 'b', [1, 0, -0.7]); p.brow = 0.8 + 0.4 * f; p.bang = -0.4; p.px = glance(t + 0.1, 0.6, 2, 0.22); p.wide = 1 - 1.5 * f; p.mo = 0.14 + 0.2 * f; p.eye = 1.05 + 0.3 * f; const y = p.wy; ground(p, c); p.wy = y; p.snap = 20;
    },
    sniff(p, t, c) { // čenichá: vlevo, vpravo… a pak k vlastnímu podpaží
      p.yaw = 0; const x = kf(t, [[0, 0], [0.25, 0.75], [0.5, 0.65], [0.75, -0.6], [0.95, -0.5]]), a = win(t, 0.95, 1.5, 0.2), r = es(t, 1.42, 1.56), n = sin(t * 15) * (t < 0.1 ? t * 10 : 1); lean(p, -x * 0.7 + a * 0.8); p.sx = 0.22 - 0.1 * a - 0.25 * r; p.sy = x * 0.18; p.hy = x * 0.5 * (1 - a) + 0.75 * a; p.hx = -0.22 + 0.05 * n * (1 - r) + 0.4 * a; p.hz += 0.1 * a; p.aLo = 0.35 + 1.1 * a; p.aLf = 0.1 + 0.3 * a; p.eL = 0.5 + 1.2 * a; p.aRo = 0.35 + 0.3 * r; p.eR = 0.5 + 0.5 * r; F.sus(p); p.brow = 0.55 + 0.4 * r; p.eye = 1 + 0.35 * r; p.mo = 0.05 + 0.4 * r; p.wide = -0.5 * n * n; p.snap = 20; ground(p, c);
    },
    coverears(p, t, c) { // zacpané uši, přikrčený, hlava se svíjí v rytmu poplachu
      p.yaw = 0; const k = es(t, 0, 0.28), w = sin(t * 6.4), q = sin(t * 15) * 0.012; lean(p, 0.7 * w); bend(p, p.lLf + 0.42 * k + 0.08 * w, p.lRf + 0.42 * k - 0.08 * w); p.lLo += 0.04; p.lRo += 0.04; p.sx = 0.32 * k + q; p.sz += 0.03 * w; p.hx = 0.12 + 0.08 * sin(t * 4.3); p.hz += 0.13 * w; p.hy = 0.1 * sin(t * 3.7); reach(p, c, 'L', 0.33, 0.25 + q, 0.06, 'h', [1, -0.25, 0.25]); reach(p, c, 'R', -0.33, 0.25 - q, 0.06, 'h', [1, -0.25, 0.25]); p.lid = 1; p.bang = 0.4; p.mo = 0.55 + 0.25 * w; p.wide = 0.7; p.brow = -0.3; p.snap = 22; ground(p, c);
    },
    upsidehead(p, t, c) { // čínštinu zkouší číst s hlavou čím dál víc vzhůru nohama: cvak, cvak, cvak
      p.yaw = 0; const h = kf(t, [[0, 0], [0.14, -0.15], [0.42, 0.75, 'o'], [0.62, 0.72], [0.88, 1.6, 'o'], [1.08, 1.56], [1.38, 2.65, 'o'], [2, 2.6]]), k = h / 2.65; lean(p, -1.1 * k); p.hz += h; p.sz += 0.36 * k; p.sx = 0.12 * k; p.hy = 0.05 * sin(t * 3); p.aLo = 0.2 + 0.75 * k; p.aLf = 0.1; p.eL = 0.5; reach(p, c, 'R', -0.36, 0.05, 0.12, 's', [1, 0.1, -0.7]); F.sus(p); p.eye = 1.25; p.lid = 0.1 + 0.3 * bump(t, 0.75, 0.15) + 0.4 * bump(t, 1.2, 0.12); p.mo = 0.12; p.brow = 0.5 * k; p.snap = 22; ground(p, c);
    },
    headdesk(p, t, c) { // mlátí čelem do stolu, ruce se drží hrany; nakonec tam zůstane ležet
      const D = [[0, 0.1], [0.1, -0.08], [0.25, 1, 'a'], [0.33, 0.86], [0.52, 0.42, 'd'], [0.58, 0.42], [0.72, 1.02, 'a'], [0.8, 0.88], [0.98, 0.5, 'd'], [1.04, 0.5], [1.17, 1, 'a'], [1.26, 0.94], [1.4, 1]], d = kf(t, D), b = bump(t, 0.27, 0.07) + bump(t, 0.74, 0.07) + bump(t, 1.19, 0.07); bend(p, 0.2 + 0.3 * d, 0.16 + 0.34 * d); p.sx = 0.22 + 0.78 * d; p.sz = 0.05 * wob(t, 3, 0); p.hx = -0.12 + 0.42 * d; p.hy = 0.1 * es(t, 1.2, 1.5); p.sq = 1 - 0.02 * b; ground(p, c); both(p, c, 0.42, 0.98, 0.82, 'r', [1, 0.2, -0.3]); F.sad(p); p.lid = 0.55 + 0.45 * d; p.mo = 0.25 + 0.3 * b; p.snap = 32;
    },
    argue(p, t, c) { // bodá prstem do obrazovky, pak rozhodí ruce: „No prosím!“
      const T1 = frac(t / 2.3) * 2.3, w = win(T1, 1.25, 2.2, 0.22), j = (bump(T1, 0.24, 0.11) + bump(T1, 0.56, 0.11) + bump(T1, 0.88, 0.11) + bump(T1, 1.1, 0.1)) * (1 - w), sh = sin(t * 8) * w; lean(p, -0.7 * j + 0.5 * w); bend(p, p.lLf + 0.08 * j, p.lRf + 0.1 * j); p.sx = 0.24 + 0.16 * j - 0.18 * w; p.sy = 0.16 * j; p.hx = -0.1 + 0.08 * j - 0.12 * w; p.hy = 0.14 * sh; p.hz += 0.1 * w;
      reach(p, c, 'R', -0.12, 0.62 + 0.06 * j, 0.42 + 0.33 * j, 's', [1, -0.7, 0]); reach(p, c, 'L', 0.36, 0.03, 0.1, 's', [1, 0, -0.9]); blend(p, w, (q) => { reach(q, c, 'R', -0.55, 0.42 + 0.05 * sh, 0.42, 's', [0.6, -1, 0]); reach(q, c, 'L', 0.55, 0.42 - 0.05 * sh, 0.42, 's', [0.6, -1, 0]); }); F.angry(p); p.mo = 0.2 + 0.6 * abs(sin(t * 7.3)); p.brow = -0.5 + 1.0 * w; p.snap = 26; ground(p, c);
    },
    cry(p, t, c) { // svezl se na kolena, pěstmi si tře oči, vzlyká a zakvílí
      p.yaw = 0; const k = es(t, 0, 0.35), T1 = frac(t / 1.7) * 1.7, w = win(T1, 0.85, 1.5, 0.2), s = sin(t * 12) * (1 - w) * 0.6, r = sin(t * 7); blend(p, k, (q) => kneel(q, 0.42, 0.16)); p.lLf += 0.5 * hop(k); p.kL += 0.5 * hop(k); p.lRf += 0.35 * hop(k); p.kR += 0.35 * hop(k); p.sx = 0.34 * k - 0.4 * w + 0.03 * s; p.sq = 1 + 0.012 * s; p.sz = 0.04 * sin(t * 2.3); p.hx = 0.2 * k - 0.55 * w + 0.05 * s; p.hz = 0.05 * r; ground(p, c);
      reach(p, c, 'L', 0.12, 0.3 + 0.025 * r, 0.34, 'h', [1, -0.6, 0.1]); reach(p, c, 'R', -0.12, 0.3 - 0.025 * r, 0.34, 'h', [1, -0.6, 0.1]); blend(p, w, (q) => { reach(q, c, 'L', 0.4, 0.12, 0.42, 's', [1, -0.7, 0]); reach(q, c, 'R', -0.4, 0.12, 0.42, 's', [1, -0.7, 0]); }); F.sad(p); p.lid = 1; p.mo = 0.35 + 0.6 * w + 0.1 * s; p.snap = 18;
    },
    juggle(p, t, c) { // chytá padající disky: ruce vyskakují střídavě, nohy cupitají pod nimi
      p.yaw = 0; const a = t * 8.4, L = sin(a), R = -sin(a + 0.35), v = cos(t * 3.4), st = t * 10; p.wx = sin(t * 3.4) * 0.35; lean(p, 0.7 * L); bend(p, 0.24 + 0.16 * max(0, sin(st)), 0.24 + 0.16 * max(0, -sin(st))); p.kL += 0.42 * max(0, sin(st)); p.lLf += 0.2 * max(0, sin(st)); p.kR += 0.42 * max(0, -sin(st)); p.lRf += 0.2 * max(0, -sin(st)); p.lLo += 0.06; p.lRo += 0.06; p.sx = -0.03; p.sy = 0.12 * L; p.hx = -0.28; p.hy = 0.22 * L; p.hz += 0.06 * v;
      reach(p, c, 'L', 0.34 + 0.08 * cos(a), 0.55 + 0.32 * L, 0.5, 's', [1, -0.7, -0.1]); reach(p, c, 'R', -0.34 - 0.08 * cos(a), 0.55 + 0.32 * R, 0.5, 's', [1, -0.7, -0.1]); F.shock(p); p.mo = 0.45 + 0.2 * L; p.px = L * 0.6; p.py = 0.7; p.snap = 28; ground(p, c);
    },
    hopfoot(p, t, c) { // drží se za palec a poskakuje po jedné noze
      p.yaw = 0.3 * sin(t * 2.2); const u = frac(t / 0.44), j = hop(seg(u, 0.22, 0.95)), s = ez(max(0, 1 - abs(u < 0.6 ? u - 0.08 : u - 1.08) / 0.18)), k = es(t, 0, 0.25); p.wy = j * 0.3 * k; p.wx = sin(t * 2.86) * 0.32; bend(p, 0.12 + 0.36 * s + 0.12 * j, 0); p.lRf = 1.75 * k; p.kR = 2.15 * k; p.lRo = 0.02; p.rz = -0.05 + 0.05 * sin(t * 7.1); p.lLo = 0.05 - p.rz; p.sq = 1 - 0.07 * s + 0.05 * j; p.sx = 0.34 + 0.08 * s; p.hx = -0.28 + 0.1 * s; p.hz = 0.12 * sin(t * 7.1 + 1); ground(p, c);
      blend(p, k, (q) => { const f = shin(q, c, 'R', -0.36, 0.24, new T.Vector3()); reach(q, c, 'R', f.x - 0.13, f.y + 0.02, f.z, 'b', [1, -0.3, -0.1]); reach(q, c, 'L', f.x + 0.14, f.y + 0.04, f.z + 0.02, 'b', [1, -0.3, 0]); }); F.shock(p); p.lid = 0.5 + 0.3 * s; p.wide = 0.5; p.snap = 28;
    },
    hopbutt(p, t, c) { // drží se za zadek a skáče s vypnutým břichem
      p.yaw = 0.5 * sin(t * 4.4); const u = frac(t / 0.4), j = hop(seg(u, 0.2, 0.95)), s = ez(max(0, 1 - abs(u < 0.6 ? u - 0.07 : u - 1.07) / 0.17)), w = sin(t * PI / 0.4), k = es(t, 0, 0.3); p.wy = j * 0.3 * k; p.wx = sin(t * 2.9) * 0.3; bend(p, 0.15 + 0.35 * s, 0.15 + 0.35 * s); p.lLf += 0.55 * j * max(0, w); p.kL += 1.1 * j * max(0, w); p.lRf += 0.55 * j * max(0, -w); p.kR += 1.1 * j * max(0, -w); p.rx = 0.05; p.sx = -0.16 + 0.12 * s; p.sq = 1 - 0.07 * s + 0.05 * j; p.sz = 0.06 * w; p.hx = -0.14 + 0.14 * s; p.hz = -0.08 * w; ground(p, c); reach(p, c, 'L', 0.2, -0.05, -0.34, 'b', [1, 0.1, -0.7]); reach(p, c, 'R', -0.2, -0.05, -0.34, 'b', [1, 0.1, -0.7]); F.shock(p); p.lid = 0.3 + 0.4 * s; p.wide = 0.4; soft(p, t, 28, 8, 0.4);
    },
    pulled(p, t, c) { // magnet ho táhne za ruce, on se zapírá patami
      const y = kf(t, [[0, 0], [0.18, 1, 'o'], [0.7, 0.72], [0.95, 1.05, 'o'], [1.35, 0.8], [1.7, 1.1]]), q = sin(t * 13) * 0.02, st = t * 7.5; p.rx = 0.36 * y; p.lLf = -0.05 + 0.3 * max(0, sin(st)); p.kL = 0.25 + 0.4 * max(0, sin(st)); p.lRf = -0.12 + 0.3 * max(0, -sin(st)); p.kR = 0.3 + 0.4 * max(0, -sin(st)); p.sx = 0.3 * y; p.sy = 0.1 * sin(st); p.sz = 0.05 * sin(t * 5); p.hx = -0.45 * y; p.hy = 0.12 * sin(t * 6); p.wy = 0.02; ground(p, c); p.aLf = 1.55 + q; p.aRf = 1.7 - q; p.aLo = 0.05; p.aRo = 0; p.eL = 0.12 + 0.2 * (1 - y); p.eR = 0.08 + 0.15 * (1 - y); F.shock(p); p.mo = 0.6 + 0.3 * y; soft(p, t, 26, 14, 0.15);
    },
    armored(p, t, c) { // plechový robot: kolébá se z nohy na nohu, sotva ohne loket
      const a = t * 4.4, S1 = sin(a), k = es(t, 0, 0.35); p.yaw = sin(t * 1.5) * 0.4; p.rz = -S1 * 0.13 * k; p.lLo = 0.24 - p.rz * 0.7; p.lRo = 0.24 + p.rz * 0.7; p.lLf = 0.06 + max(0, -S1) * 0.42; p.kL = 0.06 + max(0, -S1) * 0.3; p.lRf = 0.06 + max(0, S1) * 0.42; p.kR = 0.06 + max(0, S1) * 0.3; p.sy = 0.12 * cos(a); p.aLo = p.aRo = 0.14 + 0.82 * k; p.aLf = 0.1 + 0.22 * cos(a); p.aRf = 0.1 - 0.22 * cos(a); p.eL = p.eR = 0.12; p.hy = 0.35 * glance(t, 0.8, 4, 0.15); p.hz = 0.08 * S1; p.sq = 1 - 0.012 * abs(cos(a)); F.shock(p); p.mo = 0.2; p.px = glance(t + 0.08, 0.8, 4, 0.15) * 0.7; ground(p, c); p.snap = 20;
    },
    cpr(p, t, c) { // masáž srdce serveru do rytmu tlukotu, pak dýchání z plechu do plechu
      const k = es(t, 0, 0.18), b = win(t, 1.92, 2.6, 0.2), u = frac(t / 0.4), d = (0.5 - 0.5 * cos(2 * PI * u)) * (1 - b) * (t > 0.02 ? 1 : 0), bl = bump(t, 2.3, 0.2); blend(p, k, (q) => kneel(q, 0.25, 0.14)); p.lLf += 0.4 * hop(k); p.kL += 0.4 * hop(k); p.lRf += 0.4 * hop(k); p.kR += 0.4 * hop(k); p.sx = (0.34 + 0.17 * d + 0.28 * b) * k; p.hx = -0.05 + 0.08 * d - 0.12 * b; p.hz = 0.25 * b; p.sq = 1 - 0.02 * d + 0.02 * bl; ground(p, c); reach(p, c, 'L', 0.05, 0.72 - 0.13 * d, 0.78, 'r', [1, 0.2, 0]); reach(p, c, 'R', -0.05, 0.75 - 0.13 * d, 0.8, 'r', [1, 0.2, 0]); F.sad(p); p.eye = 1.25; p.lid = 0.02 + 0.5 * b; p.mo = 0.25 + 0.7 * b; p.wide = -0.2 - 0.5 * b; p.snap = 26;
    },
    wait(p, t, c) { // založené ruce, podupává, podívá se na zápěstí, usíná vestoje a trhne sebou
      const n = es(t, 1.9, 2.95), j = es(t, 2.98, 3.1), w = win(t, 0.95, 1.75, 0.22), tap = max(0, sin(t * 11)) * (1 - es(t, 1.7, 2.1)), z = n * (1 - j); lean(p, 0.9 - 0.4 * n); p.lRf += 0.05 * tap; p.kR -= 0.1 * tap; p.sx = 0.03 + 0.1 * z; p.hx = 0.48 * z - 0.14 * j * (1 - es(t, 3.1, 3.4)) + 0.2 * w; p.hz += 0.14 * z; p.hy = 0.12 * w + 0.12 * glance(t, 0.9, 3) * (1 - n); reach(p, c, 'L', -0.17, 0.2, 0.42, 's', [1, -0.7, 0]); reach(p, c, 'R', 0.17, 0.27, 0.46, 's', [1, -0.7, 0.1]); blend(p, w, (q) => reach(q, c, 'L', 0.06, 0.45, 0.52, 's', [1, -0.5, 0])); p.lid = 0.3 + 0.65 * z; p.brow = 0.1 + 0.7 * j; p.mo = 0.05 + 0.2 * z; p.eye = 1 + 0.2 * j; p.bang = 0.25; ground(p, c);
    },
    old(p, t, c) { // stařec: ruka na kříži, druhá se třese, pokus narovnat se skončí křupnutím
      p.yaw = 0; const k = es(t, 0, 0.5), s = kf(t, [[0.75, 0], [1.18, 0.5], [1.32, -0.12, 'o'], [1.55, 0]]), q = sin(t * 15) * 0.02; bend(p, 0.42 * k, 0.34 * k); lean(p, 0.5 * wob(t, 1.4, 0)); p.sx = (0.72 - 0.6 * s) * k; p.hx = -0.34 * k - 0.1 * s; p.hy = q * 2 + 0.08 * sin(t * 1.6); p.sy = q * 0.5; ground(p, c); reach(p, c, 'L', 0.08, 0.08, -0.32, 's', [1, 0.1, -0.7]); reach(p, c, 'R', -0.24, 0.05 + q, 0.5, 's', [1, -0.4, -0.3]); p.lid = 0.55 - 0.3 * bump(t, 1.28, 0.15); p.brow = 0.6; p.mo = 0.18 + 0.05 * sin(t * 6) + 0.5 * bump(t, 1.32, 0.18); p.snap = 16;
    },
    eureka(p, t, c) { // přikrčení, výskok s prstem k nebi, pak ho hrdě podrží
      p.yaw = 0; const j = hop(seg(t, 0.1, 0.46)), up = es(t, 0.06, 0.24), n = win(t, 0.75, 1.5, 0.25); p.wy = j * 0.34; const l = bump(t, 0.06, 0.08) + 0.8 * bump(t, 0.52, 0.11); bend(p, 0.42 * l + 0.06, 0.38 * l + 0.04); p.kL += 1.1 * j; p.lLf -= 0.05 * j; lean(p, -0.6 * es(t, 0.5, 0.8)); p.sq = 1 - 0.07 * bump(t, 0.06, 0.07) + 0.09 * bump(t, 0.2, 0.14) - spr(t, 0.46, 0.12, 20, 8); p.sx = -0.1 * up; p.sz -= 0.07 * up; p.hx = -0.16 * up + 0.08 * sin(t * 9) * n; p.hz += 0.08 * up; ground(p, c);
      p.aRf = 0.1 + 2.85 * up; p.aRo = 0.12; p.eR = 0.9 * (1 - up) + 0.08 + 0.16 * (0.5 + 0.5 * sin(t * 9)) * n; reach(p, c, 'L', 0.36, 0.03, 0.1, 's', [1, 0, -0.9]); blend(p, up, F.happy); p.eye = 1 + 0.35 * up; p.mo = 0.3 + 0.5 * up - 0.25 * n; p.brow = 0.9 * up; soft(p, t, 28, 16, 0.12);
    },
    overheat(p, t, c) { // hlava jako papiňák: drží si ji, třes i tlak rostou
      p.yaw = 0; const k = seg(t, 0, 2.1), s = 0.25 + 0.75 * k * k, w = sin(t * 5 + t * t * 1.2), q = sin(t * 19) * s; lean(p, 0.8 * w); bend(p, p.lLf + 0.12 + 0.1 * k, p.lRf + 0.12 + 0.1 * k); p.sx = 0.1 - 0.14 * k; p.sz += 0.02 * q; p.hz += 0.09 * w * s + 0.035 * q; p.hx = 0.05 - 0.12 * k + 0.02 * sin(t * 16) * s; p.sq = 1 + 0.02 * sin(t * 9) * s + 0.045 * k; ground(p, c); reach(p, c, 'L', 0.31, 0.38 + 0.01 * q, 0.08, 'h', [1, 0, 0.2]); reach(p, c, 'R', -0.31, 0.38 - 0.01 * q, 0.08, 'h', [1, 0, 0.2]); F.shock(p); p.bang = 0.5; p.eye = 1.1 + 0.4 * k; p.brow = 0.3 + 0.7 * k; p.mo = 0.35 + 0.4 * k; p.wide = 0.6; p.snap = 28;
    },
    explode(p, t, c) { // výbuch ho vymrští, v letu se rozplácne do hvězdice, dopadne do dřepu
      p.yaw = 0; const k = seg(t, 0.02, 0.5), j = hop(k), o = es(t, 0, 0.12) * (1 - es(t, 0.42, 0.62)), l = bump(t, 0.56, 0.16); p.wy = j * 0.9; p.wz = 0.38 * es(t, 0, 0.35) * (1 - es(t, 0.55, 1)); bend(p, 0.12 + 0.7 * l, 0.1 + 0.6 * l); p.lLf += 0.35 * o; p.kL += 0.7 * o; p.lRf -= 0.25 * o; p.kR += 0.3 * o; p.lLo = 0.08 + 0.55 * o; p.lRo = 0.08 + 0.42 * o; ground(p, c); p.y *= 1 - o * 0.6; p.rx = -0.32 * o; p.rz = 0.22 * sin(PI * k); p.sq = 1 + 0.12 * bump(t, 0.12, 0.12) - spr(t, 0.5, 0.17, 18, 7); p.sx = -0.22 * o + 0.35 * l; p.hx = -0.3 * o + 0.2 * l; p.hz = 0.2 * o; p.aLo = 0.25 + 1.85 * o; p.aRo = 0.25 + 1.6 * o; p.aLf = 0.1 + 0.3 * o + 0.5 * l; p.aRf = 0.1 - 0.2 * o + 0.5 * l; p.eL = 0.3 + 0.2 * l; p.eR = 0.5; F.shock(p); p.snap = 32;
    },
    sooty(p, t, c) { // stojí jako sloup sazí, dvakrát pomalu mrkne a tiše se svěsí
      p.yaw = 0; const s = es(t, 1.05, 1.6), bl = bump(t, 0.5, 0.11) + bump(t, 0.8, 0.11) + bump(t, 1.62, 0.12); p.aLo = 0.62 - 0.36 * s; p.aRo = 0.62 - 0.32 * s; p.eL = p.eR = 0.12 + 0.2 * s; p.sx = -0.05 + 0.24 * s; p.hx = -0.03 + 0.24 * s; p.hz = 0.14 * es(t, 0.95, 1.25); bend(p, 0.05 + 0.16 * s, 0.03 + 0.14 * s); lean(p, 0.7 * s); breathe(p, t, 0.6); p.lid = bl; p.eye = 1.3 - 0.15 * s; p.pup = 0.6; p.mo = 0.12 * bump(t, 1.15, 0.2); p.wide = -0.5; p.px = 0.5 * glance(t - 0.95, 0.4, 3, 0.15) * (t > 0.95 ? 1 : 0); ground(p, c);
    },
    cough(p, t, c) { // nádech… khe-khe-khe, pěst u pusy, druhá ruka na hrudi
      p.yaw = 0; const T1 = frac(t / 1.25) * 1.25, i = win(T1, 0, 0.34, 0.16), k = bump(T1, 0.42, 0.1) + 0.85 * bump(T1, 0.62, 0.1) + 0.7 * bump(T1, 0.82, 0.1); lean(p, 0.5 * wob(t, 1.5, 0)); bend(p, p.lLf + 0.1 + 0.16 * k, p.lRf + 0.1 + 0.14 * k); p.sx = 0.18 - 0.2 * i + 0.3 * k; p.hx = -0.15 * i + 0.2 * k; p.hy = 0.05 * k; p.sq = 1 + 0.025 * i - 0.03 * k; reach(p, c, 'R', -0.06, 0.04, 0.4, 'h', [1, -0.8, 0]); reach(p, c, 'L', 0.13, 0.26 - 0.03 * k, 0.44, 's', [1, -0.5, -0.2]); p.mo = 0.15 + 0.25 * i + 0.55 * k; p.lid = 0.35 + 0.65 * min(1, k); p.brow = 0.5 * i; p.bang = -0.4; p.snap = 28; ground(p, c);
    },
    scared(p, t, c) { // uskočí do záklonu, ruce před sebe, kolena o sebe ťukají
      p.yaw = 0; const k = es(t, 0, 0.18), q = sin(t * 17), a = es(t, 0.1, 0.35); lean(p, -0.9 * k); bend(p, p.lLf + 0.4 * k + 0.05 * q * a, p.lRf + 0.3 * k - 0.05 * q * a); p.lLo = 0.04 - 0.05 * a * q; p.lRo = 0.04 + 0.05 * a * q; p.sq = 1 - 0.05 * bump(t, 0.06, 0.06) - spr(t, 0.12, 0.08, 16, 5); p.sx = -0.3 * k; p.sz += 0.015 * q * a; p.sy = 0.12 * k; p.hx = 0.18 * k; p.hy = -0.16 * k; p.hz += 0.02 * q; reach(p, c, 'L', 0.22, 0.6 + 0.012 * q, 0.52, 's', [1, -0.8, 0]); reach(p, c, 'R', -0.3, 0.5 - 0.012 * q, 0.5, 's', [1, -0.8, 0]); F.shock(p); p.mo = 0.65; p.wide = 0.8; p.snap = 26; ground(p, c);
    },
    pray(p, t, c) { // na kolena, sepnout ruce, hluboká poklona a zas vzhůru
      p.yaw = 0; const k = es(t, 0, 0.28), T1 = frac(max(0, t - 0.32) / 0.8), b = 0.5 - 0.5 * cos(2 * PI * T1), q = 0.012 * sin(t * 15) * (1 - b); blend(p, k, (z) => kneel(z, 0.3 + 0.75 * b, 0.16)); p.lLf += 0.5 * hop(k); p.kL += 0.5 * hop(k); p.lRf += 0.35 * hop(k); p.kR += 0.35 * hop(k); p.sx = -0.08 * k + 1.02 * b; p.hx = -0.2 * (1 - b) + 0.12 * b; ground(p, c); reach(p, c, 'L', 0.055, 0.5 + q, 0.62, 's', [1, -0.7, 0]); reach(p, c, 'R', -0.055, 0.5 + q, 0.62, 's', [1, -0.7, 0]); p.aLf += 0.85 * b; p.aRf += 0.85 * b; F.sad(p); p.py = 0.7 * (1 - b); p.lid = 0.2 + 0.6 * b; p.mo = 0.3 + 0.2 * abs(sin(t * 6)); p.snap = 18;
    },
    panicrun(p, t, c) { // pobíhá sem a tam s rukama nad hlavou; v otočce se přiklopýtne čelem k nám
      const w = 4.83, v = cos(w * t), a = 17 * t, k = es(t, 0, 0.2); p.yaw = PI / 2 * G.clamp(v * 2.1, -1, 1); p.wx = 1.15 * sin(w * t); const sp = 0.35 + 0.65 * min(1, abs(v) * 1.5); step(p, a, 0.65 * sp, 1.3 * sp, 0.12); ground(p, c); p.rz = 0; p.ry = -0.15 * cos(a) * sp; p.sx = 0.16 * sp - 0.1 * (1 - sp); p.sy = 0.2 * cos(a); p.sz = 0.1 * sin(a * 0.5); p.hx = -0.15; p.hz = 0.1 * sin(a * 0.5 + 1); p.hy = 0.2 * sin(t * 4.1);
      p.aLf = 2.6 + 0.32 * sin(t * 11); p.aRf = 2.6 - 0.32 * sin(t * 11 + 0.5); p.aLo = 0.42 + 0.14 * cos(t * 11); p.aRo = 0.42 - 0.14 * cos(t * 11); p.eL = 0.6 + 0.3 * cos(t * 11); p.eR = 0.6 - 0.3 * cos(t * 11 + 0.5); F.shock(p); p.mo = 0.7 + 0.25 * sin(t * 9); p.snap = 28; p.aLf *= 0.4 + 0.6 * k; p.aRf *= 0.4 + 0.6 * k;
    },
    crouchhide(p, t, c) { // k zemi, ruce přes hlavu; vystrčí nos, rozhlédne se a zase se schová
      p.yaw = 0; const k = es(t, 0, 0.28), e = win(t, 0.85, 1.75, 0.22), g = glance(t - 0.95, 0.4, 2, 0.16) * e, q = 0.01 * sin(t * 15) * (1 - e); bend(p, (1.95 - 0.35 * e) * k, (1.85 - 0.3 * e) * k); p.lLo = p.lRo = 0.05 + 0.18 * k; p.sx = (0.62 - 0.3 * e) * k + q; p.hx = 0.15 * k - 0.3 * e; p.hy = 0.55 * g; p.sy = 0.1 * g; ground(p, c); reach(p, c, 'L', 0.13, 0.58 - 0.05 * e, 0.06, 'h', [1, 0.1, 0.35]); reach(p, c, 'R', -0.13, 0.6 - 0.05 * e, 0, 'h', [1, 0.1, 0.35]); F.shock(p); p.mo = 0.12; p.pup = 0.5; p.lid = 0.85 - 0.95 * e; p.px = g * 0.8; p.snap = 22;
    },
    shakebox(p, t, c) { // třese routerem, přiloží ucho, nic… třese ještě víc
      const e = win(t, 0.95, 1.5, 0.18), s = es(t, 0, 0.2) * (1 - e) * (t > 1.5 ? 1.2 : 1), a = t * 14, q = sin(a) * s, r = cos(a) * s; lean(p, 0.4 * sin(a * 0.5) * s - 0.6 * e); bend(p, p.lLf + 0.14 + 0.03 * q, p.lRf + 0.14 + 0.03 * q); p.sx = 0.18 + 0.05 * q; p.sy = 0.05 * sin(a * 0.5) * s - 0.1 * e; p.hx = -0.05 - 0.05 * sin(a - 0.7) * s; p.hy = 0.35 * e; p.hz += -0.12 * e; ground(p, c); reach(p, c, 'L', 0.2, 1.62 + 0.08 * q, 0.78 + 0.05 * r, 'r', [1, -0.6, -0.1]); reach(p, c, 'R', -0.2, 1.62 + 0.08 * sin(a + 0.4) * s, 0.78 + 0.05 * r, 'r', [1, -0.6, -0.1]); F.angry(p); p.mo = 0.4 + 0.2 * q - 0.3 * e; p.brow = -0.5 + 0.9 * e; p.snap = 32;
    },
    hit(p, t, c) { // rozmach přes rameno a rána; prodleva, ať si ji užije
      const T1 = max(0, t - 0.2) % 0.5, up = t < 0.2 ? kf(t, [[0, 0.35], [0.09, 0.95], [0.2, -0.08, 'a']]) : kf(T1, [[0, -0.08], [0.08, 0], [0.3, 1, 'o'], [0.38, 1.03], [0.5, -0.08, 'a']]), h = bump(t < 0.2 ? 0.2 - t : min(T1, 0.5 - T1), 0, 0.09), d = 1 - up; lean(p, 0.8 * up - 0.6 * d); bend(p, 0.12 + 0.2 * d, 0.12 + 0.16 * d); p.sx = -0.06 + 0.42 * d; p.sy = -0.34 * up + 0.2 * d; p.hx = 0.04 - 0.08 * up + 0.06 * h; p.hy = 0.25 * up - 0.1 * d; p.sq = 1 - 0.035 * h + 0.02 * up; p.aRf = 1.3 + 1.5 * up; p.aRo = 0.18 + 0.12 * up; p.eR = 0.25 + 1.0 * up; p.aLf = 0.75 - 0.35 * d; p.aLo = 0.35; p.eL = 1.0; F.angry(p); p.mo = 0.35 + 0.5 * h; p.lid = 0.1 + 0.6 * h; p.snap = 34; ground(p, c);
    },
    sniffloor(p, t, c) { // po čtyřech s nosem u země jako stopař: doleva od sloupu a pozpátku zase zpět
      const w = 2.244, k = es(t, 0, 0.35), a = t * 9.5, n = sin(t * 14), S = max(0, sin(a)), R = max(0, -sin(a)); p.yaw = -PI / 2 * es(t, 0, 0.45); p.wx = -0.2 * k - 0.6 * (1 - cos(w * t)); const r = 1.22 * k; p.rx = r; p.rz = 0.05 * sin(a); p.lLf = r + (0.2 * cos(a)) * k; p.lRf = r - (0.2 * cos(a)) * k; p.kL = (1.72 + 0.12 * S) * k; p.kR = (1.72 + 0.12 * R) * k; p.lLo = p.lRo = 0.1; p.sx = 0.12 * k; p.sy = 0.07 * sin(a); p.hx = (-0.75 + 0.06 * n) * k; p.hy = 0.3 * sin(t * 3.1); p.hz = 0.1 * sin(t * 2.3); ground(p, c); if (k < 1) p.y += 0.12 * hop(k);
      reach(p, c, 'L', 0.24, 0.13 + 0.12 * R, 0.62 - 0.14 * cos(a), 'r', [1, 0, -0.4]); reach(p, c, 'R', -0.24, 0.13 + 0.12 * S, 0.62 + 0.14 * cos(a), 'r', [1, 0, -0.4]); F.sus(p); p.brow = 0.35 + 0.25 * n; p.wide = -0.3 * n; p.snap = 20;
    },
    hugphone(p, t, c) { // chová umírající telefon jako miminko
      p.yaw = 0; const w = sin(t * 2.6), k = es(t, 0, 0.35), st = 0.02 * sin(t * 5.2); lean(p, 1.1 * w); bend(p, p.lLf + 0.1, p.lRf + 0.1); p.sx = 0.06 * k; p.sz += 0.04 * w; p.hx = 0.28 * k; p.hz += 0.2 * k + 0.05 * w; p.hy = -0.1; reach(p, c, 'R', 0.05, 0.27, 0.47, 's', [1, -0.7, -0.1]); reach(p, c, 'L', -0.05, 0.4 + st, 0.52, 's', [1, -0.6, 0]); F.sad(p); p.lid = 0.75; p.mo = 0.15 + 0.08 * w; p.snap = 14; ground(p, c);
    },
    hypno(p, t, c) { // televize ho vtahuje: ruce stoupají jako náměsíčnému, tělo opisuje kruhy
      const k = es(t, 0, 0.5), a = t * 2.4, z = es(t, 0.7, 1.7); lean(p, sin(a) * k); p.rx = 0.04 * cos(a) * k; p.sx = 0.14 + 0.14 * k + 0.05 * cos(a); p.sz += -0.06 * sin(a - 0.5) * k; p.hz += -0.16 * sin(a - 0.9) * k; p.hx = -0.1 + 0.06 * cos(a - 0.9); p.aLf = 0.12 + 1.15 * z + 0.06 * sin(a); p.aRf = 0.12 + 1.0 * es(t, 0.9, 1.9) - 0.06 * sin(a); p.aLo = p.aRo = 0.12; p.eL = 0.2 + 0.1 * z; p.eR = 0.3; p.eye = 1 + 0.45 * k; p.pup = 0.6; p.px = cos(t * 5) * 0.9 * k; p.py = sin(t * 5) * 0.9 * k; p.mo = 0.35 * k; p.tong = 0.8 * z; p.lid = 0.12 * (1 - k); p.brow = 0.5 * k; ground(p, c);
    },
    electro(p, t, c) { // proud: vyletí do hvězdice a drnčí, každá končetina jinak
      p.yaw = 0; const k = es(t, 0, 0.08), s = sin(t * 47), r = sin(t * 41 + 1), w = sin(t * 9); p.wy = (0.17 + s * 0.02) * k; p.aLo = 0.14 + (1.35 + 0.16 * w) * k + s * 0.1; p.aRo = 0.14 + (1.35 - 0.16 * w) * k - r * 0.1; p.aLf = 0.1 + r * 0.06; p.aRf = 0.1 + s * 0.06; p.eL = 0.35 + r * 0.14 + 0.15 * w; p.eR = 0.35 + s * 0.14 - 0.15 * w; p.lLo = 0.42 * k + s * 0.06; p.lRo = 0.42 * k - r * 0.06; p.kL = 0.3 + 0.1 * r + 0.12 * w; p.kR = 0.3 + 0.1 * s - 0.12 * w; p.lLf = p.lRf = 0.15; p.rz = s * 0.035; p.sx = -0.08; p.hz = -r * 0.07 + 0.05 * w; p.hx = -0.12 + 0.03 * s; p.sq = 1 + 0.05 * bump(t, 0.07, 0.08) + 0.012 * r; F.shock(p); p.wide = 1; p.snap = 55;
    },
    redface(p, t, c) { // polkne, pálivo doputuje… tlak stoupá, nafukuje se a stojí na špičkách
      p.yaw = 0; const g = bump(t, 0.12, 0.12), k = es(t, 0.15, 1.15), q = sin(t * 18) * k; bend(p, 0.05 + 0.2 * g, 0.05 + 0.2 * g); p.sq = 1 - 0.03 * g + 0.09 * k + 0.008 * q; p.sx = 0.05 - 0.16 * k; p.sz = 0.015 * q; p.hx = 0.1 * g - 0.12 * k; p.hz = 0.02 * q; p.aLf = 0.2 + 0.3 * k; p.aRf = 0.2 + 0.3 * k; p.aLo = p.aRo = 0.3 + 0.55 * k; p.eL = 0.8 + 1.0 * k + 0.05 * q; p.eR = 0.8 + 1.0 * k - 0.05 * q; p.eye = 1 + 0.5 * k; p.pup = 1 - 0.5 * k; p.lid = 0.3 * g; p.brow = k; p.bang = -0.3; p.mo = 0.02; p.wide = -1 * k; p.snap = 26; ground(p, c);
    },
    breathfire(p, t, c) { // zaklonit… a chrlit: hlava zametá plamenem zleva doprava
      const w = es(t, 0, 0.14) * (1 - es(t, 0.12, 0.24)), k = es(t, 0.1, 0.24), e = es(t, 1.85, 2.15), a = sin(t * 3); p.yaw = PI / 2 * 0.75 - 0.2 * a * k; bend(p, 0.42 * k, 0.12); p.lRf = -0.2 * k; p.kR = 0.35 * k; p.sx = -0.3 * w + (0.34 + 0.05 * a) * k - 0.12 * e; p.hx = -0.3 * w - 0.2 * k + 0.05 * sin(t * 11) * k; p.hz = 0.07 * a; p.aLo = 0.3 + 0.55 * k; p.aRo = 0.3 + 0.6 * k; p.aLf = 0.1 - 0.62 * k + 0.05 * sin(t * 10); p.aRf = 0.1 - 0.55 * k - 0.05 * sin(t * 10); p.eL = 0.5; p.eR = 0.6; F.shock(p); p.mo = 0.3 + (1 - 0.45 * e) * k; p.lid = 0.45; p.sq = 1 + 0.05 * w - 0.02 * k; p.snap = 26; ground(p, c);
    },
    spikehair(p, t, c) { // ztuhlý se zježenými vlasy, sem tam ho ještě cukne
      p.yaw = 0; const z = (m) => bump(t, m, 0.09), q = z(0.28) + z(0.55) + z(0.62 + 0.4) + z(1.35) + z(1.72), s = sin(t * 21) * (0.3 * Math.exp(-3 * t) + 0.35 * q); p.aLo = 0.55 + 0.12 * q; p.aRo = 0.55 + 0.05 * q; p.aLf = 0.05; p.eL = 0.1 + 0.3 * z(0.28) + 0.3 * z(1.35); p.eR = 0.1 + 0.45 * z(0.55) + 0.35 * z(1.02); bend(p, 0.04 + 0.12 * z(1.02), 0.04 + 0.12 * z(0.28)); p.lLo = p.lRo = 0.14; p.sx = -0.05; p.sz = 0.03 * s; p.hz = 0.09 * s + 0.1 * z(0.55) - 0.1 * z(1.35); p.hy = 0.1 * z(1.02); p.lid = 0.95 * bump(t, 0.8, 0.1) + 0.5 * z(1.35); p.eye = 1.38; p.pup = 0.5; p.mo = 0.2; p.wide = 1; p.brow = 1; ground(p, c); soft(p, t, 26, 14, 0.2);
    },
    blown(p, t, c) { // vichr z větráku: opírá se do něj, klouže dozadu, ruce i tváře vlají
      p.yaw = PI * 0.75; const k = es(t, 0, 0.16), g = 0.8 + 0.2 * wob(t, 6, 1), f = sin(t * 14); p.wx = -0.5 * es(t, 0.05, 1.3); p.rx = -0.14 * k * g; p.lLf = 0.35 * k; p.kL = 0.18; p.lRf = -0.02; p.kR = 0.42 * k; p.sx = -0.16 * k * g; p.sz = 0.05 * f; p.hx = -0.26 * k - 0.04 * f; p.hz = 0.06 * sin(t * 11); ground(p, c); p.aLf = 1.45 + 0.13 * f + 0.2 * g; p.aRf = 1.35 - 0.13 * sin(t * 14 + 0.9) + 0.2 * g; p.aLo = 0.42 + 0.1 * sin(t * 10); p.aRo = 0.42 - 0.1 * sin(t * 10); p.eL = 0.55 + 0.18 * sin(t * 12); p.eR = 0.7 - 0.18 * sin(t * 12); p.lid = 1; p.mo = 0.85 + 0.12 * f; p.wide = 0.5 + 0.4 * f; soft(p, t, 26, 18, 0.12);
    },
    ghost(p, t, c) { // moučné strašidlo: vznáší se s nataženými pařáty a houká
      const a = t * 2.6, w = sin(a); p.yaw = 0.45 * sin(a * 0.8); p.wx = -0.5 * (1 - es(t, 0, 1.8)) + 0.12 * w; p.wy = 0.1 * es(t, 0, 0.4) * (0.8 + 0.4 * sin(t * 3.4)); p.lLf = 0.06; p.kL = 0.28 + 0.12 * sin(t * 3.4); p.lRf = -0.08; p.kR = 0.42 - 0.12 * sin(t * 3.4); p.rx = 0.05; p.sz = 0.09 * w; p.hz = 0.14 * sin(a - 0.7); p.hx = -0.1; p.aLf = 1.6 + 0.16 * sin(t * 3.4 - 0.4); p.aRf = 1.6 - 0.16 * sin(t * 3.4 + 0.3); p.aLo = p.aRo = 0.12; p.eL = 0.35 + 0.14 * sin(t * 4.2); p.eR = 0.35 - 0.14 * sin(t * 4.2); F.shock(p); p.mo = 0.55 + 0.3 * sin(t * 4.2); const y = p.wy; ground(p, c); p.wy = y; p.snap = 12;
    },
    sneeze(p, t, c) { // há… hááá… PČÍK! odhodí ho dozadu, pak si utře nos
      p.yaw = 0; const i = kf(t, [[0, 0], [0.16, 0.55], [0.23, 0.45], [0.43, 1.1], [0.47, 1.1], [0.55, -0.1, 'a']]), d = kf(t, [[0.46, 0], [0.55, 1, 'a'], [0.72, 0.85], [1.05, 0]]), n = win(t, 0.95, 1.6, 0.2), r = sin((t - 0.95) * 11) * n; bend(p, 0.05 + 0.5 * d, 0.05 + 0.42 * d); p.wz = -0.28 * es(t, 0.5, 0.68) * (1 - es(t, 0.9, 1.4)); p.sx = -0.26 * i + 0.85 * d; p.hx = -0.4 * i + 0.45 * d + 0.06 * n; p.hy = 0.1 * r; p.sq = 1 + 0.05 * i - 0.09 * d; ground(p, c); p.aLo = 0.25 + 0.25 * max(0, i) + 0.5 * d; p.aLf = 0.1 - 0.7 * d; p.eL = 0.7; reach(p, c, 'R', -0.12, 0.42 + 0.06 * i, 0.52, 's', [1, -0.7, 0]); blend(p, d * (1 - n), (q) => { q.aRf = -0.3; q.aRo = 0.65; q.aRt = 0; q.eR = 1.1; }); blend(p, n, (q) => reach(q, c, 'R', 0.02 + 0.07 * r, 0.19, 0.4, 'h', [1, -0.3, 0])); p.lid = 0.1 + 0.6 * max(0, i) + 0.9 * d; p.mo = 0.1 + 0.6 * max(0, i) + 0.75 * d; p.brow = 0.8 * max(0, i); p.bang = -0.4; p.snap = 32;
    },
    buttonsfast(p, t, c) { // mlátí do všech tlačítek naráz, hlava nestíhá
      const a = t * 11.5, g = glance(t, 0.42, 3, 0.2), h = glance(t + 0.2, 0.46, 8, 0.2), L = abs(sin(a)), R = abs(sin(a + 1.2)), k = es(t, 0, 0.2); lean(p, g); bend(p, p.lLf + 0.16 + 0.05 * L, p.lRf + 0.16 + 0.05 * R); p.sx = 0.27 + 0.03 * L; p.sy = 0.12 * h; p.sz += 0.03 * (L - R); p.hx = 0.02; p.hy = 0.3 * glance(t - 0.08, 0.42, 3, 0.2); p.hz += 0.08 * h; ground(p, c); reach(p, c, 'L', 0.27 + 0.17 * g, 1.15 + 0.24 * L * k, 0.8, 'r', [1, -0.3, -0.3]); reach(p, c, 'R', -0.27 + 0.17 * h, 1.15 + 0.24 * R * k, 0.8, 'r', [1, -0.3, -0.3]); F.shock(p); p.mo = 0.5 + 0.25 * sin(t * 8); p.px = g * 0.7; p.snap = 34;
    },
    vibrate(p, t, c) { // drnčí jako mobil na stole a pomalu se u toho sune
      p.yaw = 0.25 * sin(t * 1.7); const e = (0.35 + 0.65 * (0.5 + 0.5 * sin(t * 5.2))) * (1 - 0.5 * es(t, 1.2, 1.8)), s = sin(t * 45) * e; p.wx = s * 0.022 + 0.1 * sin(t * 1.75); p.rz = s * 0.022; p.hz = -s * 0.04 + 0.1 * sin(t * 2.6); p.hx = 0.04 * sin(t * 39) * e; bend(p, 0.16, 0.13); p.aLo = 0.42 + 0.03 * s; p.aRo = 0.42 - 0.03 * s; p.eL = p.eR = 0.35; p.sq = 1 + 0.01 * s; F.dizzy(p, t); p.wide = 0.6 * sin(t * 13); p.snap = 50; ground(p, c);
    },
    stuckfeet(p, t, c) { // přilepené podrážky: kyvadlo dopředu – dozadu, rozmach roste
      p.yaw = PI / 2; const A = 0.3 + 0.2 * seg(t, 0, 2.6), w = 5.2, k = sin(w * t) * es(t, 0, 0.25), a = A * k, wm = t * 7; p.rx = a; p.lLf = p.lRf = 0.08 + 0.12 * max(0, -k); p.kL = 0.1 + 0.26 * max(0, -k); p.kR = 0.08 + 0.22 * max(0, -k); ground(p, c); p.wx = 0.8 * sin(a); p.sx = 0.24 * k + 0.05; p.sz = 0.05 * sin(wm); p.hx = -0.3 * k; p.aLf = 1.3 - 1.0 * k + 0.5 * sin(wm); p.aRf = 1.3 - 1.0 * k + 0.5 * sin(wm + 2.2); p.aLo = 0.55 + 0.3 * cos(wm); p.aRo = 0.55 + 0.3 * cos(wm + 2.2); p.eL = 0.35; p.eR = 0.45; p.sq = 1 + 0.03 * abs(k); F.shock(p); p.mo = 0.55 + 0.4 * abs(k); p.snap = 26;
    },
    faceplant(p, t, c) { // kácí se jako strom, odrazí se od břicha, nohy doplácnou až po něm
      p.yaw = PI / 2; const k = Math.pow(seg(t, 0, 0.36), 1.8), th = PI / 2 * k, b = abs(spr(t, 0.36, 0.13, 14, 6)), up = bump(t, 0.58, 0.2); p.rx = th; p.y = lieY(th) + b * 0.7; p.wx = 0.42 * k; p.sx = -0.1 * k - 0.35 * b; p.hx = -0.45 * k * (1 - es(t, 0.3, 0.42)) - 0.12; p.aLf = 1.2 + 1.45 * k; p.aRf = 1.0 + 1.55 * k; p.aLo = 0.35 + 0.3 * k; p.aRo = 0.35 + 0.42 * k; p.eL = 0.3; p.eR = 0.55; p.lLf = -0.45 * up; p.kL = 0.06 + 0.75 * up; p.lRf = -0.3 * bump(t, 0.65, 0.2); p.kR = 0.06 + 0.6 * bump(t, 0.65, 0.2) + 0.25 * bump(t, 1.0, 0.12); p.lLo = p.lRo = 0.14 + 0.1 * k; p.lid = 0.1 + 0.9 * es(t, 0.28, 0.38); p.mo = 0.6; p.eye = 1.2; p.snap = 30;
    },
    slip(p, t, c) { // podjedou mu nohy, salto vzad a žuch na záda
      p.yaw = PI / 2; const k = seg(t, 0.06, 0.95), f = kf(k, [[0, 0], [0.18, 0.1, 'a'], [0.86, 0.93, 'l'], [1, 1, 'd']]), fl = es(t, 0, 0.14) * (1 - es(t, 0.84, 1)), b = abs(spr(t, 0.95, 0.15, 13, 5.5)), up = bump(t, 1.16, 0.22), tk = win(t, 0.18, 0.72, 0.18), a = t * 13; p.rx = -(PI / 2 + 2 * PI) * f; p.wy = hop(k) * 1.55; p.wx = 0.25 * es(t, 0, 0.5); p.y = lieY(PI / 2, true) * es(t, 0.5, 0.95) + b * 0.7; p.aLo = 1.45 - 0.2 * tk; p.aRo = 1.3 - 0.2 * tk; p.aLf = 0.65 * sin(a) * fl - 0.05; p.aRf = 0.65 * sin(a + 2) * fl - 0.05; p.eL = p.eR = 0.35; p.lLf = 0.85 * fl + 0.55 * tk + 0.8 * up; p.kL = 1.1 * tk + 0.35 * up; p.lRf = 0.45 * fl + 0.75 * tk + 0.55 * bump(t, 1.22, 0.22); p.kR = 1.0 * tk + 0.3 * up; p.lLo = p.lRo = 0.18; p.sx = 0.3 * tk - 0.1 * (1 - tk) * fl + 0.12 * up; p.hx = 0.12 + 0.2 * tk + 0.2 * up; F.shock(p); blend(p, es(t, 1.15, 1.5), (q) => { F.dizzy(q, t); }); p.snap = 34;
    },
    shake(p, t, c) { // otřepe se jako pes: začne v bocích, dojede přes ramena až do tváří
      p.yaw = 0; const e = win(t, 0.08, 1.05, 0.25), a = t * 15.5, k = es(t, 1.05, 1.3); bend(p, 0.26 * e + 0.08, 0.26 * e + 0.08); p.ry = 0.12 * sin(a) * e; p.lLo = p.lRo = 0.05 + 0.1 * e; p.sy = 0.24 * sin(a - 0.6) * e; p.sz = 0.05 * sin(a - 0.6) * e; p.sx = 0.18 * e - 0.05 * k; p.hy = 0.5 * sin(a - 1.4) * e; p.hz = 0.16 * sin(a - 1.0) * e; p.hx = 0.08 * e - 0.1 * k; p.aLo = 0.2 + 0.4 * e + 0.12 * sin(a - 1.2) * e; p.aRo = 0.2 + 0.4 * e - 0.12 * sin(a - 1.2) * e; p.eL = p.eR = 0.35; p.lid = 0.15 + 0.85 * e; p.wide = 0.9 * sin(a - 1.8) * e; p.mo = 0.12 + 0.25 * e + 0.2 * k; p.brow = 0.3 * k; p.snap = 34; ground(p, c);
    },
    chairfall(p, t, c) { // křeslo zmizí: zaviset ve vzduchu, žuch na zadek, nohy nahoru, omámeně se rozhlédne
      p.yaw = 0; const k = Math.pow(seg(t, 0.06, 0.26), 2), b = abs(spr(t, 0.26, 0.15, 14, 6)), up = bump(t, 0.42, 0.24), s = es(t, 0.65, 1.0), g = glance(t - 0.9, 0.55, 2, 0.25) * es(t, 0.8, 1); sit(p); p.y = -0.4 - 0.25 * k + b * 0.7; p.lLf = 1.45 + 0.7 * up; p.lRf = 1.45 + 0.5 * bump(t, 0.48, 0.24); p.kL = 1.4 - 1.25 * k + 0.35 * up; p.kR = 1.4 - 1.1 * k + 0.3 * up; p.lLo = p.lRo = 0.14 + 0.16 * k; p.sx = -0.15 - 0.3 * up + 0.22 * s; p.sq = 1 - spr(t, 0.26, 0.12, 18, 7); p.hx = 0.1 - 0.2 * up + 0.05 * s; p.hy = 0.42 * g; p.hz = 0.1 * g; const o = win(t, 0.04, 0.75, 0.16); p.aLo = 0.35 + 1.35 * o; p.aRo = 0.35 + 1.15 * o; p.aLf = 0.2 + 0.3 * o - 0.35 * s; p.aRf = 0.2 + 0.2 * o - 0.4 * s; p.eL = p.eR = 0.3; F.shock(p); p.mo = 1 - 0.7 * s; p.lid = -0.2 + 0.4 * s; p.px = 0.6 * g; p.snap = 30;
    },
    wrapped(p, t, c) { // smotaný do kabelů: škube rameny, funí, zkusí to znovu
      p.yaw = 0; const b = 0.35 + 0.65 * (0.5 + 0.5 * sin(t * 2.7 - 1)), a = t * 9.5, h = es(t, 0, 0.2); p.sz = 0.13 * sin(a) * b; p.sy = 0.24 * sin(a * 0.73 + 0.5) * b; p.sx = 0.05 + 0.08 * sin(a * 0.5) * b; p.hz = -0.14 * sin(a - 0.7) * b; p.hy = 0.22 * sin(a * 0.73 - 0.4) * b; p.hx = -0.06 - 0.06 * b; p.rz = 0.03 * sin(a * 0.5); bend(p, 0.1 + 0.1 * max(0, sin(a * 0.5)), 0.1 + 0.1 * max(0, -sin(a * 0.5))); p.lLo = p.lRo = 0; p.lLo -= p.rz; p.lRo += p.rz; p.aLo = p.aRo = c.maz ? 0.02 : 0.1; p.aLf = p.aRf = 0; p.eL = p.eR = 0.08; p.sq = 1 + 0.05 * bump(t, 0.1, 0.1) + 0.012 * sin(a) * b; F.shock(p); p.mo = 0.12 + 0.12 * b; p.wide = 1; p.brow = 0.6; p.lid = 0.1 + 0.4 * b; p.px = 0.6 * glance(t, 0.7, 2, 0.2); p.snap = 24; ground(p, c); p.eL *= h;
    },
    hopwrapped(p, t, c) { // skáče v kokonu snožmo; při dopadu se zapotácí
      C.wrapped(p, t, c); const u = frac(t / 0.433), j = hop(seg(u, 0.24, 0.94)), s = ez(max(0, 1 - abs(u < 0.6 ? u - 0.08 : u - 1.08) / 0.19)), k = es(t, 0, 0.15), v = cos(t * 2.417); p.wx = sin(t * 2.417) * 0.6; bend(p, 0.1 + 0.42 * s + 0.1 * j); p.rz = -0.07 * v * k; p.lLo = -p.rz * 0.4; p.lRo = p.rz * 0.4; p.sz = p.sz * 0.4 + 0.1 * v * k; p.sx = 0.08 + 0.12 * s; p.hx = -0.08 + 0.12 * s; p.sq = 1 - 0.08 * s + 0.06 * j; ground(p, c); p.wy = j * 0.33 * k; p.mo = 0.15 + 0.3 * j; p.snap = 28;
    },
    launch(p, t, c) { // pružina: dřep, vystřelí, hlavou do stropu, kope nohama… a pomalu vyklouzává
      p.yaw = 0; const w = bump(t, 0.05, 0.07), k = seg(t, 0.07, 0.46), h = es(t, 0.5, 0.75), e = es(t, 1.85, 2.3), a = t * 8.5, kick = h * (0.75 + 0.25 * sin(t * 2)) * (1 - 0.6 * e); p.wy = 1.15 * (1 - (1 - k) * (1 - k)) + 0.025 * sin(t * 6) * h - 0.14 * e; p.sq = 1 - 0.1 * w + 0.17 * bump(t, 0.24, 0.2) - spr(t, 0.46, 0.2, 18, 6) + 0.05 * e; p.rz = 0.07 * sin(t * 3.1) * h; bend(p, 0.6 * w); p.lLf += 0.05 + 0.5 * sin(a) * kick; p.kL += 0.12 + 0.5 * max(0, -cos(a)) * kick; p.lRf += 0.05 - 0.5 * sin(a) * kick; p.kR += 0.12 + 0.5 * max(0, cos(a)) * kick; p.lLo = p.lRo = 0.08; p.hx = 0.36 * es(t, 0.42, 0.52); p.hz = 0.08 * sin(t * 4) * h;
      p.aLf = p.aRf = 0.15; p.aLo = p.aRo = 0.24; p.eL = p.eR = 0.2; const s = 0.5 + 0.5 * sin(t * 6); blend(p, h * (1 - e), (q) => { reach(q, c, 'L', 0.42, 0.92 + 0.05 * s, 0.06, 's', [1, 0.2, 0.2]); reach(q, c, 'R', -0.42, 0.97 - 0.05 * s, 0.06, 's', [1, 0.2, 0.2]); }); blend(p, e, (q) => { q.aLf = q.aRf = 0.3; q.aLo = 1.1; q.aRo = 1.0; }); F.shock(p); p.lid = -0.2 + bump(t, 0.5, 0.12); p.snap = 30;
    },
    splat(p, t, c) { // plácne sebou na břicho do hvězdice, odskočí, poslední zacuká nožka
      p.yaw = 0; const k = seg(t, 0, 0.2), f = es(t, 0, 0.19), b = t > 0.2 ? abs(spr(t, 0.2, 0.15, 13, 5.5)) : 0, o = es(t, 0, 0.18), up = bump(t, 0.4, 0.2); p.wy = 1.03 * (1 - k * k); p.rx = PI / 2 * f; p.y = lieY(PI / 2) * f + b * 0.75; p.sq = 1 + 0.06 * bump(t, 0.1, 0.1); p.sx = -0.08 - 0.3 * b; p.hx = -0.2 + 0.1 * es(t, 0.2, 0.3) - 0.5 * b; p.hz = 0.25 * es(t, 0.3, 0.6); p.aLo = 0.3 + 1.35 * o; p.aRo = 0.3 + 1.2 * o; p.aLf = 0.25 - 0.35 * up; p.aRf = 0.25 - 0.3 * bump(t, 0.45, 0.2); p.eL = 0.25; p.eR = 0.55; p.lLo = 0.1 + 0.45 * o; p.lRo = 0.1 + 0.38 * o; p.lLf = -0.35 * up; p.kL = 0.06 + 0.5 * up; p.lRf = -0.25 * bump(t, 0.46, 0.2); p.kR = 0.06 + 0.4 * bump(t, 0.46, 0.2) + 0.5 * bump(t, 0.92, 0.1); p.lid = 0.1 + 0.9 * es(t, 0.12, 0.22); p.mo = 0.5; p.snap = 34;
    },
    facepalm(p, t, c) { // rozmach, plesk, a dlaň pomalu sjede po tváři
      p.yaw = 0; const k = kf(t, [[0, 0], [0.12, -0.25], [0.26, 1, 'a']]), h = bump(t, 0.27, 0.1), d = es(t, 0.6, 1.15); lean(p, -0.8 * es(t, 0, 0.4)); p.sx = 0.05 - 0.08 * bump(t, 0.12, 0.1) + 0.14 * es(t, 0.24, 0.6); p.hx = 0.05 - 0.15 * bump(t, 0.13, 0.12) + 0.28 * es(t, 0.2, 0.32) - 0.08 * d; p.hy = 0.12 * sin(t * 7) * es(t, 0.4, 0.6); p.hz -= 0.04; p.aRf = 0.6; p.aRo = 0.5; p.eR = 1.4; blend(p, max(0, k), (q) => reach(q, c, 'R', -0.02, 0.36 - 0.17 * d, 0.36, 'h', [1, -0.35, 0.1])); p.aRo += 0.3 * max(0, -k) * 4; p.aLo = 0.2; p.eL = 0.3; F.sad(p); p.lid = es(t, 0.15, 0.26); p.mo = 0.25 + 0.3 * h; p.sq = 1 - 0.03 * h; p.snap = 26; ground(p, c);
    },
    admire(p, t, c) { // nevěřícně si prohlíží modré ruce, jednu po druhé a obě naráz
      p.yaw = 0; const x = kf(t, [[0, 0], [0.3, -1], [0.55, -1], [0.85, 1], [1.1, 1], [1.35, 0]]), e = es(t, 0.95, 1.3); lean(p, x * 0.6); p.sx = 0.06; p.hx = 0.16 - 0.12 * e; p.hy = x * 0.22; p.hz += x * 0.1; reach(p, c, 'R', -0.2 + 0.03 * sin(t * 6), 0.42 + 0.16 * max(0, -x) + 0.12 * e, 0.55, 's', [1, -0.9, 0]); reach(p, c, 'L', 0.2 + 0.03 * sin(t * 6 + 1), 0.42 + 0.16 * max(0, x) + 0.12 * e, 0.55, 's', [1, -0.9, 0]); F.sus(p); p.brow = 0.4 + 0.6 * e; p.lid = 0.25 - 0.3 * e; p.eye = 1.05 + 0.3 * e; p.px = x * 0.5; p.py = -0.3; p.mo = 0.08 + 0.35 * e; p.snap = 16; ground(p, c);
    },
    shakefist(p, t, c) { // hrozí slunci: tři zahrožení, dupnutí, druhá pěst na pomoc
      p.yaw = 0; const k = es(t, 0, 0.25), w = 0.55 + 0.45 * sin(t * 3.4), q = sin(t * 12.5) * k * w, b = win(t, 1.15, 2.2, 0.25), s = bump(t, 1.1, 0.16); lean(p, 0.8 - 1.6 * b); p.lRf += 0.5 * s; p.kR += 0.8 * s; p.sx = -0.15 * k + 0.05 * q; p.sy = 0.12 - 0.2 * b; p.hx = -0.3 * k + 0.04 * sin(t * 12.5 - 0.8); p.hy = 0.08 * sin(t * 2.6); p.aRf = 0.3 + 2.15 * k + 0.1 * q; p.aRo = 0.3; p.eR = 0.95 + 0.38 * q; reach(p, c, 'L', 0.36, 0.03, 0.1, 's', [1, 0, -0.9]); blend(p, b, (z) => { z.aLf = 2.3 - 0.1 * q; z.aLo = 0.3; z.aLt = 0; z.eL = 0.95 - 0.38 * q; }); F.angry(p); p.mo = 0.45 + 0.4 * abs(sin(t * 6.3)); p.py = 0.6; p.snap = 26; ground(p, c);
    },
    scrub(p, t, c) { // drhne modrou z obličeje, podpaží, zase z obličeje – nejde to dolů
      p.yaw = 0; const n = win(t, 0.85, 1.45, 0.18), a = t * 12.5, s = sin(a) * es(t, 0, 0.15), b = sin(a - 0.5); lean(p, 0.8 * sin(t * 4)); bend(p, p.lLf + 0.16, p.lRf + 0.16); p.sx = 0.12; p.sy = 0.06 * b; p.hz += 0.06 * b * (1 - n) + 0.15 * n; p.hy = 0.35 * n; p.hx = 0.1; reach(p, c, 'L', 0.14, 0.24 + 0.085 * s, 0.35, 'h', [1, -0.5, 0.1]); reach(p, c, 'R', -0.14, 0.24 - 0.085 * s, 0.35, 'h', [1, -0.5, 0.1]); blend(p, n, (q) => { q.aLf = 0.4; q.aLo = 1.55; q.aLt = 0; q.eL = 1.5; reach(q, c, 'R', 0.36, 0.36 + 0.07 * s, 0.2, 's', [1, -0.6, 0.3]); }); F.angry(p); p.lid = 1 - 0.7 * n; p.mo = 0.3 + 0.15 * s; p.snap = 30; ground(p, c);
    },
    polka(p, t, c) { // tělo tančí polku proti své vůli: poskok, koleno, pata, ruce v bok
      const a = t * 8.8, u = frac(a / (2 * PI)), L = [[0, 0], [0.12, 0.65], [0.25, 1], [0.38, 0.55], [0.5, 0], [0.75, 0]], l = max(0, cyc(u, L)), r = max(0, cyc(frac(u + 0.5), L)), j = abs(sin(a)), s = ez(1 - j), k = es(t, 0, 0.3), arm = es(frac(t / 2.86) * 2.86, 1.3, 1.6) * (1 - es(frac(t / 2.86) * 2.86, 2.65, 2.86)); p.yaw = 0.45 * sin(t * 4.4); p.wx = sin(t * 2.356) * 0.7; p.wy = j * 0.17 * k; bend(p, 0.1 + 0.3 * s, 0.1 + 0.3 * s); p.lLf += 1.05 * l * k; p.kL += 1.25 * l * k; p.lRf += 1.05 * r * k; p.kR += 1.25 * r * k; p.lLo += 0.12 * l; p.lRo += 0.12 * r; p.rz = 0.05 * (l - r); p.sz = -0.12 * (l - r); p.sx = 0.03 + 0.08 * s; p.hz = 0.14 * (l - r); p.hx = -0.08 + 0.07 * s; p.sq = 1 - 0.05 * s + 0.03 * j; const y = p.wy; ground(p, c); p.wy = y; both(p, c, 0.36, 0.03, 0.1, 's', [1, 0, -0.7]); blend(p, arm, (q) => { q.aLf = 2.75; q.aLo = 0.3; q.aLt = 0; q.eL = 0.7 + 0.35 * sin(a); }); F.shock(p); p.wide = 1; p.mo = 0.45 + 0.2 * s; p.snap = 28;
    },
    rocketride(p, t, c) { // start s kadibudkou, nahoře chvíle beztíže, a střemhlav zpátky
      p.yaw = 0; const k = seg(t, 0, 1.4), d = seg(t, 2.6, 3.55), z = win(t, 1.1, 2.9, 0.4), f = es(t, 2.55, 2.85), q = sin(t * 14), l = es(t, 3.5, 3.6); p.wy = ez(k) * 9 - ez(d) * 9; p.wx = 0.05 * sin(t * 3); sit(p, 0.06); p.y += 0.14 * z * (0.8 + 0.2 * sin(t * 4)) + 0.05 * f; p.rz = q * 0.07 * (1 - 0.5 * z); p.lLf += 0.12 * sin(t * 5) * z; p.lRf -= 0.12 * sin(t * 5) * z; p.kL -= 0.35 * z; p.kR -= 0.25 * z; p.lLo = p.lRo = 0.2; p.sx = -0.05 - 0.1 * k * (1 - z) + 0.12 * f; p.hx = 0.18 * (1 - z) * k - 0.3 * f; p.hz = -0.05 * q + 0.12 * sin(t * 2.7) * z; p.sq = 1 - 0.07 * bump(t, 0.12, 0.14) + 0.06 * f - 0.12 * l;
      both(p, c, 0.4, 0.1, 0.12, 's', [1, 0.2, -0.6]); blend(p, 1 - (1 - z) * (1 - f), (x) => { x.aLf = 1.7 + 0.9 * f + 0.2 * sin(t * 4); x.aRf = 1.7 + 0.9 * f - 0.2 * sin(t * 4 + 1); x.aLo = x.aRo = 0.65; x.aLt = x.aRt = 0; x.eL = 0.5 + 0.1 * q; x.eR = 0.6 - 0.1 * q; }); F.shock(p); p.mo = 0.8 + 0.2 * sin(t * 9); p.snap = 28;
    },
    levitate(p, t, c) { // pyramida ho zvedá a roztáčí, on máchá rukama po rovnováze
      const k = es(t, 0, 1.2), w = sin(t * 3.3), a = t * 5; C.meditate(p, t, c); p.wy = k * 1.0 + sin(t * 3) * 0.07 * k; p.yaw = flips + kf(t, [[0, 0], [3.2, 4 * PI, 'a']]); p.rz = 0.1 * w * k; p.rx = 0.07 * cos(t * 2.7) * k; p.sz = -0.12 * w * k; p.hz = 0.1 * w; p.hx = -0.1; blend(p, es(t, 0.15, 0.7), (q) => { q.aLf = 0.35 + 0.35 * sin(a); q.aRf = 0.35 + 0.35 * sin(a + 2); q.aLo = 1.15 + 0.3 * cos(a); q.aRo = 1.15 + 0.3 * cos(a + 2); q.aLt = q.aRt = 0; q.eL = 0.45; q.eR = 0.55; }); blend(p, es(t, 0, 0.3), F.shock); p.lid = 1 - es(t, 0, 0.12); p.mo = 0.5 + 0.25 * sin(t * 4); p.snap = 20;
    },
    ridefast(p, t, c) { // pedály převzaly velení: nohy víří, zadek nadskakuje, drží se jen řídítek
      const k = es(t, 0, 0.6), q = sin(t * 13), f = c.fast; c.fast = 20; C.ride(p, t, c); c.fast = f; p.y += 0.05 * k * abs(sin(t * 7)); p.rz = 0.04 * q * k; p.sx = 0.5 - 0.22 * k; p.sz += 0.05 * sin(t * 6) * k; p.hx = -0.3 - 0.1 * k; p.hz = 0.12 * sin(t * 6 + 1) * k; p.aLf = 1.05 + 0.18 * k; p.aRf = 1.05 + 0.18 * k; p.eL = 0.28 - 0.15 * k + 0.05 * q; p.eR = 0.28 - 0.15 * k - 0.05 * q; blend(p, es(t, 0, 0.2), F.shock); p.mo = 0.7 + 0.25 * q; p.snap = 34;
    },
    ejected(p, t, c) { // přes řídítka: salto s máváním, dopad na břicho a kousek po něm doklouže
      const k = seg(t, 0, 1.15), f = kf(k, [[0, 0], [0.14, 0.06, 'a'], [0.88, 0.95, 'l'], [1, 1, 'd']]), fl = es(t, 0, 0.16) * (1 - es(t, 1.02, 1.18)), tk = win(t, 0.3, 0.9, 0.2), b = abs(spr(t, 1.15, 0.12, 14, 6)), up = bump(t, 1.38, 0.2), a = t * 12; p.yaw = PI / 2; p.wy = hop(k) * 0.95; p.wx = k * 1.85 + 0.15 * (1 - Math.pow(1 - seg(t, 1.15, 1.6), 2)); p.rx = (PI * 2 + PI / 2) * f; p.y = lieY(PI / 2) * es(t, 0.6, 1.15) + b * 0.7; p.aLo = 1.35 - 0.3 * tk; p.aRo = 1.25 - 0.3 * tk; p.aLf = 0.4 + 0.6 * sin(a) * fl - 0.35 * up; p.aRf = 0.4 + 0.6 * sin(a + 2) * fl - 0.3 * up; p.eL = 0.3; p.eR = 0.45; p.lLo = p.lRo = 0.3; p.lLf = 0.7 * tk - 0.4 * up; p.kL = 0.1 + 1.0 * tk + 0.6 * up; p.lRf = 0.5 * tk - 0.3 * bump(t, 1.45, 0.2); p.kR = 0.1 + 0.9 * tk + 0.5 * bump(t, 1.45, 0.2); p.sx = 0.25 * tk - 0.25 * b; p.hx = -0.15 + 0.2 * tk - 0.4 * b; F.shock(p); p.lid = -0.2 + 1.15 * es(t, 1.08, 1.2); p.snap = 34;
    },

    // ================================================================ CHYCENÍ
    lecture(p, t, c) { // káže: hrozí prstem, ruce v bok, ukáže k zemi, a znovu
      const T1 = frac(t / 3.6) * 3.6, h = win(T1, 1.35, 2.35, 0.25), d = win(T1, 2.3, 3.5, 0.25), n = sin(t * 7.6), g = glance(t, 0.95, 5), pk = bump(T1, 2.62, 0.13) + bump(T1, 2.95, 0.13); lean(p, 0.7 * g); bend(p, p.lLf + 0.08 * pk, p.lRf + 0.08 * pk); p.sx = 0.18 + 0.06 * sin(t * 3.1) + 0.14 * d - 0.1 * h; p.sy = 0.08 * g; p.hx = 0.05 + 0.05 * n - 0.08 * h; p.hz += 0.07 * g; p.hy = 0.1 * n * h;
      reach(p, c, 'R', -0.2 + 0.1 * n, 0.74, 0.5, 's', [1, -0.7, 0]); reach(p, c, 'L', 0.36, 0.03, 0.1, 's', [1, 0, -0.9]); blend(p, h, (q) => reach(q, c, 'R', -0.36, 0.03, 0.1, 's', [1, 0, -0.9])); blend(p, d, (q) => reach(q, c, 'R', -0.12, 0.3 - 0.14 * pk, 0.58 + 0.08 * pk, 's', [1, -0.2, -0.2])); F.angry(p); p.mo = 0.15 + 0.6 * abs(sin(t * 6.7) * cos(t * 2.3)); p.eye = 1.25; p.snap = 20; ground(p, c);
    },
    kick(p, t, c) { // rozběh nohy, kop, dovážení; pak si opráší ruce a dá je spokojeně v bok
      const b = es(t, 0.05, 0.48) * (1 - es(t, 0.5, 0.62)), f = kf(t, [[0.5, 0], [0.68, 1, 'a'], [0.8, 1.08, 'd'], [1.05, 0.9], [1.45, 0]]), w = win(t, 1.7, 3.2, 0.25), h = es(t, 3.15, 3.5), n = es(t, 1.45, 1.75), a = sin(t * 11); lean(p, 1.2 * (b + f) * 0.6 + 0.6 * h); p.lRf += -0.85 * b + 1.5 * f; p.kR += 1.4 * b - p.kR * f; p.lLf += 0.22 * (b + 0.5 * f); p.kL += 0.22 * (b + 0.5 * f); p.sx = 0.06 + 0.2 * b - 0.32 * f + 0.06 * w; p.sy = 0.3 * b - 0.3 * f; p.hx = -0.1 * b + 0.18 * f - 0.1 * h; p.hy = -0.2 * b + 0.2 * f; p.hz += 0.05 * sin(t * 2.2) * n; p.aLf = 0.1 + 0.75 * b - 0.7 * f; p.aRf = 0.1 - 0.7 * b + 0.75 * f; p.aLo = 0.2 + 0.55 * (b + f); p.aRo = 0.2 + 0.65 * (b + f); p.eL = p.eR = 0.5; p.sq = 1 + 0.03 * f;
      breathe(p, t, n); blend(p, w, (q) => { reach(q, c, 'L', 0.06, 0.32 + 0.09 * a, 0.52, 's', [1, -0.7, 0]); reach(q, c, 'R', -0.06, 0.32 - 0.09 * a, 0.54, 's', [1, -0.7, 0]); }); blend(p, h, (q) => both(q, c, 0.36, 0.03, 0.1, 's', [1, 0, -0.9])); F.angry(p); blend(p, n, F.happy); p.lid += 0.3 * h; p.snap = 30; ground(p, c);
    },
    lasso(p, t, c) { // točí kabelem nad hlavou, hodí, přitáhne; pak založí ruce a uchechtne se
      const u = es(t, 0, 0.18), a = t * 11, th = es(t, 0.66, 0.84), pl = win(t, 0.95, 1.65, 0.2), n = es(t, 1.6, 2.0), l = win(frac(max(0, t - 2) / 2.2) * 2.2, 0.4, 1.5, 0.3) * n, g = sin(t * 13) * l, tw = u * (1 - th); lean(p, 0.6 * sin(a) * tw - 0.8 * pl + 0.5 * n * wob(t, 0.8, 1)); bend(p, p.lLf + 0.14 + 0.3 * pl, p.lRf + 0.1 + 0.2 * pl); p.sx = 0.02 + 0.25 * th * (1 - pl) * (1 - n) - 0.22 * pl - 0.08 * l + 0.02 * g; p.sy = -0.25 * u * (1 - th) + 0.25 * th * (1 - n); p.hx = -0.15 * tw - 0.12 * l + 0.02 * g; p.hz += 0.06 * sin(a) * tw + 0.1 * l; reach(p, c, 'L', 0.38, 0.35, 0.45, 's', [1, -0.7, 0]); p.aRf = 2.65 + 0.24 * sin(a); p.aRo = 0.3 + 0.26 * cos(a); p.eR = 0.75 + 0.2 * sin(a + 1);
      blend(p, th, (q) => reach(q, c, 'R', -0.16, 0.5, 0.72, 's', [1, -0.5, 0])); blend(p, pl, (q) => { reach(q, c, 'R', -0.16, 0.3, 0.44, 's', [1, -0.2, -0.6]); reach(q, c, 'L', 0.1, 0.36, 0.55, 's', [1, -0.4, -0.3]); }); blend(p, n, (q) => { reach(q, c, 'L', -0.17, 0.2, 0.42, 's', [1, -0.7, 0]); reach(q, c, 'R', 0.17, 0.27, 0.46, 's', [1, -0.7, 0.1]); }); F.angry(p); blend(p, n, F.happy); p.mo += 0.2 * l; p.sq = 1 + 0.006 * g; p.snap = 28; ground(p, c);
    },

    // ================================================================ VAŠEK
    giggle(p, t, c) { // chichotá se do dlaně, prohne se smíchy a plácne se do kolene
      p.yaw = 0; const T1 = frac(t / 1.9) * 1.9, b = win(T1, 0.75, 1.65, 0.25), g = sin(t * 15) * (0.6 + 0.4 * sin(t * 3.1)), s = bump(frac(T1 / 0.3) * 0.3, 0.15, 0.13) * b; lean(p, 0.8 * wob(t, 1.7, 0)); bend(p, p.lLf + 0.14 + 0.3 * b, p.lRf + 0.12 + 0.3 * b); p.sx = 0.12 + 0.36 * b + 0.022 * g; p.sq = 1 + 0.012 * g; p.hx = 0.04 - 0.12 * b + 0.04 * sin(t * 15 - 0.8); p.hz += 0.1 * wob(t, 2.1, 1); p.hy = 0.1 * wob(t, 1.6, 3); ground(p, c); reach(p, c, 'R', -0.05, 0.08, 0.36, 'h', [1, -0.7, 0]); reach(p, c, 'L', 0.16, 0.2, 0.27, 's', [1, -0.4, -0.3]); blend(p, b, (q) => reach(q, c, 'L', 0.17, 0.62 + 0.13 * (1 - s), 0.42, 'r', [1, 0, -0.4])); F.happy(p); p.lid = 0.6 + 0.3 * b; p.mo = 0.45 + 0.25 * b + 0.08 * g; p.snap = 26;
    },
    caughtscare(p, t, c) { // nadskočí leknutím, zakloní se a ztuhne s rukama nahoře
      const j = hop(seg(t, 0.04, 0.3)), k = es(t, 0.02, 0.18), q = sin(t * 18) * es(t, 0.25, 0.4); p.wy = 0.22 * j; bend(p, 0.3 * k + 0.25 * bump(t, 0.36, 0.1) + 0.04 * q, 0.22 * k + 0.25 * bump(t, 0.36, 0.1) - 0.04 * q); p.kL += 0.6 * j; p.kR += 0.35 * j; p.lLo = p.lRo = 0.02; p.sq = 1 + 0.09 * bump(t, 0.15, 0.12) - spr(t, 0.3, 0.1, 20, 8); p.sx = -0.25 * k; p.hx = -0.05 * k; p.hz = 0.02 * q; p.sz = 0.012 * q; const y = p.wy; ground(p, c); p.wy = y; reach(p, c, 'L', 0.26, 0.72 + 0.01 * q, 0.36, 's', [1, -0.6, 0]); reach(p, c, 'R', -0.3, 0.64 - 0.01 * q, 0.38, 's', [1, -0.6, 0]); blend(p, k, F.shock); p.snap = 28;
    },
    bored(p, t, c) { // sedí na zemi a trpí kázání: klátí špičkami, zívne, klimbá
      p.yaw = 0; const y = win(t, 1.7, 2.9, 0.35), z = es(t, 3.4, 5.2), nod = z * (0.5 + 0.5 * sin(t * 2.1)), a = sin(t * 3.1); p.lLf = 1.38; p.lRf = 1.44; p.kL = 0.05; p.kR = 0.18; p.lLo = 0.16 + 0.05 * a; p.lRo = 0.16 + 0.05 * sin(t * 3.1 + 0.8); p.y = -0.72; p.sx = 0.12 - 0.22 * y + 0.12 * nod; p.sz = 0.08 + 0.03 * sin(t * 1.1); p.hz = 0.16 + 0.12 * z; p.hx = 0.12 - 0.28 * y + 0.3 * nod; p.hy = 0.22 * glance(t, 1.2, 4) * (1 - z); p.aLf = -0.42; p.aLo = 0.3; p.eL = 0.12; p.aRf = -0.38; p.aRo = 0.3; p.eR = 0.15; blend(p, y, (q) => reach(q, c, 'R', -0.02, 0.1, 0.38, 'h', [1, -0.4, 0])); p.lid = 0.5 + 0.45 * max(y, z); p.mo = 0.12 + 0.75 * y + 0.15 * z; p.brow = 0.5 * y; p.px = 0.6 * glance(t + 0.1, 1.2, 4) * (1 - z); soft(p, t, 12, 7, 0.4);
    },
    flying(p, t, c) { // výkop: po zadku přemet za přemetem, dopad na záda (rx musí skončit na −π/2)
      p.yaw = PI / 2; const k = seg(t, 0, 1.84), a = t * 11; p.rx = kf(k, [[0, 0], [0.12, 1.0, 'a'], [0.9, 9.9, 'l'], [1, 3.5 * PI, 'd']]); p.lLf = 0.75 + 0.5 * sin(a); p.lRf = 0.75 - 0.5 * sin(a); p.kL = 0.9 + 0.45 * cos(a); p.kR = 0.9 - 0.45 * cos(a); p.lLo = p.lRo = 0.3; p.aLo = 1.25 + 0.2 * sin(a); p.aRo = 1.25 - 0.2 * sin(a); p.aLf = 0.5 * cos(a); p.aRf = -0.5 * cos(a + 0.6); p.eL = 0.45; p.eR = 0.45; p.sx = 0.18; p.hx = -0.15; p.sq = 1 + 0.12 * bump(t, 0.06, 0.12); p.y = -0.3 * es(t, 1.3, 1.84); F.shock(p); p.snap = 34;
    },
    cheer(p, t, c) { // výskoky radostí, pěsti se střídají
      p.yaw = 0; const u = frac(t / 0.56), j = hop(seg(u, 0.26, 0.92)), s = ez(max(0, 1 - abs(u < 0.6 ? u - 0.09 : u - 1.09) / 0.2)), w = sin(t * PI / 0.56); p.wy = j * 0.33; bend(p, 0.08 + 0.5 * s, 0.08 + 0.44 * s); p.kL += j * (0.7 + 0.5 * w); p.kR += j * (0.7 - 0.5 * w); p.lLf += 0.15 * j; p.sq = 1 - 0.08 * s + 0.06 * j; p.sx = 0.12 * s - 0.06 * j; p.sz = 0.08 * w; p.hz = -0.06 * w; p.hx = -0.12 * j + 0.05 * s; const y = p.wy; ground(p, c); p.wy = y; p.aLf = 2.45 + 0.45 * w * 0.6 - 0.45 * s; p.aRf = 2.45 - 0.45 * w * 0.6 - 0.45 * s; p.aLo = 0.3 + 0.12 * j; p.aRo = 0.3 + 0.12 * j; p.eL = 0.8 - 0.6 * j + 0.2 * w; p.eR = 0.8 - 0.6 * j - 0.2 * w; F.happy(p); p.mo = 0.6 + 0.25 * j; p.snap = 28;
    },
    peek(p, t, c) { // vykukuje: nakloní se za roh, rozhlédne se, stáhne se
      p.yaw = 0; const g = glance(t, 1.7, 3, 0.4), w = wob(t, 0.8, 0); bend(p, 0.62 + 0.1 * w, 0.5 - 0.1 * w); lean(p, -g * 0.9); p.sz += 0.18 * g; p.sx = 0.16; p.hy = 0.35 * glance(t + 0.1, 1.7, 3, 0.4); p.hz += 0.08 * g; p.px = 0.6 * glance(t + 0.2, 1.7, 3, 0.4); reach(p, c, 'L', 0.18, 0.45, 0.4, 's', [1, -0.8, 0]); reach(p, c, 'R', -0.18, 0.42, 0.4, 's', [1, -0.8, 0]); breathe(p, t, 0); F.happy(p); p.mo = 0.2; ground(p, c);
    }
  };

  // začátek klipu: zapomene natočení rukou (viz reach) a zapíše si, od kdy se hraje
  for (const n in C) { const f = C[n]; C[n] = (p, t, c) => { if (!(t >= c.at)) { c.arm = {}; c.t0 = t; } c.at = t; f(p, t, c); }; }
  K.POSE = { ZERO, KEYS, FACE };
})(window.K);
