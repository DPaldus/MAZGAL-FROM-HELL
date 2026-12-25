/* Mazgalova chata: exteriér podle předlohy, tři místnosti, veranda, dva dvorky a sklep */
(function (K) {
  'use strict';
  const T = window.THREE, G = K.G, X = G.tex, Cy = G.cyl, S = G.sph, PI = Math.PI, grp = G.grp;
  const YG = 0, YY = -0.5, YC = -4.3, HG = 3.6, HC = 3.35, ZB = -2.2, ZF = 2.3;
  K.floorY = (s, x) => (s === 'L' ? YY : s === 'C' ? YC : x < 24 ? YG : x < 25.2 ? G.lerp(YG, YY, (x - 24) / 1.2) : YY);
  const WOOD = 0x6b3f22, DARK = 0x3f2514, PALE = 0xb98a55, CREAM = 0xeadfc8, STEEL = 0x8e98a3, IRONC = 0x4a5058, RUST = 0x7a3f26, BLUE = 0x2f6fc4;

  // Kvádry světa jsou rovné, aby k sobě části přesně lícovaly; křivost si díl řekne sám volbou `w`.
  // Tenké výplně dveří a prkna (2 až 4 cm) dostanou i vnitřní hrany, jinak by jim u kamery chyběla jedna strana obrysu.
  const B = (w, h, d, c, o) => { const m = Math.min(w, h, d); return G.box(w, h, d, c, Object.assign({ w: 0 }, m > 0.019 && m < 0.04 ? { cr: 0.55 } : null, o)); };

  // ------------------------------------------------------------ TEXTURY, KTERÉ NAVAZUJÍ I PŘES HRANU DLAŽDICE
  // prolne okraje s posunutou kopií, takže se skvrny na hraně neuříznou
  const seamless = (t) => {
    const c = t.image, w = c.width, h = c.height, cp = () => { const q = document.createElement('canvas'); q.width = w; q.height = h; return q; };
    for (const v of [0, 1]) {
      const a = cp(), g = a.getContext('2d'), dx = v ? 0 : w / 2, dy = v ? h / 2 : 0; for (const i of [-1, 0]) g.drawImage(c, v ? 0 : i * w + dx, v ? i * h + dy : 0);
      const l = v ? g.createLinearGradient(0, 0, 0, h) : g.createLinearGradient(0, 0, w, 0); for (const [p, q] of [[0, 1], [0.14, 0], [0.86, 0], [1, 1]]) l.addColorStop(p, 'rgba(0,0,0,' + q + ')');
      g.globalCompositeOperation = 'destination-in'; g.fillStyle = l; g.fillRect(0, 0, w, h); c.getContext('2d').drawImage(a, 0, 0);
    }
  };
  for (const n of ['plaster', 'conc', 'grass', 'path']) seamless(X[n]);
  const bricks = (w, h, cols, rows, mortar, c, lo, r, after) => G.canvas(w, h, (g) => {
    g.fillStyle = mortar; g.fillRect(0, 0, w, h); const bw = w / cols, bh = h / rows;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const f = G.shade(c, lo + G.rnd() * 0.3); for (const o of [0, -w]) { const X0 = (x + (y % 2) / 2) * bw + o; g.fillStyle = f; g.beginPath(); g.roundRect(X0 + 2, y * bh + 2, bw - 4, bh - 4, r); g.fill(); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(X0 + 7, y * bh + 5, bw - 14, 3); } }
    if (after) after(g);
  });
  // totéž pro skvrny a kameny: každá se kreslí i za protější okraj
  const wrapE = (g, w, h, x, y, a, b, r) => { for (const i of [-w, 0, w]) for (const j of [-h, 0, h]) { if (x + i < -60 || x + i > w + 60 || y + j < -60 || y + j > h + 60) continue; g.beginPath(); g.ellipse(x + i, y + j, a, b, r || 0, 0, 7); g.fill(); } };
  const rr = (a, b) => a + G.rnd() * (b - a);
  X.brick = bricks(288, 256, 4, 6, '#4d5158', '#8b9098', -0.24, 5, (g) => { g.fillStyle = 'rgba(70,100,60,.2)'; for (let i = 0; i < 6; i++) wrapE(g, 288, 256, rr(0, 288), rr(0, 256), rr(12, 34), rr(8, 18), rr(0, 3)); });
  X.brickW = bricks(256, 256, 4, 8, '#7b4a35', '#c07a52', -0.24, 4);
  X.dirt = G.canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#7a4d2b'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(50,28,12,.28)'; for (let i = 0; i < 70; i++) wrapE(g, w, h, rr(0, w), rr(0, h), rr(10, 32), rr(6, 18), rr(-0.5, 0.5));
    g.fillStyle = 'rgba(170,115,65,.35)'; for (let i = 0; i < 44; i++) wrapE(g, w, h, rr(0, w), rr(0, h), rr(6, 18), rr(4, 10), rr(-0.5, 0.5));
    for (let i = 0; i < 46; i++) { const x = rr(0, w), y = rr(0, h), r = rr(4, 13); g.fillStyle = '#3a2413'; wrapE(g, w, h, x + 1, y + 2, r + 2, r * 0.75 + 2); g.fillStyle = '#b39878'; wrapE(g, w, h, x, y, r, r * 0.7); g.fillStyle = 'rgba(255,255,255,.3)'; wrapE(g, w, h, x - r * 0.3, y - r * 0.25, r * 0.4, r * 0.2); }
  });

  // ------------------------------------------------------------ KVÁDRY A HRANOLY VE SVĚTOVÝCH ROZMĚRECH
  // textura se počítá z polohy ve světě, takže přes sousední díly plynule pokračuje; tv/v0 = výška a počátek svislého opakování
  const worldUV = (g, cx, cy, cz, t, o) => { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, tv = (o && o.tv) || t, v0 = (o && o.v0) || 0; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, y = p.getY(i) + cy, z = p.getZ(i) + cz; if (Math.abs(n.getX(i)) > 0.5) u.setXY(i, z / t, (y - v0) / tv); else if (Math.abs(n.getY(i)) > 0.5) u.setXY(i, x / t, z / t); else u.setXY(i, x / t, (y - v0) / tv); } };
  const E = (x0, x1, y0, y1, z0, z1, m, t, o) => { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, b = B(x1 - x0, y1 - y0, z1 - z0, m, Object.assign({ x: cx, y: cy, z: cz }, o)); if (t) worldUV(b.geometry, cx, cy, cz, t, o); return b; };
  // profil [z, y] vytažený podél osy x (stěna s dveřmi z jednoho kusu, šikmý bok kadibudky)
  const prismX = (pts, x0, x1, m, t, o) => { const g = new T.ExtrudeGeometry(new T.Shape(pts.map(([z, y]) => new T.Vector2(-z, y))), { depth: x1 - x0, bevelEnabled: false }); g.rotateY(PI / 2); g.translate(x0, 0, 0); if (t) worldUV(g, 0, 0, 0, t, o); return G.mk(g, m, o); };
  // profil [x, y] vytažený do hloubky (plaňka se špičkou)
  const prismZ = (pts, d, m, o) => { const g = new T.ExtrudeGeometry(new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))), { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return G.mk(g, m, o); };

  // ------------------------------------------------------------ STAVEBNICE (sdílí ji hra i úvodní diorama)
  const Q = K.PROPS = {
    spruce(h, r) { const g = grp(Cy(0.12, 0.2, h * 0.3, 0x5a3720, { y: h * 0.12 })); const n = 6; for (let i = 0; i < n; i++) { const k = i / n; g.add(Cy(0.01, r * (1 - k * 0.78), h * 0.3, i % 2 ? 0x2f6a3a : 0x27592f, { y: h * (0.27 + k * 0.62), ry: i * 0.7, rz: G.rnd() * 0.08 - 0.04 }, 9)); } return g; },
    bush(r, c) { const g = grp(); for (let i = 0; i < 9; i++) { const a = i * 2.4, d = i < 6 ? 0.55 : 0.2; g.add(S(r * (0.42 + G.rnd() * 0.16), i % 2 ? (c || 0x5f9a34) : new T.Color(c || 0x5f9a34).multiplyScalar(0.8).getHex(), { x: Math.cos(a) * r * d, z: Math.sin(a) * r * d * 0.6, y: r * (i < 6 ? 0.42 : 0.85) }, 12)); } return g; },
    flowers(n, w) { const g = grp(); for (let i = 0; i < n; i++) { const x = (G.rnd() - 0.5) * w, z = (G.rnd() - 0.5) * 0.7, h = 0.22 + G.rnd() * 0.25; g.add(Cy(0.012, 0.02, h, 0x4d8a2a, { x, z, y: h / 2, rz: (G.rnd() - 0.5) * 0.5 }, 4), S(0.055, i % 4 ? 0xf6c81e : 0xffffff, { x, z, y: h }, 6)); } return g; },
    tuft(n, w) { const g = grp(); for (let i = 0; i < n; i++) { const h = 0.18 + G.rnd() * 0.22; g.add(Cy(0.001, 0.035, h, i % 3 ? 0x6ea534 : 0x4f8526, { x: (G.rnd() - 0.5) * w, z: (G.rnd() - 0.5) * 0.4, y: h / 2, rz: (G.rnd() - 0.5) * 0.7, ol: false }, 4)); } return g; },
    solarPanel(mat, w, h) { return grp(B(w + 0.06, h + 0.06, 0.05, 0xe6dfcc, { z: -0.03 }), G.plane(w, h, mat)); },
    solarStand(mat) { const p = Q.solarPanel(mat, 1.15, 1.35); p.position.set(0, 0.68, 0); p.rotation.x = -0.62; return grp(p, B(0.07, 0.94, 0.07, WOOD, { x: -0.45, y: 0.46, z: -0.46, rx: 0.25 }), B(0.07, 0.94, 0.07, WOOD, { x: 0.45, y: 0.46, z: -0.46, rx: 0.25 }), B(1.22, 0.07, 0.08, WOOD, { y: 0.07, z: 0.475 })); },
    logs(n, base) { const g = grp(); let k = 0; base = base || 5; for (let r = 0; r < 4 && k < n; r++) for (let i = 0; i < base - r && k < n; i++, k++) { const x = (i - (base - 1 - r) / 2) * 0.3, y = 0.145 + r * 0.255; g.add(Cy(0.145, 0.145, 1.1, 0x7d5230, { x, y, rx: PI / 2 }, 12), Cy(0.108, 0.108, 1.13, 0xdab37a, { x, y, rx: PI / 2, ol: false }, 12), Cy(0.05, 0.05, 1.15, 0xb98a50, { x, y, rx: PI / 2, ol: false }, 10)); } return g; },
    pallet() { const g = grp(); for (let i = 0; i < 5; i++) g.add(B(1.2, 0.05, 0.16, PALE, { y: 0.195, z: -0.4 + i * 0.2 })); for (let i = 0; i < 3; i++) g.add(B(0.12, 0.17, 0.94, 0x94683a, { y: 0.085, x: -0.5 + i * 0.5 })); return g; },
    blocks() { return grp(B(0.6, 0.28, 0.34, 0xd9d2c2, { x: -0.31, y: 0.14, w: 0.03 }), B(0.6, 0.28, 0.34, 0xcfc7b4, { x: 0.33, y: 0.14, ry: 0.06, w: 0.03 }), B(0.6, 0.28, 0.34, 0xe3ddce, { y: 0.42, ry: -0.1, w: 0.03 })); },
    ibc() { const g = Q.pallet(); g.add(B(1.02, 0.95, 0.84, 0xe8edf0, { y: 0.695 }), Cy(0.14, 0.14, 0.1, 0x2b2f36, { y: 1.22 }), B(1.03, 0.45, 0.85, 0x9cc7dd, { y: 0.46, ol: false })); for (const z of [-1, 1]) { for (let i = 0; i < 4; i++) g.add(B(0.035, 0.98, 0.035, STEEL, { x: -0.51 + i * 0.34, y: 0.71, z: 0.45 * z })); for (let i = 0; i < 4; i++) g.add(B(1.09, 0.035, 0.035, STEEL, { y: 0.28 + i * 0.3, z: 0.475 * z })); } for (const x of [-1, 1]) for (let i = 0; i < 4; i++) g.add(B(0.035, 0.035, 0.915, STEEL, { x: 0.5275 * x, y: 0.28 + i * 0.3 })); g.add(Cy(0.045, 0.045, 0.16, 0x2b2f36, { y: 0.36, x: 0.17, z: 0.5, rx: PI / 2 }), Cy(0.065, 0.065, 0.05, 0xd23c2c, { y: 0.36, x: 0.17, z: 0.6, rx: PI / 2 })); return g; },
    tarp(w, h) { // zmačkaná modrá plachta
      const g = new T.BoxGeometry(w, h, 1.15, 9, 5, 5), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.5 - y / h, f = Math.sin(x * 9 + z * 5) * 0.06 + Math.sin(z * 11 - x * 4) * 0.05; p.setXYZ(i, x * (1 + k * 0.28) + f * k, y + (k < 0.05 ? Math.sin(x * 4) * 0.07 + Math.cos(z * 5) * 0.05 : 0) - (k > 0.9 ? Math.abs(f) * 0.4 : 0), z * (1 + k * 0.3) + f * k * 1.4); }
      g.computeVertexNormals(); return grp(G.mk(g, BLUE, { y: h / 2 }), S(0.045, 0xdfe6ee, { x: w * 0.55, y: 0.12, z: 0.66 }), S(0.045, 0xdfe6ee, { x: -w * 0.55, y: 0.12, z: 0.66 }), Cy(0.13, 0.15, 0.2, 0xb86b45, { x: 0.15, y: h + 0.1, z: 0.1, rz: PI / 2 }));
    },
    barrel(c) { // soudek s vydutými boky, obruče sedí přesně na profilu
      const R = (y) => 0.3 + 0.075 * Math.sin(PI * y / 0.96), pr = []; for (let i = 0; i <= 8; i++) pr.push([R(i * 0.12), i * 0.12]); pr.push([0.265, 0.96], [0.26, 0.9], [0.001, 0.9]);
      return grp(G.lathe(pr, c || 0x7d5230, {}, 18), Cy(0.262, 0.262, 0.01, 0x1d1510, { y: 0.906, ol: false }, 18), [0.12, 0.38, 0.62, 0.86].map((y) => Cy(R(y + 0.03) + 0.014, R(y - 0.03) + 0.014, 0.06, IRONC, { y }, 18)));
    },
    crate(s, c) { const g = grp(B(s, s, s, c || PALE, { y: s / 2 })), e = s * 0.13, d = 0x8a5c30, z = s / 2; for (const y of [e / 2, s - e / 2]) g.add(B(s + 0.02, e, 0.05, d, { y, z: z + 0.02 })); for (const x of [-1, 1]) g.add(B(e, s - 2 * e, 0.05, d, { x: x * (s / 2 - e / 2 + 0.01), y: s / 2, z: z + 0.02 })); const a = s / 2 - e, q = e * 0.65; g.add(G.at(prismZ([[-a, -a], [-a + q, -a], [a, a - q], [a, a], [a - q, a], [-a, -a + q]], 0.03, d, { cr: 0.55 }), 0, s / 2, z + 0.015)); return g; },
    hdd(i) { return B(0.42, 0.13, 0.32, i % 3 === 0 ? 0xc7ced6 : i % 3 === 1 ? 0x99a3ae : 0x7d8792); },
    phone(mat, w, h) { w = w || 0.17; h = h || 0.3; return grp(B(w, h, 0.03, 0x1c1f24, { w: 0 }), G.plane(w * 0.84, h * 0.8, mat, { z: 0.019 })); },
    monitor(mat, w, h, c) { return grp(B(w + 0.12, h + 0.12, 0.1, c || 0xd9cfb4), B(w * 0.8, h * 0.8, 0.28, c || 0xc7bc9e, { z: -0.18, tp: 0.85 }), G.plane(w, h, mat, { z: 0.055 }), B(0.12, 0.16, 0.1, c || 0xc7bc9e, { y: -h / 2 - 0.12, z: -0.08 }), B(0.4, 0.04, 0.26, c || 0xd9cfb4, { y: -h / 2 - 0.2, z: -0.05 })); },
    can(c) { return grp(Cy(0.055, 0.055, 0.17, c || 0x39c24a, { y: 0.085 }, 8), Cy(0.045, 0.045, 0.01, 0xd6dde3, { y: 0.175, ol: false }, 8), B(0.03, 0.09, 0.012, 0xffe14a, { y: 0.09, z: 0.053, rz: 0.4, ol: false })); },
    // hladký kabel se zaslepenými konci; wire = kabel ležící na podlaze, body [x, z, výška navíc]
    cable(pts, c, r) { r = r || 0.022; return grp(G.tube(pts, r, c, {}, pts.length * 9), S(r, c, { x: pts[0][0], y: pts[0][1], z: pts[0][2], ol: false }, 6), S(r, c, { x: pts[pts.length - 1][0], y: pts[pts.length - 1][1], z: pts[pts.length - 1][2], ol: false }, 6)); },
    wire(pts, c, y0) { return Q.cable(pts.map(([x, z, h]) => [x, (y0 || 0) + 0.024 + (h || 0), z]), c); },
    // nástěnný kabel s příchytkami: mezi body se mírně prověsí
    wallWire(xs, y, z, c, sag) { const p = [], g = grp(); xs.forEach((x, i) => { if (i) p.push([(x + xs[i - 1]) / 2, y - (sag || 0.07), z]); p.push([x, y, z]); if (i && i < xs.length - 1) g.add(B(0.05, 0.08, 0.05, 0xd9cfb4, { x, y, z: z - 0.01 })); }); g.add(Q.cable(p, c)); return g; },
    strip(n) { const w = 0.14 + n * 0.11, g = grp(B(w, 0.06, 0.14, 0xf2efe4, { y: 0.03 }), B(0.05, 0.025, 0.07, 0xd23c2c, { x: w / 2 - 0.05, y: 0.065, ol: false })); return g; },
    plug(c) { return grp(B(0.07, 0.07, 0.07, c || 0x2b2f36, { y: 0.09 })); },
    rug(w, d) { const g = grp(B(w, 0.007, d, 0x8c2f2a, { y: 0.0035, sh: false, ib: -0.012 }), G.plane(w, d, G.matT(X.rug), { y: 0.0095, rx: -PI / 2, sh: false })), n = Math.round(d / 0.13); for (const s of [-1, 1]) for (let i = 0; i < n; i++) g.add(B(0.1, 0.007, 0.045, 0xe6c37a, { x: s * (w / 2 + 0.045), y: 0.0035, z: -d / 2 + (i + 0.5) * d / n, ol: false, sh: false })); return g; },
    laptop() { const lid = grp(B(0.6, 0.42, 0.025, 0x2b2f36, { y: 0.21 }), G.plane(0.52, 0.34, G.lit(0x1b2a4a), { y: 0.215, z: 0.016 }), [[-0.06, 0.32, 0.5], [0.01, 0.24, -0.6], [0.06, 0.14, 0.5]].map(([x, y, r]) => B(0.012, 0.13, 0.004, 0xdfe7ee, { x, y, z: 0.019, rz: r, ol: false }))); G.at(lid, 0, 0.03, -0.21); lid.rotation.x = -0.45; return grp(B(0.6, 0.035, 0.42, 0x2b2f36, { y: 0.018 }), B(0.5, 0.008, 0.2, 0x4a5058, { y: 0.038, z: -0.05, ol: false }), lid); },
    drive(i) { return grp(B(0.42, 0.1, 0.32, i % 2 ? 0x99a3ae : 0xc7ced6, { y: 0.05 }), B(0.26, 0.008, 0.18, 0xf2efe4, { x: -0.03, y: 0.103, ol: false }), B(0.18, 0.004, 0.03, 0x2e6fd0, { x: -0.04, y: 0.11, z: -0.04, ol: false }), B(0.05, 0.05, 0.2, 0x2b2f36, { x: 0.2, y: 0.04 })); },
    // cedule na sloupku: deska je před sloupkem, aby neprocházel textem
    signpost(text, w, dx) { return grp(B(0.09, 1.3, 0.09, WOOD, { y: 0.65 }), B(w + 0.08, 0.28, 0.05, PALE, { x: dx, y: 1.14, z: 0.075 }), G.plane(w, 0.21, G.label(text, '#3a2413', '#d9b27a'), { x: dx, y: 1.14, z: 0.105 })); },
    picket(h, c) { return prismZ([[-0.2, 0], [0.2, 0], [0.2, h - 0.16], [0, h], [-0.2, h - 0.16]], 0.05, c); },
    lamp() { return grp(Cy(0.01, 0.01, 0.5, 0x222222, { y: -0.25, ol: false }, 4), Cy(0.07, 0.26, 0.2, 0xe8a13a, { y: -0.58 }), S(0.09, G.lit(0xfff2b8), { y: -0.7 })); },
    eyes() { const g = grp(); for (const d of [1, -1]) g.add(S(0.085, G.lit(0xffffff), { x: 0.1 * d, ol: true }, 10), S(0.035, G.lit(0x14100c), { x: 0.1 * d, z: 0.07, ol: false }, 8)); return g; },
    battens(x0, x1, y0, y1, z, step) { const g = grp(); for (let x = x0; x <= x1 + 0.01; x += step) g.add(B(0.09, y1 - y0, 0.07, DARK, { x, y: (y0 + y1) / 2, z: z - 0.01 })); return g; },
    rail(x0, x1, z) { const w = x1 - x0, c = (x0 + x1) / 2, g = grp(B(w, 0.1, 0.12, WOOD, { x: c, y: 1.02, z }), B(w, 0.07, 0.07, WOOD, { x: c, y: 0.28, z })); const n = Math.round(w / 0.28); for (let i = 1; i < n; i++) g.add(Cy(0.04, 0.05, 0.72, 0x7c4c2a, { x: x0 + i * w / n, y: 0.64, z }, 6)); return g; },
    roof(x0, x1, z0, z1, y0, y1) { // y0 vpředu (z1), y1 vzadu (z0)
      const w = x1 - x0, n = Math.round(w * 21 / PI * 4), g = new T.PlaneGeometry(w, 1, n, 1), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), k = p.getY(i) + 0.5; p.setXYZ(i, x + (x0 + x1) / 2, G.lerp(y0, y1, k) + Math.sin(x * 21) * 0.045, G.lerp(z1, z0, k)); }
      g.computeVertexNormals(); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / 2.4, u.getY(i) * 2);
      const m = G.mk(g, G.matT(X.iron, { side: T.DoubleSide }), { sh: false }), h = grp(m, B(w - 0.1, 0.16, 0.1, WOOD, { x: (x0 + x1) / 2, y: y0 - 0.13, z: z1 - 0.12, sh: false }));
      for (let x = x0 + 0.4; x < x1; x += 1.25) h.add(B(0.11, 0.14, 0.45, DARK, { x, y: y0 - 0.27, z: z1 - 0.28, sh: false })); return h;
    },
    chimney(h) { return grp(Cy(0.13, 0.13, h, RUST, { y: h / 2 }), Cy(0.17, 0.15, 0.12, 0x5d2f1c, { y: h }), G.tor(0.14, 0.025, 0x5d2f1c, { y: h * 0.4, rx: PI / 2 })); },
    door(w, h, c) { c = c || 0xefe9da; const g = grp(B(w, h, 0.07, c, { x: w / 2, y: h / 2 })), d = G.shadeHex(c, -0.16); for (const s of [1, -1]) { for (const [y, k] of [[h * 0.74, 0.34], [h * 0.28, 0.4]]) g.add(B(w * 0.68, h * k, 0.03, d, { x: w / 2, y, z: 0.05 * s })); g.add(Cy(0.06, 0.06, 0.02, 0xb07f1a, { x: w * 0.92, y: h * 0.48, z: 0.045 * s, rx: PI / 2 }), S(0.05, 0xd9a22b, { x: w * 0.92, y: h * 0.48, z: 0.095 * s })); } return g; }
  };
  G.shadeHex = (h, k) => new T.Color(h).multiplyScalar(1 + k).getHex();

  // stěna s otvory; vrací textury natažené ve světových rozměrech
  function wall(x0, x1, y0, y1, z, tex, holes, t, uv) {
    const g = grp(), m = tex.isMaterial ? tex : G.matT(tex), P = (a, b, c, d) => { if (b - a > 0.01 && d - c > 0.01) g.add(E(a, b, c, d, z - 0.08, z + 0.08, m, t || 2.6, Object.assign({ sh: false, ol: false }, uv))); };
    let x = x0; for (const h of (holes || []).sort((a, b) => a[0] - b[0])) { P(x, h[0], y0, y1); P(h[0], h[1], y0, h[2]); P(h[0], h[1], h[3], y1); x = h[1]; } P(x, x1, y0, y1);
    return g;
  }
  function windowB(x, y, w, h) { // okno v zadní stěně s kosočtverečnou mříží
    const g = grp(), n = Math.max(1, Math.round(w / 0.75)); const glass = K.glassMat || (K.glassMat = new T.MeshBasicMaterial({ map: X.lattice, transparent: true, opacity: 0.55 }));
    for (let i = 0; i < n; i++) g.add(G.plane(w / n, h + 0.14, glass, { x: -w / 2 + (i + 0.5) * w / n, z: 0.0, sh: false }));
    for (let i = 0; i <= n; i++) g.add(B(0.12, h, 0.16, 0xe2d2a6, { x: -w / 2 + i * w / n })); g.add(B(w + 0.24, 0.13, 0.2, 0xe2d2a6, { y: h / 2 + 0.065 }), B(w + 0.34, 0.12, 0.3, 0xe2d2a6, { y: -h / 2 - 0.06, z: 0.05 }));
    return G.at(g, x, y, ZB + 0.02);
  }

  K.World = class {
    constructor(lv) {
      G.reseed(11);
      this.scene = new T.Scene(); this.lv = lv; this.props = {}; this.anim = []; this.t = 0; this.screens = {}; this.sp = {}; this.hits = []; this.closed = lv.closed || [];
      const scr = (n, m, w, h) => (this.screens[n] = new G.Screen(m, w, h));
      scr('pc', 'google'); scr('pcbed', 'chat'); scr('tv', 'video'); scr('server', 'servers'); scr('code', 'code'); scr('ph1', 'phone', 48, 80); scr('ph2', 'phone2', 48, 80);
      this.lights(); this.backdrop(); this.shell(); this.yards(); this.bedroom(); this.living(); this.workshop(); this.porch(); this.server(); this.energo(); this.doors(); this.lockRooms(); this.docProp();
    }
    // ---------------------------------------------------------- POMOCNÉ
    put(g, x, y, z, ry, s) { G.at(g, x, y, z, ry, s); this.scene.add(g); return g; }
    stat(...m) { const g = grp(...m); this.scene.add(g); return G.bake(g); }
    // sklep: slunce „prosvítá“ podlahou, proto na stěny a vybavení nesmí padat stíny z přízemí
    flat(g) { g.traverse((n) => { if (n.isMesh) n.receiveShadow = false; }); return g; }
    nosh(g) { g.traverse((n) => { if (n.isMesh) n.userData.sh = false; }); return g; }
    // herní místo: skupina + klikací krabice + kde a jak se u něj stojí
    spot(id, g, o) {
      const s = K.SPOTS[id], y = K.floorY(s.s, s.x); o = o || {};
      G.at(g, o.x === undefined ? s.x : o.x, y + (o.y || 0), o.z === undefined ? -1.45 : o.z, o.ry || 0);
      this.scene.add(g); G.dyn(g); if (s.s === 'C') this.flat(g); this.props[id] = g;
      const h = o.hit || [1.2, 1.6, 0.8], m = new T.Mesh(new T.BoxGeometry(h[0], h[1], 1), new T.MeshBasicMaterial({ visible: false }));
      m.position.set(g.position.x + (h[3] || 0), y + h[2], g.position.z + 0.3); m.userData.spot = id; this.scene.add(m); this.hits.push(m);
      this.sp[id] = { sz: o.sz === undefined ? -0.4 : o.sz, yaw: o.yaw === undefined ? PI * 0.86 : o.yaw, seat: o.seat, eyes: o.eyes, top: h[1] };
      return g;
    }
    lights() {
      const s = this.scene; this.hemi = new T.HemisphereLight(0xfff4e0, 0x8a7560, 1.9); s.add(this.hemi);
      const d = this.sun = new T.DirectionalLight(0xfff0d0, 2.2); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); const c = d.shadow.camera; c.left = -17; c.right = 17; c.top = 12; c.bottom = -12; c.near = 1; c.far = 60; d.shadow.bias = -0.0008; d.shadow.normalBias = 0.03; d.shadow.radius = 2; s.add(d, d.target);
      this.lamps = [['bed', -8, 2.7, YG], ['living', 1.8, 2.7, YG], ['work', 11.8, 2.7, YG], ['porch', 20, 2.7, YG], ['server', 7, 2.5, YC], ['energo', -7, 2.5, YC]].map(([r, x, y, f]) => { const l = new T.PointLight(r === 'energo' ? 0xb8ff9a : r === 'server' ? 0x9fd0ff : 0xffd08a, 0, 11, 1.1); l.position.set(x, f + y, 1.1); l.userData.room = r; s.add(l); return l; });
    }
    backdrop() {
      const s = this.scene, SK = this.skies = [['#7cc6ee', '#ffe9c0'], ['#59b4f0', '#d8f2ff'], ['#e0683f', '#ffd27a'], ['#101a3e', '#3a4a86']].map(([a, b], n) => G.canvas(256, 256, (g, w, h) => {
        const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, a); l.addColorStop(0.75, b); g.fillStyle = l; g.fillRect(0, 0, w, h);
        if (n === 3) { g.fillStyle = '#fff'; for (let i = 0; i < 60; i++) g.fillRect(G.rnd() * w, G.rnd() * h * 0.7, 1.4, 1.4); g.fillStyle = '#fff6cf'; g.beginPath(); g.arc(176, 60, 13, 0, 7); g.fill(); g.fillStyle = a; g.beginPath(); g.arc(170, 57, 11, 0, 7); g.fill(); }
        else { g.fillStyle = n === 2 ? '#fff0b0' : '#fff8d8'; g.beginPath(); g.arc(n === 0 ? 60 : n === 1 ? 128 : 200, n === 1 ? 40 : 104, 14, 0, 7); g.fill(); }
        g.fillStyle = n === 3 ? 'rgba(120,135,190,.35)' : n === 2 ? 'rgba(255,215,190,.6)' : 'rgba(255,255,255,.85)'; for (const [x, y, r] of [[40, 70, 9], [128, 92, 7], [214, 58, 10]]) for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(x + (i - 2) * r, y - (i % 2) * r * 0.5, r, r * 0.65, 0, 0, 7); g.fill(); }
      }, false));
      this.skyMat = new T.MeshBasicMaterial({ map: SK[0], fog: false, depthWrite: false }); const sky = new T.Mesh(new T.PlaneGeometry(190, 62), this.skyMat); sky.position.set(5, 12, -42); sky.renderOrder = -5; s.add(sky); this.sky = sky;
      const forest = (c, seedH) => G.canvas(1024, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = c; for (let i = 0; i < 46; i++) { const x = (i + G.rnd() * 0.7) * w / 46, H = seedH + G.rnd() * 95; for (let k = 0; k < 6; k++) { const y = h - H + k * H / 6, r = 6 + k * 5; g.beginPath(); g.moveTo(x, y - 16); g.lineTo(x + r, y + H / 5); g.lineTo(x - r, y + H / 5); g.fill(); } } g.fillRect(0, h - 30, w, 30); });
      this.fmats = [[-30, '#5b8f86', 130, 26], [-20, '#2f6249', 110, 17]].map(([z, c, sh, hh], i) => { const m = new T.MeshBasicMaterial({ map: forest(c, sh), transparent: true }); m.map.repeat.set(3 + i, 1); const p = new T.Mesh(new T.PlaneGeometry(170, hh), m); p.position.set(5, hh / 2 - 2.5, z); p.renderOrder = -4 + i; s.add(p); return m; });
      // stromy ve dvou řadách na přeskáčku, aby se koruny neprotínaly
      const t = []; for (let i = 0; i < 27; i++) t.push(G.at(Q.spruce(6.5 + G.rnd() * 4.5, 1.5 + G.rnd() * 0.5), -40 + i * 3.5 + (G.rnd() - 0.5) * 0.8, YY, i % 2 ? -13 : -9, 0));
      t.push(G.at(Q.spruce(8, 1.6), -22.6, YY, -6.1), G.at(Q.spruce(9, 1.7), -29.6, YY, -6.1), G.at(Q.spruce(7.5, 1.5), 33.6, YY, -6.1), G.at(Q.spruce(9, 1.7), 40.6, YY, -6.1));
      for (let i = 0; i < 9; i++) t.push(G.at(Q.bush(0.9 + G.rnd() * 0.4), -35 + i * 8.2, YY, -6.4));
      this.stat(...t);
    }
    shell() {
      const M = (n, o) => G.matT(X[n], o), L = [], C = [], O = { ol: false, sh: false }, NS = { sh: false }, F = ZF + 0.22;
      const slab = (x0, x1, y0, y1, z0, z1, m, t) => L.push(E(x0, x1, y0, y1, z0, z1, m, t || 3, O));
      // tráva a řez zemí
      slab(-60, -12.5, YY - 0.18, YY, -18, ZF + 0.3, M('grass')); slab(24, 70, YY - 0.18, YY, -18, ZF + 0.3, M('grass')); slab(-12.5, 24, YY - 0.18, YY, -18, ZB - 0.1, M('grass')); slab(16.5, 24, YY - 0.18, YY, 1.8, ZF + 0.3, M('grass'));
      slab(-60, -15.5, -14, YY - 0.18, -6, F, M('dirt'), 7); slab(16.5, 70, -14, YY - 0.18, -6, F, M('dirt'), 7); slab(-15.5, 16.5, -14, YC - 0.25, -6, F, M('dirt'), 7); slab(-15.5, -12.5, -0.95, YY - 0.18, ZB, F, M('dirt'), 7);
      // základy a podlahy
      slab(-15.5, 16.5, YC - 0.25, YC, ZB - 0.1, ZF + 0.14, M('conc'), 3); slab(-12.5, 24, -0.42, -0.06, ZB - 0.1, ZF, M('conc'), 2); L.push(E(-12.5, 16.5, -0.95, -0.42, ZB - 0.1, ZF + 0.1, M('brickW'), 2, { ol: false, sh: false, tv: 2.12, v0: -0.95 })); slab(16.5, 24, -0.68, -0.42, ZB - 0.1, ZF - 0.06, M('conc'), 2);
      slab(-12.5, -3.5, -0.06, 0, ZB, ZF + 0.04, M('floor'), 2.4); slab(-3.5, 7, -0.06, 0, ZB, ZF + 0.04, M('floorD'), 2.4); slab(7, 16.5, -0.06, 0, ZB, ZF + 0.04, M('conc'), 3); slab(16.5, 24, -0.06, 0, ZB, ZF + 0.04, M('deck'), 2.2);
      // zadní stěny s okny; strop uzavře místnost, aby nad příčkou neprosvítala tapeta od sousedů
      L.push(wall(-12.5, -3.5, 0, HG + 0.5, ZB, X.wpBed, [[-10.2, -8.6, 1.55, 2.75]], 1.6), wall(-3.5, 7, 0, HG + 0.5, ZB, X.wpLiving, [[2.2, 4.0, 1.75, 2.9]], 1.5), wall(7, 16.5, 0, HG + 0.5, ZB, M('panel'), [[9.7, 11.5, 1.75, 2.9]], 2.2));
      L.push(windowB(-9.4, 2.15, 1.6, 1.2), windowB(3.1, 2.325, 1.8, 1.15), windowB(10.6, 2.325, 1.8, 1.15));
      slab(-12.6, 16.5, HG, HG + 0.08, ZB, ZF - 0.15, M('floorD'), 2.4); slab(16.5, 24, HG, HG + 0.08, ZB, ZF - 0.15, M('deck'), 2.2);
      const zw = ZB + 0.08; for (const [a, b, c] of [[-12.38, -3.62, 0x7a5232], [-3.38, 6.88, 0x5a3820], [7.12, 16.38, 0x4a3524]]) L.push(E(a, b, 0, 0.16, zw - 0.02, zw + 0.06, c), E(a, b, HG - 0.11, HG, zw - 0.02, zw + 0.06, c));
      // veranda: bílá stěna s modrým soklem a tmavými lištami jako na předloze
      L.push(wall(16.5, 24, 0.95, HG + 0.5, ZB, X.plaster), wall(16.5, 24, 0, 0.95, ZB, X.blue, [], 2.4, { tv: 0.965 }), Q.battens(16.72, 23.9, 0, HG, zw + 0.03, 1.422));
      // příčky z jednoho kusu i s nadpražím, vpředu sloupek, u dveří zárubeň
      const zp = ZF - 0.16, part = (A, x, m, y0, h, dh) => A.push(prismX([[ZB + 0.02, y0], [0, y0], [0, y0 + dh + 0.06], [zp, y0 + dh + 0.06], [zp, y0 + h], [ZB + 0.02, y0 + h]], x - 0.12, x + 0.12, m, 2, NS), E(x - 0.15, x + 0.15, y0, y0 + h, zp - 0.02, zp + 0.18, DARK, 0, NS), E(x - 0.15, x + 0.15, y0 + dh, y0 + dh + 0.12, -0.1, zp - 0.02, DARK, 0, NS), E(x - 0.15, x + 0.15, y0, y0 + dh, -0.1, 0.02, DARK, 0, NS));
      for (const x of [-3.5, 7, 16.5]) part(L, x, M('plaster'), 0, HG, 2.68);
      // levá štítová stěna s oknem na dvorek
      L.push(prismX([[ZB + 0.02, YY], [zp, YY], [zp, 1.05], [0, 1.05], [0, 2.82], [zp, 2.82], [zp, HG], [ZB + 0.02, HG]], -12.62, -12.38, M('plaster'), 2, NS), E(-12.65, -12.6, YY, 0.95, ZB + 0.02, zp, M('blue'), 2.9, { sh: false, ol: false, tv: 1.47, v0: YY }), E(-12.66, -12.34, YY, HG, zp - 0.02, zp + 0.18, DARK, 0, NS));
      L.push(E(-12.71, -12.29, 1.0, 1.12, -0.06, zp - 0.02, 0xe2d2a6), E(-12.67, -12.33, 2.76, 2.88, -0.06, zp - 0.02, 0xe2d2a6), E(-12.66, -12.34, 1.12, 2.76, -0.06, 0.04, 0xe2d2a6));
      // stropní trám, střecha z vlnitého plechu, komín, panely; co je nad střechou, nesmí vrhat stín do pokojů
      const up = [E(-12.7, 24.05, HG, HG + 0.2, ZF - 0.21, ZF + 0.01, WOOD), Q.roof(-13.2, 24.8, ZB - 0.7, ZF + 0.35, HG + 0.4, HG + 1.5), G.at(Q.chimney(2.2), 6.0, HG + 0.7, 0.4)];
      const sm = M('solar'); for (const x of [12.2, 13.55, 18.6, 19.95]) { const p = Q.solarPanel(sm, 1.2, 1.5); G.at(p, x, HG + 1.5, 0.5); p.rotation.x = -0.75; up.push(p, B(0.06, 0.9, 0.06, WOOD, { x: x - 0.45, y: HG + 1.35, z: -0.2 }), B(0.06, 0.9, 0.06, WOOD, { x: x + 0.45, y: HG + 1.35, z: -0.2 })); }
      up.push(Q.cable([[13, HG + 1.05, 0.85], [13, HG + 0.85, 1.6], [13, HG + 0.6, 2.35], [13, HG + 0.4, 2.76], [13, HG + 0.12, 2.68], [13, HG + 0.08, 2.42]], 0xd23c2c), B(0.24, 0.16, 0.12, STEEL, { x: 13, y: HG + 0.09, z: ZF + 0.06 }));
      L.push(this.nosh(grp(up)));
      for (const [x, d] of [[19.0, 1], [23.85, -1]]) L.push(E(x - 0.1, x + 0.1, 0, HG, ZF - 0.22, ZF - 0.02, WOOD), B(0.12, 0.86, 0.12, WOOD, { x: x + 0.3 * d, y: HG - 0.34, z: ZF - 0.12, rz: -0.8 * d }));
      L.push(Q.rail(16.8, 22.2, ZB + 0.45));
      // schody z verandy až na zem
      for (let i = 0; i < 3; i++) { const x0 = 24 + i * 0.4, y = -0.02 - i * 0.16; L.push(E(x0, x0 + 0.4, YY, y - 0.06, -0.12, 1.92, 0x7a4a28), E(x0, x0 + 0.44, y - 0.07, y, -0.2, 2.0, 0x9a6236)); }
      // sklep: stěny, prkenný strop, nosný trám s příčnými trámy a rámy pod oběma žebříky
      const bk = M('brick'), yc = YC + HC; C.push(wall(-15.5, 16.5, YC, yc, ZB, X.brick, [], 2.7, { tv: 2.4, v0: YC }), E(-15.7, -15.35, YC, yc, ZB, ZF + 0.12, bk, 2.7, { sh: false, tv: 2.4, v0: YC }), E(16.35, 16.7, YC, yc, ZB, ZF + 0.12, bk, 2.7, { sh: false, tv: 2.4, v0: YC }), E(-15.35, 16.35, yc - 0.04, yc + 0.01, ZB, ZF - 0.1, M('floorD'), 2.4, O), E(-15.7, 16.7, yc - 0.17, yc + 0.01, ZF - 0.16, ZF + 0.13, WOOD, 0, NS));
      part(C, 0, bk, YC, HC - 0.04, 2.43); for (const x of [-10, -5, 5.2, 10.9]) C.push(E(x - 0.09, x + 0.09, yc - 0.16, yc - 0.03, zw - 0.02, ZF - 0.15, WOOD, 0, NS));
      for (const [x, c] of [[-14.4, WOOD], [15.6, 0xe8b12a]]) C.push(E(x - 0.45, x + 0.45, yc - 0.06, yc - 0.03, -1.75, -0.95, 0x14100c, 0, O), E(x - 0.55, x + 0.55, yc - 0.1, yc - 0.03, -0.95, -0.85, c, 0, NS), E(x - 0.55, x + 0.55, yc - 0.1, yc - 0.03, -1.85, -1.75, c, 0, NS), E(x - 0.55, x - 0.45, yc - 0.1, yc - 0.03, -1.75, -0.95, c, 0, NS), E(x + 0.45, x + 0.55, yc - 0.1, yc - 0.03, -1.75, -0.95, c, 0, NS));
      // poklady v řezu zemí
      const b = F + 0.02; L.push(G.at(Q.hdd(1), -19, -2.6, b, 0.3), G.at(Q.hdd(2), 21, -3.4, b, 0.2), S(0.24, 0xeae4d0, { x: 24.5, y: -5.6, z: b }), S(0.05, 0x1a130c, { x: 24.42, y: -5.56, z: b + 0.22 }), S(0.05, 0x1a130c, { x: 24.58, y: -5.56, z: b + 0.22 }), G.cap(0.05, 0.5, 0xeae4d0, { x: 25.1, y: -5.75, z: b, rz: 1.2 }), G.at(Q.phone(G.lit(0x2c5b36), 0.25, 0.42), -22.5, -4.4, b), Q.cable([[16.42, -1.3, ZF + 0.09], [16.6, -1.32, b], [19, -1.6, b], [22, -1.1, b], [26, -1.7, b], [32, -1.3, b], [40, -1.6, b]], 0x2f2f35), Q.cable([[-15.42, -1.5, ZF + 0.09], [-15.6, -1.48, b], [-18, -1.2, b], [-21, -1.8, b], [-26, -1.4, b], [-34, -1.6, b]], 0xe8b12a), S(0.2, 0xb98343, { x: 18.6, y: -5.3, z: b, s: [1.3, 0.9, 1] }), G.at(Q.can(), -17.5, -5.4, b, 0, 1.6));
      for (let x = -59; x < 69; x += 0.75) if (x < -12.9 || x > 16.9) L.push(G.at(Q.tuft(5, 0.7), x, YY - 0.03, ZF + 0.2));
      this.stat(...L); this.flat(this.stat(...C));
    }
    yards() {
      this.solarMat = G.toon({ map: X.solar });
      this.spot('wood', Q.logs(14), { hit: [1.7, 1.3, 0.65] });
      this.spot('ibc', Q.ibc(), { hit: [1.3, 1.5, 0.75], sz: -0.35 });
      this.spot('solar', grp(G.at(Q.solarStand(this.solarMat), -0.66, 0, 0, 0.06), G.at(Q.solarStand(this.solarMat), 0.66, 0, 0, -0.06)), { hit: [2.3, 1.4, 0.7], sz: -0.1, z: -1.2 });
      this.spot('tarp', Q.tarp(1.35, 0.95), { hit: [1.7, 1.3, 0.6], z: -1.2, eyes: [0, 0.42, 0.72] });
      const F = (x, z, n) => G.at(Q.flowers(n || 7, 1.5), x, YY, z);
      const L = [F(-20.8, 1.7), F(-17, 1.8), F(27.3, 1.8), F(30.4, 1.75), F(-22.6, -0.8), F(28.95, -2.2, 5), G.at(Q.bush(0.6), -23.4, YY, -1.6), G.at(Q.bush(0.7), 36.6, YY, -1.4), G.at(Q.blocks(), -18.9, YY, 1.75), G.at(Q.pallet(), 35.2, YY, -1.7, 0.12), G.at(Q.blocks(), 35.2, YY + 0.22, -1.7, 0.12), G.at(Q.solarStand(G.matT(X.solar)), 34.9, YY, 1.3, -0.3)];
      // vyšlapaná cestička: jeden souvislý pruh s nerovným okrajem
      const pn = 60, pg = new T.PlaneGeometry(1, 1, pn, 1), pp = pg.attributes.position, pu = pg.attributes.uv;
      for (let i = 0; i < pp.count; i++) { const k = pu.getX(i), v = pu.getY(i), x = G.lerp(25.0, 33.9, k), e = Math.min(1, k * 9 + 0.35, (1 - k) * 9 + 0.35), z = 0.95 + Math.sin(x * 0.9) * 0.16 + (0.5 - v) * e * (0.72 + Math.sin(x * 5.3 + v * 9) * 0.05 + Math.sin(x * 2.1 + v * 4) * 0.08); pp.setXYZ(i, x, 0, z); pu.setXY(i, x / 1.6, z / 1.6); }
      pg.computeVertexNormals(); L.push(G.mk(pg, G.matT(X.path), { y: YY + 0.012, ol: false, sh: false }));
      // plot vzadu: plaňky na dvou latích, sloupky za nimi; u cestičky za chatou mezera
      for (const [a, b] of [[-41, -14.7], [26.6, 58]]) {
        for (const y of [0.35, 0.95]) L.push(E(a, b, YY + y - 0.05, YY + y + 0.05, -3.28, -3.22, 0x6a4526)); for (let x = a + 0.05; x < b; x += 2.6) L.push(E(x - 0.06, x + 0.06, YY - 0.02, YY + 1.15, -3.4, -3.28, WOOD));
        const n = Math.round((b - a) / 0.5); for (let i = 0; i < n; i++) L.push(G.at(Q.picket(1.24 + G.rnd() * 0.14, [0x8a6238, 0x7a5530, 0x82592f][Math.floor(G.rnd() * 3)]), a + (i + 0.5) * (b - a) / n, YY - 0.02, -3.195));
      }
      this.stat(...L);
      this.spot('bush', Q.bush(0.85, 0x6aa83a), { hit: [1.6, 1.4, 0.7], z: -1.1, eyes: [0, 0.62, 0.62] });
      const dish = grp(G.lathe([[0.001, 0], [0.16, 0.012], [0.32, 0.05], [0.48, 0.12], [0.64, 0.225], [0.78, 0.38]], G.toon({ color: 0xc3ccd4, side: T.DoubleSide }), { sh: false, ol: false }, 28), G.tor(0.78, 0.022, STEEL, { y: 0.38, rx: PI / 2 }), Cy(0.02, 0.02, 0.7, STEEL, { y: 0.35 }), S(0.09, 0xd23c2c, { y: 0.72 })); G.at(dish, 0, 2.0, 0.1); dish.rotation.x = 0.85; dish.rotation.z = -0.3; this.dish = dish; dish.userData.dyn = true; G.bake(dish);
      this.spot('antenna', grp(Cy(0.05, 0.07, 2.0, IRONC, { y: 1 }), dish, B(0.5, 0.5, 0.35, 0x7d8a5a, { y: 0.55, z: 0.15 }), Cy(0.09, 0.09, 0.06, 0x1c1f24, { x: -0.1, y: 0.62, z: 0.34, rx: PI / 2 }), Cy(0.03, 0.03, 0.22, STEEL, { x: 0.35, y: 0.55, z: 0.15, rz: PI / 2 }), B(0.04, 0.24, 0.04, 0xd23c2c, { x: 0.46, y: 0.64, z: 0.15 })), { hit: [1.5, 2.6, 1.3] });
      const mb = new T.CylinderGeometry(0.24, 0.24, 0.42, 16, 1, false, -PI / 2, PI), env = grp(B(0.32, 0.2, 0.014, 0xfff6dc, { y: 0.1 }), B(0.17, 0.008, 0.004, 0xc9a679, { x: -0.07, y: 0.15, z: 0.009, rz: -0.55, ol: false }), B(0.17, 0.008, 0.004, 0xc9a679, { x: 0.07, y: 0.15, z: 0.009, rz: 0.55, ol: false }));
      mb.rotateX(PI / 2); mb.scale(1.15, 1, 1); if (mb.boundingBox === null) mb.computeBoundingBox(); if (mb.boundingBox.max.y < 0.1) mb.rotateZ(PI); G.at(env, 0.02, 1.2, 0.232); env.rotation.set(0.42, 0, 0.09);
      this.spot('mailbox', grp(B(0.1, 1.0, 0.1, WOOD, { y: 0.5 }), B(0.552, 0.24, 0.42, BLUE, { y: 1.1 }), G.mk(mb, BLUE, { y: 1.22 }), B(0.4, 0.05, 0.02, 0x14100c, { y: 1.2, z: 0.21, ol: false }), Cy(0.03, 0.03, 0.03, 0x8a2418, { x: 0.29, y: 1.2, z: 0.06, rz: PI / 2 }), B(0.03, 0.26, 0.05, 0xd23c2c, { x: 0.305, y: 1.32, z: 0.06 }), B(0.03, 0.09, 0.14, 0xd23c2c, { x: 0.305, y: 1.42, z: 0.1 }), env), { hit: [0.9, 1.7, 0.85], z: -1.2 });
      // kadibudka (raketa): boky kopírují sklon střechy
      const PW = 0x9b6b3a, wr = (z) => 2.4 - z * 0.16, side = [[-0.62, 0], [0.6, 0], [0.6, wr(0.6)], [-0.62, wr(-0.62)]], wcr = B(1.6, 0.08, 1.62, G.matT(X.iron), { y: 2.44, rx: 0.159, ol: true }); { const u = wcr.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 0.8, u.getY(i) * 0.8); }
      const wc = grp(E(-0.6, 0.6, 0, wr(-0.6), -0.62, -0.54, 0x8a5c30), prismX(side, -0.66, -0.58, PW), prismX(side, 0.58, 0.66, PW), wcr, B(1.16, 0.12, 0.07, WOOD, { y: 2.2, z: 0.55 }), E(-0.58, 0.58, 0, 0.5, -0.54, 0.08, PALE), Cy(0.23, 0.23, 0.03, 0xd9a86a, { y: 0.51, z: -0.2 }, 20), Cy(0.17, 0.17, 0.01, 0x1a120c, { y: 0.529, z: -0.2, ol: false }, 20), Cy(0.07, 0.07, 0.16, 0xffffff, { x: 0.42, y: 0.95, z: -0.42, rz: PI / 2 }), Cy(0.02, 0.02, 0.26, WOOD, { x: 0.45, y: 0.95, z: -0.42, rz: PI / 2, ol: false }));
      const wd = grp(B(1.1, 2.0, 0.05, PW, { x: 0.56, y: 1.05 }), [1, 2, 3].map((i) => B(0.014, 2.0, 0.006, 0x5a3a1c, { x: 0.01 + i * 0.275, y: 1.05, z: -0.026, ol: false })), [1, 2, 3].map((i) => B(0.014, 2.0, 0.006, 0x5a3a1c, { x: 0.01 + i * 0.275, y: 1.05, z: 0.026, ol: false })), [0.35, 1.75].map((y) => B(0.98, 0.13, 0.04, 0x7a5230, { x: 0.56, y, z: -0.045 })), Cy(0.12, 0.12, 0.006, 0x1a120c, { x: 0.56, y: 1.5, z: 0.027, rx: PI / 2, ol: false }, 18), Cy(0.12, 0.12, 0.006, 0x1a120c, { x: 0.56, y: 1.5, z: -0.027, rx: PI / 2, ol: false }, 18), Cy(0.105, 0.105, 0.008, PW, { x: 0.615, y: 1.53, z: 0.028, rx: PI / 2, ol: false }, 18), Cy(0.105, 0.105, 0.008, PW, { x: 0.615, y: 1.53, z: -0.028, rx: PI / 2, ol: false }, 18), S(0.045, 0xd9a22b, { x: 1.02, y: 1.0, z: 0.065 }), S(0.045, 0xd9a22b, { x: 1.02, y: 1.0, z: -0.065 }));
      G.at(wd, -0.62, 0.02, 0.63, -2.15); wd.userData.dyn = true; G.bake(wd); wc.add(wd); this.wcDoor = wd;
      this.spot('wc', wc, { hit: [1.5, 2.6, 1.3], z: -1.3, seat: { x: 0, z: -1.45, yaw: 0 }, yaw: 0 });
      // branka
      this.spot('exit', grp(B(0.16, 2.2, 0.16, WOOD, { x: -0.65, y: 1.1 }), B(0.16, 2.2, 0.16, WOOD, { x: 0.65, y: 1.1 }), [0, 1, 2, 3].map((i) => G.at(Q.picket(1.2, PALE), -0.405 + i * 0.27, 0.12, 0, 0)).map((p) => { p.scale.x = 0.56; return p; }), B(1.14, 0.09, 0.05, WOOD, { y: 0.4, z: 0.05 }), B(1.14, 0.09, 0.05, WOOD, { y: 1.0, z: 0.05 }), Cy(0.05, 0.05, 0.06, STEEL, { x: 0.42, y: 0.72, z: 0.05, rx: PI / 2 }), B(1.4, 0.36, 0.06, 0x3f9d4a, { y: 1.95, z: 0.11 }), G.plane(1.0, 0.31, G.label('VEN →', '#fff', '#3f9d4a'), { y: 1.95, z: 0.145 })), { hit: [1.5, 2.3, 1.1], z: -0.9 });
      // poklop s rámem, žebříkem a odklopeným víkem
      const hat = grp(E(-0.58, 0.58, 0, 0.14, 0.45, 0.55, WOOD), E(-0.58, 0.58, 0, 0.14, -0.55, -0.45, WOOD), E(-0.58, -0.48, 0, 0.14, -0.45, 0.45, WOOD), E(0.48, 0.58, 0, 0.14, -0.45, 0.45, WOOD), B(0.96, 0.02, 0.9, 0x14100c, { y: 0.02, ol: false, sh: false }), [-0.27, 0.27].map((x) => B(0.08, 0.5, 0.08, PALE, { x, y: 0.26, z: -0.15 })), B(0.46, 0.06, 0.06, 0x94683a, { y: 0.36, z: -0.15 }));
      const lid = grp(B(1.12, 0.07, 1.06, PALE, { z: 0.53 }), [-0.187, 0.187].map((x) => B(0.012, 0.004, 1.06, 0x7a5230, { x, y: -0.036, z: 0.53, ol: false })), [0.2, 0.84].map((z) => B(0.98, 0.05, 0.12, 0x94683a, { y: -0.05, z })), G.tor(0.07, 0.016, IRONC, { y: -0.075, z: 0.98, rx: PI / 2 })); G.at(lid, 0, 0.17, -0.56); lid.rotation.x = -1.9; hat.add(lid); this.linkHit('hatch', 'a', -14.6, YY, -1.2, hat, [1.2, 1.3, 0.5]);
      this.linkHit('behind', 'a', -13.4, YY, -2.3, Q.signpost('⟶ dvorek', 0.62, 0.1), [0.9, 1.6, 0.7]);
      this.linkHit('behind', 'b', 25.4, YY, -2.0, Q.signpost('⟵ za chatu', 0.8, -0.05), [1.0, 1.6, 0.7]);
      this.linkHit('window', 'a', -12.55, YG, 1.1, grp(), [0.7, 2.0, 1.9]);
    }
    linkHit(id, e, x, y, z, g, h) { G.at(g, x, y, z); this.scene.add(g); G.dyn(g); if (y === YC) this.flat(g); const m = new T.Mesh(new T.BoxGeometry(h[0], h[1], 1), new T.MeshBasicMaterial({ visible: false })); m.position.set(x, y + h[2], z + 0.2); m.userData.link = id; m.userData.end = e; this.scene.add(m); this.hits.push(m); (this.linkG = this.linkG || {})[id + e] = g; m.userData.g = g; }
    bedroom() {
      const s1 = this.screens.ph1.mat, s2 = this.screens.ph2.mat;
      const puff = (m, o) => { const g = new T.SphereGeometry(1, 28, 20), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.pow(Math.abs(x) ** 3 + Math.abs(y) ** 3 + Math.abs(z) ** 3, -1 / 3), l = Math.hypot(x * x, y * y, z * z); p.setXYZ(i, x * k, y * k, z * k); n.setXYZ(i, x * Math.abs(x) / l, y * Math.abs(y) / l, z * Math.abs(z) / l); } return G.mk(g, m, o); }; // hranatější koule: peřina nad botami
      const bk = G.matT(X.blanket), bed = grp(B(2.4, 0.16, 1.3, WOOD, { y: 0.5 }), B(0.12, 1.3, 1.45, WOOD, { x: -1.26, y: 0.65 }), B(0.16, 0.08, 1.51, DARK, { x: -1.26, y: 1.33 }), B(0.12, 1.0, 1.45, WOOD, { x: 1.26, y: 0.5 }), B(0.16, 0.07, 1.51, DARK, { x: 1.26, y: 1.03 }), B(2.38, 0.2, 1.26, 0xf2ead8, { y: 0.68 }), B(0.55, 0.17, 0.95, 0xffffff, { x: -0.88, y: 0.86, rz: 0.14 }), E(-0.46, 1.19, 0.38, 0.86, -0.7, 0.71, bk, 1.6, { ol: true }));
      this.duvet = G.dyn(grp(G.sph(1, bk, { x: 0.37, y: 0.84, z: 0.02, s: [0.92, 0.37, 0.64], ol: true }, 28), puff(bk, { x: 1.0, y: 0.86, z: 0.02, s: [0.26, 0.38, 0.42], ol: true }))); this.duvet.visible = false; bed.add(this.duvet);
      this.spot('bed', bed, { hit: [2.6, 0.8, 1.05], x: -10.75, z: -1.2, seat: { x: 0.33, y: 0.0, z: 0.0, yaw: PI / 2 } });
      this.spot('underbed', grp(), { hit: [2.3, 0.5, 0.25], x: -10.75, z: -0.85, eyes: [0.55, 0.24, 0.62] });
      this.spot('night', grp(B(0.7, 0.71, 0.55, 0x9b6b3a, { y: 0.355 }), B(0.76, 0.05, 0.61, 0x7d5230, { y: 0.735 }), [0.53, 0.21].map((y) => [B(0.58, 0.26, 0.05, 0xb98a55, { y, z: 0.285 }), S(0.035, 0xd9a22b, { y, z: 0.335 })]), Cy(0.05, 0.1, 0.12, 0x7a3f26, { x: -0.08, y: 0.82 }, 16), Cy(0.018, 0.018, 0.1, 0xd9a22b, { x: -0.08, y: 0.9 }, 8), Cy(0.1, 0.19, 0.22, 0xf0b429, { x: -0.08, y: 1.03 }, 18), G.at(Q.phone(s1, 0.13, 0.22), 0.22, 0.868, 0.12, -0.15)), { hit: [0.85, 1.3, 0.65], z: -1.75 });
      this.wallMat = G.toon({ map: G.wallArt() });
      this.spot('wall', grp(B(1.78, 1.5, 0.05, WOOD, { y: 2.05 }), G.plane(1.7, 1.42, this.wallMat, { y: 2.05, z: 0.035 })), { hit: [1.8, 1.7, 2.0], z: -2.07, sz: -0.75 });
      const desk = this.desk(this.screens.pcbed.mat, 0x4a5058); for (let i = 0; i < 5; i++) { const p = G.at(Q.phone(i % 2 ? s1 : s2, 0.13, 0.23), -0.6 + i * 0.3, 1.918, -0.4); p.rotation.set(-0.12, 0, [0.05, -0.06, 0, 0.07, -0.04][i]); desk.add(p); } desk.add(B(1.6, 0.05, 0.34, WOOD, { y: 1.778, z: -0.5 }), ...[-0.6, 0.6].map((x) => B(0.05, 0.16, 0.26, DARK, { x, y: 1.675, z: -0.54 })), G.at(Q.can(0xe23a2e), 0.64, 0.84, 0.12), G.at(Q.can(), -0.68, 0.84, 0.2));
      this.spot('pcbed', desk, { hit: [1.6, 2.1, 1.1] });
      const alt = grp(B(0.95, 0.8, 0.5, 0x7a5232, { y: 0.4 }), [-0.235, 0.235].map((x) => B(0.42, 0.6, 0.04, 0x8e6239, { x, y: 0.4, z: 0.26 })), B(1.05, 0.06, 0.6, WOOD, { y: 0.83 }), B(0.95, 0.72, 0.06, WOOD, { y: 1.2, z: -0.22 }), B(0.9, 0.05, 0.12, DARK, { y: 1.2, z: -0.14 }));
      for (let i = 0; i < 6; i++) { const c = i % 3 - 1, r = i > 2, p = G.at(Q.phone(i % 3 ? s1 : s2, 0.14, 0.25), c * 0.3, r ? 1.35 : 0.984, r ? -0.135 : 0.03); p.rotation.x = -0.12; alt.add(p); if (!r) alt.add(Q.cable([[c * 0.3, 0.885, 0.06], [c * 0.3, 0.892, 0.2], [c * 0.29, 0.84, 0.335], [c * 0.24, 0.5, 0.32], [c * 0.16, 0.18, 0.36], [c * 0.11 + 0.02, 0.085, 0.47]], [0xe8b12a, 0xd23c2c, 0x2e6fd0][i])); }
      alt.add(G.at(Q.strip(3), 0.02, 0, 0.47), ...[-1, 0, 1].map((c) => G.at(Q.plug(), c * 0.11 + 0.02, 0, 0.47))); for (const x of [-0.45, 0.45]) alt.add(Cy(0.03, 0.035, 0.18, 0xfff6dc, { x, y: 0.95, z: 0.1 }), S(0.035, G.lit(0xffb02e), { x, y: 1.075, z: 0.1, s: [0.8, 1.6, 0.8] }));
      this.spot('charger', alt, { hit: [1.1, 1.7, 0.85], z: -1.7 });
      this.stat(G.at(Q.rug(3.2, 1.45), -7.6, 0, 0.9), G.at(Q.lamp(), -8, HG, 0), G.at(Q.can(0xe8b12a), -7.2, 0.01, 1.5), G.at(Q.can(), -5.5, 0, 1.75), [0, 1, 2, 3].map((i) => B(0.3, 0.008, 0.22, 0xfbf5df, { x: -5.1 + i * 0.2, y: 0.005 + i * 0.009, z: 1.3 + (i % 2) * 0.2, ry: [0.2, 1.1, -0.3, 0.6][i], ik: 0.7 })), this.poster(-11.55, 2.35, 'KDO HLÍDÁ\nHLÍDAČE?', '#d9482f'),
        G.at(Q.strip(2), -5.72, 0, -1.55), Q.wire([[-6.1, -1.5, 0.12], [-6.02, -1.38, 0.02], [-5.92, -1.4], [-5.83, -1.52, 0.05]], 0x2f2f35), Q.wire([[-4.51, -1.23, 0.03], [-4.72, -1.12], [-5.05, -0.98], [-5.4, -1.02], [-5.58, -1.25], [-5.64, -1.5, 0.05]], 0xe8b12a));
    }
    poster(x, y, t, c) { return grp(B(0.89, 1.09, 0.03, 0xfff6e4, { x, y, z: ZB + 0.095, sh: false, ik: 0.8 }), G.plane(0.85, 1.05, G.label(t, '#fff', c, 256, 316, 40), { x, y, z: ZB + 0.116, sh: false })); }
    desk(mat, c) {
      const m = Q.monitor(mat, 0.72, 0.5, c);
      return grp(B(1.6, 0.08, 0.75, 0xa8743f, { y: 0.8 }), B(0.08, 0.76, 0.66, WOOD, { x: -0.74, y: 0.38 }), B(0.44, 0.76, 0.66, WOOD, { x: 0.55, y: 0.38 }), B(1.05, 0.34, 0.04, 0x5a3820, { x: -0.18, y: 0.59, z: -0.28 }), [0.63, 0.4, 0.16].map((y) => [B(0.36, 0.19, 0.05, 0x9b6b3a, { x: 0.55, y, z: 0.34 }), B(0.12, 0.025, 0.03, 0xd9a22b, { x: 0.55, y, z: 0.375, ik: 0.6 })]), G.at(m, -0.12, 1.31, -0.1),
        B(0.55, 0.035, 0.2, 0xd9cfb4, { x: -0.15, y: 0.857, z: 0.24 }), [0, 1, 2].map((r) => B(0.5, 0.012, 0.035, 0x8b846f, { x: -0.15, y: 0.878, z: 0.18 + r * 0.055, ol: false })), S(0.055, 0xd9cfb4, { x: 0.3, y: 0.86, z: 0.25, s: [0.8, 0.6, 1.2] }, 12), B(0.24, 0.6, 0.55, 0xcfc4a6, { x: -0.42, y: 0.3, z: 0.02 }), B(0.18, 0.03, 0.01, 0x222222, { x: -0.42, y: 0.5, z: 0.297, ol: false }), B(0.18, 0.012, 0.006, 0x9a917a, { x: -0.42, y: 0.42, z: 0.297, ol: false }), S(0.015, G.lit(0x48ff7c), { x: -0.36, y: 0.35, z: 0.297 }));
    }
    living() {
      const s1 = this.screens.ph1.mat, s2 = this.screens.ph2.mat;
      const CD = 0x9b6536, leaf = (s) => grp(B(0.52, 1.96, 0.04, CD, { x: 0.26 * s }), [0.47, -0.45].map((y) => B(0.36, y > 0 ? 0.78 : 0.82, 0.03, 0x8a5830, { x: 0.26 * s, y, z: 0.025 })), S(0.035, 0xd9a22b, { x: 0.47 * s, y: 0.01, z: 0.05 }));
      const cl = grp(B(1.15, 2.2, 0.75, 0x7d4e2a, { y: 1.22 }), B(1.27, 0.14, 0.86, WOOD, { y: 2.39 }), B(1.21, 0.12, 0.81, WOOD, { y: 0.06 }), B(0.5, 1.92, 0.01, 0x120c08, { x: -0.27, y: 1.21, z: 0.376, ol: false }), G.at(leaf(-1), 0.53, 1.21, 0.4));
      const cd = leaf(1); G.at(cd, -0.53, 1.21, 0.4); cd.userData.dyn = true; G.bake(cd); cl.add(cd); this.closetDoor = cd;
      this.spot('closet', cl, { hit: [1.25, 2.5, 1.25], z: -1.72, eyes: [-0.26, 1.35, 0.47] });
      this.spot('fridge', grp(B(0.9, 0.08, 0.68, 0x4a5058, { y: 0.04 }), B(0.95, 1.5, 0.7, 0xe9f1ee, { y: 0.83, z: -0.02 }), B(0.93, 1.03, 0.06, 0xf4faf7, { y: 0.6, z: 0.36 }), B(0.93, 0.43, 0.06, 0xf4faf7, { y: 1.35, z: 0.36 }), B(0.05, 0.36, 0.05, STEEL, { x: 0.36, y: 0.84, z: 0.41 }), B(0.05, 0.2, 0.05, STEEL, { x: 0.36, y: 1.31, z: 0.41 }), B(0.18, 0.22, 0.008, 0xffe98a, { x: -0.2, y: 0.9, z: 0.395, rz: 0.1, ik: 0.6 }), S(0.035, 0xd23c2c, { x: -0.2, y: 1.0, z: 0.4 }), [0, 1, 2, 3, 4].map((i) => G.at(Q.can(i % 2 ? 0xe23a2e : undefined), -0.32 + i * 0.16, 1.58, 0.05 + (i % 2) * 0.12)), G.at(Q.can(0xe8b12a), 0.0, 1.755, 0.05)), { hit: [1.05, 2.0, 1.0], z: -1.7 });
      // firewall z dvaceti telefonů
      const fw = grp(B(1.75, 1.75, 0.08, 0x6a4526, { y: 1.75, z: -0.02 }), B(1.1, 0.26, 0.06, DARK, { y: 2.76, z: -0.03 }), G.plane(1.0, 0.2, G.label('FIREWALL', '#ffb02e', '#2a160a'), { y: 2.76, z: 0.005 })); const cc = [0xd23c2c, 0xe8b12a, 0x2e6fd0, 0x49a34a, 0xffffff];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) { const x = -0.66 + c * 0.33, y = 1.12 + r * 0.42, p = G.at(Q.phone((r + c) % 3 ? s1 : s2, 0.21 - ((r * c) % 2) * 0.03, 0.34), x, y, 0.07); p.rotation.z = (G.rnd() - 0.5) * 0.16; fw.add(p); if (c < 4) { const q = 0.2 + G.rnd() * 0.07; fw.add(Q.cable([[x + 0.06, y - 0.15, 0.1], [x + 0.09, y - q, 0.14], [x + 0.165, y - q - 0.045, 0.16], [x + 0.24, y - q, 0.14], [x + 0.27, y - 0.15, 0.1]], cc[(r + c) % 5], 0.018)); } }
      for (let i = 0; i < 4; i++) { const a = -0.6 + i * 0.36, e = 0.79 + i * 0.11; fw.add(Q.cable([[a, 0.95, 0.09], [a + 0.01, 0.62, 0.12], [a + (e - a) * 0.12, 0.24 + i * 0.05, 0.17], [a + (e - a) * 0.45, 0.06 + i * 0.045, 0.25], [a + (e - a) * 0.8, 0.1 + i * 0.03, 0.33], [e, 0.1, 0.36]], cc[i]), G.at(Q.plug(), e, 0, 0.36)); } fw.add(G.at(Q.strip(4), 0.955, 0, 0.36));
      this.spot('firewall', fw, { hit: [1.8, 2.2, 1.9], z: -2.05, sz: -0.7 });
      const ro = grp(B(1.05, 0.07, 0.42, WOOD, { y: 1.35, z: -0.05 }), [-0.42, 0.42].map((x) => prismX([[-0.26, 1.02], [-0.2, 1.02], [0.1, 1.27], [0.1, 1.315], [-0.26, 1.315]], x - 0.03, x + 0.03, WOOD)), B(0.85, 0.2, 0.32, 0x1f2329, { y: 1.485 }), [0, 1, 2, 3, 4].map((i) => S(0.022, G.lit([0x48ff7c, 0xffd21f, 0xff4a3a, 0x48c7ff, 0x48ff7c][i]), { x: -0.3 + i * 0.13, y: 1.5, z: 0.16 }, 8)), [0, 1, 2, 3, 4, 5].map((i) => { const a = G.grp(Cy(0.04, 0.045, 0.05, 0x2b2f36, { y: 0.02 }, 10), Cy(0.024, 0.032, 0.62, 0x15181c, { y: 0.33 }, 10), S(0.038, 0xd23c2c, { y: 0.65 }, 10)); G.at(a, -0.36 + i * 0.144, 1.585, -0.1); a.rotation.z = (i - 2.5) * -0.13; return a; }),
        B(0.7, 0.76, 0.35, 0x8a5c30, { y: 0.38 }), B(0.76, 0.05, 0.41, WOOD, { y: 0.785 }), B(0.56, 0.5, 0.04, 0x9b6b3a, { y: 0.4, z: 0.185 }), S(0.03, 0xd9a22b, { x: 0.2, y: 0.42, z: 0.22 }), B(0.5, 0.12, 0.3, 0x2b2f36, { y: 0.87 }), B(0.42, 0.05, 0.24, 0xe9e4d4, { y: 0.955 }), B(0.36, 0.05, 0.008, 0x111111, { y: 0.87, z: 0.152, ol: false }), B(0.38, 0.17, 0.008, 0xffe98a, { x: 0.2, y: 1.37, z: 0.17, rz: -0.08, ik: 0.6 }), G.plane(0.36, 0.15, G.label('heslo: heslo', '#222', '#ffe98a'), { x: 0.2, y: 1.37, z: 0.19, rz: -0.08 }));
      const foil = S(0.55, 0xd7dee6, { y: 1.72, s: [1.0, 0.75, 0.55] }, 9); foil.geometry.computeVertexNormals(); const fg = grp(foil); fg.userData.dyn = true; G.bake(fg); fg.visible = false; ro.add(fg); this.foil = fg;
      this.spot('router', ro, { hit: [1.1, 2.2, 1.2], z: -1.85, sz: -0.6 });
      this.spot('pc', this.desk(this.screens.pc.mat), { hit: [1.4, 1.7, 0.9] });
      const pm = G.matT(X.pattern), ch = grp(B(0.88, 0.38, 0.88, pm, { y: 0.35, ol: true, t: 0.9 }), B(0.88, 0.12, 0.84, pm, { y: 0.55, z: 0.035, ol: true, t: 0.9 }), B(1.0, 1.06, 0.26, pm, { y: 0.93, z: -0.4, rx: -0.14, ol: true, t: 0.9 }), [-0.56, 0.56].map((x) => [B(0.24, 0.58, 0.94, 0x55642c, { x, y: 0.43 }), Cy(0.14, 0.14, 0.98, 0x6d7f3a, { x, y: 0.76, rx: PI / 2 }, 18), Cy(0.06, 0.06, 0.02, 0x55642c, { x, y: 0.76, z: 0.49, rx: PI / 2, ik: 0.6, cr: 1 }, 18), [-0.36, 0.36].map((z) => Cy(0.05, 0.035, 0.15, DARK, { x, y: 0.075, z }, 10))]), G.at(Q.can(), 0.56, 0.895, 0.2));
      this.spot('chair', ch, { hit: [1.25, 1.5, 0.75], z: -1.2, ry: 0.25, seat: { x: 0, y: 0.08, z: 0.1, yaw: 0.35 } });
      const cab = grp(B(1.4, 0.56, 0.62, 0x7d4e2a, { y: 0.32 }), B(1.34, 0.05, 0.56, DARK, { y: 0.025 }), B(1.5, 0.05, 0.68, 0x6a4022, { y: 0.625 }), [-0.345, 0.345].map((x) => [B(0.62, 0.42, 0.05, 0xa06a3a, { x, y: 0.33, z: 0.32 }), S(0.04, 0xd9a22b, { x, y: 0.4, z: 0.37 })]));
      this.spot('drawer', cab, { hit: [1.5, 0.68, 0.34], x: 6.0, z: -1.6 });
      this.spot('tv', grp(B(0.9, 0.05, 0.5, 0x2b2f36, { y: 0.675 }), B(1.1, 0.86, 0.62, 0x5b3a26, { y: 1.13 }), B(0.84, 0.7, 0.05, 0x1c1512, { x: -0.09, y: 1.13, z: 0.315 }), G.plane(0.76, 0.6, this.screens.tv.mat, { x: -0.09, y: 1.13, z: 0.344 }), [1.32, 1.14].map((y) => [Cy(0.055, 0.055, 0.05, 0xd9cfb4, { x: 0.44, y, z: 0.33, rx: PI / 2 }, 16), B(0.012, 0.07, 0.01, 0x6b5a3a, { x: 0.44, y, z: 0.357, ol: false })]), [0, 1, 2].map((i) => B(0.13, 0.014, 0.01, 0x2a1a10, { x: 0.44, y: 0.93 - i * 0.04, z: 0.311, ol: false })), Cy(0.08, 0.1, 0.06, 0x2b2f36, { y: 1.585 }, 14), [-1, 1].map((d) => [Cy(0.012, 0.014, 0.76, STEEL, { x: 0.2 * d, y: 1.93, rz: -0.5 * d }, 6), S(0.024, STEEL, { x: 0.382 * d, y: 2.263 }, 8)])), { hit: [1.2, 1.35, 1.35], x: 6.0, z: -1.6 });
      this.stat(G.at(Q.rug(3.6, 1.45), 4.3, 0, 0.95), G.at(Q.lamp(), 1.8, HG, 0), G.at(Q.can(), 3.3, 0.01, 1.5), G.at(Q.can(0xe23a2e), 3.55, 0.01, 1.58), G.at(Q.laptop(), -0.9, 0, 1.6, 0.4), this.portrait(5.4, 2.72),
        G.at(Q.strip(1), 6.5, 0, -1.12), Q.wire([[1.4, -1.6, 0.05], [1.5, -1.3], [1.85, -1.08], [2.2, -1.02], [2.42, -1.12], [2.49, -1.32, 0.02], [2.56, -1.42, 0.12]], 0x2e6fd0), Q.wire([[1.0, -1.62, 0.02], [0.98, -1.3], [1.1, -0.85], [1.6, -0.42], [2.5, -0.28], [3.5, -0.4], [4.5, -0.55], [5.5, -0.62], [6.1, -0.78], [6.32, -1.0], [6.4, -1.12, 0.05]], 0xd23c2c),
        [0, 1, 2].map((i) => G.tor(0.2 - i * 0.012, 0.024, 0xe8b12a, { x: -0.56 + i * 0.012, y: 0.024 + i * 0.042, z: -1.62, rx: PI / 2 })), Q.wire([[-0.37, -1.6, 0.05], [-0.3, -1.45], [-0.12, -1.38], [0.08, -1.46]], 0xe8b12a), B(0.08, 0.05, 0.05, 0x2b2f36, { x: 0.12, y: 0.025, z: -1.47, ry: 0.4 }));
    }
    portrait(x, y) { const f = K.face('smug'), m = new T.MeshBasicMaterial({ map: G.canvas(160, 160, (g) => { const d = () => { const L = g.createRadialGradient(80, 70, 10, 80, 80, 110); L.addColorStop(0, '#9cc4c0'); L.addColorStop(1, '#3f6a72'); g.fillStyle = L; g.fillRect(0, 0, 160, 160); if (f.width) g.drawImage(f, 27, 20, 108, 128); }; d(); if (!f.complete) f.addEventListener('load', () => { d(); m.map.needsUpdate = true; }); }, false) }); return grp(B(1.06, 1.06, 0.07, 0xc99a2e, { x, y, z: ZB + 0.115, sh: false }), B(0.96, 0.96, 0.02, 0x7a5818, { x, y, z: ZB + 0.146, ol: false, sh: false }), G.plane(0.9, 0.9, m, { x, y, z: ZB + 0.162 })); }
    workshop() {
      const cs = [0xd23c2c, 0x2e6fd0, 0x49a34a, 0xe8b12a, 0x8e98a3], sh = grp([-0.5, 0.5].map((x) => B(0.08, 2.4, 0.6, IRONC, { x, y: 1.2 })), B(0.92, 0.05, 0.02, IRONC, { y: 1.9, z: -0.27, rz: 0.5 }));
      for (let r = 0; r < 4; r++) { const y = 0.3 + r * 0.6; sh.add(B(0.92, 0.06, 0.57, 0x5a626c, { y })); for (let i = 0; i < 3; i++) { const h = 0.2 + G.rnd() * 0.17, x = -0.305 + i * 0.305; sh.add(B(0.26, h, 0.38, cs[(r * 3 + i) % 5], { x, y: y + 0.03 + h / 2, z: 0.05 }), B(0.13, 0.07, 0.01, 0xf2ead8, { x, y: y + 0.03 + h / 2, z: 0.243, ol: false })); } }
      this.spot('shelf', sh, { hit: [1.15, 2.6, 1.3], z: -1.75 });
      this.spot('carton', grp(B(1.05, 1.15, 0.9, G.matT(X.carton), { y: 0.575, ol: true }), B(0.97, 0.01, 0.82, 0x3a2613, { y: 1.152, ol: false }), [-1, 1].map((d) => { const f = grp(B(0.46, 0.025, 0.88, 0xc79a5e, { x: 0.23 * d })); G.at(f, 0.52 * d, 1.15, 0); f.rotation.z = 0.75 * d; return f; })), { hit: [1.2, 1.5, 0.7], z: -1.2, eyes: [0, 1.21, 0.33] });
      const be = grp(B(1.9, 0.1, 0.85, 0x9b6536, { y: 0.88 }), [[-0.85, -0.32], [0.85, -0.32], [-0.85, 0.32], [0.85, 0.32]].map(([x, z]) => B(0.12, 0.83, 0.12, WOOD, { x, y: 0.415, z })), B(1.66, 0.06, 0.6, WOOD, { y: 0.25 }), G.at(Q.crate(0.35), -0.5, 0.28, 0), G.at(Q.drive(0), 0.42, 0.28, 0.05, 0.2), G.at(Q.drive(1), 0.42, 0.38, 0.05, 0.05),
        Cy(0.22, 0.3, 0.15, IRONC, { x: 0.1, y: 1.005 }, 20), S(0.24, 0x7fe0d0, { x: 0.1, y: 1.27 }, 22), G.tor(0.34, 0.026, 0xe8a13a, { x: 0.1, y: 1.27, rx: 1.2 }), G.tor(0.34, 0.026, 0xe8a13a, { x: 0.1, y: 1.27, rx: 1.95, ry: 0.5 }), Cy(0.02, 0.02, 0.36, STEEL, { x: 0.1, y: 1.66 }, 8), S(0.07, G.lit(0xff4a3a), { x: 0.1, y: 1.87, ol: true }), Cy(0.045, 0.12, 0.26, 0x9bdc5a, { x: -0.55, y: 1.06 }, 16), Cy(0.05, 0.05, 0.08, 0xd9cfb4, { x: -0.55, y: 1.22 }, 12), B(0.4, 0.24, 0.24, 0xd23c2c, { x: 0.68, y: 1.05 }), B(0.42, 0.04, 0.26, 0x9a2a1e, { x: 0.68, y: 1.14, ik: 0.7 }), B(0.18, 0.04, 0.04, STEEL, { x: 0.68, y: 1.21 }),
        Q.cable([[0.5, 1.03, 0.06], [0.44, 1.02, 0.12], [0.37, 1.0, 0.19], [0.27, 0.99, 0.2]], 0xe8b12a), Q.cable([[-0.55, 1.25, 0], [-0.54, 1.38, 0.0], [-0.43, 1.46, 0.03], [-0.28, 1.42, 0.05], [-0.1, 1.36, 0.06]], 0x2e6fd0), G.at(grp(B(0.24, 0.05, 0.06, 0xd23c2c), Cy(0.012, 0.012, 0.16, STEEL, { x: 0.2, rz: PI / 2 }, 6)), -0.2, 0.956, 0.32, 0.4));
      this.spot('bench', be, { hit: [1.8, 1.9, 0.95] });
      const hd = grp(B(1.05, 0.1, 0.6, WOOD, { y: 0.05 })), top = grp(); for (let r = 0; r < 15; r++) for (let c = 0; c < 2; c++) (r > 6 ? top : hd).add(G.at(Q.hdd(r + c), -0.245 + c * 0.49 + (G.rnd() - 0.5) * 0.03, 0.166 + r * 0.1315, (G.rnd() - 0.5) * 0.06, (G.rnd() - 0.5) * 0.1)); for (let i = 0; i < 4; i++) { const x = -0.36 + i * 0.24, y = 0.18 + (i % 2) * 0.14; hd.add(Q.cable([[x, y, 0.2], [x + 0.03, y + 0.02, 0.28], [x + 0.06, y + 0.21, 0.31], [x + 0.03, y + 0.4, 0.28], [x, y + 0.42, 0.2]], cs[i])); } top.userData.dyn = true; G.bake(top); hd.add(top); this.hddTop = top;
      this.spot('hdd', hd, { hit: [1.15, 2.4, 1.2], z: -1.6 });
      this.boardMat = G.toon({ map: G.boardArt() });
      this.spot('board', grp(B(1.46, 1.04, 0.06, WOOD, { y: 1.9, z: -0.02 }), G.plane(1.38, 0.96, this.boardMat, { y: 1.9, z: 0.014 }), B(1.3, 0.04, 0.13, WOOD, { y: 1.37, z: 0.02 }), [[-0.4, 0xffffff], [-0.25, 0xf7d94a], [0.3, 0xffffff]].map(([x, c]) => Cy(0.016, 0.016, 0.1, c, { x, y: 1.406, z: 0.04, rz: PI / 2, ol: false }, 6)), B(0.8, 0.68, 0.4, 0x7a5232, { y: 0.34, z: 0.2 }), B(0.86, 0.05, 0.46, WOOD, { y: 0.705, z: 0.2 }), [-0.19, 0.19].map((x) => [B(0.34, 0.54, 0.04, 0x8e6239, { x, y: 0.34, z: 0.41 }), S(0.025, 0xd9a22b, { x: x * 0.4, y: 0.4, z: 0.44 })]), [0, 1, 2].map((i) => B(0.5, 0.04, 0.32, i % 2 ? 0xfbf5df : 0xd9cfb4, { y: 0.75 + i * 0.04, z: 0.2, ry: i * 0.12 - 0.1 }))), { hit: [1.35, 2.3, 1.25], z: -2.05, sz: -0.7 });
      const mt = grp(B(0.98, 0.1, 0.66, 0x5a626c), [0, 1, 2, 3, 4, 5, 6, 7].map((i) => Cy(0.042, 0.042, 0.05, G.lit(i % 3 ? 0xff4a3a : 0xffd21f), { x: -0.34 + (i % 4) * 0.225, y: 0.07, z: -0.12 + Math.floor(i / 4) * 0.24, ol: true, ik: 0.7 }, 14))); G.at(mt, 0, 0.93, 0); mt.rotation.x = 0.25;
      this.spot('mixer', grp(prismX([[-0.3, 0], [0.3, 0], [0.3, 0.86], [-0.3, 1.0]], -0.475, 0.475, 0x3b4149), B(0.7, 0.5, 0.03, 0x2b3037, { y: 0.42, z: 0.305 }), [0, 1, 2, 3].map((i) => B(0.5, 0.02, 0.01, 0x14171b, { y: 0.28 + i * 0.09, z: 0.323, ol: false })), mt, B(0.45, 0.6, 0.34, 0x1f2329, { x: -0.22, y: 1.56, z: -0.29 }), Cy(0.15, 0.15, 0.03, 0x6d7681, { x: -0.22, y: 1.48, z: -0.115, rx: PI / 2 }, 20), Cy(0.05, 0.05, 0.04, 0x2b2f36, { x: -0.22, y: 1.48, z: -0.1, rx: PI / 2, ol: false }, 14), Cy(0.055, 0.055, 0.03, 0x6d7681, { x: -0.22, y: 1.74, z: -0.115, rx: PI / 2 }, 14), B(0.3, 0.62, 0.05, 0x4a5058, { x: 0.28, y: 1.66, z: -0.44 }), Cy(0.045, 0.045, 0.2, 0x4a5058, { x: 0.28, y: 1.52, z: -0.34, rx: PI / 2 }, 12), Cy(0.15, 0.05, 0.24, 0xe8a13a, { x: 0.28, y: 1.52, z: -0.14, rx: PI / 2 }, 20), Cy(0.12, 0.12, 0.01, 0x7a4a14, { x: 0.28, y: 1.52, z: -0.022, rx: PI / 2, ol: false }, 18), Cy(0.1, 0.11, 0.05, 0x2b2f36, { x: 0.28, y: 1.86, z: -0.4, rx: PI / 2 }, 14), S(0.09, G.lit(0xff4a3a), { x: 0.28, y: 1.86, z: -0.36, ol: true }, 14)), { hit: [1.0, 2.0, 1.0], z: -1.65 });
      const Y = 0xe8b12a; this.linkHit('ladder', 'a', 15.75, YG, -1.35, grp(B(0.96, 0.02, 0.9, 0x14100c, { y: 0.011, ol: false, sh: false }), E(-0.58, 0.58, 0, 0.08, 0.45, 0.55, Y), E(-0.58, 0.58, 0, 0.08, -0.55, -0.45, Y), E(-0.58, -0.48, 0, 0.08, -0.45, 0.45, Y), E(0.48, 0.58, 0, 0.08, -0.45, 0.45, Y), [-0.4, -0.13, 0.14, 0.41].map((x) => B(0.12, 0.004, 0.1, 0x2b2118, { x, y: 0.082, z: 0.5, ol: false, sh: false })), [-0.27, 0.27].map((x) => B(0.07, 1.56, 0.07, PALE, { x, y: 0.79, z: -0.3 })), [0.35, 0.73, 1.1].map((y) => B(0.47, 0.055, 0.055, 0x94683a, { y, z: -0.3 })), B(0.72, 0.28, 0.04, DARK, { y: 1.4, z: -0.24 }), G.plane(0.66, 0.23, G.label('↓ SKLEP', '#222', '#ffd21f'), { y: 1.4, z: -0.215 })), [1.1, 1.6, 0.75]);
      this.stat(G.at(Q.lamp(), 11.8, HG, 0), Q.wallWire([7.12, 8.6, 10.6, 12.6, 14.4, 16.38], 3.41, ZB + 0.12, 0xe8b12a), Q.wallWire([7.12, 9.0, 11.4, 13.6], 3.3, ZB + 0.115, 0xd23c2c), Q.cable([[13.6, 3.3, ZB + 0.115], [14.3, 3.23, ZB + 0.115], [14.85, 3.2, ZB + 0.115], [15.02, 2.95, ZB + 0.115], [15.03, 2.4, ZB + 0.115], [15.03, 1.96, ZB + 0.115]], 0xd23c2c),
        Q.wire([[12.71, -1.5, 0.02], [12.86, -1.3], [13.15, -1.12], [13.6, -1.05], [14.0, -1.12], [14.2, -1.3], [14.29, -1.5, 0.03]], 0x2e6fd0), G.at(Q.drive(0), 11.35, 0, 1.6, 0.4), G.at(Q.drive(1), 11.95, 0, 1.75, -0.3), G.at(Q.crate(0.45), 14.0, 0, 1.75, 0.2), this.poster(9.05, 2.6, 'POZOR!\nVĚDA', '#c9702a'));
    }
    ladderG(h) { const g = grp(B(0.08, h, 0.08, PALE, { x: -0.27, y: h / 2 }), B(0.08, h, 0.08, PALE, { x: 0.27, y: h / 2 })); for (let y = 0.3; y < h; y += 0.36) g.add(B(0.5, 0.06, 0.06, 0x94683a, { y })); return g; }
    porch() {
      this.spot('slippers', grp(B(0.8, 0.06, 0.45, 0x5a6a3a, { y: 0.03 }), [0, 1].map((i) => grp(B(0.16, 0.05, 0.34, 0x5b3a26, { x: -0.14 + i * 0.28, y: 0.09 }), S(0.1, 0x7c4b2d, { x: -0.14 + i * 0.28, y: 0.11, z: 0.09, s: [0.92, 0.72, 1] }, 14))), B(0.94, 0.12, 0.05, WOOD, { y: 1.75, z: -0.945 }), [0, 1, 2].map((i) => Cy(0.018, 0.018, 0.13, STEEL, { x: -0.3 + i * 0.3, y: 1.74, z: -0.87, rx: 1.2 }, 8)), B(0.42, 0.62, 0.13, 0x4a6a8a, { x: -0.3, y: 1.4, z: -0.83, tp: 0.62 }), [-1, 1].map((d) => B(0.11, 0.5, 0.1, 0x3f5c7a, { x: -0.3 + 0.2 * d, y: 1.41, z: -0.82, rz: 0.2 * d })), B(0.012, 0.52, 0.01, 0x2c4258, { x: -0.3, y: 1.38, z: -0.763, rx: -0.04, ol: false }), Cy(0.13, 0.15, 0.09, 0xb98a55, { x: 0.3, y: 1.69, z: -0.8, rx: 1.35 }, 18), Cy(0.24, 0.24, 0.02, 0xb98a55, { x: 0.3, y: 1.68, z: -0.84, rx: 1.35 }, 22)), { hit: [1.0, 1.0, 0.45], z: -1.15 });
      const tl = grp(B(1.24, 0.15, 0.74, 0x94683a, { y: 0.075, z: 0.37 }), [-0.42, 0.42].map((x) => B(0.1, 0.17, 0.78, IRONC, { x, y: 0.077, z: 0.37 })), B(0.16, 0.13, 0.05, 0xd9a22b, { y: 0.02, z: 0.76 })); G.at(tl, 0, 0.64, -0.37); tl.userData.dyn = true; G.bake(tl); this.trunkLid = tl;
      this.spot('trunk', grp(B(1.2, 0.62, 0.7, 0x7a5232, { y: 0.31 }), B(1.12, 0.02, 0.62, 0x1c120a, { y: 0.622, ol: false }), [-0.42, 0.42].map((x) => B(0.1, 0.62, 0.74, IRONC, { x, y: 0.31 })), [-0.205, 0.205].map((y) => B(0.74, 0.012, 0.006, 0x5a3a20, { y: 0.31 + y * 0.5, z: 0.352, ol: false })), tl), { hit: [1.25, 1.0, 0.5], z: -1.2, eyes: [0, 0.71, 0.27] });
      const arc = []; for (let i = 0; i <= 10; i++) { const a = -PI / 2 + (i - 5) * 0.16; arc.push([0, 0.8 + Math.sin(a) * 0.76, Math.cos(a) * 0.76]); }
      const rk = grp(B(0.82, 0.07, 0.72, 0x9b6536, { y: 0.45 }), [-0.27, -0.09, 0.09, 0.27].map((x) => B(0.12, 0.92, 0.045, 0x8a5630, { x, y: 0.92, z: -0.397, rx: -0.15 })), [-0.4, 0.4].map((x) => [Q.cable(arc.map((p) => [x, p[1], p[2]]), WOOD, 0.04), B(0.07, 0.36, 0.07, WOOD, { x, y: 0.26, z: 0.27 }), B(0.07, 0.36, 0.07, WOOD, { x, y: 0.26, z: -0.27 }), B(0.07, 0.94, 0.06, WOOD, { x, y: 0.92, z: -0.397, rx: -0.15 }), B(0.1, 0.06, 0.76, 0x9b6536, { x, y: 0.76, z: -0.02 }), B(0.06, 0.26, 0.06, WOOD, { x, y: 0.61, z: 0.29 })]), B(0.92, 0.15, 0.13, 0x9b6536, { y: 1.42, z: -0.472, rx: -0.15 }));
      this.spot('rocking', rk, { hit: [1.1, 1.6, 0.8], z: -1.05, ry: 0.2, seat: { x: 0, y: 0.1, z: 0.05, yaw: 0.2 } });
      const cam = grp([0, 1, 2].map((i) => Cy(0.02, 0.025, 1.25, IRONC, { x: Math.sin(i * 2.09) * 0.2, z: Math.cos(i * 2.09) * 0.2, y: 0.6, rz: Math.sin(i * 2.09) * 0.3, rx: -Math.cos(i * 2.09) * 0.3 }, 5)), B(0.34, 0.26, 0.44, 0x24272d, { y: 1.35 }), Cy(0.12, 0.09, 0.06, IRONC, { y: 1.2 }, 14), Cy(0.1, 0.12, 0.2, 0x3b4149, { y: 1.35, z: -0.3, rx: PI / 2 }), S(0.03, G.lit(0xff3b30), { x: 0.11, y: 1.42, z: 0.222 }), G.at(Q.phone(this.screens.tv.mat, 0.2, 0.3), 0, 1.63, 0.12));
      this.spot('cam', cam, { hit: [0.9, 1.9, 0.9], z: 0.75, sz: -0.75, yaw: 0 });
      this.spot('pot', grp(Cy(0.36, 0.26, 0.5, 0xb8623a, { y: 0.26 }, 12), Cy(0.4, 0.4, 0.1, 0xc9764a, { y: 0.52 }, 12), Cy(0.33, 0.33, 0.03, 0x4a2c14, { y: 0.565 }), [0, 1, 2, 3, 4].map((i) => Q.cable([[Math.cos(i * 1.3) * 0.05, 0.55, Math.sin(i * 1.3) * 0.05], [Math.cos(i * 1.3) * 0.09, 0.76, Math.sin(i * 1.3) * 0.07], [Math.cos(i * 1.3) * 0.2, 0.92 + (i % 2) * 0.1, Math.sin(i * 1.3) * 0.13], [Math.cos(i * 1.3) * 0.42, 0.85 + (i % 2) * 0.2, Math.sin(i * 1.3) * 0.25]], [0x49a34a, 0xe8b12a, 0xd23c2c, 0x49a34a, 0x2e6fd0][i])), [0, 1, 2, 3, 4].map((i) => B(0.09, 0.07, 0.06, 0xf2efe4, { x: Math.cos(i * 1.3) * 0.42, y: 0.85 + (i % 2) * 0.2, z: Math.sin(i * 1.3) * 0.25 }))), { hit: [0.8, 1.3, 0.65], z: -1.3 });
      this.spot('mat', grp(B(0.95, 0.05, 0.9, 0x8a6a3a, { y: 0.03 }), G.plane(0.85, 0.55, G.label('NEVSTUPOVAT\n(vyjma mě)', '#3a2413', '#a8834a', 256, 160, 32), { y: 0.062, rx: -PI / 2, ol: false })), { hit: [1.1, 0.5, 0.2], z: 0.75, sz: 0.5 });
      // cedule visí na řetízcích z předního trámu, aby ji nezakryl sloupek
      this.stat(G.at(Q.lamp(), 19.9, HG, 0.3), B(1.72, 0.46, 0.06, DARK, { x: 21.6, y: 3.2, z: ZF - 0.1, sh: false }), G.plane(1.62, 0.38, G.label('CHATA MAZGAL', '#ffd21f', '#3a2413', 512, 120, 54), { x: 21.6, y: 3.2, z: ZF - 0.066 }), [-0.7, 0.7].map((d) => Cy(0.014, 0.014, 0.2, IRONC, { x: 21.6 + d, y: 3.51, z: ZF - 0.1, sh: false }, 6)), G.tor(0.13, 0.028, STEEL, { x: 21.67, y: 2.3, z: ZB + 0.11, rz: PI * 0.8 }, PI * 1.4), G.at(Q.logs(6, 3), 23.32, 0, -1.5));
    }
    server() {
      const cs = [0xd23c2c, 0xe8b12a, 0x2e6fd0, 0x49a34a];
      const rackF = (w) => grp(B(w - 0.08, 2.14, 0.06, 0x23272d, { y: 1.19, z: -0.39 }), [-1, 1].map((d) => B(0.08, 2.14, 0.85, 0x3b4149, { x: d * w / 2, y: 1.19 })), B(w + 0.08, 0.1, 0.85, 0x3b4149, { y: 2.31 }), B(w + 0.08, 0.12, 0.85, 0x3b4149, { y: 0.06 }));
      const rk = rackF(1.05); rk.add(B(0.93, 1.6, 0.04, G.matT(X.carton), { y: 0.93, z: 0.36, ol: true }), B(1.05, 0.24, 0.03, 0xf2ead8, { y: 2.13, z: 0.44, rz: 0.03 }), G.plane(1.0, 0.2, G.label('MIMO PROVOZ', '#fff', '#c0392b', 400, 80), { y: 2.13, z: 0.458, rz: 0.03 }));
      this.spot('rack', rk, { hit: [1.2, 2.5, 1.2], z: -1.6, eyes: [0, 1.87, 0.15] });
      const sv = grp(); for (let i = 0; i < 2; i++) {
        const r = G.at(rackF(0.95), -0.55 + i * 1.1, 0, 0); for (let k = 0; k < 7; k++) { const y = 0.27 + k * 0.29; r.add(B(0.86, 0.23, 0.6, k % 3 ? 0x5a626c : 0x747d88, { y, z: 0.02 })); for (let q = 0; q < 5; q++) r.add(S(0.02, G.lit([0x48ff7c, 0xffd21f, 0x48c7ff, 0xff4a3a][(k * 3 + q * 7 + i) % 4]), { x: -0.35 + q * 0.075, y: y + 0.03, z: 0.32 }, 6)); for (let q = 0; q < 4; q++) r.add(B(0.05, 0.04, 0.012, 0x14171b, { x: 0.1 + q * 0.08, y: y + 0.03, z: 0.323, ol: false })); }
        // propojovací kabely z portu do portu
        [[0, 6, 4], [1, 5, 3], [2, 4, 1], [3, 6, 5]].forEach(([q, a, b], j) => { const x = 0.1 + q * 0.08, y0 = 0.3 + a * 0.29, y1 = 0.3 + b * 0.29, d = 0.4 + j * 0.03; r.add(Q.cable([[x, y0, 0.33], [x + 0.005, y0 - 0.03, d], [x + 0.02, (y0 + y1) / 2 - 0.05, d + 0.05], [x + 0.005, y1 - 0.03, d], [x, y1, 0.33]], cs[(j + i) % 4], 0.018)); }); sv.add(r);
      }
      for (let i = 0; i < 2; i++) sv.add(Q.cable([[0.73 + i * 0.16, 0.3, 0.33], [0.73 + i * 0.16, 0.24, 0.42], [0.74 + i * 0.14, 0.12, 0.5], [0.76 + i * 0.11, 0.09, 0.62]], cs[i + 1]), G.at(Q.plug(), 0.76 + i * 0.11, 0, 0.62)); sv.add(G.at(Q.strip(3), 0.84, 0, 0.62));
      sv.add(G.at(Q.monitor(this.screens.server.mat, 0.6, 0.42, 0x3b4149), 0, 1.332, 0.5), B(0.72, 0.06, 0.46, 0x6d7681, { y: 0.87, z: 0.55 }), B(0.12, 0.8, 0.12, IRONC, { y: 0.44, z: 0.5 }), B(0.5, 0.05, 0.36, IRONC, { y: 0.025, z: 0.53 }), B(0.46, 0.03, 0.14, 0x23272d, { y: 0.915, z: 0.69, ik: 0.7 })); this.spot('server', sv, { hit: [2.2, 2.5, 1.2], z: -1.65, sz: -0.25 });
      const fan = grp(B(1.3, 1.72, 0.3, 0x6a4526, { y: 0.96, z: -0.09 }), B(1.4, 0.1, 0.5, WOOD, { y: 0.05 }), B(1.38, 0.06, 0.38, WOOD, { y: 1.85, z: -0.09 })); this.fans = []; for (const [x, y] of [[-0.32, 1.43], [0.32, 1.43], [-0.32, 0.77], [0.32, 0.77]]) { const r = 0.285; fan.add(Cy(r, r, 0.02, 0x2a1a10, { x, y, z: 0.062, rx: PI / 2, ol: false }, 24), G.mk(new T.TorusGeometry(r, 0.032, 8, 30), 0xd9dee4, { x, y, z: 0.1 })); const f = grp(S(0.055, 0xd23c2c, { z: 0.02 }), [0, 1, 2, 3].map((i) => B(r * 0.78, 0.13, 0.02, 0x8fd0e8, { x: Math.cos(i * PI / 2) * r * 0.5, y: Math.sin(i * PI / 2) * r * 0.5, rz: i * PI / 2, ik: 0.7 }).rotateX(0.35))); G.at(f, x, y, 0.12); f.userData.dyn = true; G.bake(f); fan.add(f); this.fans.push(f); }
      fan.add(Cy(0.11, 0.09, 0.2, 0xbfe3ee, { x: -0.3, y: 1.98, z: -0.08 }, 18), Cy(0.09, 0.085, 0.01, 0x6fb7d6, { x: -0.3, y: 2.082, z: -0.08, ol: false }, 18), B(0.28, 0.14, 0.16, 0xd9cfb4, { x: 0.3, y: 1.95, z: -0.08 }), S(0.022, G.lit(0x48ff7c), { x: 0.38, y: 1.96, z: 0.0 }));
      this.spot('fan', fan, { hit: [1.4, 2.0, 1.0] });
      this.spot('printer', grp(B(1.1, 0.66, 0.65, 0x7a5232, { y: 0.33 }), B(1.18, 0.05, 0.72, WOOD, { y: 0.685 }), [-0.27, 0.27].map((x) => [B(0.48, 0.5, 0.04, 0x8e6239, { x, y: 0.34, z: 0.335 }), S(0.03, 0xd9a22b, { x: x * 0.4, y: 0.42, z: 0.365 })]), B(0.95, 0.4, 0.6, 0xe2dcc8, { y: 0.91 }), B(0.99, 0.1, 0.62, 0xbdb59c, { y: 1.16 }), B(0.66, 0.05, 0.01, 0x2b2f36, { y: 0.87, z: 0.302, ol: false }), B(0.6, 0.02, 0.32, 0xffffff, { y: 0.855, z: 0.42, rx: 0.2 }), B(0.7, 0.03, 0.3, 0xbdb59c, { y: 0.79, z: 0.43, rx: 0.12 }), B(0.6, 0.5, 0.015, 0xffffff, { y: 1.42, z: -0.2, rx: -0.3 }), B(0.7, 0.24, 0.03, 0xbdb59c, { y: 1.3, z: -0.21, rx: -0.3 }), B(0.25, 0.08, 0.02, G.lit(0x48c7ff), { x: 0.28, y: 1.02, z: 0.305 }), [0, 1, 2].map((i) => S(0.022, G.lit([0x48ff7c, 0xffd21f, 0xff4a3a][i]), { x: -0.36 + i * 0.08, y: 1.02, z: 0.302 }, 8)), [0, 1, 2, 3].map((i) => B(0.32, 0.008, 0.24, 0xfbf5df, { x: -0.5 + i * 0.36, y: 0.005 + i * 0.002, z: 0.62 + (i % 2) * 0.2, ry: [0.2, -0.4, 0.35, -0.15][i], ik: 0.7 }))), { hit: [1.2, 1.6, 0.8] });
      const FG = 0x7d8a92, fu = grp(B(1.0, 1.35, 0.22, FG, { y: 1.65 }), B(0.9, 1.25, 0.01, 0x2b2f36, { y: 1.65, z: 0.112, ol: false }), [-1, 1].map((d) => [B(1.0, 0.05, 0.05, FG, { y: 1.65 + d * 0.65, z: 0.13 }), B(0.05, 1.25, 0.05, FG, { x: d * 0.475, y: 1.65, z: 0.13 })]), [2.02, 1.62].map((y) => B(0.82, 0.04, 0.02, STEEL, { y: y - 0.14, z: 0.125, ol: false })), [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [B(0.14, 0.22, 0.09, i === 5 ? 0xd23c2c : 0xeae4d0, { x: -0.3 + (i % 4) * 0.2, y: 2.02 - Math.floor(i / 4) * 0.4, z: 0.16 }), B(0.05, 0.08, 0.03, 0x2b2f36, { x: -0.3 + (i % 4) * 0.2, y: (i === 5 ? 1.99 : 2.05) - Math.floor(i / 4) * 0.4, z: 0.212, ol: false })]), B(0.34, 0.26, 0.02, 0x222222, { y: 1.2, z: 0.125, ol: false }), G.plane(0.32, 0.24, G.label('⚡', '#222', '#ffd21f'), { y: 1.2, z: 0.138 }),
        [0, 1, 2, 3].map((i) => { const x = -0.3 + i * 0.2; return [Q.cable([[x, 2.3, 0], [x, 2.5, 0.0], [x * 1.25, 2.8, -0.02], [x * 1.7, 3.05, -0.03], [x * 1.8, HC, -0.03]], cs[i]), Cy(0.035, 0.035, 0.05, IRONC, { x, y: 2.34, ol: false }, 10)]; }));
      const fd = grp(B(1.0, 1.35, 0.04, 0x8d9aa3, { x: 0.5 }), B(0.8, 1.15, 0.02, 0x7d8a92, { x: 0.5, z: 0.025 }), B(0.05, 0.16, 0.05, 0x2b2f36, { x: 0.93, z: -0.03 })); G.at(fd, 0.5, 1.65, 0.175, -1.15); fu.add(fd);
      this.spot('fuse', fu, { hit: [1.2, 1.9, 1.5], z: -1.98, sz: -0.65 });
      const ja = grp([0, 1, 2, 3].map((r) => B(1.28, 0.06, 0.42, PALE, { y: 0.3 + r * 0.6 })), [-0.68, 0.68].map((x) => B(0.08, 2.35, 0.45, WOOD, { x, y: 1.175 })), B(1.28, 0.08, 0.03, WOOD, { y: 2.2, z: -0.2 })); const jc = [0x7aa83a, 0xd23c2c, 0xe8a13a, 0x8a3a6a]; for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) ja.add(Cy(0.12, 0.12, 0.27, jc[(r * 3 + i) % 4], { x: -0.45 + i * 0.3, y: 0.465 + r * 0.6, z: 0.05 }, 16), B(0.12, 0.1, 0.02, 0xfff6dc, { x: -0.45 + i * 0.3, y: 0.46 + r * 0.6, z: 0.165, ol: false }), Cy(0.128, 0.128, 0.05, 0xe9e4d4, { x: -0.45 + i * 0.3, y: 0.625 + r * 0.6, z: 0.05 }, 16));
      this.spot('jars', ja, { hit: [1.45, 2.4, 1.2], z: -1.8 });
      this.linkHit('ladder', 'b', 15.6, YC, -1.35, this.ladderG(HC + 0.02), [0.9, 2.6, 1.3]);
      const w1 = ZB + 0.12, kx = 0x2f2f35; this.stat(G.at(Q.lamp(), 7, YC + HC - 0.04, 0.2), G.at(Q.crate(0.65), 13.6, YC, -1.6, 0.2), G.at(Q.crate(0.5), 13.65, YC + 0.65, -1.62, -0.15), G.at(Q.drive(1), 5.1, YC, 1.7, 0.5), G.at(Q.strip(1), 7.25, YC, -0.95), Q.wire([[4.66, -1.03, 0.03], [4.85, -0.92], [5.4, -0.68], [6.1, -0.62], [6.75, -0.7], [7.05, -0.85], [7.17, -0.95, 0.05]], 0xe8b12a, YC));
      this.flat(this.stat(Q.wallWire([0.14, 2.2, 4.6, 7.2], YC + 2.98, w1, kx), Q.cable([[7.2, YC + 2.98, w1], [8.2, YC + 2.93, w1], [9.1, YC + 2.97, w1], [9.42, YC + 2.9, w1], [9.5, YC + 2.6, w1], [9.52, YC + 2.0, w1], [9.6, YC + 1.9, w1], [9.66, YC + 1.9, w1]], kx), Q.wallWire([10.52 + 0.9, 13.4, 16.35], YC + 2.75, w1, kx), Q.cable([[11.42, YC + 2.75, w1], [10.95, YC + 2.7, w1], [10.78, YC + 2.55, w1], [10.74, YC + 2.2, w1], [10.66, YC + 2.0, w1], [10.55, YC + 1.98, w1]], kx), this.posterAt(13.6, YC + 2.15, 'ZÁLOHA\nZÁLOHY\nZÁLOHY', '#2e6fd0')));
    }
    posterAt(x, y, t, c) { return grp(B(0.99, 1.04, 0.03, 0xfff6e4, { x, y, z: ZB + 0.095, sh: false, ik: 0.8 }), G.plane(0.95, 1.0, G.label(t, '#fff', c, 256, 270, 42), { x, y, z: ZB + 0.116, sh: false })); }
    energo() {
      this.spot('barrel', Q.barrel(), { hit: [0.9, 1.3, 0.6], z: -1.2, eyes: [0, 0.98, 0.18] });
      const cr = Q.crate(0.85); cr.add(...[0, 1, 2, 3, 4].map((i) => S(0.13, 0xb98343, { x: -0.25 + (i % 3) * 0.24, y: 0.9 + Math.floor(i / 3) * 0.12, z: -0.1 + (i % 2) * 0.2, s: [1.3, 0.9, 1] }, 8))); this.spot('crate', cr, { hit: [1.0, 1.2, 0.6], z: -1.4 });
      const py = Cy(0.001, 0.95, 1.25, 0xe8c25a, { y: 0.625, ry: PI / 4 }, 4), eye = grp(S(0.15, G.lit(0xffffff), { s: [1.4, 0.8, 0.3], ol: true }, 20), S(0.07, 0x2e6fd0, { z: 0.035, s: [1, 1, 0.4] }), S(0.03, 0x111111, { z: 0.065, s: [1, 1, 0.4], ol: false })); G.at(eye, 0, 0.55, 0.42); eye.rotation.x = -0.45; const pg = grp(py, eye, [0.13, 0.85, 1.02].map((y) => { const r = 0.95 * (1 - y / 1.25) * Math.SQRT1_2 + 0.012; return [[0, r, 1], [0, -r, 1], [r, 0, 0], [-r, 0, 0]].map(([x, z, k]) => B(k ? 2 * r + 0.05 : 0.05, 0.05, k ? 0.05 : 2 * r - 0.05, 0xc97a2a, { x, y, z })); })); pg.userData.dyn = true; this.pyr = pg; G.bake(pg); G.at(pg, 0, 0.45, -0.3);
      this.spot('pyramid', grp(Cy(1.17, 1.25, 0.2, 0x6d7278, { y: 0.1 }, 12), Cy(0.98, 1.04, 0.25, 0x8b9098, { y: 0.325 }, 12), pg, [-1.15, 1.15].map((x) => [Cy(0.1, 0.12, 0.08, IRONC, { x: x * 1.09, y: 0.04, z: -0.2 }, 14), Cy(0.045, 0.045, 1.86, IRONC, { x: x * 1.09, y: 0.95, z: -0.2 }, 12), S(0.13, G.lit(0x9bff6a), { x: x * 1.09, y: 1.95, z: -0.2, ol: true }), [1.18, 1.32, 1.46].map((y) => G.tor(0.075, 0.03, 0xe8a13a, { x: x * 1.09, y, z: -0.2, rx: PI / 2 }))])), { hit: [2.5, 2.2, 1.1], z: -1.2, sz: 0.35, yaw: 0 });
      const bk = grp(), wh = (x) => { const w = grp(G.mk(new T.TorusGeometry(0.36, 0.042, 8, 32), 0x1c1f24), G.mk(new T.TorusGeometry(0.31, 0.016, 6, 32), STEEL, { ik: 0.5 }), [0, 1, 2, 3].map((i) => Cy(0.008, 0.008, 0.62, STEEL, { rz: i * PI / 4, ol: false }, 5)), Cy(0.045, 0.045, 0.1, STEEL, { rx: PI / 2 }, 12)); G.at(w, x, 0.52, 0); w.userData.dyn = true; G.bake(w); bk.add(w); return w; }; this.wheels = [wh(-0.62), wh(0.62)];
      const RD = 0xd23c2c, tb = (a, b, r) => [G.tube([a, b], r || 0.034, RD, {}, 2), S(r || 0.034, RD, { x: a[0], y: a[1], z: a[2], ol: false }, 8), S(r || 0.034, RD, { x: b[0], y: b[1], z: b[2], ol: false }, 8)], st = [-0.25, 0.96, 0], bb = [-0.05, 0.44, 0], hd = [0.45, 1.0, 0];
      bk.add(grp(tb(st, hd), tb(st, bb), tb(bb, hd), tb([0.38, 1.24, 0], [0.49, 0.86, 0]), [-0.07, 0.07].map((z) => [tb([-0.62, 0.52, z], [-0.25, 0.92, z * 0.4], 0.022), tb([-0.62, 0.52, z], [-0.07, 0.44, z * 0.6], 0.022), tb([0.62, 0.52, z], [0.48, 0.9, z * 0.7], 0.024)]), Cy(0.024, 0.024, 0.16, STEEL, { x: -0.27, y: 1.0 }, 8), B(0.32, 0.07, 0.17, 0x1c1f24, { x: -0.3, y: 1.09 }), Cy(0.022, 0.022, 0.5, STEEL, { x: 0.375, y: 1.27, rx: PI / 2 }, 10), [-0.24, 0.24].map((z) => Cy(0.03, 0.03, 0.12, 0x1c1f24, { x: 0.375, y: 1.27, z, rx: PI / 2 }, 10)),
        Cy(0.1, 0.1, 0.02, STEEL, { x: -0.05, y: 0.44, z: 0.06, rx: PI / 2 }, 18), [1, -1].map((d) => [B(0.03, 0.17, 0.025, STEEL, { x: -0.05 + 0.035 * d, y: 0.44 - 0.08 * d, z: 0.09 * d, rz: 0.4 }), B(0.1, 0.03, 0.09, 0x1c1f24, { x: -0.05 + 0.07 * d, y: 0.44 - 0.16 * d, z: 0.15 * d })]), [0.2, -0.2].map((z) => B(1.75, 0.1, 0.1, WOOD, { y: 0.05, z })), [-0.7, 0.7].map((x) => B(0.1, 0.05, 0.5, WOOD, { x, y: 0.125 })), [0.13, -0.13].map((z) => [B(0.09, 0.4, 0.05, WOOD, { x: -0.62, y: 0.35, z }), B(0.09, 0.4, 0.05, WOOD, { x: 0.62, y: 0.35, z })]),
        B(0.36, 0.14, 0.4, IRONC, { x: -1.12, y: 0.07 }), Cy(0.19, 0.19, 0.3, 0xe8a13a, { x: -1.12, y: 0.33, rx: PI / 2 }, 20), Cy(0.08, 0.08, 0.03, STEEL, { x: -1.12, y: 0.33, z: 0.155, rx: PI / 2 }, 14), B(0.12, 0.08, 0.14, 0x2b2f36, { x: -1.12, y: 0.54 }),
        Q.cable([[-1.12, 0.57, 0], [-1.1, 0.72, -0.06], [-0.95, 0.85, -0.45], [-0.6, 0.95, -0.95], [-0.25, 1.3, -1.12], [-0.05, 1.8, -1.12], [0, 2.18, -1.12], [0, 2.3, -1.1]], 0xe8b12a), Cy(0.1, 0.1, 0.05, IRONC, { y: 2.36, z: -1.14, rx: PI / 2 }, 16), Cy(0.05, 0.06, 0.12, STEEL, { y: 2.36, z: -1.06, rx: PI / 2 }, 12), S(0.13, G.lit(0xfff2b8), { y: 2.36, z: -0.9, ol: true }, 16)));
      this.spot('bike', bk, { hit: [1.9, 1.7, 0.8], z: -0.95, seat: { x: -0.28, y: 0.19, z: 0, yaw: PI / 2 } });
      const po = grp(B(1.7, 0.08, 0.7, PALE, { y: 0.85 }), [[-0.75, 0.25], [0.75, 0.25], [-0.75, -0.25], [0.75, -0.25]].map(([x, z]) => B(0.1, 0.81, 0.1, WOOD, { x, y: 0.405, z })), B(1.4, 0.1, 0.05, WOOD, { y: 0.72, z: 0.25 }), B(0.5, 0.34, 0.14, IRONC, { x: 0.45, y: 1.06, z: -0.24 }));
      for (let i = 0; i < 12; i++) { const x = -0.65 + (i % 6) * 0.26, z = -0.06 + Math.floor(i / 6) * 0.27, y = 0.97; po.add(S(0.1, 0xb98343, { x, y, z, s: [1.05, 0.85, 1.2] }, 12), Cy(0.012, 0.012, 0.14, 0xe8a13a, { x: x - 0.04, y: y + 0.12, z, ik: 0.6 }, 6), Cy(0.012, 0.012, 0.14, 0xb8c0c8, { x: x + 0.04, y: y + 0.12, z, ik: 0.6 }, 6)); if (i % 6 < 5) po.add(Q.cable([[x + 0.04, y + 0.18, z], [x + 0.06, y + 0.27, z], [x + 0.13, y + 0.32, z], [x + 0.2, y + 0.27, z], [x + 0.22, y + 0.18, z]], i % 2 ? 0xd23c2c : 0x2e6fd0, 0.016)); }
      po.add(B(0.58, 0.42, 0.2, 0x3b4149, { x: 0.45, y: 1.44, z: -0.24 }), Cy(0.16, 0.16, 0.03, 0xfffbe8, { x: 0.45, y: 1.46, z: -0.13, rx: PI / 2 }, 22), B(0.02, 0.13, 0.01, 0xd23c2c, { x: 0.48, y: 1.48, z: -0.11, rz: -0.6, ol: false }), S(0.02, 0x222222, { x: 0.45, y: 1.44, z: -0.112, ol: false }, 8));
      this.spot('potato', po, { hit: [1.8, 1.7, 0.85], z: -1.45 });
      this.linkHit('hatch', 'b', -14.4, YC, -1.35, this.ladderG(HC + 0.02), [0.9, 2.6, 1.3]);
      this.stat(G.at(Q.lamp(), -7, YC + HC - 0.04, 0.2), G.at(Q.strip(1), -3.5, YC, -0.95), Q.wire([[-6.38, -0.88, 0.05], [-6.15, -0.7], [-5.5, -0.52], [-4.7, -0.56], [-4.05, -0.72], [-3.74, -0.88], [-3.59, -0.95, 0.05]], 0xd23c2c, YC), G.at(Q.crate(0.55), -13.55, YC, -1.72, 0.2), [0, 1, 2, 3].map((i) => S(0.13, 0xb98343, { x: -10.4 + i * 0.36, y: YC + 0.105, z: 1.6 + (i % 2) * 0.2, s: [1.25, 0.85, 1] }, 12)));
      this.flat(this.stat(Q.wallWire([-15.35, -13.2, -10.6, -7.8, -5, -2.4, -0.14], YC + 2.98, ZB + 0.12, 0xe8b12a), this.posterAt(-6.6, YC + 1.95, 'NESAHAT\nNA FÚZI', '#49a34a')));
    }
    doors() {
      this.dl = [];
      for (const [x, c] of [[-3.5, 0xc98a4a], [7, 0xd9b07a], [16.5, 0xefe9da]]) { const d = G.dyn(this.nosh(Q.door(2.08, 2.66, c))); G.at(d, x, 0.01, 0.03); d.rotation.y = -PI / 2; this.scene.add(d); this.dl.push({ g: d, x, s: 'G', k: 0 }); }
      if (!this.closed.includes('server')) { const d = this.flat(G.dyn(this.nosh(Q.door(2.08, 2.41, 0x7d8a92)))); G.at(d, 0, YC + 0.01, 0.03); d.rotation.y = -PI / 2; this.scene.add(d); this.dl.push({ g: d, x: 0, s: 'C', k: 0, lock: this.closed.includes('energo') }); }
    }
    lockRooms() {
      this.locks = [];
      for (const r of this.closed) {
        const q = K.ROOMS[r], w = q.b - q.a - 0.2, x = (q.a + q.b) / 2, dark = new T.Mesh(new T.PlaneGeometry(w, HC), new T.MeshBasicMaterial({ color: 0x0b0a10, transparent: true, opacity: 0.8 })); dark.position.set(x, YC + HC / 2, ZF + 0.1); this.scene.add(dark);
        const g = grp(); for (let i = 0; i < 4; i++) g.add(B(w * 0.62, 0.3, 0.08, i % 2 ? 0x94683a : 0x7a5232, { x: x + (i - 1.5) * 0.5, y: YC + 0.6 + i * 0.68, z: ZF + 0.2 + i * 0.085, rz: (i % 2 ? 1 : -1) * 0.07 })); g.add(G.plane(3.2, 0.8, G.label('ZAMČENO', '#ffd21f', '#3a2413', 512, 128, 84), { x, y: YC + 1.62, z: ZF + 0.56 }), B(3.32, 0.92, 0.05, DARK, { x, y: YC + 1.62, z: ZF + 0.53 })); this.stat(this.nosh(g));
      }
    }
    docProp() {
      const [r, x] = this.lv.doc, s = K.ROOMS[r].s, g = grp(B(0.34, 0.03, 0.46, 0xfff0a8, { y: 0.02, w: 0.2 }), B(0.3, 0.02, 0.4, 0xfbf5df, { y: 0.045, ry: 0.15 }), B(0.2, 0.01, 0.02, 0xd23c2c, { y: 0.06, z: -0.1, ol: false }), B(0.2, 0.01, 0.02, 0x333333, { y: 0.06, ol: false }), B(0.14, 0.01, 0.02, 0x333333, { y: 0.06, z: 0.08, ol: false }));
      g.rotation.x = 0.35; this.put(g, x, K.floorY(s, x) + 0.35, 1.45); G.dyn(g); this.doc = g;
      const m = new T.Mesh(new T.BoxGeometry(0.8, 0.9, 0.6), new T.MeshBasicMaterial({ visible: false })); m.position.set(x, K.floorY(s, x) + 0.4, 1.5); m.userData.doc = true; this.scene.add(m); this.hits.push(m); this.docHit = m;
    }
    addBot() { // Hlídač 3000: vysavač s telefonem
      const g = grp(Cy(0.4, 0.44, 0.17, 0x2b2f36, { y: 0.13 }, 16), Cy(0.32, 0.36, 0.06, 0x4a5058, { y: 0.24 }, 16), S(0.06, G.lit(0xff3b30), { y: 0.28, z: 0.24 }), B(0.03, 0.3, 0.03, STEEL, { y: 0.4 }), G.at(Q.phone(this.screens.ph1.mat, 0.24, 0.4), 0, 0.72, 0.02), G.at(Q.phone(this.screens.ph1.mat, 0.24, 0.4), 0, 0.72, -0.02, PI), B(0.26, 0.05, 0.05, 0xe8a13a, { y: 0.52 }), G.tube([[-0.13, 0.95, 0], [-0.2, 1.1, 0]], 0.012, IRONC, {}, 2), S(0.03, 0xd23c2c, { x: -0.2, y: 1.12 })); G.dyn(g); this.scene.add(g);
      const cone = new T.Mesh(new T.CircleGeometry(1.5, 24), new T.MeshBasicMaterial({ color: 0xff4a3a, transparent: true, opacity: 0.18, depthWrite: false })); cone.rotation.x = -PI / 2; cone.scale.y = 0.55; cone.position.y = 0.03; g.add(cone); g.userData.cone = cone; return g;
    }
    // ---------------------------------------------------------- PRŮBĚH
    phase(p) { this.ph = p; this.skyMat.map = this.skies[p]; }
    tick(dt, actors, focusX) {
      this.t += dt; const t = this.t, p = this.ph || 0, D = (a, b) => G.damp(a, b, this.fast ? 99 : 1.5, dt);
      const P = [[2.0, 0xfff0d8, 2.3, 0xffe2b0, 0.35], [2.2, 0xffffff, 2.5, 0xfff6e0, 0.15], [1.5, 0xffc890, 1.9, 0xff9a50, 1], [0.95, 0x8a9ae8, 0.75, 0x9fb4ff, 1.5]][p], bo = this.blackout > 0 ? 0.25 : 1; if (this.blackout > 0) this.blackout -= dt;
      this.hemi.intensity = D(this.hemi.intensity, P[0] * bo); this.hemi.color.lerp(new T.Color(P[1]), 0.03); this.sun.intensity = D(this.sun.intensity, P[2] * bo); this.sun.color.lerp(new T.Color(P[3]), 0.03);
      const f = [0xffffff, 0xffffff, 0xe0a080, 0x3a4878][p]; for (const m of this.fmats) m.color.lerp(new T.Color(f), 0.04);
      this.sun.position.set(focusX - 7, 13, 17); this.sun.target.position.set(focusX, -0.5, -0.5);
      for (const l of this.lamps) { const cellar = l.userData.room === 'server' || l.userData.room === 'energo'; l.intensity = this.closed.includes(l.userData.room) ? 0 : D(l.intensity, (cellar ? 5 : 6 * P[4]) * (bo < 1 ? 0 : 1)); }
      for (const n in this.screens) this.screens[n].tick(dt);
      for (const w of this.fans) w.rotation.z += dt * (this.fanFast ? 40 : 9); for (const w of this.wheels) w.rotation.z -= dt * (this.wheelV || 0);
      this.dish.rotation.y = Math.sin(t * 0.5) * 0.5; this.doc.rotation.y = t; this.doc.position.y += Math.sin(t * 3) * 0.0015;
      for (const d of this.dl) { const near = !d.lock && actors.some((a) => a.s === d.s && !a.link && !a.hide && Math.abs(a.x - d.x) < 1.15), want = near ? 1 : 0; if (near && d.k < 0.05 && !d.was) { d.was = true; this.onDoor && this.onDoor(d.x); } if (!near) d.was = false; d.k = G.damp(d.k, want, 9, dt); d.g.rotation.y = -PI / 2 + d.k * 1.9; }
      const hid = actors[1] && actors[1].hide; this.closetDoor.rotation.y = G.damp(this.closetDoor.rotation.y, hid === 'closet' ? -1.75 : 0, 7, dt); this.trunkLid.rotation.x = G.damp(this.trunkLid.rotation.x, hid === 'trunk' ? -0.34 : 0, 7, dt);
      for (const a of this.anim) a(dt, t);
    }
  };
  // cedulka s textem
  G.label = (t, fg, bg, w, h, z) => { const L = t.toUpperCase().split('\n'); w = w || 256; h = h || 80; const m = new T.MeshBasicMaterial({ map: G.canvas(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(7, 7, w - 14, h - 14); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = (z || Math.min(h * 0.55, w / (Math.max(...L.map((l) => l.length)) * 0.54))) + 'px "Luckiest Guy", Arial'; L.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (L.length - 1) / 2) * (z || h * 0.5) * 1.15, w - 24)); }, false) }); m.color.setScalar(0.92); return m; };
})(window.K);
