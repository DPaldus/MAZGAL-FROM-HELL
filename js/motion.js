/* Pohyb postav: pružinové prolínání klipů, chůze s nohama pevně na zemi, vousy, mrkání, mluvení */
(function (K) {
  'use strict';
  const T = window.THREE, G = K.G, PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min, R = (a, b) => a + Math.random() * (b - a);
  const C = K.CLIPS, { ZERO, KEYS, FACE } = K.POSE, clamp = G.clamp;
  const TINT = { purple: [0.55, 0.22, 2.7], ash: [0.6, 1.3, 2.75], white: [1.7, 1.9, 2.6], blue: [0.12, 0.6, 3.1], red: [1.35, 0.42, 0.36], green: [0.22, 1.35, 0.35] };
  const wrap = (a) => { a %= 2 * PI; return a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a; }, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

  // ------------------------------------------------------------ PRUŽINY
  // Přesné řešení tlumené pružiny za krok h: stabilní a stejné při libovolném dt.
  const coef = (o, w, z, h) => { const a = z * w, E = Math.exp(-a * h), q = z < 0.999 ? w * Math.sqrt(1 - z * z) : 0, c = q ? cos(q * h) : 1, s = q ? sin(q * h) / q : h; o[0] = E * (c + a * s); o[1] = E * s; o[2] = -E * w * w * s; o[3] = E * (c - a * s); return o; };
  const k1 = [0, 0, 0, 0];
  const spring = (o, x, v, to, w, z, h) => { coef(k1, w, z, h); const e = o[x] - to, u = o[v]; o[x] = to + k1[0] * e + k1[1] * u; o[v] = k1[2] * e + k1[3] * u; };
  K.spring = spring;
  // Skupiny kloubů: násobek rychlosti a tlumení. Páteř, hlava a ruce dobíhají za pánví.
  const GR = [[1.5, 1], [1.3, 0.85], [1.12, 0.72], [1.25, 0.75], [1.1, 0.7], [0, 1], [0, 1]], MOUTH = new Set(['mo', 'wide', 'tong']);
  const grp = (n) => FACE.has(n) ? (MOUTH.has(n) ? 6 : 5) : /^s[xyz]$/.test(n) ? 1 : /^h[xyz]$/.test(n) ? 2 : /^a[LR]/.test(n) ? 3 : /^e[LR]/.test(n) ? 4 : 0;
  const NK = KEYS.length, KG = KEYS.map(grp), co = GR.map(() => [0, 0, 0, 0]);

  // ------------------------------------------------------------ CHŮZE
  // step = délka kroku, D = díl cyklu na zemi, zf = kam dopadá chodidlo, lift = zdvih, toe/heel = odval špičky a paty, y/bob = výška a houpání pánve
  const GAIT = {
    walk: { step: 0.92, D: 0.525, zf: 0.33, lift: 0.1, toe: 0.75, heel: 0.3, y: -0.066, bob: 0.02, bp: -0.16, sk: 0.55, m1: 0.5, mz: 0.4 },
    trot: { step: 1, D: 0.525, zf: 0.39, lift: 0.1, toe: 0.75, heel: 0.3, y: -0.07, bob: 0.028, bp: -0.11, sk: 0.1, m1: 0.9, mz: 0.33 }, // rychlá chůze hlavní postavy
    stompwalk: { step: 0.92, D: 0.53, zf: 0.34, lift: 0.2, toe: 0.7, heel: 0.35, y: -0.08, bob: 0.034, bp: -0.06, sk: -0.1, m1: 0, mz: 0.36 },
    run: { step: 1.34, D: 0.33, zf: 0.23, lift: 0.22, toe: 0.85, heel: 0.08, y: -0.12, bob: -0.022, bp: -1.1, sk: -0.4, m1: 0.5, mz: 0.32 },
    sneak: { step: 0.86, D: 0.555, zf: 0.36, lift: 0.15, toe: 0.55, heel: 0.12, y: -0.183, bob: 0.036, bp: -0.07, sk: 0.2, m1: 0.2, mz: 0.4 }
  };
  GAIT.chase = GAIT.panicrun = GAIT.run; const gait = (r) => r.clip === 'walk' && !r.maz ? GAIT.trot : GAIT[r.clip];
  const SIT = new Set(['sit', 'rock', 'wcsit', 'ride', 'ridefast', 'rocketride', 'chairfall', 'sleep', 'ladder', 'vault', 'flying', 'slip', 'ejected', 'launch', 'levitate', 'meditate', 'bored', 'pulled', 'explode']);
  const herm = (a, b, m0, m1, u) => { const u2 = u * u, u3 = u2 * u; return a * (2 * u3 - 3 * u2 + 1) + m0 * (u3 - 2 * u2 + u) + b * (3 * u2 - 2 * u3) + m1 * (u3 - u2); };
  function stance(g, b, s, o) { // chodidlo na zemi: s = 0 dopad paty … 1 odraz špičky; bod dotyku stojí
    const r = max(0, (s - 0.42) / 0.58), t = g.toe * b.roll * r * r - g.heel * (1 - smooth(0, 0.22, s)), zp = t > 0 ? b.toe * 0.95 : b.heel, S = sin(t), c = cos(t);
    o.z = g.zf - s * g.D * 2 * g.step + zp + b.fh * S - zp * c; o.y = b.fh * c + zp * S; o.p = t; return o;
  }
  const A0 = {}, A1 = {}, A2 = {}, A3 = {};
  function foot(g, b, c, o) { // c = fáze kroku 0–1 od dopadu paty
    if (c < g.D) return stance(g, b, c / g.D, o);
    const e = 0.01, u = (c - g.D) / (1 - g.D), k = (1 - g.D) / g.D / e; stance(g, b, 1, A0); stance(g, b, 1 - e, A1); stance(g, b, 0, A2); stance(g, b, e, A3); const h = 16 * u * u * (1 - u) * (1 - u) * (1 + g.sk * (1 - 2 * u));
    o.z = herm(A0.z, A2.z, (A0.z - A1.z) * k, (A3.z - A2.z) * k * g.mz, u); o.y = herm(A0.y, A2.y, (A0.y - A1.y) * k, (A3.y - A2.y) * k, u) + g.lift * h; o.p = herm(A0.p, A2.p, (A0.p - A1.p) * k * 0.6, g.m1 * (A3.p - A2.p) * k, u); return o;
  }
  const v3 = new T.Vector3(), qH = new T.Quaternion(), qI = new T.Quaternion(), eu = new T.Euler(0, 0, 0, 'YXZ'), gf = { z: 0, y: 0, p: 0 }, ZL = [0, 0];

  // Oddělí botu od lýtka (dílky se poznají podle polohy, vrcholy zůstávají sdílené), aby šlo hýbat kotníkem. Rozdělí i inkoustové hrany.
  const key = (a, i) => Math.round(a[i] * 4e3) + ',' + Math.round(a[i + 1] * 4e3) + ',' + Math.round(a[i + 2] * 4e3);
  function shoeOf(g) { // vrátí pole: patří vrchol k botě?
    const ix = g.index.array, P = g.attributes.position.array, N = P.length / 3, up = new Int32Array(N), at = new Map(), box = new Map(), out = new Uint8Array(N); for (let i = 0; i < N; i++) up[i] = i;
    const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (let i = 0; i < N; i++) { const q = key(P, i * 3); if (at.has(q)) up[root(i)] = root(at.get(q)); else at.set(q, i); } for (let i = 0; i < ix.length; i += 3) { const a = root(ix[i]); up[root(ix[i + 1])] = a; up[root(ix[i + 2])] = a; }
    for (let i = 0; i < N; i++) { const a = root(i), y = P[i * 3 + 1], z = P[i * 3 + 2]; let e = box.get(a); if (!e) box.set(a, e = [9, -9, 9, -9]); e[0] = min(e[0], y); e[1] = max(e[1], y); e[2] = min(e[2], z); e[3] = max(e[3], z); }
    for (let i = 0; i < N; i++) { const e = box.get(root(i)), y = (e[0] + e[1]) / 2, z = (e[2] + e[3]) / 2; out[i] = y < -0.325 || (z > 0.1 && y < -0.25) ? 1 : 0; } return out;
  }
  function split(rig) {
    const J = rig.J, b = rig.body = { th: abs(J.kL.position.y), lx: abs(J.lL.position.x), ly: J.lL.position.y, sh: 0.345, fh: 0.114, toe: rig.maz ? 0.35 : 0.2, heel: rig.maz ? -0.17 : -0.11, roll: rig.maz ? 0.72 : 0.95, hip: 0.93 };
    for (const n of 'LR') {
      const k = J['k' + n]; if (J['f' + n]) { b.sh = abs(J['f' + n].position.y); continue; }
      const f = new T.Group(); f.position.y = -b.sh; f.userData.dyn = true; let shoe = null, low = 0; const sole = [];
      const put = (m, a, c) => { if (c) { const q = m.clone(); q.geometry = c; q.position.y += b.sh; q.userData = Object.assign({}, m.userData); f.add(q); if (rig.flesh.includes(m)) rig.flesh.push(q); } if (a) m.geometry = a; else { k.remove(m); rig.flesh = rig.flesh.filter((q) => q !== m); } };
      for (const m of k.children.slice()) {
        if (!m.isMesh) continue; const g = m.geometry, at = g.attributes;
        if (!g.isInstancedBufferGeometry) {
          const s = shoeOf(g), P = at.position.array, ix = g.index.array, A = [], B = []; shoe = new Set(); for (let i = 0; i < s.length; i++) if (s[i]) { shoe.add(key(P, i * 3)); sole.push(P[i * 3 + 1], P[i * 3 + 2]); low = min(low, P[i * 3 + 1]); }
          for (let i = 0; i < ix.length; i += 3) (s[ix[i]] ? B : A).push(ix[i], ix[i + 1], ix[i + 2]); const mk = (l) => { if (!l.length) return null; const q = new T.BufferGeometry(); for (const a in at) q.setAttribute(a, at[a]); q.setIndex(l); return q; }; put(m, mk(A), mk(B));
        } else if (shoe && at.ea) { // stuha obrysu patří k síti těsně před ní
          const l = [[], []]; for (let i = 0; i < g.instanceCount; i++) l[shoe.has(key(at.ea.array, i * 3)) ? 1 : 0].push(i);
          const mk = (l) => { if (!l.length) return null; const q = new T.InstancedBufferGeometry(); q.setAttribute('position', at.position); q.setIndex(g.index); for (const a in at) if (a !== 'position') { const z = at[a].itemSize, o = new Float32Array(l.length * z); l.forEach((s, i) => { for (let c = 0; c < z; c++) o[i * z + c] = at[a].array[s * z + c]; }); q.setAttribute(a, new T.InstancedBufferAttribute(o, z)); } q.instanceCount = l.length; q.boundingBox = g.boundingBox; q.boundingSphere = g.boundingSphere; return q; }; put(m, mk(l[0]), mk(l[1]));
        }
      }
      if (low < -b.sh) { b.fh = -low - b.sh; b.toe = 0; b.heel = 0; for (let i = 0; i < sole.length; i += 2) if (sole[i] < low + 0.03) { b.toe = max(b.toe, sole[i + 1]); b.heel = min(b.heel, sole[i + 1]); } }
      k.add(f); J['f' + n] = f;
    }
    rig.torso = J.spine.children.filter((m) => m.isMesh);
  }

  const M = class {
    init() { // pohybový stav navíc; založí se při prvním použití
      split(this); this.V = new Float64Array(NK); this.Q = new Float64Array(NK); this.D = new Float64Array(NK); this.q0 = {}; this.fresh = true; this.trans = 9; this.yv = 0; this.yq = this.yaw; this.sw = 1; this.wl = 0; this.goal = GAIT.walk; this.gait = Object.assign({}, GAIT.walk); this.dx = this.dxv = this.dzv = 0; this.dz = 1;
      this.lean = this.leanV = this.vf = this.jig = this.jigV = this.b2 = this.b2v = this.b3 = this.b3v = this.bz = this.bzv = this.turn = this.turnV = 0; this.eyeT = 1; this.ex = this.ey = this.ex1 = this.ey1 = 0; this.mt = 0; this.mq = 0; this.bt = 9; this.hy = 0; this.hyv = 0; this.hv = 0; this.fc = 0; this.rate = 1; this.hide = 0; this.hw = 0; this.kn = [0, 0];
    }
    play(n) { if (this.clip !== n && C[n]) { this.clip = n; this.ct = 0; this.fresh = true; } }
    xray(on) { if (on === this.isX) return; this.isX = on; this.flesh.forEach((m) => (m.visible = !on)); this.bones.forEach((b) => (b.visible = on)); }
    tint(n) { const c = TINT[n]; this.tintName = n; if (c) this.tintT.set(...c); else this.tintT.set(1, 1, 1); }
    reset() { this.tint(''); this.wrapG.visible = false; this.xray(false); if (this.maz) { this.spikes.visible = this.catears.visible = this.armor.visible = this.nightcap.visible = false; this.beardT = 1; } }
    hold(m) { if (this.held) this.held.parent.remove(this.held); this.held = m || null; if (m) { m.position.set(0, this.maz ? -0.13 : -0.1, this.maz ? 0.07 : 0.05); m.scale.setScalar(0.2); this.J.hR.add(m); } }
    // posun kořene o (x, z) bez viditelného skoku (když se poloha postavy přepočítá jinam)
    shift(x, z) { this.pose.wx -= x; this.pose.wz -= z || 0; }
    pick(q, ct) { // cílová póza klipu v čase ct
      Object.assign(q, ZERO); if (this.maz) { q.bang = -0.3; q.lid = 0.18; q.brow = 0.1; } else { q.bang = 0.1; q.lid = 0.34; } q.yaw = undefined; q.snap = 14; this.ctx.ph = this.ph; C[this.clip](q, ct, this.ctx); if (!this.maz && q.eye > 1) q.lid -= 0.34 * min(1, (q.eye - 1) * 5); if (this.over) this.over(q, ct);
      const g = this.gait; if (gait(this) && !this.over) q.y = g.y + g.bob * cos(2 * (this.ph - PI / 2 - PI * g.D - g.bp));
    }
    // yaw = logické natočení, moved = ujetá vzdálenost; vrací pózu (wx, wy, wz = posun světa z klipu)
    update(dt, yaw, moved) {
      if (!this.V) this.init(); const p = this.pose, q = this.tg || (this.tg = {}), J = this.J, V = this.V, Q = this.Q, D = this.D, r = this.R; moved = moved || 0;
      if (this.over !== this.ov) { this.ov = this.over; this.fresh = true; }
      const loco = !this.over && gait(this), n = max(1, Math.ceil(dt / 0.0175 - 1e-4)), h = dt / n;
      if (this.fresh) {
        this.fresh = false; this.trans = 0; if (loco) { this.goal = loco; if (this.wl < 0.12) { this.ph = Math.ceil(this.ph / PI - 0.02) * PI; Object.assign(this.gait, loco); } }
        this.pick(q, this.ct); for (const k of ['rx', 'ry', 'rz']) p[k] = q[k] + wrap(p[k] - q[k]);
        for (let i = 0; i < NK; i++) { Q[i] = q[KEYS[i]]; D[i] = 0; } if (q.yaw !== undefined) { this.yaw = q.yaw + wrap(this.yaw - q.yaw); this.yq = q.yaw; }
      }
      const wx0 = p.wx, wz0 = p.wz, gs = this.gait.step * r; let vy = 0;
      for (const k in this.gait) this.gait[k] = G.damp(this.gait[k], this.goal[k], 11, dt); // chůze plynule přejde v běh
      for (let s = 0; s < n; s++) {
        this.ct += h * this.rate; this.trans += h; if (this.wl > 0 || loco) this.ph += moved / n * PI / gs; this.pick(q, this.ct);
        const sn = q.snap, ease = loco ? 0.42 + 0.58 * smooth(0, 0.4, this.trans) : 1;
        for (let i = 0; i < 5; i++) coef(co[i], GR[i][0] * sn * ease, GR[i][1], h); coef(co[5], 34, 1, h); coef(co[6], 46, 1, h);
        for (let i = 0; i < NK; i++) { // odchylka od cíle doznívá, plynulý pohyb cíle se sleduje bez zpoždění
          const k = KEYS[i], c = co[KG[i]], t = q[k]; let d = t - Q[i]; if (abs(d - D[i]) > 0.12) { const o = D[i]; D[i] = d; d = o; } else D[i] = d; const e = p[k] - t + d, u = V[i] - d / h; Q[i] = t; p[k] = t + c[0] * e + c[1] * u; V[i] = d / h + c[2] * e + c[3] * u;
        }
        // natočení těla: krátkou cestou, plynule
        const ty = q.yaw === undefined ? this.yq + wrap(yaw - this.yq) * (n - s > 1 ? 1 / (n - s) : 1) : q.yaw; let d = ty - this.yq; if (abs(d) > 0.45) { d = 0; this.yaw = ty + wrap(this.yaw - ty); } this.yq = ty;
        coef(k1, sn > 30 ? 24 : 15, 1, h); const e = this.yaw - ty + d, u = this.yv - d / h; this.yaw = ty + k1[0] * e + k1[1] * u; this.yv = d / h + k1[2] * e + k1[3] * u;
      }
      this.p2(dt, moved, wx0, wz0, loco, r); return p;
    }
    // nohy, těžiště, drobné druhotné pohyby a zápis do kloubů
    p2(dt, moved, wx0, wz0, loco, r) {
      const p = this.pose, q = this.tg, J = this.J, b = this.body, sq = p.sq, hs = 1 - this.hide * 0.55; this.root.rotation.y = this.yaw; this.root.scale.set(r / Math.sqrt(sq) * hs, r * sq * hs, r / Math.sqrt(sq) * hs);
      const v = moved / max(dt, 1e-3), still = 1 - smooth(0.3, 0.8, abs(p.rx) + abs(p.rz)); this.vf = G.damp(this.vf, v, 7, dt); spring(this, 'lean', 'leanV', clamp((v - this.vf) * 0.05, -0.17, 0.17), 16, 0.8, dt);
      this.sw = G.damp(this.sw, SIT.has(this.clip) ? 0 : 1, 11, dt); const gw = loco ? smooth(0.02, 0.5, v) : SIT.has(this.clip) || p.wy > 0.05 ? 0 : smooth(0.12, 0.7, v); if (gw > 0 && !loco && this.wl < 0.01) { this.ph = Math.ceil(this.ph / PI - 0.02) * PI; Object.assign(this.gait, GAIT.walk); this.goal = GAIT.walk; } spring(this, 'wl', 'hw', gw, loco ? 17 : 14, 1, dt); if (this.wl < 0.001 && !gw) this.wl = this.hw = 0;
      const wl = clamp(this.wl, 0, 1), sw = this.sw * still, F = -max(0, p.wy) / (r * sq), g = this.gait, N = (b.fh);
      // směr pohybu vůči tělu
      const mx = this.mvx, mz = this.mvz, l = Math.hypot(mx || 0, mz || 0); if (l > 0.12 * dt && l < 9) { const s = sin(this.yaw), c = cos(this.yaw), q = 22; spring(this, 'dx', 'dxv', (mx * c - mz * s) / l, q, 1, dt); spring(this, 'dz', 'dzv', (mx * s + mz * c) / l, q, 1, dt); } else { this.dxv = this.dzv = 0; if (mx === undefined) { this.dx = 0; this.dz = 1; } }
      // chodidla podle klipu
      eu.set(p.rx, p.ry, p.rz); qH.setFromEuler(eu); let hip = b.hip + p.y; const X = ZL, foots = this.ft || (this.ft = [{}, {}]); let gap = 9, knee = 9;
      for (let i = 0; i < 2; i++) {
        const d = i ? -1 : 1, n = i ? 'R' : 'L', f = p['l' + n + 'f'], o = p['l' + n + 'o'] * d, k = p['k' + n], S = sin(f), c = cos(f), A = b.th + b.sh * cos(k), B = b.sh * sin(k), t = foots[i];
        v3.set(d * b.lx + A * sin(o), b.ly - A * cos(o) * c - B * S, A * cos(o) * S - B * c).applyQuaternion(qH); t.x = v3.x; t.y = v3.y + hip; t.z = v3.z; t.raw = t.p = p.rx - f + k;
        const hgt = t.y - F - N, lev = sw * (1 - smooth(0.05, 0.4, hgt)); t.p *= 1 - lev; t.p += 1.15 * smooth(0.7, 1.35, t.p); // plochá podrážka; vleže propnutá špička
        const low = min(-b.fh * cos(t.p) - b.toe * sin(t.p), -b.fh * cos(t.p) - b.heel * sin(t.p)); t.g = t.y + low - F; gap = min(gap, t.g);
        v3.set(d * b.lx, b.ly - b.th * c * cos(o), b.th * S).applyQuaternion(qH); knee = min(knee, v3.y + hip - F - 0.13);
      }
      // pánev: nejnižší chodidlo přesně na podlaze, nikdy pod ní
      const snap = sw * (1 - smooth(0.005, 0.05, p.wy)), lift = max(-gap, -knee), fix = this.sw * (lift > 0 ? lift : lift * snap); hip += fix * (1 - wl);
      for (const t of foots) { t.y += fix; t.g += fix; if (t.g > 0 && t.g < 0.07) t.y -= t.g * snap * (1 - smooth(0.02, 0.07, t.g)); }
      hip -= 0.014 * snap * (1 - wl); // kolena nikdy úplně propnutá
      if (wl > 0) { // krok: chodidlo stojí na místě, dokud nese váhu
        const a = this.ph; let top = 9;
        for (let i = 0; i < 2; i++) {
          const d = i ? -1 : 1, t = foots[i]; let c = ((a - PI / 2) / (2 * PI) + (i ? 0.5 : 0)) % 1; if (c < 0) c += 1; foot(g, b, c, gf);
          const gx = d * b.lx * 0.82 + this.dx * gf.z, gz = this.dz * gf.z + 0.02, m = 4 * wl * (1 - wl) * min(0.12, 0.35 * Math.hypot(gx - t.x, gz - t.z)); t.x += (gx - t.x) * wl; t.z += (gz - t.z) * wl; t.y += (gf.y - t.y) * wl + m * (0.4 + 0.6 * max(smooth(g.D - 0.12, g.D + 0.04, c), 1 - smooth(0, 0.1, c))); t.p += (gf.p - t.p) * wl;
          const dx = t.x - d * b.lx, dz = t.z, L = (b.th + b.sh) * 0.988, y = t.y + Math.sqrt(max(0.02, L * L - dx * dx - dz * dz)) - b.ly; const load = c < g.D ? 1 - smooth(g.D - 0.09, g.D, c) : smooth(0.86, 1, c); top = min(top, y + 0.15 * (1 - load));
        }
        hip -= 0.012 * Math.log(1 + Math.exp(min(40, (hip - top) / 0.012))) * wl;
      }
      const dk = this.duck || 0; hip -= dk; // dvoumetrový chlap se v nízkých dveřích sehne
      J.hips.position.set(wl * -0.03 * cos(this.ph), hip, 0); J.hips.rotation.set(p.rx, p.ry, p.rz); qI.copy(qH).invert();
      for (let i = 0; i < 2; i++) { // dvoukloubová inverzní kinematika nohy
        const d = i ? -1 : 1, n = i ? 'R' : 'L', t = foots[i]; v3.set(t.x - J.hips.position.x, t.y - hip, t.z).applyQuaternion(qI); const x = v3.x - d * b.lx, y = v3.y - b.ly, z = v3.z, L = b.th + b.sh, da = L - 0.03; let l = max(0.17, Math.hypot(x, y, z)); if (l > da) l = L - 0.03 * Math.exp((da - l) / 0.03); const l2 = l * l; // měkké propnutí kolena
        const ck = clamp((l2 - b.th * b.th - b.sh * b.sh) / (2 * b.th * b.sh), -1, 1), k = Math.acos(ck), A = b.th + b.sh * ck, B = b.sh * sin(k), so = clamp(x / A, -0.95, 0.95), Y = -A * Math.sqrt(1 - so * so), Z = -B; let th = Math.atan2(z, y) - Math.atan2(Z, Y); th = wrap(th);
        J['l' + n].rotation.set(th, 0, Math.asin(so)); J['k' + n].rotation.x = k; J['f' + n].rotation.x = clamp(t.p - (p.rx + th + k), -1.0, 1.25);
      }
      // trup, hlava, ruce
      const yv = clamp(this.yv, -14, 14); spring(this, 'turn', 'turnV', yv * 0.011 * sw, 13, 0.7, dt); const lead = q.yaw === undefined ? clamp(wrap(this.yq - this.yaw) * 0.3, -0.45, 0.45) : 0, wS = 1 + sin(this.fc += dt * 2.1) * 0.008; spring(this, 'hy', 'hyv', lead, 18, 0.9, dt);
      J.spine.rotation.set(p.sx + this.lean * sw + dk * 1.9, p.sy + this.hy * 0.35, p.sz - this.turn * 0.55); J.head.rotation.set(p.hx - this.lean * 0.5 * sw, p.hy + this.hy, p.hz - this.turn * 0.35);
      const ao = 0.16 * max(0, 1 - abs(p.aLf) * 0.6), ap = 0.16 * max(0, 1 - abs(p.aRf) * 0.6), fl = abs(this.turn); J.aL.rotation.set(-p.aLf, p.aLt, p.aLo + ao + fl); J.aR.rotation.set(-p.aRf, -p.aRt, -p.aRo - ap - fl); J.eL.rotation.x = -p.eL; J.eR.rotation.x = -p.eR;
      if (this.held) this.held.scale.setScalar(G.damp(this.held.scale.x, 1, 16, dt));
      // bříško a tričko pruží podle zrychlení těla
      const hy = hip * r * sq + p.wy, ov = this.hv; if (dt > 0) this.hv = clamp((hy - (this.hp === undefined ? hy : this.hp)) / dt, -6, 6); this.hp = hy; this.jigV = clamp(this.jigV - (this.hv - ov) * 0.5, -3, 3); spring(this, 'jig', 'jigV', 0, 17, 0.28, dt); const j = clamp(this.jig, -0.09, 0.09) * (this.maz ? 1 : 0.5);
      for (const m of this.torso) m.scale.set(1 - j * 0.35, 1 + j * 0.45, wS - j * 0.5);
      this.face(dt); if (this.maz) this.beards(dt, v, r); else this.curls(dt, v);
      const K7 = 1 - Math.exp(-7 * dt), c = this.tintC.lerp(this.tintT, K7); this.mats.skin.color.setRGB(c.x, c.y, c.z);
      const full = this.tintName === 'ash' || this.tintName === 'white' ? 0.75 : 0, cf = this.cf = G.damp(this.cf || 0, full, 7, dt); this.mats.cloth.color.setRGB(1 + (c.x - 1) * cf, 1 + (c.y - 1) * cf, 1 + (c.z - 1) * cf);
    }
    face(dt) {
      const p = this.pose, q = this.tg; let mo = p.mo, lid = p.lid;
      // mrknutí: rychle dolů, pomalu nahoru, občas dvakrát
      this.blink -= dt; this.bt += dt; if (this.blink < 0) { this.blink = Math.random() < 0.16 ? 0.28 : R(1.6, 4.6); this.bt = 0; } const bt = this.bt, bl = bt < 0.055 ? bt / 0.055 : bt < 0.085 ? 1 : bt < 0.27 ? 1 - smooth(0.085, 0.27, bt) : 0; if (bl > 0 && lid < 1) lid += (1 - lid) * bl;
      // oči těkají
      this.eyeT -= dt; if (this.eyeT < 0) { const c = Math.random() < 0.45; this.eyeT = R(0.35, c ? 1.1 : 2.4); this.ex1 = c ? 0 : R(-0.42, 0.42); this.ey1 = c ? 0 : R(-0.22, 0.2); } const ek = 1 - Math.exp(-38 * dt), still = 1 - min(1, abs(q.px) + abs(q.py)); this.ex += (this.ex1 * still - this.ex) * ek; this.ey += (this.ey1 * still - this.ey) * ek;
      // mluvení po slabikách s pauzami
      if (this.talk > 0) { this.talk -= dt; this.mt -= dt; if (this.mt <= 0) { const o = this.mq < 0.3; this.mq = o ? R(0.4, 0.95) : Math.random() < 0.3 ? 0.02 : R(0.08, 0.28); this.mt = o ? R(0.06, 0.13) : this.mq < 0.05 ? R(0.08, 0.22) : R(0.04, 0.09); } } else this.mq = 0;
      this.ml = G.damp(this.ml || 0, this.mq, 26, dt); this.mw = G.damp(this.mw || 0, this.talk > 0 ? 1 : 0, 12, dt); mo = mo * (1 - 0.55 * this.mw) + this.ml * this.mw * 0.9; this.J.head.rotation.x += (this.ml - 0.3) * 0.09 * this.mw;
      const px = p.px + this.ex, py = p.py + this.ey;
      for (const e of this.eyes) {
        e.e.scale.setScalar(p.eye); e.pu.rotation.set(-py * 0.45, px * 0.5, 0); e.pu.scale.set(p.pup, p.pup, 1); e.li.scale.setScalar(p.eye); e.li.rotation.x = -1.15 + clamp(lid - this.ey * 0.12, -0.3, 1) * 1.55;
        e.br.position.y = this.browY + p.brow * 0.045 + (p.eye - 1) * 0.07 + this.ml * this.mw * 0.012; e.br.rotation.z = p.bang * e.d * 0.75 * (this.maz ? 1 : 0.9);
      }
      const m = this.mo = max(this.maz ? 0.12 : 0, mo);
      if (this.maz) { this.mouth.scale.set(1 + p.wide * 0.45, m * 1.25, 1); this.mouth.position.y = 0.112 - m * 0.03; } else { const o = clamp(m * 1.1 - 0.06, 0, 1.1); this.mouth.scale.set(1 + p.wide * 0.3 - 0.16 * o, max(0.03, o), 1); this.lips(o, p.wide); }
      this.tongue.visible = p.tong > 0.05; this.tongue.scale.set(min(1, p.tong * 2), max(0.05, p.tong), 1);
    }
    curls(dt, v) { // afro se zpožděním dobíhá za hlavou a při dopadu se zhoupne
      const H = this.J.head.rotation, wx = clamp(-(this.V[KEYS.indexOf('hx')] + this.V[KEYS.indexOf('sx')]) * 0.02 - min(0.05, v * 0.012), -0.13, 0.1), wz = clamp(-this.yv * 0.012 - H.z * 0.12, -0.12, 0.12);
      spring(this, 'fa', 'fav', wx, 15, 0.32, dt); spring(this, 'fz', 'fzv', wz, 14, 0.3, dt); const j = clamp(this.jig, -0.09, 0.09); this.afro.rotation.set(clamp(this.fa, -0.16, 0.12), 0, clamp(this.fz, -0.14, 0.14)); this.afro.scale.set(1 - j * 0.5, 1 + j * 0.9, 1 - j * 0.4);
    }
    beards(dt, v, r) { // tři články za sebou, každý dobíhá za předchozím
      const p = this.pose, B = this.beard, H = this.J.head.rotation, want = clamp(-(H.x + this.J.spine.rotation.x + p.rx) * 0.75, -1.3, 0.55) - min(0.22, v * 0.055) - this.mo * 0.14;
      this.bv += clamp(this.hv, -4, 4) * dt * 9; spring(this, 'ba', 'bv', want, 10.5, 0.42, dt); this.ba = clamp(this.ba, -1.6, 0.8); spring(this, 'b2', 'b2v', this.ba, 13, 0.5, dt); spring(this, 'b3', 'b3v', this.b2, 12, 0.42, dt);
      spring(this, 'bz', 'bzv', clamp(-p.sz * 0.5 - H.z * 0.4 - this.yv * 0.035, -0.6, 0.6), 11, 0.4, dt);
      B[0].rotation.x = this.ba * 0.4; B[1].rotation.x = this.ba * 0.2 + this.b2 * 0.3 + clamp(this.b2 - this.ba, -0.5, 0.5) * 0.5; B[2].rotation.x = this.b2 * 0.2 + this.b3 * 0.3 + clamp(this.b3 - this.b2, -0.5, 0.5) * 0.7; B[0].rotation.z = this.bz * 0.25; B[1].rotation.z = B[2].rotation.z = this.bz * 0.75;
      this.beardL = G.damp(this.beardL, this.beardT, 1.8, dt); B[1].scale.y = 1 + (this.beardL - 1) * 2.2; B[2].scale.y = 1 + (this.beardL - 1) * 0.35; const g = clamp((this.beardL - 1.15) * 1.4, 0, 1); this.mats.hair.color.setRGB(1 + g * 5, 1 + g * 8, 1 + g * 12);
    }
  };
  for (const n of Object.getOwnPropertyNames(M.prototype)) if (n !== 'constructor') K.Rig.prototype[n] = M.prototype[n];
})(window.K);
