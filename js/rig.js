/* Stavba postav: kloubové loutky z kreslených tvarů. Mazgal je tady, hlavní postava Wuandelle v js/wuandelle.js */
(function (K) {
  'use strict';
  const T = window.THREE, G = K.G, PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs;
  const { ZERO } = K.POSE, V = (x, y, z) => new T.Vector3(x, y, z);

  // ------------------------------------------------------------ STAVBA POSTAVY
  K.Rig = class {
    constructor(who) {
      const maz = this.maz = who === 'maz', B = G.box, S = G.sph, Cy = G.cyl;
      this.pose = Object.assign({}, ZERO); this.clip = 'idle'; this.ct = 0; this.ph = 0; this.yaw = 0; this.talk = 0; this.blink = 2; this.ctx = { maz, ph: 0 };
      this.root = new T.Group(); this.R = maz ? 0.94 : 1.25; this.root.scale.setScalar(this.R); // R = velikost postavy
      this.mats = { skin: G.toon({}), cloth: G.toon({}), hair: G.toon({}) }; this.tintC = V(1, 1, 1); this.tintT = V(1, 1, 1);
      const { skin, cloth, hair } = this.mats, sk = 0xeaa88a, hr = 0x4a3225, bd = 0x523f35;
      const s = (c) => ({ c }), J = this.J = {}, joint = (name, parent, x, y, z, order) => { const g = new T.Group(); g.position.set(x, y, z); if (order) g.rotation.order = order; g.userData.dyn = true; parent.add(g); return (J[name] = g); };
      const add = (g, ...m) => m.flat().forEach((q) => g.add(q));
      const sks = (o) => Object.assign({ c: sk }, o), hrs = (o) => Object.assign({ c: hr }, o), cl = (c, o) => Object.assign({ c }, o);
      const pants = 0x746b72, shirt = 0xd5662c;

      // tvary: limb = zaoblený kus podél osy y z profilu [poloměr, y, posun z], lock = zahnutý pramen vlasů do špičky
      const limb = (pts, mat, o, seg, f) => {
        f = f || {}; seg = seg || 20; const h = -PI / seg, sx = f.sx || 1, sz = f.sz || 1; if (pts[0][1] > pts[pts.length - 1][1]) pts = pts.slice().reverse();
        const rings = pts.map(([r, y, z]) => { const dz = f.z ? f.z(y) : 0; return [0, y, (z || 0) + dz * 0.5, r * sx * cos(h), 0, (r * sz + dz * 0.5) * sin(h), -r * sx * sin(h), 0, (r * sz + dz * 0.5) * cos(h)]; });
        return G.loft(rings, seg, mat, o, f.stripe ? (j, i) => (j === (f.stripe > 0 ? 0 : seg / 2) && i >= 0 && i < pts.length - 1 && f.on((pts[i][1] + pts[i + 1][1]) / 2) ? f.sc : o.c) : null);
      };
      const fine = (l, n) => { const c = (a, b, e, f, t) => 0.5 * (2 * b + (e - a) * t + (2 * a - 5 * b + 4 * e - f) * t * t + (3 * b - a - 3 * e + f) * t * t * t), o = []; for (let i = 0; i < l.length - 1; i++) for (let k = 0; k < n; k++) o.push(l[i].map((v, j) => c(l[Math.max(0, i - 1)][j], v, l[i + 1][j], l[Math.min(l.length - 1, i + 2)][j], k / n))); o.push(l[l.length - 1]); return o; }; // vyhlazení profilu křivkou
      const lock = (p, d, len, r, c, bend, o) => {
        const D = V(...d).normalize(), b = V(...(bend || [0, 0, 0])), out = V(p[0], 0, p[2] || 0.01).normalize(), rings = [];
        for (const [t, k] of [[0, 0.55], [0.2, 0.95], [0.45, 1], [0.7, 0.72], [0.88, 0.36], [1, 0.03]]) {
          const q = V(p[0], p[1], p[2]).addScaledVector(D, len * t).addScaledVector(b, t * t), T1 = D.clone().multiplyScalar(len).addScaledVector(b, 2 * t).normalize(), u = V(0, 0, 0).crossVectors(T1, out).normalize(), w = V(0, 0, 0).crossVectors(u, T1); if (!u.lengthSq()) u.set(1, 0, 0);
          rings.push([q.x, q.y, q.z, u.x * r * k, u.y * r * k, u.z * r * k, w.x * r * k * 0.72, w.y * r * k * 0.72, w.z * r * k * 0.72]);
        }
        return G.loft(rings, 7, hair, Object.assign({ c, ib: 0.06, ik: 0.8 }, o));
      };
      const step = (y0, v0, v1, k) => (x, y) => G.lerp(v0, v1, G.clamp((y - y0) / (k || 0.04) + 0.5, 0, 1)); // odsun linky podle výšky: pod y0 v0, nad y0 v1

      this.browY = 0.408; let K2 = null; // K2 = míry, když postavu staví jiný soubor
      if (!maz) K2 = K.hero(this, { J, joint, add, S, limb, step }); else {
      const hips = joint('hips', this.root, 0, 0.93, 0, 'YXZ');
      if (maz) add(hips, S(0.3, cloth, cl(pants, { s: [1.08, 0.62, 0.84], y: -0.05, ib: 0.06 }), 24));
      const sp = joint('spine', hips, 0, 0.06, 0);
      if (maz) {
        // tričko: soudkovité, dole volné, s bříškem (podle listu postavy)
        add(sp, limb([[0.346, -0.1], [0.346, -0.1], [0.357, -0.06], [0.358, 0.02], [0.353, 0.1], [0.342, 0.2], [0.325, 0.3], [0.306, 0.4], [0.278, 0.49], [0.232, 0.575], [0.18, 0.63], [0.13, 0.665]], cloth, cl(shirt, { z: 0.01, ib: step(-0.06, -0.03, 0.03) }), 28, { sz: 0.76, z: (y) => 0.05 * Math.exp(-Math.pow((y - 0.07) / 0.17, 2)) }));
        add(sp, Cy(0.12, 0.14, 0.16, skin, sks({ y: 0.68, ib: 0.06 }), 18), G.tor(0.15, 0.022, cloth, cl(0xbd5722, { y: 0.655, rx: PI / 2 - 0.12, s: [1, 0.9, 1], ik: 0.6 })));
      }
      const ny = 0.68, sy = 0.55, sx = 0.275, crease = 0xb9745a;
      for (const [n, d] of [['L', 1], ['R', -1]]) {
        const a = joint('a' + n, sp, sx * d, sy, 0), ul = 0.34, fl = 0.32;
        // rameno bez linky (splývá s tričkem), okraj rukávu s linkou; v lokti mají oba díly stejnou kouli, takže spoj není vidět
        if (maz) add(a, limb([[0.147, -0.225], [0.147, -0.225], [0.148, -0.2], [0.14, -0.13], [0.13, -0.05], [0.125, 0], [0.108, 0.063], [0.07, 0.104], [0.02, 0.124]], cloth, cl(shirt, { ib: (x, y) => (y < -0.19 ? 0.002 : step(-0.04, 0.03, 0.13, 0.08)(x, y)) })), limb([[0.092, -0.12], [0.09, -0.24], [0.086, -0.34], [0.074, -0.383], [0.043, -0.414], [0.008, -0.426]], skin, sks({ ib: step(-0.3, 0.07, 0.03) }), 16));
        const e = joint('e' + n, a, 0, -ul, 0);
        if (maz) add(e, limb([[0.008, 0.086], [0.043, 0.074], [0.074, 0.043], [0.086, 0], [0.092, -0.07], [0.088, -0.15], [0.074, -0.25], [0.068, -0.31]], skin, sks({ ib: step(-0.04, 0.03, 0.07) }), 16));
        const h = joint('h' + n, e, 0, -fl, 0);
        if (maz) { // velké dělnické ruce; mezi prsty tenká tmavší rýha místo obrysu, ať to v dálce nezčerná
          add(h, S(0.112, skin, sks({ y: -0.05, s: [0.72, 1.0, 1], ib: 0.05 }), 18), G.cap(0.034, 0.07, skin, sks({ x: -0.035 * d, y: -0.06, z: 0.115, rx: -0.75, ib: 0.02 })));
          for (let i = 0; i < 4; i++) add(h, G.cap(0.033, 0.075, skin, sks({ x: -0.012 * d, y: -0.165 + abs(i - 1.5) * 0.012, z: -0.078 + i * 0.052, rx: (1.5 - i) * 0.12, ib: 0.04 })));
          for (let i = 0; i < 3; i++) for (const m of [1, -1]) add(h, G.cap(0.0055, 0.07, skin, { c: crease, x: -0.012 * d + 0.0195 * m, y: -0.172, z: -0.052 + i * 0.052, rx: (1 - i) * 0.12, ol: false }));
        }
        const l = joint('l' + n, hips, 0.18 * d, -0.06, 0), k = joint('k' + n, l, 0, -0.41, 0), str = 0xe4e1df;
        if (maz) { // tepláky s bílým pruhem (pruh je obarvený sloupec nohavice, takže nikde netrčí)
          add(l, limb([[0.015, 0.15], [0.09, 0.13], [0.145, 0.08], [0.17, 0], [0.172, -0.08], [0.166, -0.22], [0.158, -0.34], [0.156, -0.41], [0.137, -0.483], [0.085, -0.541], [0.012, -0.565]], cloth, cl(pants, { ib: (x, y) => (y > -0.1 ? step(-0.04, 0.035, 0.08, 0.1)(x, y) : y < -0.36 ? 0.055 : 0.035) }), 20, { stripe: d, sc: str, on: (y) => y > -0.42 && y < 0.06 }));
          add(k, limb([[0.012, 0.155], [0.085, 0.131], [0.137, 0.073], [0.156, 0], [0.157, -0.09], [0.162, -0.18], [0.166, -0.235], [0.166, -0.235]], cloth, cl(pants, { ib: (x, y) => (y > -0.06 ? 0.055 : y < -0.21 ? 0.004 : 0.035) }), 20, { stripe: d, sc: str, on: (y) => y < 0.01 }), limb([[0.155, -0.22], [0.15, -0.255], [0.135, -0.29], [0.115, -0.315]], cloth, cl(0x5d555c, { ib: 0.03 })));
        }
        const sole = (r, w, y0, y1, z, c) => limb([[r - 0.006, y0], [r - 0.006, y0], [r, y0 + 0.012], [r, y1], [r, y1]], cloth, cl(c, { z, ib: (x, y) => (y < y0 + 0.008 ? -0.045 : -0.01) }), 26, { sx: w });
        if (maz) { // gumové pantofle s dírkami
          const sh = 0x5d4d43, dk = 0x2c221c, bx = 0.146, by = 0.092, bz = 0.192; add(k, sole(0.262, 0.545, -0.459, -0.415, 0.09, 0x43352e), S(1, cloth, cl(sh, { y: -0.365, z: 0.158, s: [bx, by, bz], ib: 0.02 }), 24), S(0.14, cloth, cl(sh, { y: -0.37, z: -0.03, s: [0.95, 0.67, 0.98], ib: 0.05 }), 20), G.tor(0.128, 0.022, cloth, cl(0x43352e, { y: -0.332, z: -0.015, rx: PI / 2 + 0.25, ik: 0.7 })));
          for (const [hx, hz] of [[-0.42, 0.2], [0.05, 0.14], [-0.18, 0.5], [0.42, 0.42], [0.86, 0.05], [-0.86, 0.05], [0.72, 0.5], [-0.72, 0.5], [0.12, 0.72]]) { // dírky leží přesně na povrchu špičky
            const hy = Math.sqrt(Math.max(0.02, 1 - hx * hx - hz * hz)), m = Cy(0.0155, 0.0155, 0.006, cloth, cl(dk, { ol: false, x: hx * bx, y: -0.365 + hy * by, z: 0.158 + hz * bz }), 10); m.quaternion.setFromUnitVectors(V(0, 1, 0), V(hx / bx, hy / by, hz / bz).normalize()); add(k, m);
          }
        }
      }
      // hlava
      let sd = 7; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647, rs = () => rn() - 0.5;
      const hc = () => (rn() > 0.66 ? 0x58392a : rn() > 0.5 ? 0x412b1f : hr), bc = () => (rn() > 0.7 ? 0x5e4a3e : rn() > 0.5 ? 0x493830 : bd);
      const H = joint('head', sp, 0, ny, 0.01, 'YXZ'), hs = 1.33; H.scale.setScalar(hs);
      const surf = (x, y, up) => 0.228 * Math.sqrt(Math.max(0, 1 - Math.pow(x / 0.2064, 2) - Math.pow((y - 0.34) / 0.2472, 2))) + (up || 0); // čelní povrch lebky v místě x, y
      if (maz) {
        add(H, S(0.24, skin, sks({ y: 0.34, s: [0.86, 1.03, 0.95] }), 32), S(0.18, skin, sks({ y: 0.17, z: 0.025, s: [0.9, 0.95, 0.95], ib: 0.1 }), 20));
        for (const d of [1, -1]) add(H, S(0.07, skin, sks({ x: 0.228 * d, y: 0.25, z: 0.045, s: [0.55, 1.15, 0.85], ib: 0.012 }), 18), S(0.04, skin, { c: 0xd98f70, x: 0.252 * d, y: 0.25, z: 0.055, s: [0.4, 1, 0.8], ol: false }), S(0.058, skin, { c: 0xeba283, x: 0.108 * d, y: 0.226, z: 0.17, s: [1.05, 0.8, 0.55], ol: false }, 16));
        // rozcuchané vlasy po stranách a vzadu, temeno holé: hladký základ a přes něj řady zahnutých pramenů
        add(H, S(0.21, hair, hrs({ y: 0.315, z: -0.055, s: [1.06, 0.93, 0.97], ib: 0.06, ik: 0.8 }), 24));
        [[0.43, 11, 0.5, 0.115, 0.05], [0.365, 13, 0.18, 0.125, 0.056], [0.295, 13, -0.35, 0.125, 0.058], [0.215, 11, -1.1, 0.125, 0.052]].forEach(([y, n, dy, len, r], row) => {
          for (let i = 0; i < n; i++) {
            const a0 = row < 2 ? 0.02 : -0.12, a = a0 + (i + (row % 2) * 0.35) / (n - 1) * (PI - 2 * a0), cx = cos(a), sz = -sin(a), bk = Math.max(0, -sz), up = row ? 0 : bk * 0.045, k = Math.sqrt(1 - Math.pow((y - 0.315) / 0.24, 2));
            add(H, lock([cx * 0.2 * k, y + up, sz * 0.19 * k - 0.045], [cx + rs() * 0.5, dy + rs() * 0.5, sz * 0.9 + rs() * 0.5], len * (0.85 + rn() * 0.4), r * (0.9 + rn() * 0.25), hc(), [rs() * 0.06, -0.035 - rn() * 0.03, rs() * 0.06]));
          }
        });
        for (const d of [1, -1]) { // spánky a kotlety před uchem
          for (const [y, z, dy, dz, len, r] of [[0.445, 0.02, 0.1, 0.1, 0.1, 0.045], [0.41, 0.06, -0.35, 0.1, 0.1, 0.042], [0.36, 0.075, -0.9, -0.1, 0.11, 0.038]]) add(H, lock([0.178 * d, y, z], [0.75 * d, dy, dz], len, r, hc(), [0, -0.05, -0.02]));
          add(H, lock([0.186 * d, 0.325, 0.09], [0.12 * d, -1, 0.02], 0.15, 0.03, hr), lock([0.186 * d, 0.24, 0.092], [0.05 * d, -1, 0.1], 0.14, 0.036, bd));
        }
        for (let i = 0; i < 3; i++) { const w = 0.088 - i * 0.012, y = 0.452 + i * 0.03; add(H, G.tube([-1, -0.6, 0, 0.6, 1].map((k) => { const yy = y + 0.009 * (1 - k * k); return [k * w, yy, surf(k * w, yy, -0.0042 - abs(k) * 0.0015)]; }), 0.0055, skin, { c: 0xcf8f70, ol: false }, 16)); }
        add(H, G.loft(fine([[0.355, 0.2, 0.022, 0.024], [0.32, 0.222, 0.031, 0.034], [0.285, 0.243, 0.037, 0.042], [0.255, 0.262, 0.048, 0.05], [0.228, 0.27, 0.058, 0.058], [0.205, 0.267, 0.054, 0.05], [0.188, 0.258, 0.034, 0.034], [0.181, 0.254, 0.01, 0.012]].reverse(), 3).map(([y, z, a, b]) => [0, y, z, a, 0, 0, 0, 0, b]), 24, skin, { c: 0xe99e80, ib: step(0.285, 0.018, 0.09, 0.05), ik: step(0.255, 1, 0.3, 0.06) }));
        for (const d of [1, -1]) add(H, S(0.034, skin, { c: 0xe99e80, x: 0.05 * d, y: 0.216, z: 0.25, ib: 0.02 }, 14));
      }
      // oči, víčka, obočí
      const ex = 0.085, ey = 0.338, ezz = 0.203, er = 0.0445, tl = 0.5;
      this.eyes = [1, -1].map((d) => {
        // oko je mělká čočka natočená podle oblouku lebky, takže sedí v obličeji a linka jde celá dokola; panenky se srovnají zpět dopředu
        const e = joint('eye' + d, H, ex * d, ey, ezz), es = joint('es' + d, e, 0, 0, 0), pb = joint('pb' + d, es, 0, 0, 0), ls = joint('ls' + d, H, ex * d, ey, ezz); es.scale.z = ls.scale.z = 0.62; es.rotation.y = ls.rotation.y = tl * d; pb.rotation.y = -0.33 * d;
        add(es, S(er, G.lit(0xffffff), { ol: true, ib: -0.013, ik: 0.8 }, 26));
        const pu = joint('pu' + d, pb, 0, 0, 0); if (maz) add(pu, S(er * 0.62, G.lit(0x7a4a28), { z: er * 0.8, s: [1, 1, 0.335], ol: false }, 18)); add(pu, S(er * 0.42, G.lit(0x17100c), { z: er * 0.9, s: [1, 1, 0.29], ol: false }, 14), S(er * 0.13, G.lit(0xffffff), { x: er * 0.14, y: er * 0.16, z: er * 1.005, s: [1, 1, 0.35], ol: false }, 8));
        const li = joint('li' + d, ls, 0, 0, 0); add(li, G.mk(new T.SphereGeometry(er * 1.09, 22, 9, 0, PI * 2, 0, PI / 2), skin, { c: 0xe3a283, ib: -0.017, ik: 0.8 }));
        const br = joint('br' + d, H, ex * d * 1.05, ey + 0.105, 0.198); // obočí jde po oblouku čela
        const bw = 0.052, bh = 0.0165, R = []; for (let i = 0; i <= 8; i++) { const k = i / 8 * 2 - 1, r = bh * Math.sqrt(1.02 - k * k * k * k) * (1 - 0.28 * k), x = k * bw; R.push([x, (maz ? 0 : -0.012) + 0.008 * (1 - k * k), -0.5 * x - 1.9 * x * x + 0.004, 0, r, 0, 0, 0, -r * 0.8]); }
        const eb = G.loft(R, 10, hair, hrs({ ik: 0.7, ib: 0.06 })); if (d < 0) eb.scale.x = -1; add(br, eb);
        return { e, pu, li, br, d };
      });
      // ústa a vousy
      const mo = this.mouth = joint('mouth', H, 0, 0.1, 0.225);
      add(mo, S(0.062, G.lit(0x2a0d0d), { s: [1.25, 1, 0.5], ol: true, ib: 0.006, ik: 0.8 }, 22), S(0.05, G.lit(0xfffbe8), { y: 0.036, z: 0.012, s: [1.02, 0.3, 0.42], ol: false }, 16));
      const to = this.tongue = joint('tongue', H, 0.02, 0.075, 0.25); add(to, G.cap(0.026, 0.05, skin, { c: 0xe8576a, s: [1, 1, 0.5], ib: 0.004 }));
      if (maz) {
        const bs = (o) => Object.assign({ c: bd, ib: 0.12, ik: 0.8 }, o);
        for (const d of [1, -1]) { // knír a licousy
          add(H, lock([0.004 * d, 0.186, 0.258], [0.8 * d, -0.42, -0.12], 0.135, 0.036, bd, [0, -0.045, -0.045], { ib: 0.02 }), lock([0.012 * d, 0.176, 0.262], [0.5 * d, -0.75, 0], 0.09, 0.027, 0x584539, [0.02 * d, -0.01, -0.01], { ib: 0.03 }), lock([0.06 * d, 0.172, 0.238], [0.75 * d, -0.7, -0.35], 0.12, 0.036, bd, [0, -0.03, -0.02]));
          add(H, S(0.08, hair, bs({ x: 0.155 * d, y: 0.115, z: 0.1, s: [0.8, 1.35, 1.15] }), 16), S(0.065, hair, bs({ x: 0.185 * d, y: 0.17, z: 0.05, s: [0.7, 1.3, 1] }), 14), S(0.06, hair, bs({ x: 0.1 * d, y: 0.085, z: 0.175, s: [1, 1.1, 0.95] }), 14));
          for (let i = 0; i < 6; i++) { const k = i / 5; add(H, lock([(0.205 - k * 0.1) * d, 0.17 - k * 0.09, 0.02 + k * 0.16], [(0.45 - k * 0.2) * d, -1, 0.05 + k * 0.25], 0.13 + rn() * 0.03, 0.045, bc(), [0.02 * d, 0, 0.01])); }
        }
        add(H, S(0.036, hair, bs({ y: 0.152, z: 0.232 }), 12), G.cap(0.015, 0.055, skin, { c: 0xdf8f78, y: 0.08, z: 0.236, rz: PI / 2, ik: 0.5, ib: 0.008 }));
        const b1 = joint('b1', H, 0, 0.045, 0.12), b2 = joint('b2', b1, 0, -0.1, 0.03), b3 = joint('b3', b2, 0, -0.1, 0);
        add(b1, S(0.17, hair, bs({ y: -0.04, s: [1.08, 0.76, 0.7] }), 20)); add(b2, S(0.155, hair, bs({ s: [1.0, 0.9, 0.7] }), 18)); add(b3, S(0.115, hair, bs({ y: 0.02, s: [1.0, 1.0, 0.78] }), 16));
        const ring = (g, n, y, rx, rz, sp2, len, r, a0, lo) => { for (let i = 0; i < n; i++) { const a = a0 + i / n * PI * 2, x = cos(a), z = sin(a); add(g, lock([x * rx, y + rs() * 0.03 - lo * Math.max(0, z), z * rz], [x * sp2 + rs() * 0.2, -1, z * sp2 * 0.8], len * (0.85 + rn() * 0.35), r, bc(), [-x * 0.03, 0, -z * 0.02])); } };
        ring(b1, 13, 0, 0.135, 0.085, 0.42, 0.15, 0.052, 0.1, 0.055); ring(b1, 8, 0.02, 0.09, 0.1, 0.2, 0.13, 0.045, 0.3, 0.06); ring(b2, 11, 0.0, 0.112, 0.075, 0.3, 0.145, 0.05, 0.25, 0); ring(b3, 8, 0, 0.066, 0.05, 0.22, 0.13, 0.046, 0.1, 0); add(b3, lock([0, -0.02, 0.015], [0.04, -1, 0.04], 0.16, 0.05, bd));
        this.beard = [b1, b2, b3]; this.bv = 0; this.ba = 0; this.beardL = 1; this.beardT = 1;
      // vlasy zježené elektřinou
        const sp1 = this.spikes = joint('spikes', H, 0, 0.36, 0); for (let i = 0; i < 13; i++) { const a = i / 13 * PI * 2; add(sp1, Cy(0.001, 0.05, 0.34, hair, hrs({ x: cos(a) * 0.26, y: 0.1, z: sin(a) * 0.22 - 0.05, rz: -cos(a) * 0.9, rx: sin(a) * 0.9 }), 6)); } sp1.visible = false;
        const ce = this.catears = joint('catears', H, 0, 0.55, 0.02); for (const d of [1, -1]) add(ce, Cy(0.001, 0.1, 0.2, cloth, cl(0xf4a7c0, { x: 0.13 * d, y: 0.05, rz: -0.35 * d }), 4), Cy(0.001, 0.055, 0.12, cloth, cl(0xffffff, { x: 0.13 * d, y: 0.04, z: 0.05, rz: -0.35 * d }), 4)); for (const d of [1, -1]) for (let i = 0; i < 3; i++) add(ce, G.cyl(0.006, 0.006, 0.24, G.lit(0xffffff), { x: 0.2 * d, y: -0.3 + i * 0.035, z: 0.26, rz: PI / 2 + d * (i - 1) * 0.2 }, 4)); ce.visible = false;
        const nc = this.nightcap = joint('nightcap', H, 0, 0.5, -0.04); add(nc, Cy(0.03, 0.27, 0.36, cloth, cl(0x3b5fae, { y: 0.12, rx: -0.5 })), S(0.06, cloth, cl(0xffffff, { y: 0.27, z: -0.12 })), G.tor(0.255, 0.045, cloth, cl(0xffffff, { rx: PI / 2 - 0.1, y: -0.03 }))); nc.visible = false;
        const ar = this.armor = joint('armor', sp, 0, 0, 0); for (let i = 0; i < 11; i++) { const a = i * 2.4; add(ar, B(0.2, 0.27, 0.06, cloth, cl(i % 2 ? 0xb8c0c8 : 0x8e98a3, { x: sin(a) * 0.36, y: 0.0 + (i % 6) * 0.11, z: cos(a) * 0.3 + 0.03, ry: a, rz: i, ib: -0.012, cr: 0.5 }))); } ar.visible = false;
      }
      }
      const hips = J.hips, sp = J.spine, H = J.head;
      const wr = this.wrapG = joint('wrapG', sp, 0, 0, 0), cc = [0x2e6fd0, 0xe8b12a, 0x2f2f35, 0xd23c2c, 0x49a34a]; for (let i = 0; i < 9; i++) add(wr, G.tor(maz ? 0.4 : K2.wrap, 0.03, cloth, cl(cc[i % 5], { y: -0.1 + i * 0.085, rx: PI / 2 + sin(i * 2) * 0.2, ry: cos(i * 3) * 0.18, s: [1, 0.86, 1], ib: 0.012 }))); wr.visible = false;
      // kostra pro zásah proudem
      const bone = G.lit(0xfdfdf0), blk = G.lit(0x0c1030), bones = [];
      const bn = (g, ...m) => { const q = new T.Group(); q.userData.dyn = true; m.flat().forEach((k) => q.add(k)); G.bake(q); q.visible = false; g.add(q); bones.push(q); };
      const lb = (l) => [G.cap(0.028, l * 0.75, bone, { y: -l / 2, ol: true }), S(0.045, bone, { y: -0.02 }), S(0.045, bone, { y: -l + 0.03 })];
      bn(hips, B(0.26, 0.1, 0.12, bone, { ol: true }), S(0.05, bone, { x: 0.1, y: -0.05 }), S(0.05, bone, { x: -0.1, y: -0.05 }));
      bn(sp, G.cap(0.03, 0.55, bone, { y: 0.35, ol: true }), [0.3, 0.41, 0.52].map((y, i) => G.tor(0.16 - i * 0.012, 0.022, bone, { y, rx: PI / 2, s: [1, 0.7, 1], ol: true })));
      for (const n of 'LR') { bn(J['a' + n], lb(0.32)); bn(J['e' + n], lb(0.28)); bn(J['h' + n], S(0.05, bone, { y: -0.03 }), [0, 1, 2].map((i) => G.cap(0.013, 0.07, bone, { y: -0.1, z: -0.04 + i * 0.04 }))); bn(J['l' + n], lb(0.41)); bn(J['k' + n], lb(0.4), G.cap(0.03, 0.14, bone, { y: -0.43, z: 0.06, rx: PI / 2 })); }
      bn(H, S(0.23, bone, { y: 0.32, s: [0.95, 1, 1], ol: true }, 26), B(0.2, 0.14, 0.18, bone, { y: 0.1, z: 0.07, ol: true }), S(0.065, blk, { x: 0.085, y: 0.3, z: 0.18 }), S(0.065, blk, { x: -0.085, y: 0.3, z: 0.18 }), S(0.03, blk, { y: 0.2, z: 0.22 }), [-0.06, -0.02, 0.02, 0.06].map((x) => B(0.01, 0.07, 0.02, blk, { x, y: 0.09, z: 0.165, w: 0 })));
      this.bones = bones;
      for (const k in J) G.bake(J[k], { ink: G.inkRig, ib: 0.03, cr: 0 });
      this.flesh = []; for (const k in J) J[k].children.forEach((m) => { if (m.isMesh) this.flesh.push(m); });
      this.isX = false;
    }
  };
})(window.K);
