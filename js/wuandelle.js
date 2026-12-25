/* Wuandelle, hlavní postava (2 metry, dlouhé nohy, obří afro). Hlava a afro jsou souvislé vymodelované sítě, tělo a oblečení tvary z profilů. */
(function (K) {
  'use strict';
  const T = window.THREE, G = K.G, PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs, sqrt = Math.sqrt, max = Math.max, min = Math.min;
  const V = (x, y, z) => new T.Vector3(x, y, z), sm = (a, b, x) => { x = G.clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  // hladká křivka tabulkou [y, hodnota]
  const curve = (t) => (y) => {
    const n = t.length; if (y <= t[0][0]) return t[0][1]; if (y >= t[n - 1][0]) return t[n - 1][1]; let i = 0; while (y > t[i + 1][0]) i++;
    const m = (k) => { const a = t[max(0, k - 1)], b = t[min(n - 1, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); }, h = t[i + 1][0] - t[i][0], u = (y - t[i][0]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * t[i][1] + (u3 - 2 * u2 + u) * h * m(i) + (3 * u2 - 2 * u3) * t[i + 1][1] + (u3 - u2) * h * m(i + 1);
  };

  // ------------------------------------------------------------ BARVY podle listu postavy
  const SKIN = 0x9a6345, SKIN2 = 0x7f4d36, STUB = 0x5c3a2b, LIP = 0x82473a, SHIRT = 0x2b2b31, SHIRT2 = 0x1a1a1e, RED = 0x8c2c3a, MIX = 0xa56a72, PALE = 0xcbbaba, DARK = 0x6a1f2b, SHOE = 0xf3f0ec, GREY = 0xbdb7b2, BROW = 0x1f1410;

  // ------------------------------------------------------------ OBLIČEJ
  const Y0 = 0.03, Y1 = 0.58, YM = (Y0 + Y1) / 2, YH = (Y1 - Y0) / 2;
  const wt = curve([[0.03, 0.115], [0.09, 0.142], [0.15, 0.163], [0.21, 0.174], [0.29, 0.186], [0.36, 0.189], [0.45, 0.192], [0.58, 0.19]]);
  const ft = curve([[0.03, 0.178], [0.09, 0.2], [0.15, 0.2], [0.22, 0.196], [0.3, 0.192], [0.38, 0.2], [0.46, 0.2], [0.58, 0.18]]);
  const bt = curve([[0.03, 0.03], [0.1, 0.06], [0.18, 0.12], [0.28, 0.19], [0.4, 0.21], [0.58, 0.18]]);
  const end = (y) => Math.pow(max(0, 1 - Math.pow(abs(y - YM) / YH, 2.7)), 1 / 2.7);
  const ga = (x, y, x0, y0, sx, sy) => Math.exp(-((x - x0) * (x - x0)) / (2 * sx * sx) - ((y - y0) * (y - y0)) / (2 * sy * sy));
  const noseH = curve([[0.2, 0], [0.209, 0.006], [0.22, 0.05], [0.234, 0.066], [0.25, 0.062], [0.28, 0.042], [0.31, 0.026], [0.34, 0.016], [0.37, 0.006], [0.4, 0]]), noseW = curve([[0.2, 0.036], [0.225, 0.032], [0.25, 0.024], [0.29, 0.016], [0.34, 0.014], [0.4, 0.02]]);
  const relief = (x, y) => { // rysy: nadočnicové oblouky, oční důlky, nos, lícní kosti, rty, brada
    const X = abs(x), w = noseW(y);
    return noseH(y) * Math.exp(-Math.pow(X / w, 2.6)) + 0.03 * ga(X, y, 0.034, 0.222, 0.012, 0.011) + 0.012 * ga(X, y, 0.075, 0.378, 0.045, 0.018) - 0.02 * ga(X, y, 0.078, 0.322, 0.032, 0.024) + 0.01 * ga(X, y, 0.12, 0.25, 0.035, 0.028)
      + 0.013 * ga(X, y, 0, 0.14, 0.055, 0.032) + 0.014 * ga(X, y, 0, 0.07, 0.04, 0.022) - 0.007 * ga(X, y, 0, 0.102, 0.045, 0.009);
  };
  const faceZ = (x, y) => { const e = end(y), W = wt(y) * e, s = sqrt(max(0, 1 - (x * x) / (W * W))); return ft(y) * e * Math.pow(s, 0.78) + relief(x, y); };
  const stubble = (x, y, z) => { // strniště: čelisti, brada a knír
    if (z < -0.02) return 0; const X = abs(x), jaw = 1 - sm(0.13 + X * 0.62, 0.155 + X * 0.62, y), mus = (1 - sm(0.058, 0.075, X)) * (1 - sm(0.186, 0.2, y)); return max(jaw, mus) * (1 - 0.8 * ga(X, y, 0, 0.142, 0.045, 0.017)) * sm(-0.02, 0.03, z);
  };
  // síť z bodů, barev a trojúhelníků
  function mesh(P, C, idx, mat, o) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals(); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); const m = G.mk(g, mat, o); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return m; }
  function headMesh(mat) {
    const NR = 78, NS = 76, P = [], C = [], I = [], a = new T.Color(SKIN), b = new T.Color(STUB), c = new T.Color();
    for (let i = 0; i <= NR; i++) {
      const y = YM - YH * cos((0.02 + 0.96 * i / NR) * PI), e = end(y), W = wt(y) * e;
      for (let j = 0; j < NS; j++) {
        const t = j / NS * 2 * PI, q = t + 0.5 * cos(t), s = sin(q), x = W * cos(q); let z = s >= 0 ? ft(y) * e * Math.pow(s, 0.78) : -bt(y) * e * Math.pow(-s, 0.9); if (s > 0) z += relief(x, y) * sm(0, 0.35, s);
        P.push(x, y, z); c.copy(a).lerp(b, 0.62 * stubble(x, y, z)); C.push(c.r, c.g, c.b);
      }
    }
    const q = (i, j) => i * NS + j % NS, A = P.length / 3; P.push(0, YM - YH, ft(Y0) * 0.35, 0, YM + YH, 0); C.push(b.r, b.g, b.b, a.r, a.g, a.b);
    for (let j = 0; j < NS; j++) { I.push(A, q(0, j), q(0, j + 1), A + 1, q(NR, j + 1), q(NR, j)); for (let i = 0; i < NR; i++) I.push(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j), q(i + 1, j + 1), q(i, j + 1)); }
    return mesh(P, C, I, mat, { ib: (x, y, z) => (z > 0.19 && abs(x) < 0.05 && y > 0.2 && y < 0.3 ? 0.012 : 0.03), ik: 0.85 });
  }

  // ------------------------------------------------------------ AFRO: jedna síť, na které se vlní stovky kudrn; vpředu je v ní vybrané okno pro obličej
  const AF = { c: [0, 0.4, -0.145], r: [0.455, 0.42, 0.415] };
  let afroGeo = null;
  function afroData() {
    if (afroGeo) return afroGeo; let sd = 11; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647, N = 430, cs = [];
    for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + 0.5) / N, r = sqrt(1 - y * y), a = i * 2.39996 + rn() * 0.7; cs.push([cos(a) * r + (rn() - 0.5) * 0.07, y + (rn() - 0.5) * 0.07, sin(a) * r + (rn() - 0.5) * 0.07, 0.125 + rn() * 0.05, rn()]); }
    const src = new T.IcosahedronGeometry(1, 36).attributes.position, map = new Map(), P = [], C = [], I = [], lo = new T.Color(0x1b110d), mi = new T.Color(0x3d2921), hi = new T.Color(0x634939), c = new T.Color();
    for (let i = 0; i < src.count; i++) {
      const x = src.getX(i), y = src.getY(i), z = src.getZ(i), k = Math.round(x * 1e4) + ',' + Math.round(y * 1e4) + ',' + Math.round(z * 1e4); let v = map.get(k);
      if (v === undefined) {
        let h = 0, tone = 0.5; for (const q of cs) { const d = ((x - q[0]) ** 2 + (y - q[1]) ** 2 + (z - q[2]) ** 2) / (q[3] * q[3]); if (d < 1) { const u = sqrt(1 - d) * (0.75 + 0.35 * q[4]); if (u > h) { h = u; tone = q[4]; } } }
        const low = sm(0.1, 0.9, -y), s = 0.89 + 0.17 * h + 0.035 * sin(x * 3.1 + 1) * cos(y * 2.7 + z * 2), px = AF.c[0] + x * AF.r[0] * s * (1 - 0.2 * low), py = AF.c[1] + y * AF.r[1] * s * (1 - 0.04 * low); let pz = AF.c[2] + z * AF.r[2] * s;
        // okno obličeje: oblouk vlasové linie nahoře, rovné boky, dole otevřené
        const wv = 0.008 * sin(py * 70) + 0.008 * sin(px * 85 + 1), X = abs(px), top = 0.452 - 1.7 * px * px + wv, m = (1 - sm(0.2 + wv, 0.232 + wv, X)) * (1 - sm(top - 0.012, top + 0.022, py)); let dark = 0;
        if (pz > -0.03 && m > 0) { pz = G.lerp(pz, min(pz, -0.05), m); dark = min(1, m * 1.4); }
        v = P.length / 3; map.set(k, v); P.push(px, py, pz); c.copy(lo).lerp(mi, sm(0.3, 0.72, h)).lerp(hi, sm(0.7, 1.02, h) * (0.25 + 0.75 * tone)).lerp(lo, dark); C.push(c.r, c.g, c.b);
      }
      I.push(v);
    }
    for (let i = 0; i < I.length; i += 3) if (I[i] === I[i + 1] || I[i + 1] === I[i + 2] || I[i] === I[i + 2]) { I.splice(i, 3); i -= 3; }
    return (afroGeo = { P, C, I });
  }

  // ------------------------------------------------------------ KOSTKOVANÉ KALHOTY: barva plošky podle sloupce a řady
  const plaid = (cols) => (j, i) => { const u = ((j % cols) + cols) % 4, v = ((i % 5) + 5) % 5, a = u === 0, b = v === 0; return a && b ? PALE : a || b ? MIX : RED; };
  const STEP = 0.0205;

  K.hero = function (rig, k) {
    const { J, joint, add, S, limb, step } = k, { skin, cloth, hair } = rig.mats, cl = (c, o) => Object.assign({ c }, o), sk = (o) => Object.assign({ c: SKIN }, o);
    // článkovaný prst: body po oblouku, u = osa ohybu
    const digit = (p, dir, axis, len, r, bend) => {
      const D = V(...dir).normalize(), U = V(...axis).normalize(), q = V(...p), R = [], n = 9, t = [0.8, 0.98, 1, 0.94, 0.97, 0.98, 0.9, 0.72, 0.28];
      for (let i = 0; i < n; i++) { const w = V(0, 0, 0).crossVectors(U, D), a = r * t[i]; R.push([q.x, q.y, q.z, U.x * a, U.y * a, U.z * a, w.x * a, w.y * a, w.z * a]); q.addScaledVector(D, len / (n - 1) * (i > 5 ? 0.75 : 1.12)); D.applyAxisAngle(U, bend / (n - 1)); }
      return G.loft(R, 10, skin, sk({ ib: 0.017, ik: 0.75 }));
    };

    // ---- pánev a trup
    const hips = joint('hips', rig.root, 0, 0.93, 0, 'YXZ'), pr = curve([[-0.19, 0.05], [-0.17, 0.115], [-0.13, 0.17], [-0.06, 0.2], [0, 0.198], [0.08, 0.186]]), rows = []; for (let i = -9; i <= 4; i++) { const y = i * STEP; rows.push([0, y, -0.004, pr(y), 0, 0, 0, 0, pr(y) * 0.72]); }
    add(hips, G.loft(rows, 48, cloth, cl(RED, { ib: 0.09 }), ((f) => (j, i) => f(j, i - 9 + 40))(plaid(48))));
    const sp = joint('spine', hips, 0, 0.06, 0);
    // tričko: široká ramena, rovný pas, dole volný lem; přední profil má hrudník, zadní lopatky
    const body = [[-0.105, 0.208, 0.146, 0], [-0.105, 0.208, 0.146, 0], [-0.09, 0.213, 0.15, 0], [-0.03, 0.208, 0.147, 0], [0.06, 0.2, 0.141, 0.002], [0.15, 0.199, 0.14, 0.004], [0.24, 0.207, 0.145, 0.006], [0.32, 0.218, 0.151, 0.008], [0.39, 0.225, 0.15, 0.004], [0.44, 0.221, 0.139, -0.002], [0.48, 0.203, 0.122, -0.008], [0.515, 0.168, 0.105, -0.012], [0.545, 0.125, 0.092, -0.012], [0.565, 0.094, 0.084, -0.01]];
    add(sp, G.loft(body.map(([y, w, d, z]) => [0, y, z, w, 0, 0, 0, 0, d]), 40, cloth, cl(SHIRT, { ib: step(-0.07, 0.004, 0.04) })));
    add(sp, G.tor(0.088, 0.013, cloth, cl(SHIRT2, { y: 0.562, z: -0.008, rx: PI / 2 - 0.16, s: [1.04, 0.95, 1], ik: 0.6, ib: 0.01 })), G.tube([-0.19, -0.13, -0.05, 0.05, 0.13, 0.19].map((x) => [x, -0.074, 0.148 * sqrt(1 - x * x / 0.0452) + 0.0015]), 0.0035, cloth, cl(SHIRT2, { ol: false }), 24));
    for (const [a, b, c] of [[[0.15, 0.03, 0.106], [0.09, 0.005, 0.131], [0.03, 0.0, 0.146]], [[-0.16, 0.08, 0.092], [-0.11, 0.045, 0.121], [-0.06, 0.035, 0.139]], [[0.17, 0.36, 0.106], [0.135, 0.33, 0.126], [0.115, 0.3, 0.134]], [[-0.17, 0.36, 0.106], [-0.135, 0.33, 0.126], [-0.115, 0.3, 0.134]]]) add(sp, G.tube([a, b, c], 0.0032, cloth, cl(SHIRT2, { ol: false }), 10)); // sklady látky
    add(sp, limb([[0.082, 0.5], [0.073, 0.56], [0.07, 0.62], [0.072, 0.7]], skin, sk({ ib: 0.05, z: -0.006 }), 20));
    for (const d of [1, -1]) add(sp, G.tube([[0.055 * d, 0.655, 0.03], [0.036 * d, 0.61, 0.053], [0.016 * d, 0.574, 0.069]], 0.007, skin, sk({ ol: false }), 10)); // svaly na krku

    for (const [n, d] of [['L', 1], ['R', -1]]) {
      // ---- ruka: rukáv, paže, předloktí se svaly, dlaň a pět prstů
      const a = joint('a' + n, sp, 0.215 * d, 0.462, -0.004), e = joint('e' + n, a, 0, -0.285, 0), h = joint('h' + n, e, 0, -0.27, 0);
      add(a, limb([[0.077, -0.175], [0.077, -0.175], [0.081, -0.165], [0.079, -0.1], [0.078, -0.03], [0.07, 0.03], [0.05, 0.068], [0.018, 0.085]], cloth, cl(SHIRT, { ib: (x, y) => (y < -0.15 ? 0.002 : step(-0.05, 0.02, 0.1, 0.07)(x, y)) }), 20), limb([[0.0775, -0.156], [0.0815, -0.156], [0.0815, -0.15], [0.0775, -0.15]], cloth, cl(SHIRT2, { ol: false }), 20));
      add(a, limb([[0.057, -0.08], [0.061, -0.14], [0.058, -0.2], [0.05, -0.255], [0.048, -0.285], [0.041, -0.312], [0.024, -0.33], [0.005, -0.336]], skin, sk({ ib: step(-0.23, 0.05, 0.02) }), 18, { z: (y) => 0.008 * Math.exp(-Math.pow((y + 0.16) / 0.05, 2)) }));
      add(e, limb([[0.005, 0.05], [0.024, 0.043], [0.041, 0.025], [0.048, 0], [0.054, -0.045], [0.055, -0.08], [0.049, -0.14], [0.039, -0.21], [0.034, -0.25], [0.032, -0.285]], skin, sk({ ib: step(-0.03, 0.02, 0.05) }), 18, { sz: 1.05 }));
      const pm = [[-0.118, 0.012, 0.043], [-0.11, 0.021, 0.051], [-0.085, 0.027, 0.054], [-0.055, 0.03, 0.052], [-0.025, 0.031, 0.044], [0.0, 0.031, 0.036], [0.025, 0.03, 0.032]];
      add(h, G.loft(pm.map(([y, x, z]) => [0, y, 0.002, x, 0, 0, 0, 0, z]), 18, skin, sk({ ib: 0.03 })));
      for (let i = 0; i < 4; i++) add(h, digit([-0.001 * d, -0.1 + abs(i - 1.4) * 0.004, 0.04 - i * 0.0265], [0.06 * d, -1, 0.1 - i * 0.07], [0, 0, -d], [0.088, 0.098, 0.092, 0.074][i], 0.0148 - (i === 3 ? 0.0016 : 0), 0.85));
      add(h, digit([-0.006 * d, -0.022, 0.03], [-0.12 * d, -0.72, 0.62], [0.5, 0.1 * d, -d * 0.6], 0.088, 0.0178, 0.35));
      // ---- noha: široké kostkované kalhoty, u kotníku nabrané na botu
      const l = joint('l' + n, hips, 0.098 * d, -0.06, 0), q = joint('k' + n, l, 0, -0.41, 0), leg = (tab, i0, i1, off, ib) => { const f = curve(tab), R = [], pf = plaid(32); for (let i = i0; i <= i1; i++) { const y = i * STEP, r = f(y); R.push([0.004 * d, y, 0, r * 0.97, 0, 0, 0, 0, r * 1.06]); } return G.loft(R, 32, cloth, cl(RED, { ib }), (j, i) => pf(j, i + i0 + off + 100)); };
      add(l, leg([[-0.53, 0.02], [-0.5, 0.055], [-0.46, 0.09], [-0.43, 0.106], [-0.41, 0.111], [-0.3, 0.11], [-0.15, 0.114], [-0.05, 0.117], [0, 0.112], [0.05, 0.085], [0.09, 0.02]], -26, 4, 0, (x, y) => (y > -0.07 ? 0.1 : y < -0.36 ? 0.06 : 0.035)));
      add(q, leg([[-0.375, 0.1], [-0.355, 0.119], [-0.33, 0.124], [-0.3, 0.118], [-0.27, 0.119], [-0.2, 0.115], [-0.1, 0.112], [0, 0.111], [0.02, 0.106], [0.05, 0.09], [0.085, 0.055], [0.11, 0.02]], -18, 5, -20, (x, y) => (y > -0.05 ? 0.06 : y < -0.34 ? 0.002 : 0.03)));
      add(q, G.tube([[0.02 * d, -0.295, 0.13], [0.07 * d, -0.302, 0.109], [0.107 * d, -0.29, 0.06]], 0.004, cloth, cl(DARK, { ol: false }), 12), G.tube([[-0.09 * d, -0.255, 0.082], [-0.04 * d, -0.268, 0.119], [0.0, -0.262, 0.1265]], 0.004, cloth, cl(DARK, { ol: false }), 12));
      // ---- bílá teniska
      const up = [[-0.104, 0.024, -0.388, 0.028], [-0.092, 0.046, -0.38, 0.05], [-0.05, 0.057, -0.37, 0.064], [0.01, 0.062, -0.37, 0.068], [0.06, 0.066, -0.378, 0.06], [0.1, 0.069, -0.389, 0.048], [0.14, 0.066, -0.398, 0.038], [0.175, 0.053, -0.405, 0.028], [0.197, 0.03, -0.411, 0.016]];
      add(q, G.loft(up.map(([z, w, y, hh]) => [0.006 * d, y, z, w, 0, 0, 0, -hh, 0]), 22, cloth, cl(SHOE, { ib: 0.02 })));
      const sole = (r, w, y0, y1, c) => limb([[r - 0.006, y0], [r - 0.006, y0], [r, y0 + 0.01], [r, y1], [r - 0.004, y1]], cloth, cl(c, { x: 0.006 * d, z: 0.048, ib: (x, y) => (y < y0 + 0.008 ? -0.045 : -0.008) }), 28, { sx: w });
      add(q, sole(0.163, 0.47, -0.459, -0.42, 0xffffff), limb([[0.1635, -0.4385], [0.1645, -0.4385], [0.1645, -0.434], [0.1635, -0.434]], cloth, cl(GREY, { x: 0.006 * d, z: 0.048, ol: false }), 28, { sx: 0.472 }));
      for (let i = 0; i < 4; i++) { const z = 0.068 + i * 0.022, y = -0.319 - i * 0.0115, w = 0.034; add(q, G.tube([[0.006 * d - w, y - 0.012, z], [0.006 * d, y + 0.003, z + 0.002], [0.006 * d + w, y - 0.012, z]], 0.0052, cloth, cl(GREY, { ol: false }), 10)); }
    }

    // ---- hlava
    const H = joint('head', sp, 0, 0.612, 0.004, 'YXZ'); H.scale.setScalar(0.83); add(H, headMesh(skin));
    for (const d of [1, -1]) {
      add(H, S(0.056, skin, sk({ x: 0.196 * d, y: 0.285, z: 0.005, s: [0.42, 1.15, 0.78], ry: -0.35 * d, ib: 0.008, ik: 0.8 }), 18), S(0.036, skin, { c: SKIN2, x: 0.211 * d, y: 0.288, z: 0.014, s: [0.4, 1.1, 0.72], ry: -0.35 * d, ol: false }, 14));
      add(H, S(0.0095, skin, { c: 0x452419, x: 0.018 * d, y: 0.2085, z: faceZ(0.018, 0.216) - 0.014, s: [1.2, 0.6, 1.2], ol: false }, 10)); // nosní dírky
    }
    const af = joint('afro', H, 0, 0, 0), A = afroData(); add(af, mesh(A.P, A.C, A.I, hair, { ib: 0.024, ik: 0.6 }));
    for (const [x, y, s] of [[0.075, 0.44, 1], [0.03, 0.452, -1], [-0.1, 0.432, -1]]) { const z = faceZ(x, y - 0.02) + 0.01, R = []; for (let i = 0; i <= 14; i++) { const t = i / 14, a = t * 7.5, r = 0.015 * (1 - 0.45 * t); R.push([x + cos(a) * r * s, y - t * 0.035 + sin(a) * r * 0.5, z + 0.006 * sin(a) - t * 0.006]); } add(af, G.tube(R, 0.0042, hair, { c: 0x2a1a14, ol: false }, 40)); } // kudrlinky na čele

    // ---- oči: hnědé duhovky, těžká víčka, výrazné husté obočí
    const ex = 0.077, ey = 0.321, ez = faceZ(ex, ey) - 0.012, er = 0.0415, tl = 0.36; rig.browY = 0.382; rig.mouthY = 0.142;
    rig.eyes = [1, -1].map((d) => {
      const e = joint('eye' + d, H, ex * d, ey, ez), es = joint('es' + d, e, 0, 0, 0), pb = joint('pb' + d, es, 0, 0, 0), ls = joint('ls' + d, H, ex * d, ey, ez); es.scale.z = ls.scale.z = 0.62; es.rotation.y = ls.rotation.y = tl * d; pb.rotation.y = -0.24 * d;
      add(es, S(er, G.lit(0xffffff), { ol: true, ib: -0.008, ik: 0.75 }, 26));
      const pu = joint('pu' + d, pb, 0, 0, 0); add(pu, S(er * 0.6, G.lit(0x5b3218), { z: er * 0.81, s: [1, 1, 0.335], ol: false }, 18), S(er * 0.38, G.lit(0x120b08), { z: er * 0.91, s: [1, 1, 0.29], ol: false }, 14), S(er * 0.14, G.lit(0xffffff), { x: er * 0.16, y: er * 0.18, z: er * 1.005, s: [1, 1, 0.35], ol: false }, 8));
      const li = joint('li' + d, ls, 0, 0, 0); add(li, G.mk(new T.SphereGeometry(er * 1.09, 22, 9, 0, PI * 2, 0, PI / 2), skin, { c: 0x8c573c, ib: -0.011, ik: 0.9 }));
      const br = joint('br' + d, H, ex * d * 1.04, rig.browY, faceZ(ex * 1.04, rig.browY)), R = [], bw = 0.06, z0 = faceZ(ex * 1.04, rig.browY); // obočí kopíruje čelo
      for (let i = 0; i <= 10; i++) { const u = i / 10 * 2 - 1, r = 0.0165 * sqrt(1.02 - Math.pow(abs(u), 5)) * (1 - 0.3 * u), x = u * bw; R.push([x, 0.009 * (1 - u * u) - 0.004 * u, faceZ(ex * 1.04 + x, rig.browY) - z0 + 0.004, 0, r, 0, 0, 0, -r * 0.75]); }
      const eb = G.loft(R, 10, hair, { c: BROW, ik: 0.5, ib: 0.04 }); if (d < 0) eb.scale.x = -1; add(br, eb);
      return { e, pu, li, br, d };
    });

    // ---- ústa: dutina se zuby a kolem ní rty, které se otevírají a usmívají
    const mz = faceZ(0, rig.mouthY), mo = rig.mouth = joint('mouth', H, 0, rig.mouthY, mz - 0.012);
    add(mo, S(0.04, G.lit(0x2a0d0d), { s: [1.12, 1, 0.42], ol: false }, 20), S(0.034, G.lit(0xfffbe8), { y: 0.024, z: 0.005, s: [1.0, 0.34, 0.42], ol: false }, 14));
    const to = rig.tongue = joint('tongue', H, 0.004, rig.mouthY - 0.022, mz + 0.004); add(to, G.cap(0.021, 0.035, skin, { c: 0xd9566a, s: [1, 1, 0.45], ib: 0.004 }));
    const NA = 32, NB = 8, lp = new Float32Array(NA * NB * 3), li = [], lg = new T.BufferGeometry(); for (let i = 0; i < NA; i++) for (let j = 0; j < NB; j++) { const q = (a, b) => (a % NA) * NB + b % NB; li.push(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j), q(i + 1, j + 1), q(i, j + 1)); }
    lg.setAttribute('position', new T.BufferAttribute(lp, 3)); lg.setIndex(li); const col = new Float32Array(lp.length), cu = new T.Color(LIP), cd = new T.Color(0x99584a); for (let i = 0; i < NA * NB; i++) (Math.floor(i / NB) < NA / 2 ? cu : cd).toArray(col, i * 3); lg.setAttribute('color', new T.BufferAttribute(col, 3));
    const lips = new T.Mesh(lg, skin); lips.userData.done = true; lips.frustumCulled = false; H.add(lips); let lm = -1, lw = 0;
    rig.lips = (m, wide) => { // m = otevření 0–1, wide = úsměv
      if (abs(m - lm) < 0.004 && abs(wide - lw) < 0.004) return; lm = m; lw = wide; const w = 0.05 * (1 + 0.32 * wide - 0.16 * m), hh = 0.036 * m;
      for (let i = 0; i < NA; i++) {
        const a = (i + 0.5) / NA * 2 * PI, c = cos(a), s = sin(a), up = s > 0, r = (up ? 0.0098 : 0.0118) * Math.pow(abs(s), 0.55) + 0.0022, x = w * Math.sign(c) * Math.pow(abs(c), 0.9), cy = (up ? 1 : -1) * (hh * Math.pow(abs(s), 0.8) + r * 0.72) + (up ? -0.0035 * Math.exp(-Math.pow(x / 0.009, 2)) : 0) + wide * 0.02 * (c * c - 0.35) - 0.004 * c * c * (1 - wide), z = faceZ(x, rig.mouthY + cy * 0.6) - 0.001;
        for (let j = 0; j < NB; j++) { const b = j / NB * 2 * PI, o = (i * NB + j) * 3; lp[o] = x + c * 0.4 * r * cos(b); lp[o + 1] = rig.mouthY + cy + r * cos(b) * (up ? 1 : -1); lp[o + 2] = z + r * 0.85 * sin(b) * (up ? 1 : 1); }
      }
      lg.attributes.position.needsUpdate = true; lg.computeVertexNormals();
    };
    rig.lips(0, 0); // spodní ret má opačné vinutí než horní, proto je materiál kůže oboustranný jen tady
    lips.material = skin.clone(); lips.material.side = T.DoubleSide; lips.material.color = skin.color;
    rig.afro = af; rig.fa = rig.fav = rig.fz = rig.fzv = 0;
    return { wrap: 0.29, xray: 0.83 };
  };
})(window.K);
