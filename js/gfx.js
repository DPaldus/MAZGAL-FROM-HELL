/* Kreslená grafika: toon materiály, inkoustové obrysy, malované textury, slučování geometrie */
(function (K) {
  'use strict';
  const T = window.THREE, G = K.G = {};
  let seed = 7;
  const rnd = G.rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  G.reseed = (s) => { seed = s || 7; };
  G.lerp = (a, b, k) => a + (b - a) * k;
  G.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  G.damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

  // ------------------------------------------------------------ MATERIÁLY
  const grad = new T.DataTexture(new Uint8Array([118, 178, 226, 255]), 4, 1, T.RedFormat);
  grad.minFilter = grad.magFilter = T.NearestFilter; grad.needsUpdate = true;
  G.toon = (o) => new T.MeshToonMaterial(Object.assign({ gradientMap: grad, vertexColors: true }, o));
  G.matV = G.toon({});
  G.outU = { value: 0.0016 };
  /* Obrys = inkoustová stuha podél hran. Při bake() se z tvaru vytáhnou hrany (dva sousední trojúhelníky) a shader
     každý snímek vykreslí jen ty, které jsou právě na obrysu: jedna stěna ke kameře, druhá od ní. Čára proto leží
     přesně na kraji tvaru, má všude stejnou šířku v pixelech, kulaté spoje a nemá mezery v rozích.
     ew = [síla linky `ik`, odsun do hloubky `ib` v metrech, druh (0 hrana, 1 okraj plochy, 2 okraj oboustranné plochy), síla vnitřní hrany `cr`]. */
  const outline = (hex, mul, bias) => new T.ShaderMaterial({
    alphaToCoverage: true, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
    uniforms: { k: G.outU, m: { value: mul }, b: { value: bias || 0 }, c: { value: new T.Color(hex) } },
    vertexShader: `attribute vec3 ea, eb, na, nb; attribute vec4 ew; uniform float k, m, b; varying vec2 vP; varying vec3 vL;
      void main() {
        gl_Position = vec4(0., 0., 2., 1.); vP = vec2(0.); vL = vec3(0.);
        vec4 A = modelViewMatrix * vec4(ea, 1.), B = modelViewMatrix * vec4(eb, 1.); if (A.z > -.3 || B.z > -.3) return;
        vec3 n1 = normalMatrix * na, n2 = normalMatrix * nb, o; float f1 = -dot(n1, A.xyz), f2 = -dot(n2, A.xyz), w = k * m * ew.x, cr = 0.;
        if (ew.z > .5) { if (f1 <= 0. && ew.z < 1.5) return; o = n2; }
        else if (f1 * f2 < 0.) o = f1 > 0. ? n2 * f1 - n1 * f2 : n1 * f2 - n2 * f1;
        else if (f1 > 0. && ew.w > 0. && m < 2.) { cr = 1.; w *= ew.w; o = n1; }
        else return;
        vec2 pa = A.xy / -A.z, d = B.xy / -B.z - pa; float L = length(d); if (L < 1e-6 || w <= 0.) return; d /= L;
        vec2 n = vec2(-d.y, d.x); if (dot(n, o.xy + pa * o.z) < 0.) n = -n;
        w *= 1. - .14 * n.y * (1. - cr);
        float pad = k, e = position.x, t = mix(-w - pad, L + w + pad, e), s = mix(-pad - w * cr, w + pad, position.y), z = mix(A.z, B.z, e) - b - ew.y + cr * .003;
        vec2 q = pa + d * t + n * s; vP = vec2(t, s) / k; vL = vec3(L, w, cr * w) / k;
        gl_Position = vec4(projectionMatrix[0][0] * q.x - projectionMatrix[2][0], projectionMatrix[1][1] * q.y - projectionMatrix[2][1], -(projectionMatrix[2][2] * z + projectionMatrix[3][2]) / z, 1.);
      }`,
    fragmentShader: `uniform vec3 c; varying vec2 vP; varying vec3 vL;
      void main() {
        float px = max(length(vec2(dFdx(vP.y), dFdy(vP.y))), 1e-5), r = length(vec2(vP.x - clamp(vP.x, 0., vL.x), vP.y));
        float a = clamp((vL.y - r) / px + .5, 0., 1.) * clamp((vP.y + vL.z) / px + 1., 0., 1.); if (a < .06) discard;
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`
  });
  G.ink = outline(0x1d120c, 1.3); G.inkRig = outline(0x1d120c, 1.55); G.glow = outline(0xffd21f, 3.4, 0.01); G.glowArm = outline(0x7bff4a, 2.6, 0.01);
  const tm = new Map();
  G.matT = (tex, o) => { const key = tex.uuid + JSON.stringify(o || {}); if (!tm.has(key)) tm.set(key, G.toon(Object.assign({ map: tex }, o))); return tm.get(key); };
  const bm = new Map();
  G.lit = (hex) => { if (!bm.has(hex)) bm.set(hex, new T.MeshBasicMaterial({ color: hex })); return bm.get(hex); };

  // ------------------------------------------------------------ TVARY
  const col = new T.Color();
  function prep(g, c) {
    const n = g.attributes.position.count;
    if (!g.index) { const a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; g.setIndex(new T.BufferAttribute(a, 1)); }
    col.set(c === undefined ? 0xffffff : c);
    const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    return g;
  }
  function mk(g, c, o) {
    o = o || {};
    const isMat = c && c.isMaterial;
    prep(g, isMat ? (o.c === undefined ? 0xffffff : o.c) : c);
    const m = new T.Mesh(g, isMat ? c : G.matV);
    m.position.set(o.x || 0, o.y || 0, o.z || 0); m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0);
    if (o.s) m.scale.set(o.s[0], o.s[1], o.s[2]);
    m.userData.ol = o.ol !== undefined ? o.ol : !(isMat && c.isMeshBasicMaterial);
    m.userData.sh = o.sh !== undefined ? o.sh : true;
    m.userData.ik = o.ik === undefined ? 1 : o.ik; m.userData.ib = o.ib; m.userData.cr = o.cr; // síla linky, odsun, vnitřní hrany
    return m;
  }
  G.mk = mk;
  // w,h,d; o.tp = zúžení nahoře, o.w = křivost, o.t = velikost dlaždice textury
  G.box = (w, h, d, c, o) => {
    o = o || {};
    const g = new T.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    if (o.t) for (let i = 0; i < p.count; i++) {
      const X = p.getX(i) + (o.x || 0), Y = p.getY(i) + (o.y || 0), Z = p.getZ(i);
      if (Math.abs(n.getX(i)) > 0.5) u.setXY(i, Z / o.t, Y / o.t); else if (Math.abs(n.getY(i)) > 0.5) u.setXY(i, X / o.t, Z / o.t); else u.setXY(i, X / o.t, Y / o.t);
    }
    const tp = o.tp || 1, wk = (o.w === undefined ? (c && c.isMaterial ? 0 : 0.035) : o.w) * Math.min(w, h, d, 0.8);
    if (tp !== 1 || wk) {
      const j = []; for (let i = 0; i < 8; i++) j.push([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = j[(x > 0 ? 1 : 0) + (y > 0 ? 2 : 0) + (z > 0 ? 4 : 0)], s = y > 0 ? tp : 1;
        p.setXYZ(i, x * s + q[0] * wk, y + q[1] * wk * (y > 0 ? 1 : 0), z * s + q[2] * wk);
      }
      g.computeVertexNormals();
    }
    return mk(g, c, o);
  };
  G.cyl = (r1, r2, h, c, o, seg) => mk(new T.CylinderGeometry(r1, r2, h, seg || 12), c, o);
  G.sph = (r, c, o, seg) => mk(new T.SphereGeometry(r, seg || 14, Math.max(6, Math.round((seg || 14) * 0.7))), c, o);
  G.cap = (r, l, c, o) => mk(new T.CapsuleGeometry(r, l, 4, 10), c, o);
  G.tor = (r, t, c, o, arc) => mk(new T.TorusGeometry(r, t, 8, 24, arc || Math.PI * 2), c, o);
  G.lathe = (pts, c, o, seg) => mk(new T.LatheGeometry(pts.map((p) => new T.Vector2(p[0], p[1])), seg || 14), c, o);
  G.plane = (w, h, c, o) => { const g = new T.PlaneGeometry(w, h); if (o && o.uv) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * o.uv[0], u.getY(i) * o.uv[1]); } return mk(g, c, Object.assign({ ol: false }, o)); };
  G.tube = (pts, r, c, o, seg) => {
    const g = new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2]))), seg || pts.length * 5, r, 6), q = g.parameters, n = q.radialSegments, a = g.attributes, P = [...a.position.array], N = [...a.normal.array], U = [...a.uv.array], I = [...g.index.array];
    for (const e of [0, 1]) { // uzavřené konce, ať není vidět do trubky
      const f = g.tangents[e ? q.tubularSegments : 0], s = e ? 1 : -1, r0 = e ? q.tubularSegments * (n + 1) : 0, v = P.length / 3, m = [0, 0, 0];
      for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { const x = P[(r0 + i) * 3 + k]; P.push(x); m[k] += x / n; } N.push(f.x * s, f.y * s, f.z * s); U.push(0, 0); }
      P.push(...m); N.push(f.x * s, f.y * s, f.z * s); U.push(0, 0);
      const t = new T.Vector3().fromArray(P, v * 3).sub(new T.Vector3(...m)).cross(new T.Vector3().fromArray(P, (v + 1) * 3).sub(new T.Vector3(...m))).dot(f) * s > 0;
      for (let i = 0; i < n; i++) { const j = v + i, k = v + (i + 1) % n; I.push(v + n, t ? j : k, t ? k : j); }
    }
    const h = new T.BufferGeometry(); h.setAttribute('position', new T.Float32BufferAttribute(P, 3)); h.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); h.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); h.setIndex(I);
    return mk(h, c, o);
  };
  // Tvar z prstenců: rings = [[střed x, y, z, osa u (3), osa v (3)], ...]; první a poslední prstenec se uzavře. col(sloupec, řada) = barva plošky (ostrý předěl, třeba lampas).
  G.loft = (rings, seg, c, o, col) => {
    const P = [], N = [], C = [], I = [], n = rings.length, at = (i, j) => { const r = rings[i], a = (j % seg) / seg * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); return [r[0] + r[3] * x + r[6] * y, r[1] + r[4] * x + r[7] * y, r[2] + r[5] * x + r[8] * y]; };
    const G0 = new T.BufferGeometry(), p0 = [], i0 = []; for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) p0.push(...at(i, j)); p0.push(...rings[0].slice(0, 3), ...rings[n - 1].slice(0, 3));
    const q = (i, j) => i * seg + j % seg, cA = n * seg, cB = cA + 1, F = [];
    for (let j = 0; j < seg; j++) { F.push([cA, q(0, j), q(0, j + 1), j, -1]); for (let i = 0; i < n - 1; i++) F.push([q(i, j), q(i + 1, j), q(i + 1, j + 1), j, i], [q(i, j), q(i + 1, j + 1), q(i, j + 1), j, i]); F.push([cB, q(n - 1, j + 1), q(n - 1, j), j, n]); }
    for (const f of F) i0.push(f[0], f[1], f[2]); G0.setAttribute('position', new T.Float32BufferAttribute(p0, 3)); G0.setIndex(i0); G0.computeVertexNormals(); const n0 = G0.attributes.normal.array;
    const colr = new T.Color(), map = new Map(), put = (v, h) => { const k = col ? v + h * 65536 : v; let w = map.get(k); if (w === undefined) { map.set(k, w = P.length / 3); P.push(p0[v * 3], p0[v * 3 + 1], p0[v * 3 + 2]); N.push(n0[v * 3], n0[v * 3 + 1], n0[v * 3 + 2]); if (col) { colr.set(h); C.push(colr.r, colr.g, colr.b); } } return w; };
    for (const f of F) { const h = col && col(f[3], f[4]); I.push(put(f[0], h), put(f[1], h), put(f[2], h)); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I);
    const m = mk(g, c, o); if (col) g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return m;
  };
  G.grp = (...a) => { const g = new T.Group(); const add = (q) => Array.isArray(q) ? q.forEach(add) : q && g.add(q); add(a); return g; };
  G.at = (g, x, y, z, ry, s) => { g.position.set(x, y, z); if (ry) g.rotation.y = ry; if (s) g.scale.setScalar(s); return g; };

  // ------------------------------------------------------------ SLUČOVÁNÍ
  const mat4 = new T.Matrix4(), inv = new T.Matrix4(), nm = new T.Matrix3();
  // Hrany jednoho tvaru (už v souřadnicích skupiny) pro inkoustovou stuhu. Vrcholy se svaří podle polohy, rovné a vypouklé dovnitř se vynechají.
  function edges(out, m, P, v0, n, idx, i0, i1, o) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], u = m.userData;
    for (let i = v0 * 3; i < (v0 + n) * 3; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; }
    const size = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), st = Math.max(size / 60000, 2e-5), at = new Map(), wv = new Uint32Array(n);
    for (let i = 0; i < n; i++) { const j = (v0 + i) * 3, k = (Math.round((P[j] - lo[0]) / st) * 65536 + Math.round((P[j + 1] - lo[1]) / st)) * 65536 + Math.round((P[j + 2] - lo[2]) / st); let w = at.get(k); if (w === undefined) at.set(k, w = i); wv[i] = w; }
    // velké kusy (zdi, trámy) mají čáru kousek vzadu, ať na sebe v rovině navazují beze švu; menší věci ji mají nepatrně vpředu, ať ji nesežere podlaha nebo zeď za nimi.
    // Tenčí čára jde i po ostrých hranách (skoro pravý úhel) uvnitř tvaru: bedny a nábytek pak mají celý obrys, i když zadní hrana zmizí ve zdi
    // u.ik a u.ib smí být i funkce polohy (x, y, z) => hodnota: linka tak může třeba v rameni zmizet a u rukávu být
    const ib = u.ib !== undefined ? u.ib : o.ib !== undefined ? o.ib : size > 2.6 ? 0.012 : null, at3 = (v, a, b) => typeof v === 'function' ? v((P[a] + P[b]) / 2, (P[a + 1] + P[b + 1]) / 2, (P[a + 2] + P[b + 2]) / 2) : v, cr = u.cr !== undefined ? u.cr : o.cr !== undefined ? o.cr : size > 2.6 || Math.min(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) < 0.04 ? 0 : 0.55, ds = m.material.side === T.DoubleSide;
    const map = new Map(), w0 = out.w.length; let hard = 1; const put = (a, b, x, y, kind) => { a = (a + v0) * 3; b = (b + v0) * 3; out.a.push(P[a], P[a + 1], P[a + 2]); out.b.push(P[b], P[b + 1], P[b + 2]); out.na.push(x[0], x[1], x[2]); out.nb.push(y[0], y[1], y[2]); out.w.push(at3(u.ik, a, b), at3(ib, a, b), kind, kind ? 0 : x[0] * y[0] + x[1] * y[1] + x[2] * y[2] < 0.3 ? cr : 0); };
    for (let i = i0; i < i1; i += 3) {
      const t = [wv[idx[i] - v0], wv[idx[i + 1] - v0], wv[idx[i + 2] - v0]]; if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue;
      const a = (t[0] + v0) * 3, b = (t[1] + v0) * 3, c = (t[2] + v0) * 3, x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[c] - P[a], y2 = P[c + 1] - P[a + 1], z2 = P[c + 2] - P[a + 2];
      const N = [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2], l = Math.hypot(N[0], N[1], N[2]); if (l < 1e-12) continue; N[0] /= l; N[1] /= l; N[2] /= l;
      for (let e = 0; e < 3; e++) {
        const p = t[e], q = t[(e + 1) % 3], r = t[(e + 2) % 3], k = p < q ? p * n + q : q * n + p, f = map.get(k);
        if (!f) { map.set(k, { p, q, r, N }); continue; }
        map.delete(k); const j = (r + v0) * 3, h = (p + v0) * 3, dep = N[0] * f.N[0] + N[1] * f.N[1] + N[2] * f.N[2];
        if (dep > 0.99995 || f.N[0] * (P[j] - P[h]) + f.N[1] * (P[j + 1] - P[h + 1]) + f.N[2] * (P[j + 2] - P[h + 2]) > 1e-7) continue;
        hard = Math.min(hard, dep); put(p, q, f.N, N, 0);
      }
    }
    for (const f of map.values()) { // okraj otevřené plochy: ven = od třetího vrcholu
      const a = (f.p + v0) * 3, b = (f.q + v0) * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], l = Math.hypot(x, y, z) || 1, N = f.N;
      put(f.p, f.q, N, [(y * N[2] - z * N[1]) / l, (z * N[0] - x * N[2]) / l, (x * N[1] - y * N[0]) / l], ds ? 2 : 1);
    }
    if (ib === null) for (let i = w0 + 1, v = hard < 0.6 ? -Math.min(0.006, size * 0.1) : 0.01; i < out.w.length; i += 4) out.w[i] = v; // oblé tvary (keře, koule) se smějí prolínat bez čar uvnitř
  }
  const QUAD = new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]);
  function ribbon(ed, g) {
    const r = new T.InstancedBufferGeometry(); r.setAttribute('position', new T.BufferAttribute(QUAD, 3)); r.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [k, l, s] of [['ea', ed.a, 3], ['eb', ed.b, 3], ['na', ed.na, 3], ['nb', ed.nb, 3], ['ew', ed.w, 4]]) r.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(l), s));
    r.instanceCount = ed.w.length / 4; g.computeBoundingBox(); g.computeBoundingSphere(); r.boundingBox = g.boundingBox.clone(); r.boundingSphere = g.boundingSphere.clone(); return r;
  }
  function merge(list, invRoot, ed, o) {
    let vc = 0, ic = 0;
    for (const m of list) { vc += m.geometry.attributes.position.count; ic += m.geometry.index.count; }
    const A = { position: new Float32Array(vc * 3), normal: new Float32Array(vc * 3), color: new Float32Array(vc * 3), uv: new Float32Array(vc * 2) }, idx = new Uint32Array(ic);
    let v = 0, ii = 0; const q = new T.Vector3();
    for (const m of list) {
      mat4.multiplyMatrices(invRoot, m.matrixWorld); nm.getNormalMatrix(mat4);
      const flip = mat4.determinant() < 0, a = m.geometry.attributes, n = a.position.count, ix = m.geometry.index.array;
      for (let i = 0; i < n; i++) {
        q.fromBufferAttribute(a.position, i).applyMatrix4(mat4).toArray(A.position, (v + i) * 3);
        q.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize().toArray(A.normal, (v + i) * 3);
      }
      A.color.set(a.color.array, v * 3); A.uv.set(a.uv.array, v * 2);
      for (let i = 0; i < ix.length; i += 3) { idx[ii++] = ix[i] + v; if (flip) { idx[ii++] = ix[i + 2] + v; idx[ii++] = ix[i + 1] + v; } else { idx[ii++] = ix[i + 1] + v; idx[ii++] = ix[i + 2] + v; } }
      if (ed) edges(ed, m, A.position, v, n, idx, ii - ix.length, ii, o);
      v += n; m.geometry.dispose();
    }
    const g = new T.BufferGeometry();
    for (const k in A) g.setAttribute(k, new T.BufferAttribute(A[k], k === 'uv' ? 2 : 3));
    g.setIndex(new T.BufferAttribute(idx, 1));
    return g;
  }
  // Sloučí všechny sítě ve skupině podle materiálu; podskupiny s userData.dyn nechá být.
  G.bake = (root, o) => {
    o = o || {};
    root.updateWorldMatrix(true, true);
    inv.copy(root.matrixWorld).invert(); const iv = inv.clone();
    const sets = new Map(), kill = [];
    (function walk(n, top) {
      if (!top && n.userData.dyn) return;
      if (n.isMesh && !n.userData.out && !n.userData.done) { const k = n.material.uuid + (n.userData.ol ? 1 : 0) + (n.userData.sh ? 1 : 0); if (!sets.has(k)) sets.set(k, []); sets.get(k).push(n); kill.push(n); }
      n.children.forEach((c) => walk(c, false));
    })(root, true);
    for (const l of sets.values()) {
      const ed = l[0].userData.ol ? { a: [], b: [], na: [], nb: [], w: [] } : null, g = merge(l, iv, ed, o), m = new T.Mesh(g, l[0].material);
      m.userData.done = true; m.castShadow = !!(l[0].userData.sh && !l[0].material.isMeshBasicMaterial && o.cast !== false); m.receiveShadow = !l[0].material.isMeshBasicMaterial;
      root.add(m);
      if (ed && ed.w.length) { const e = new T.Mesh(ribbon(ed, g), o.ink || G.ink); e.userData.out = true; e.userData.ink = o.ink || G.ink; root.add(e); }
    }
    kill.forEach((m) => m.parent.remove(m));
    return root;
  };
  G.dyn = (g) => { g.userData.dyn = true; return G.bake(g); };
  G.setGlow = (g, m) => { if (g) g.traverse((n) => { if (n.userData.out) n.material = m || n.userData.ink || G.ink; }); };
  G.dispose = (g) => g.traverse((n) => { if (n.geometry) n.geometry.dispose(); const m = n.material; if (m && m.map) m.map.dispose(); }); // sdílené textury se při dalším použití nahrají znovu

  // ------------------------------------------------------------ TEXTURY
  const X = G.tex = {};
  G.canvas = (w, h, draw, rep) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    if (rep !== false) t.wrapS = t.wrapT = T.RepeatWrapping;
    return t;
  };
  const R = (a, b) => a + rnd() * (b - a);
  const blot = (g, w, h, n, c, s) => { g.fillStyle = c; for (let i = 0; i < n; i++) { g.beginPath(); g.ellipse(R(0, w), R(0, h), R(s * 0.3, s), R(s * 0.2, s * 0.6), R(0, 3), 0, 7); g.fill(); } };
  G.shade = (hex, k) => { const c = new T.Color(hex); if (k < 0) c.multiplyScalar(1 + k); else c.lerp(new T.Color(0xffffff), k); return '#' + c.getHexString(); };
  const planks = (base, n) => G.canvas(256, 256, (g, w, h) => {
    const s = h / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = G.shade(base, R(-0.22, 0.08)); g.fillRect(0, i * s, w, s);
      g.strokeStyle = 'rgba(40,18,6,.22)'; g.lineWidth = 1.6;
      for (let k = 0; k < 4; k++) { const y = i * s + R(4, s - 4); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + R(-4, 4), 170, y + R(-4, 4), w, y); g.stroke(); }
      g.fillStyle = 'rgba(35,16,6,.75)'; g.fillRect(0, i * s, w, 3); const jx = R(20, 230); g.fillRect(jx, i * s, 3, s);
      g.beginPath(); g.arc(jx - 6, i * s + 8, 2, 0, 7); g.arc(jx + 9, i * s + 8, 2, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,220,160,.16)'; g.fillRect(0, i * s + 3, w, 3);
    }
  });
  X.floor = planks('#a8672f', 5); X.floorD = planks('#7a5232', 5); X.deck = planks('#8a4f2a', 6); X.panel = (() => { const t = planks('#b98a4e', 6); t.rotation = Math.PI / 2; return t; })();
  X.plaster = G.canvas(256, 256, (g, w, h) => { g.fillStyle = '#efe6d3'; g.fillRect(0, 0, w, h); blot(g, w, h, 16, 'rgba(190,165,120,.16)', 40); blot(g, w, h, 10, 'rgba(255,255,255,.35)', 30); g.strokeStyle = 'rgba(120,95,60,.35)'; g.lineWidth = 1.5; for (let i = 0; i < 5; i++) { let x = R(0, w), y = R(0, h); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) g.lineTo(x += R(-18, 18), y += R(4, 18)); g.stroke(); } });
  X.blue = G.canvas(256, 128, (g, w, h) => { g.fillStyle = '#4470b0'; g.fillRect(0, 0, w, h); blot(g, w, h, 14, 'rgba(30,60,120,.3)', 34); blot(g, w, h, 9, '#e9dfca', 10); g.fillStyle = '#efe6d3'; for (let x = 0; x < w; x += 7) g.fillRect(x, 0, 8, R(2, 14)); });
  X.iron = G.canvas(128, 128, (g, w, h) => { for (let x = 0; x < w; x += 16) { const l = g.createLinearGradient(x, 0, x + 16, 0); l.addColorStop(0, '#5a636e'); l.addColorStop(0.45, '#aeb8c2'); l.addColorStop(0.55, '#aeb8c2'); l.addColorStop(1, '#4b535d'); g.fillStyle = l; g.fillRect(x, 0, 16, h); } blot(g, w, h, 7, 'rgba(150,80,35,.35)', 12); });
  const wallp = (bg, f) => G.canvas(128, 128, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); f(g, w, h); });
  X.wpLiving = wallp('#e0a24a', (g) => { for (const [x, y] of [[32, 32], [96, 96]]) { for (const [r, c] of [[29, '#c9702a'], [21, '#f0c878'], [12, '#9c4a1e']]) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, r * 1.05, 0, 0, 7); g.fill(); } } for (const [x, y] of [[96, 32], [32, 96]]) { g.fillStyle = '#c9702a'; g.beginPath(); g.moveTo(x, y - 16); g.lineTo(x + 12, y); g.lineTo(x, y + 16); g.lineTo(x - 12, y); g.fill(); } });
  X.wpBed = wallp('#8fb79c', (g, w, h) => { g.fillStyle = '#7da78c'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 16, h); const fl = (x, y) => { g.fillStyle = '#f3e6c4'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(x + Math.cos(i * 1.257) * 7, y + Math.sin(i * 1.257) * 7, 5, 0, 7); g.fill(); } g.fillStyle = '#d9792f'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }; fl(24, 30); fl(88, 94); });
  X.brick = G.canvas(256, 256, (g, w, h) => { g.fillStyle = '#4d5158'; g.fillRect(0, 0, w, h); for (let r = 0; r < 6; r++) for (let c = -1; c < 4; c++) { const x = c * 72 + (r % 2) * 36, y = r * 42.7; g.fillStyle = G.shade('#8b9098', R(-0.25, 0.08)); g.beginPath(); g.roundRect(x + 2, y + 2, 68, 38, 5); g.fill(); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 6, y + 5, 58, 4); } blot(g, w, h, 6, 'rgba(70,100,60,.22)', 34); });
  X.brickW = G.canvas(256, 256, (g, w, h) => { g.fillStyle = '#7b4a35'; g.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) { const x = c * 58 + (r % 2) * 29, y = r * 32; g.fillStyle = G.shade('#c07a52', R(-0.28, 0.06)); g.beginPath(); g.roundRect(x + 2, y + 2, 54, 28, 4); g.fill(); } });
  X.conc = G.canvas(128, 128, (g, w, h) => { g.fillStyle = '#8a8d90'; g.fillRect(0, 0, w, h); blot(g, w, h, 16, 'rgba(60,62,66,.25)', 18); blot(g, w, h, 10, 'rgba(255,255,255,.15)', 10); });
  X.grass = G.canvas(256, 256, (g, w, h) => { g.fillStyle = '#7fae3a'; g.fillRect(0, 0, w, h); blot(g, w, h, 22, 'rgba(70,120,30,.4)', 40); blot(g, w, h, 14, 'rgba(190,210,80,.35)', 26); g.lineWidth = 2.4; for (let i = 0; i < 260; i++) { const x = R(0, w), y = R(0, h); g.strokeStyle = ['#5c8f28', '#9cc94c', '#4b7a22'][i % 3]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + R(-4, 4), y - R(6, 13)); g.stroke(); } });
  X.dirt = G.canvas(256, 256, (g, w, h) => { g.fillStyle = '#7a4d2b'; g.fillRect(0, 0, w, h); blot(g, w, h, 30, 'rgba(50,28,12,.35)', 30); blot(g, w, h, 16, 'rgba(170,115,65,.4)', 18); for (let i = 0; i < 16; i++) { const x = R(8, w - 8), y = R(8, h - 8), r = R(4, 13); g.fillStyle = '#3a2413'; g.beginPath(); g.ellipse(x + 1, y + 2, r + 2, r * 0.75 + 2, 0, 0, 7); g.fill(); g.fillStyle = '#b39878'; g.beginPath(); g.ellipse(x, y, r, r * 0.7, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.25, r * 0.4, r * 0.2, 0, 0, 7); g.fill(); } });
  X.path = G.canvas(128, 128, (g, w, h) => { g.fillStyle = '#9b6b3e'; g.fillRect(0, 0, w, h); blot(g, w, h, 20, 'rgba(110,70,35,.5)', 16); blot(g, w, h, 12, '#c9a679', 4); });
  X.lattice = G.canvas(256, 256, (g, w, h) => {
    const l = g.createLinearGradient(0, 0, w, h); l.addColorStop(0, '#5f8fa6'); l.addColorStop(0.5, '#2f5266'); l.addColorStop(1, '#223a4c'); g.fillStyle = l; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.moveTo(40, 0); g.lineTo(110, 0); g.lineTo(20, 256); g.lineTo(-50, 256); g.fill();
    g.strokeStyle = '#1b1510'; g.lineWidth = 5; for (let i = -4; i < 9; i++) { g.beginPath(); g.moveTo(i * 51, 0); g.lineTo(i * 51 + 170, h); g.moveTo(i * 51, 0); g.lineTo(i * 51 - 170, h); g.stroke(); }
    g.strokeStyle = '#d8c69c'; g.lineWidth = 20; g.strokeRect(6, 6, w - 12, h - 12); g.strokeStyle = '#6e5836'; g.lineWidth = 3; g.strokeRect(17, 17, w - 34, h - 34);
  }, false);
  const solar = (a, b, ln) => G.canvas(128, 192, (g, w, h) => { const l = g.createLinearGradient(0, 0, w, h); l.addColorStop(0, a); l.addColorStop(1, b); g.fillStyle = l; g.fillRect(0, 0, w, h); g.strokeStyle = ln; g.lineWidth = 2; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(i * w / 6, 0); g.lineTo(i * w / 6, h); g.stroke(); } for (let i = 1; i < 9; i++) { g.beginPath(); g.moveTo(0, i * h / 9); g.lineTo(w, i * h / 9); g.stroke(); } g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(20, 0); g.lineTo(62, 0); g.lineTo(0, 100); g.lineTo(0, 40); g.fill(); g.strokeStyle = '#e4dcc6'; g.lineWidth = 9; g.strokeRect(2, 2, w - 4, h - 4); }, false);
  X.solar = solar('#3b56a4', '#1c2a5c', 'rgba(190,205,240,.75)'); X.solarB = solar('#15120f', '#0b0908', 'rgba(60,50,40,.5)');
  X.carton = G.canvas(128, 128, (g, w, h) => { g.fillStyle = '#c79a5e'; g.fillRect(0, 0, w, h); blot(g, w, h, 8, 'rgba(120,80,35,.2)', 30); g.fillStyle = 'rgba(240,220,170,.7)'; g.fillRect(0, 56, w, 14); g.fillStyle = '#6b431c'; g.font = 'bold 20px Arial'; g.fillText('SERVER', 18, 38); g.font = 'bold 12px Arial'; g.fillText('↑ NEOTVÍRAT ↑', 14, 96); g.fillText('(uvnitř nikdo není)', 8, 114); });
  X.rug = G.canvas(256, 128, (g, w, h) => { g.fillStyle = '#8c2f2a'; g.fillRect(0, 0, w, h); for (const [i, c] of [[8, '#e6c37a'], [16, '#3a4a72'], [26, '#e6c37a'], [32, '#a8433a']]) { g.fillStyle = c; g.fillRect(i, i, w - 2 * i, h - 2 * i); } g.fillStyle = '#e6c37a'; for (let i = 0; i < 5; i++) { const x = 56 + i * 36; g.beginPath(); g.moveTo(x, 44); g.lineTo(x + 14, 64); g.lineTo(x, 84); g.lineTo(x - 14, 64); g.fill(); } }, false);
  X.pattern = G.canvas(128, 128, (g, w, h) => { g.fillStyle = '#6d7f3a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8fa04e'; g.lineWidth = 7; for (let i = -1; i < 6; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 128, 128); g.stroke(); } g.strokeStyle = '#55642c'; g.lineWidth = 3; for (let i = -1; i < 10; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 - 128, 128); g.stroke(); } });
  X.blanket = G.canvas(128, 128, (g) => { g.fillStyle = '#4d5a7c'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 2; i++) { g.fillStyle = 'rgba(34,42,66,.55)'; g.fillRect(i * 64 + 8, 0, 22, 128); g.fillRect(0, i * 64 + 8, 128, 22); g.fillStyle = 'rgba(214,222,240,.6)'; g.fillRect(i * 64 + 46, 0, 4, 128); g.fillRect(0, i * 64 + 46, 128, 4); } });

  // papíry s teoriemi
  const paper = (g, x, y, w, h, r, d, bg) => { g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-w / 2 + 4, -h / 2 + 4, w, h); g.fillStyle = bg || '#fbf5df'; g.fillRect(-w / 2, -h / 2, w, h); g.strokeStyle = '#222'; g.fillStyle = '#222'; g.lineWidth = 2.5; d(g, w, h); g.fillStyle = '#d33'; g.beginPath(); g.arc(0, -h / 2 + 5, 4, 0, 7); g.fill(); g.restore(); };
  G.potato = (g, x, y, r) => { g.save(); g.translate(x, y); g.fillStyle = '#b98343'; g.strokeStyle = '#4a2c10'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, r, r * 0.72, 0.4, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#4a2c10'; for (const [a, b] of [[-0.45, -0.2], [0.4, 0.25], [0.1, -0.4]]) { g.beginPath(); g.arc(a * r, b * r, r * 0.07, 0, 7); g.fill(); } g.beginPath(); g.arc(-r * 0.2, 0, r * 0.08, 0, 7); g.arc(r * 0.2, 0, r * 0.08, 0, 7); g.fill(); g.beginPath(); g.arc(0, r * 0.12, r * 0.22, 0.2, 2.9); g.stroke(); g.restore(); };
  const tri = (g, s) => { g.beginPath(); g.moveTo(0, -s); g.lineTo(s, s * 0.7); g.lineTo(-s, s * 0.7); g.closePath(); g.stroke(); };
  G.wallArt = (mode) => G.canvas(384, 320, (g, w, h) => {
    g.fillStyle = '#a5763f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#5b3a18'; g.lineWidth = 14; g.strokeRect(0, 0, w, h);
    if (mode === 'google') {
      g.fillStyle = '#fff'; g.fillRect(60, 30, 264, 260); g.font = 'bold 58px Arial'; let x = 84; 'Google'.split('').forEach((c, i) => { g.fillStyle = ['#4285f4', '#ea4335', '#fbbc05', '#4285f4', '#34a853', '#ea4335'][i]; g.fillText(c, x, 100); x += g.measureText(c).width; });
      g.fillStyle = '#e8365d'; g.beginPath(); g.moveTo(192, 226); g.bezierCurveTo(100, 160, 150, 108, 192, 148); g.bezierCurveTo(234, 108, 284, 160, 192, 226); g.fill(); g.fillStyle = '#333'; g.font = '26px "Luckiest Guy"'; g.fillText('tě má rád, Mazgale!', 68, 266); return;
    }
    const items = [[70, 70, 92, 90, -0.1], [190, 60, 100, 74, 0.06], [310, 76, 92, 96, 0.09], [76, 190, 96, 80, 0.08], [196, 176, 104, 104, -0.04], [314, 200, 96, 90, -0.09], [130, 272, 110, 56, 0.03], [258, 276, 96, 52, -0.05]];
    items.forEach(([x, y, a, b, r], i) => paper(g, x, y, a, b, r, (g) => {
      if (mode === 'potato') { G.potato(g, 0, 4, 28 + (i % 3) * 5); return; }
      if (i === 0) tri(g, 28); else if (i === 1) { g.font = 'bold 22px Arial'; g.fillText('GOOGLE?', -46, 8); } else if (i === 2) { g.beginPath(); g.ellipse(0, 4, 34, 18, 0, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 4, 9, 0, 7); g.fill(); }
      else if (i === 3) { g.font = '15px "Luckiest Guy"'; g.fillText('AI + AI = 3', -42, 0); g.fillText('(!!!)', -14, 22); } else if (i === 4) { tri(g, 22); g.beginPath(); g.arc(0, -30, 10, 3.6, 5.9); g.arc(0, -30, 18, 3.6, 5.9); g.stroke(); g.font = 'bold 13px Arial'; g.fillText('WI-FI', -18, 40); }
      else if (i === 5) { g.strokeRect(-14, -24, 28, 50); g.beginPath(); g.moveTo(-6, 18); g.lineTo(6, 18); g.stroke(); g.font = 'bold 20px Arial'; g.fillText('?', -6, 4); } else { for (let k = 0; k < 4; k++) g.fillRect(-40, -14 + k * 11, 40 + (k * 17) % 40, 3); }
    }, i % 3 === 1 ? '#ffe98a' : i % 4 === 2 ? '#d8ecff' : undefined));
    g.strokeStyle = '#d3202a'; g.lineWidth = 3; g.beginPath(); [[70, 30], [190, 28], [310, 32], [196, 128], [70, 30], [76, 154], [196, 128], [314, 158], [310, 32]].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
  }, false);
  G.boardArt = (mode) => G.canvas(384, 256, (g, w, h) => {
    g.fillStyle = '#2e5a45'; g.fillRect(0, 0, w, h); blot(g, w, h, 8, 'rgba(255,255,255,.07)', 60); g.strokeStyle = '#7a4b22'; g.lineWidth = 16; g.strokeRect(0, 0, w, h);
    g.fillStyle = '#f4f4ea'; g.strokeStyle = '#f4f4ea'; g.lineWidth = 3; g.font = '30px "Luckiest Guy"';
    if (mode === 'dice') { g.font = '34px "Luckiest Guy"'; ['2 + 2 = 🍌', '7 × 8 = 6 a 4', 'π = asi hodně', '100 HDD = −3'].forEach((t, i) => g.fillText(t, 34, 60 + i * 50)); return; }
    g.fillText('E = mc² · HDD', 26, 50); g.fillText('100 HDD → 🧠', 26, 94); g.font = '22px "Luckiest Guy"'; g.fillText('∑ Android = Firewall', 26, 132); g.fillText('Google ≠ náhoda', 26, 226);
    g.save(); g.translate(312, 160); g.beginPath(); g.moveTo(0, -50); g.lineTo(52, 40); g.lineTo(-52, 40); g.closePath(); g.stroke(); g.beginPath(); g.arc(0, 8, 13, 0, 7); g.stroke(); g.restore();
    g.beginPath(); g.moveTo(30, 170); for (let i = 0; i < 40; i++) g.lineTo(30 + i * 5, 172 + Math.sin(i * 0.7) * 16); g.stroke();
  }, false);

  // ------------------------------------------------------------ OBRAZOVKY
  // výrazy ze sprite sheetu jako obrázky do pláten
  const FI = {}; K.face = (n) => { if (!FI[n]) { FI[n] = new Image(); FI[n].src = K.FACE[n]; } return FI[n]; }; for (const n in K.FACE) K.face(n);
  G.Screen = class {
    constructor(mode, w, h) { this.mode = this.base = mode; this.w = w || 160; this.h = h || 112; this.t = 0; this.acc = 1; this.tex = G.canvas(this.w, this.h, () => {}, false); this.g = this.tex.image.getContext('2d'); this.mat = new T.MeshBasicMaterial({ map: this.tex }); }
    set(m) { this.mode = m; this.t = 0; this.acc = 1; }
    tick(dt) { this.t += dt; this.acc += dt; if (this.acc < 0.14) return; this.acc = 0; this.draw(); this.tex.needsUpdate = true; }
    draw() {
      const g = this.g, w = this.w, h = this.h, t = this.t, bg = (c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); }, txt = (s, x, y, z, c, f) => { g.fillStyle = c; g.font = 'bold ' + z + 'px ' + (f || 'Arial'); g.fillText(s, x, y); };
      switch (this.mode) {
        case 'code': bg('#06210f'); for (let i = 0; i < 11; i++) { g.fillStyle = i % 4 ? '#35e06a' : '#c8ff70'; g.fillRect(8 + ((i * 7) % 3) * 8, h - ((t * 14 + i * 10) % (h + 10)), 30 + ((i * 37) % 90), 5); } break;
        case 'google': bg('#f7f9fc'); { let x = 34; g.font = 'bold 26px Arial'; 'Google'.split('').forEach((c, i) => { g.fillStyle = ['#4285f4', '#ea4335', '#fbbc05', '#4285f4', '#34a853', '#ea4335'][i]; g.fillText(c, x, 34); x += g.measureText(c).width; }); g.strokeStyle = '#99a'; g.lineWidth = 2; g.strokeRect(14, 46, w - 28, 18); const q = 'sleduje mě Google?'; txt(q.slice(0, Math.floor((t * 5) % (q.length + 8))), 20, 59, 11, '#333'); for (let i = 0; i < 3; i++) { g.fillStyle = '#3a62c8'; g.fillRect(14, 74 + i * 13, 70 + i * 14, 4); g.fillStyle = '#aab'; g.fillRect(14, 80 + i * 13, 110, 3); } } break;
        case 'cats': bg('#ffe1ec'); for (let i = 0; i < 6; i++) { g.font = '32px Arial'; g.fillText(['😺', '🐈', '😻', '🙀', '😸', '🐱'][(i + Math.floor(t * 2)) % 6], 8 + (i % 3) * 50, 44 + Math.floor(i / 3) * 48); } break;
        case 'bsod': bg('#0a2fc4'); txt('Okna 98', 50, 24, 15, '#fff', 'Courier New'); txt('Došlo k chybě při', 10, 48, 12, '#fff', 'Courier New'); txt('hlášení chyby.', 10, 62, 12, '#fff', 'Courier New'); if (Math.floor(t * 2) % 2) txt('Stiskněte OK OK OK_', 10, 90, 12, '#ffe14a', 'Courier New'); break;
        case 'update': bg('#10509c'); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(w / 2, 42, 17, t * 5, t * 5 + 4.4); g.stroke(); txt('Zbývá ' + (99 - (Math.floor(t * 1.4) % 2)) + ' %', 42, 84, 17, '#fff'); txt('Nevypínejte server. Nikdy.', 14, 102, 10, '#cfe2ff'); break;
        case 'lang': bg('#b3121b'); txt('你好马兹加尔', 14, 46, 23, '#ffe14a'); txt('键盘 · 开始 · 关闭', 18, 76, 14, '#fff'); txt('是   是   是', 40, 98, 14, '#ffe14a'); break;
        case 'model': bg('#1b1b26'); txt('AI MODEL: STRÝC 0.1', 10, 22, 12, '#8df'); txt('› Jak funguje fúze?', 10, 48, 12, '#aaa'); txt('Nevím.', 24, 70, 18, '#fff'); if (Math.floor(t * 2) % 2) txt('Zeptejte se strýce.', 10, 94, 13, '#ffd24a'); break;
        case 'chat': bg('#1b1b26'); for (let i = 0; i < 5; i++) { const y = ((i * 24 - t * 9) % 120 + 120) % 120; g.fillStyle = i % 2 ? '#2f6fd6' : '#3a3a4c'; g.beginPath(); g.roundRect(i % 2 ? 60 : 10, y - 6, 88, 17, 6); g.fill(); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(i % 2 ? 68 : 18, y, 60, 4); } break;
        case 'video': { const L = g.createLinearGradient(0, 0, 0, h); L.addColorStop(0, '#3a2656'); L.addColorStop(1, '#6b4a94'); g.fillStyle = L; g.fillRect(0, 0, w, h); const f = K.face(['argue', 'shout', 'think', 'argue', 'smug'][Math.floor(t / 1.6) % 5]), b = Math.sin(t * 6) * 2; if (f.width) g.drawImage(f, 80 - f.width * 0.42, 14 + b, f.width * 0.84, f.height * 0.84); txt('ŽIVĚ', 8, 16, 12, '#ff4a4a'); txt('👁 3', 126, 16, 12, '#fff'); break; }
        case 'servers': bg('#0c1420'); for (let i = 0; i < 9; i++) { g.fillStyle = '#48c7ff'; const v = 20 + 28 * (1 + Math.sin(t * 2 + i * 1.3)); g.fillRect(10 + i * 16, 100 - v, 11, v); } txt('TEPLOTA: ANO', 10, 18, 12, '#7dff9a'); break;
        case 'phone': bg('#0d2b1a'); g.fillStyle = Math.floor(t * 2) % 2 ? '#48ff7c' : '#1f8a45'; g.beginPath(); g.arc(w / 2, h * 0.42, w * 0.24, 0, 7); g.fill(); g.fillStyle = '#d6ffe2'; for (let i = 0; i < 4; i++) g.fillRect(w * 0.2 + i * w * 0.16, h * 0.86 - ((i * 7 + Math.floor(t * 4) * 5) % 4) * h * 0.05, w * 0.1, h * 0.05 + ((i * 7 + Math.floor(t * 4) * 5) % 4) * h * 0.05); break;
        case 'phone2': bg('#122a55'); g.fillStyle = '#fff'; g.fillRect(w * 0.2, h * 0.2, w * 0.6, h * 0.08); g.fillRect(w * 0.2, h * 0.36, w * (0.2 + 0.4 * ((t * 0.5) % 1)), h * 0.08); g.fillStyle = '#ffd24a'; g.fillRect(w * 0.3, h * 0.6, w * 0.4, h * 0.2); break;
        case 'ring': bg(Math.floor(t * 6) % 2 ? '#ff3b30' : '#ffd21f'); g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.3, 0, 7); g.fill(); break;
        case 'alarm': bg(Math.floor(t * 5) % 2 ? '#ff2020' : '#4a0505'); break;
        default: bg('#0b0d10');
      }
    }
  };
})(window.K);
