/* Efekty: částice, komiksová slova, létající trosky, navlečené věci a scénář každé lotroviny */
(function (K) {
  'use strict';
  const T = window.THREE, G = K.G, PI = Math.PI, R = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
  const INK = '#1d120c', RES = 144, SPR = 21, FIT = 0.84; // RES = rozlišení obrázku, SPR = dosah vzdálenostního pole v bodech, FIT = okraj na obrys
  const calm = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const smooth = (k) => { k = G.clamp(k, 0, 1); return k * k * (3 - 2 * k); }, out3 = (k) => 1 - Math.pow(1 - G.clamp(k, 0, 1), 3), back = (k) => { k = G.clamp(k, 0, 1) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; };

  // ------------------------------------------------------------ OBRÁZKY ČÁSTIC
  // Kreslí se jen barevná plocha (plátno 128 × 128). Obrys dopočítá shader ze vzdálenosti k okraji,
  // takže má všude stejnou tloušťku jako inkoust 3D modelů a nikdy se neroztrhne ani neořízne.
  const blob = (g, a) => { g.beginPath(); for (const [x, y, r] of a) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } g.fill(); };
  const over = (g, f) => { g.globalCompositeOperation = 'source-atop'; f(); g.globalCompositeOperation = 'source-over'; };
  const draw = {
    puff: (g) => { const c = [[42, 76, 25], [84, 78, 26], [64, 48, 31], [34, 53, 19], [95, 53, 20], [63, 84, 24]]; g.fillStyle = '#ddd0c2'; blob(g, c); over(g, () => { g.fillStyle = '#fff'; blob(g, c.map(([x, y, r]) => [x - 2, y - 8, r - 1])); }); },
    star: (g) => { g.fillStyle = '#ffd21f'; g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = '#ffd21f'; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 24 : 50, a = i * PI / 5 - PI / 2; g.lineTo(64 + Math.cos(a) * r, 68 + Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); over(g, () => { g.fillStyle = '#fff3a8'; g.beginPath(); g.ellipse(52, 52, 9, 17, 0.5, 0, 7); g.fill(); }); },
    drop: (g) => { g.fillStyle = '#7fd0ff'; g.beginPath(); g.moveTo(64, 8); g.bezierCurveTo(74, 40, 102, 58, 102, 84); g.bezierCurveTo(102, 132, 26, 132, 26, 84); g.bezierCurveTo(26, 58, 54, 40, 64, 8); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(47, 82, 8, 14, 0.35, 0, 7); g.fill(); },
    spark: (g) => { g.fillStyle = '#ffe03a'; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#ffe03a'; g.beginPath(); g.moveTo(80, 8); g.lineTo(30, 70); g.lineTo(58, 72); g.lineTo(44, 120); g.lineTo(100, 52); g.lineTo(70, 50); g.closePath(); g.fill(); g.stroke(); over(g, () => { g.fillStyle = '#fffbd0'; g.beginPath(); g.moveTo(74, 22); g.lineTo(44, 62); g.lineTo(66, 58); g.fill(); }); },
    heart: (g) => { g.fillStyle = '#ff4f7a'; g.beginPath(); g.moveTo(64, 116); g.bezierCurveTo(-14, 62, 26, 2, 64, 36); g.bezierCurveTo(102, 2, 142, 62, 64, 116); g.fill(); over(g, () => { g.fillStyle = '#ffb3c6'; g.beginPath(); g.ellipse(39, 44, 8, 13, 0.6, 0, 7); g.fill(); }); },
    bubble: (g) => { g.fillStyle = '#bfe9ff'; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(44, 42, 13, 7, -0.75, 0, 7); g.fill(); g.beginPath(); g.arc(86, 88, 5, 0, 7); g.fill(); },
    flame: (g) => { for (const [c, s] of [['#ff4a12', 1], ['#ffb01f', 0.66], ['#fff27a', 0.34]]) { g.fillStyle = c; g.beginPath(); g.moveTo(64 + 8 * s, 120 - 114 * s); g.bezierCurveTo(64 + 14 * s, 120 - 84 * s, 64 + 50 * s, 120 - 62 * s, 64 + 46 * s, 120 - 32 * s); g.bezierCurveTo(64 + 40 * s, 122, 64 - 40 * s, 122, 64 - 46 * s, 120 - 32 * s); g.bezierCurveTo(64 - 48 * s, 120 - 56 * s, 64 - 26 * s, 120 - 62 * s, 64 - 24 * s, 120 - 86 * s); g.bezierCurveTo(64 - 8 * s, 120 - 78 * s, 64 + 2 * s, 120 - 90 * s, 64 + 8 * s, 120 - 114 * s); g.fill(); } }
  };
  const INKS = { bubble: '#2d6a94', flame: '#6b1506', spark: '#7a3206' }, ALPHA = { bubble: 0.4 }, MODE = { ring: 1, ray: 2 };
  const glyph = (g, n) => {
    const txt = [...n].length === 1 && !/\p{Extended_Pictographic}/u.test(n), f = (z) => (txt ? '900 ' + z + 'px "Luckiest Guy", "Microsoft YaHei", Arial' : z + 'px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", Arial'); let z = txt ? 118 : 96;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = /[♪♫]/.test(n) ? '#fff6df' : '#ffd21f'; g.font = f(z); let m = g.measureText(n), w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent; const k = Math.min(1.15, 116 / w, 116 / h); z *= k; g.font = f(z); m = g.measureText(n);
    g.fillText(n, 64 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, 64 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  };
  // přesná vzdálenost k okraji (Felzenszwalb) i s vyhlazenými hranami
  const FF = new Float64Array(RES), ZZ = new Float64Array(RES + 1), VV = new Uint16Array(RES);
  const line = (a, o, st) => { VV[0] = 0; ZZ[0] = -1e20; ZZ[1] = 1e20; FF[0] = a[o]; for (let q = 1, k = 0, s = 0; q < RES; q++) { FF[q] = a[o + q * st]; do { const r = VV[k]; s = (FF[q] - FF[r] + q * q - r * r) / (q - r) / 2; } while (s <= ZZ[k] && --k > -1); k++; VV[k] = q; ZZ[k] = s; ZZ[k + 1] = 1e20; } for (let q = 0, k = 0; q < RES; q++) { while (ZZ[k + 1] < q) k++; const r = VV[k]; a[o + q * st] = FF[r] + (q - r) * (q - r); } };
  const dist = (a) => { for (let i = 0; i < RES; i++) line(a, i, RES); for (let i = 0; i < RES; i++) line(a, i * RES, 1); };
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const field = (paint) => {
    const c = cv(RES, RES), g = c.getContext('2d', { willReadFrequently: true }), k = RES / 128 * FIT, o = RES * (1 - FIT) / 2; g.setTransform(k, 0, 0, k, o, o); paint(g); g.setTransform(1, 0, 0, 1, 0, 0); const N = RES * RES, src = g.getImageData(0, 0, RES, RES).data, ou = new Float64Array(N), inn = new Float64Array(N);
    for (let i = 0; i < N; i++) { const a = src[i * 4 + 3] / 255; ou[i] = a >= 1 ? 0 : a <= 0 ? 1e20 : Math.max(0, 0.5 - a) ** 2; inn[i] = a >= 1 ? 1e20 : a <= 0 ? 0 : Math.max(0, a - 0.5) ** 2; } dist(ou); dist(inn);
    const t = cv(RES, RES), q = t.getContext('2d'); g.globalCompositeOperation = 'destination-over'; for (const r of [1, 2, 4, 8, 16]) { q.clearRect(0, 0, RES, RES); q.drawImage(c, 0, 0); for (let i = 0; i < 8; i++) g.drawImage(t, Math.round(Math.cos(i * PI / 4) * r), Math.round(Math.sin(i * PI / 4) * r)); } // barva se roztáhne za okraj, aby hrana neměla lem
    const im = g.getImageData(0, 0, RES, RES), d = im.data; for (let i = 0; i < N; i++) d[i * 4 + 3] = Math.max(0, Math.min(255, Math.round(255 * (0.5 - (Math.sqrt(ou[i]) - Math.sqrt(inn[i])) / (2 * SPR)))));
    const x = new T.DataTexture(new Uint8Array(d.buffer), RES, RES, T.RGBAFormat); x.colorSpace = T.SRGBColorSpace; x.flipY = true; x.magFilter = T.LinearFilter; x.minFilter = T.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = 4; x.needsUpdate = true; return x;
  };
  const texC = new Map(), blank = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true;
  const tex = (n) => { if (MODE[n]) return blank; let t = texC.get(n); if (!t) texC.set(n, t = field((g) => (draw[n] ? draw[n](g) : glyph(g, n)))); return t; };
  K.emojiTex = tex;
  // obrázky se připraví po jednom v klidu nabídky, aby první efekt nezadrhl hru
  const later = [...Object.keys(draw), ...'?!♪♫73+9=', '✨', '💤', '📱', '🔔', '🐈', '😺', '😻', '🐾', '🖱️', '🕐', '🕓', '🕗', '📅', '💡', '🍌', '∞', '🎲', '🪫', '🌀', '📢', '🚨', '💬', '🌵', '👍', '❤️', '😹', '🐱', '🎺', '🪗', '🍺', '🔺', ...'马兹加尔键盘是开关网猫'];
  const warm = () => { const n = later.shift(); if (!n) return; tex(n); setTimeout(warm, 60); }; setTimeout(warm, 900);

  // komiksová slova: hotové obrázky se pamatují (posledních deset)
  const wordC = new Map();
  const wordTex = (t, c) => {
    const key = t + c; let m = wordC.get(key); if (m) { wordC.delete(key); wordC.set(key, m); return m; }
    const f = (z) => '900 ' + z + 'px "Luckiest Guy", "Arial Black", Arial';
    m = G.canvas(768, 384, (g) => {
      g.translate(384, 192); g.rotate(-0.07); g.lineJoin = 'round'; const n = 20, star = (k) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / n * PI, r = i % 2 ? 0.76 : 0.95 + 0.05 * Math.sin(i * 5); g.lineTo(Math.cos(a) * 352 * r * k, Math.sin(a) * 164 * r * k); } g.closePath(); };
      star(1); g.strokeStyle = INK; g.lineWidth = 17; g.stroke(); g.fillStyle = c; g.fill(); g.save(); star(1); g.clip(); g.fillStyle = 'rgba(29,18,12,.14)'; g.beginPath(); g.rect(-400, -200, 800, 400); g.ellipse(-8, -26, 330, 150, 0, 0, 7, true); g.fill(); g.restore();
      let z = 138; g.font = f(z); while (g.measureText(t).width > 470) { z -= 4; g.font = f(z); } g.textAlign = 'center'; g.textBaseline = 'middle'; const L = [...t], w = L.map((l) => g.measureText(l).width), W = w.reduce((a, b) => a + b, 0) + (L.length - 1) * 5;
      for (const pass of [0, 1]) { let x = -W / 2; L.forEach((l, i) => { g.save(); g.translate(x + w[i] / 2, 6 + (i % 2 ? 4 : -4)); g.rotate((i % 2 ? 1 : -1) * 0.035); if (pass) { g.fillStyle = '#fff'; g.fillText(l, 0, 0); } else { g.strokeStyle = INK; g.lineWidth = 25; g.strokeText(l, 0, 0); g.translate(0, 7); g.strokeText(l, 0, 0); } g.restore(); x += w[i] + 5; }); }
    }, false); m.anisotropy = 8;
    wordC.set(key, m); if (wordC.size > 10) { const o = wordC.keys().next().value; wordC.get(o).dispose(); wordC.delete(o); } return m;
  };

  // ------------------------------------------------------------ KRESLENÍ ČÁSTIC
  const quad = new T.PlaneGeometry(1, 1), outU = G.outU || { value: 0.0016 };
  const VS = 'uniform vec2 sz; uniform float rot; uniform float k; uniform vec2 off; varying vec2 u; varying float w; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(0.,0.,0.,1.); float c = cos(rot), s = sin(rot); vec2 q = position.xy * sz; vec4 z = p; z.z += min(sz.y, 1.2) * .35; p.xy += vec2(c * q.x - s * q.y, s * q.x + c * q.y); w = k * 1.45 * max(-p.z, .1) / sz.y; gl_Position = projectionMatrix * p; vec4 d = projectionMatrix * z; gl_Position.z = d.z / d.w * gl_Position.w; gl_Position.xy += off * gl_Position.w; }';
  // md: 0 = obrázek s dopočítaným obrysem, 1 = kruh, 2 = záře, 3 = hotový obrázek
  const FS = 'uniform sampler2D map; uniform vec3 tint; uniform vec3 ink; uniform float op; uniform float md; uniform float fa; uniform float bd; varying vec2 u; varying float w; void main(){ vec3 c; float a;'
    + ' if (md > 2.5) { vec4 t = texture2D(map, u); c = t.rgb; a = t.a; }'
    + ' else if (md > 1.5) { vec2 p = u - .5; float r = length(p) * 2., n = atan(p.y, p.x); c = tint; a = pow(max(0., 1. - r), 1.6) * (.62 + .38 * smoothstep(-.25, .25, sin(n * 9. + bd))); }'
    + ' else { float d, f = 1.; if (md > .5) { d = abs(length(u - .5) - .42) - bd; c = tint; } else { vec4 t = texture2D(map, u); d = (.5 - t.a) * ' + (2 * SPR / RES).toFixed(5) + '; c = t.rgb * tint; f = mix(fa, 1., smoothstep(.93, .99, min(t.r, min(t.g, t.b)))); }'
    + ' float x = length(vec2(dFdx(u.y), dFdy(u.y))) * .75, l = min(w, .078), i = 1. - smoothstep(-x, x, d); a = (1. - smoothstep(-x, x, d - l)) * mix(1., f, i); c = mix(ink, c, i); }'
    + ' gl_FragColor = vec4(c, a * op); if (gl_FragColor.a < .004) discard; \n#include <colorspace_fragment>\n }';
  const white = new T.Color(0xffffff), inkC = new Map(), inkOf = (n) => { const h = INKS[n] || INK; if (!inkC.has(h)) inkC.set(h, new T.Color(h)); return inkC.get(h); };
  const sprite = () => { const m = new T.Mesh(quad, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: blank }, tint: { value: new T.Color() }, ink: { value: new T.Color() }, op: { value: 1 }, md: { value: 0 }, fa: { value: 1 }, bd: { value: 0 }, sz: { value: new T.Vector2(1, 1) }, rot: { value: 0 }, off: { value: new T.Vector2() }, k: outU }, vertexShader: VS, fragmentShader: FS })); m.frustumCulled = false; return m; };
  const V = () => new T.Vector3(), P1 = V(), P2 = V(), P3 = V(), Q1 = new T.Quaternion(), Q2 = new T.Quaternion(), M1 = new T.Matrix4(), UP = new T.Vector3(0, 1, 0);

  // Slovo se v každé kameře samo posune tak, aby ho neřízl okraj obrazu, výřez skryté kamery ani seznam lotrovin
  function keepIn(ren, scene, cam) {
    const m = this.material, q = this.userData.q, o = m.uniforms.off.value; o.set(0, 0); m.uniformsNeedUpdate = true; if (!q) return; P1.setFromMatrixPosition(this.matrixWorld).applyMatrix4(cam.matrixWorldInverse); const d = -P1.z; if (d < 0.5) return; P1.applyMatrix4(cam.projectionMatrix); if (Math.abs(P1.x) > 1.05 || Math.abs(P1.y) > 1.2) return;
    const e = cam.projectionMatrix.elements, w = q.sz * q.asp * 0.48 * e[0] / d, h = q.sz * 0.46 * e[5] / d, s = q.fx.safe, big = s && s.cam === cam; let x = P1.x, y = P1.y;
    if (big) for (const r of s.rs) { const l = r[0] / s.W * 2 - 1 - 0.02, t = 1 - r[1] / s.H * 2 + 0.02, R0 = (r[0] + r[2]) / s.W * 2 - 1 + 0.02, b = 1 - (r[1] + r[3]) / s.H * 2 - 0.02; if (x + w > l && x - w < R0 && y + h > b && y - h < t) { const dn = y - (b - h), sd = x < (l + R0) / 2 ? l - w - x : R0 + w - x; if (!q.ax) q.ax = dn * s.H < Math.abs(sd) * s.W ? 1 : 2; if (q.ax === 1) y -= dn; else x += sd; } }
    const mx = Math.max(0, 0.975 - w), my = Math.max(0, 0.965 - h); x = G.clamp(x, -mx, mx); y = G.clamp(y, -my, my); o.set(x - P1.x, y - P1.y);
  }

  K.FX = class {
    constructor(scene) { this.s = scene; this.p = []; this.free = []; this.d = []; this.timers = []; this.tw = []; this.shake = 0; this.n = 0; }
    emit(n, x, y, z, o) {
      o = o || {}; let s = this.free.pop(); if (!s) { s = sprite(); this.s.add(s); } const u = s.material.uniforms, md = o.map ? 3 : MODE[n] || 0;
      u.map.value = o.map || tex(n); u.md.value = md; u.tint.value.set(o.c || (n === 'ring' ? 0xffd21f : n === 'ray' ? 0xffe98a : 0xffffff)); u.ink.value.copy(inkOf(n)); u.fa.value = ALPHA[n] || 1; u.bd.value = 0; u.off.value.set(0, 0); u.op.value = 0; s.material.depthTest = !o.top; s.onBeforeRender = o.word ? keepIn : T.Object3D.prototype.onBeforeRender;
      this.n = (this.n + 1) % 1e5; s.renderOrder = (o.top ? 20 : 5) + this.n * 1e-6; s.visible = true; s.position.set(x, y, z); // pevné pořadí: obláčky se při pohybu nepřeblikávají
      const sz = (o.s || 0.3) / (md ? 1 : FIT), q = { s, n, md, v: o.v ? [o.v[0], o.v[1], o.v[2] || 0] : [0, 0, 0], g: o.g || 0, dr: o.drag || 0, life: o.life || 1, t: 0, sz, grow: o.grow || 0, spin: o.spin || 0, orb: o.orb, asp: o.asp || 1, pop: o.pop, fl: o.floor, rot: o.rot || 0, al: o.along, to: o.follow, word: o.word, sq: 0, fx: this }; if (q.to) { q.w = q.to().clone(); q.o3 = [x - q.w.x, y - q.w.y, z - q.w.z]; } s.userData.q = q; this.p.push(q); this.pose(q); return q;
    }
    burst(n, x, y, z, c, o) { o = o || {}; const sp = o.sp || 2.2, dr = o.drag === undefined ? (o.g ? 0 : 2.2) : o.drag, a0 = R(0, 2 * PI); for (let i = 0; i < c; i++) { const a = a0 + (i + R(-0.35, 0.35)) / c * 2 * PI, v = R(0.4, 1) * sp * (dr ? 1.9 : 1), k = R(0.7, 1.3); this.emit(n, x + R(-0.1, 0.1), y + R(-0.1, 0.1), z + i / c * 0.3, Object.assign({}, o, { v: [Math.cos(a) * v, Math.sin(a) * v + (o.up || 0), R(0, 0.6)], drag: dr, s: (o.s || 0.3) * k, life: (o.life || 1) * R(0.75, 1.2), rot: o.rot === undefined ? R(-0.5, 0.5) : o.rot, spin: o.spin ? R(-o.spin, o.spin) : 0 })); } }
    word(t, x, y, z, c, s) { for (const q of this.p) if (q.word && Math.abs(q.s.position.x - x) < 1.4 && Math.abs(q.s.position.y - y) < 0.8) q.life = Math.min(q.life, q.t + 0.16); return this.emit('', x, y, z, { map: wordTex(t, c || '#ffd21f'), s: s || 0.95, asp: 2, life: 1.25, v: [0, 0.6, 0], drag: 1.6, pop: true, top: true, word: true }); } // komiksové BUM!
    // m = skupina z `proto` nebo libovolné sítě; o.r = pevný poloměr, jinak se bere skutečná velikost
    debris(m, x, y, z, o) {
      o = o || {}; if (!m.userData.half) { G.bake(m); measure(m); } m.position.set(x, y, z); if (o.q) m.quaternion.copy(o.q); this.s.add(m); const v = o.v || [R(-2, 2), R(2, 5), R(0, 1.5)], w = o.w || 8;
      const q = { m, v: [v[0], v[1], v[2]], w: new T.Vector3(R(-w, w), R(-w, w), R(-w, w)), f: o.floor || 0, h: m.userData.half, round: m.userData.round, life: o.life || 5, t: 0, tw: o.to, dn: o.done, b: o.bounds, big: m.userData.half.length(), sc: 1 }; if (q.tw) { q.p0 = V(); q.q0 = new T.Quaternion(); } this.d.push(q); return q;
    }
    after(t, f) { this.timers.push({ t, f }); }
    tween(d, f) { f(0); this.tw.push({ t: 0, d, f }); } // f dostává 0..1
    clear(m) { this.s.remove(m); if (!m.userData.shared) G.dispose(m); }
    pose(q) {
      const s = q.s, u = s.material.uniforms, k = q.t / q.life, ti = Math.min(q.pop ? 0.2 : 0.14, q.life * 0.3), to = Math.min(q.word ? 0.25 : 0.4, q.life * 0.4), a = G.clamp(q.t / ti, 0, 1), b = G.clamp((q.life - q.t) / to, 0, 1);
      let z = q.sz * (1 + q.grow * (q.md === 1 ? k : out3(k))) * (q.pop ? back(a) : 0.35 + 0.65 * out3(a)) * (q.grow ? 1 : 0.55 + 0.45 * smooth(b)); if (q.beat) z *= 1 + 0.12 * Math.max(0, Math.sin(q.t * 9)); z = Math.max(0.001, z);
      u.sz.value.set(z * q.asp * (1 + q.sq), z * (1 - q.sq)); u.op.value = smooth(q.pop ? a * 3 : a * 1.6) * smooth(b) * (q.op || 1); if (q.al) { const vy = -q.v[1], vx = q.v[0]; if (vx * vx + vy * vy > 0.01) q.rot = Math.atan2(vx, vy); } u.rot.value = q.rot + (q.md === 3 ? 0.16 * Math.sin(a * PI * 2.2) * (1 - a) : 0);
      if (q.md === 1) u.bd.value = 0.052 / Math.max(1, z / q.sz * 0.55); else if (q.md === 2) u.bd.value = q.t * 1.5; s.material.uniformsNeedUpdate = true;
    }
    tick(dt) {
      this.shake = calm.matches ? 0 : Math.max(0, this.shake - dt * (0.5 + this.shake * 2.4));
      for (let i = this.timers.length - 1; i >= 0; i--) if ((this.timers[i].t -= dt) <= 0) this.timers.splice(i, 1)[0].f();
      for (let i = this.tw.length - 1; i >= 0; i--) { const q = this.tw[i]; q.t += dt; const k = Math.min(1, q.t / q.d); q.f(k); if (k >= 1) this.tw.splice(this.tw.indexOf(q), 1); }
      for (let i = this.p.length - 1; i >= 0; i--) {
        const q = this.p[i], p = q.s.position; q.t += dt; if (q.t >= q.life) { q.s.visible = false; this.free.push(q.s); this.p.splice(i, 1); continue; }
        if (q.orb) { const a = q.orb.a + q.t * q.orb.w, b = q.orb.at(), r = q.orb.r * (0.5 + 0.5 * out3(q.t / 0.3)); if (!q.c) q.c = b.clone(); else q.c.lerp(b, 1 - Math.exp(-22 * dt)); p.set(q.c.x + Math.cos(a) * r, q.c.y + 0.08 * Math.sin(a * 2), q.c.z + Math.sin(a) * r * 0.6); q.rot += q.spin * dt; } else {
          const e = q.dr ? Math.exp(-q.dr * dt) : 1, m = q.dr ? (1 - e) / q.dr : dt, X = q.v[0] * m, Y = q.v[1] * m - q.g * dt * dt / 2, Z = q.v[2] * m; q.v[0] *= e; q.v[1] = q.v[1] * e - q.g * dt; q.v[2] *= e; // přesný pohyb, nezávislý na snímkové frekvenci
          if (q.to) { q.w.lerp(q.to(), 1 - Math.exp(-14 * dt)); q.o3[0] += X; q.o3[1] += Y; q.o3[2] += Z; p.set(q.w.x + q.o3[0], q.w.y + q.o3[1], q.w.z + q.o3[2]); } else { p.x += X; p.y += Y; p.z += Z; }
          if (q.fl !== undefined && p.y < q.fl && q.v[1] < 0) { p.y = q.fl; if (q.v[1] < -1) q.sq = Math.min(0.3, -q.v[1] * 0.06); q.v[1] *= -0.45; q.v[0] *= 0.7; q.spin *= 0.45; if (q.v[1] < 0.5) { q.v[1] = 0; q.g = 0; q.spin = 0; q.v[0] = 0; } }
          q.sq *= Math.exp(-9 * dt); q.rot += q.spin * dt;
        }
        this.pose(q);
      }
      const D = this.d; for (let i = D.length - 1; i >= 0; i--) { const q = D[i]; q.t += dt; if (q.t > q.life) { this.clear(q.m); D.splice(i, 1); } else this.body(q, dt); }
      for (let i = 0; i < D.length; i++) for (let j = 0; j < i; j++) { const a = D[i], b = D[j]; if (!a.rest || !b.rest) continue; const p = a.m.position, r = b.m.position, x = p.x - r.x, z = p.z - r.z, l = Math.hypot(x, z) || 0.01, m = (a.big + b.big) * 0.62; if (l < m && Math.abs(p.y - r.y) < 0.4) { const k = (m - l) * 0.5 * Math.min(1, dt * 7) / l; p.x += x * k; r.x -= x * k; p.z = Math.min(1.9, p.z + z * k); r.z = Math.max(-1.5, r.z - z * k); } } // ležící kousky se nerozkročí jeden do druhého
    }
    body(q, dt) { // jeden kousek: let, odraz od podlahy, dosednutí na nejbližší stranu, plynulé zmizení
      const m = q.m, p = m.position, v = q.v, h = q.h;
      if (q.tw) { // magnet: z volného letu plynule na cílové místo
        const k = G.clamp((q.t - 0.3) / Math.max(0.05, q.life - 0.34), 0, 1); if (k <= 0) { v[1] -= 6 * dt; p.x += v[0] * dt; p.y += v[1] * dt; p.z += v[2] * dt; this.turn(m, q.w, dt); q.p0.copy(p); q.q0.copy(m.quaternion); return; }
        const e = k * k * k * (k * (6 * k - 15) + 10); q.tw(P2, Q2); q.p0.x += v[0] * dt * (1 - k); q.p0.y += v[1] * dt * (1 - k); q.p0.z += v[2] * dt * (1 - k); p.lerpVectors(q.p0, P2, e); m.quaternion.slerpQuaternions(q.q0, Q2, e); m.scale.setScalar(1 - 0.32 * e); if (q.t + dt >= q.life && q.dn) { q.dn(); q.dn = null; } return;
      }
      v[1] -= 13 * dt; p.x += v[0] * dt; p.y += v[1] * dt; p.z += v[2] * dt; if (p.z > 1.9) { p.z = 1.9; v[2] = -Math.abs(v[2]) * 0.3; } if (p.z < -1.5) { p.z = -1.5; v[2] = Math.abs(v[2]) * 0.3; } if (q.b) { if (p.x < q.b[0] && v[0] < 0) { p.x = q.b[0]; v[0] *= -0.4; } if (p.x > q.b[1] && v[0] > 0) { p.x = q.b[1]; v[0] *= -0.4; } }
      if (q.rest) { const d = Math.exp(-7 * dt); v[0] *= d; v[2] *= d; v[1] = 0; if (!q.round) { M1.makeRotationFromQuaternion(m.quaternion); const e = M1.elements, a = Math.abs(e[1]) / h.x, b = Math.abs(e[5]) / h.y, c = Math.abs(e[9]) / h.z, i = a > b && a > c ? 0 : b > c ? 1 : 2; /* ploché kousky padnou naplocho */ P3.set(e[i * 4], e[i * 4 + 1], e[i * 4 + 2]); if (P3.y < 0) P3.negate(); Q1.setFromUnitVectors(P3, UP); Q2.identity().slerp(Q1, 1 - Math.exp(-13 * dt)); m.quaternion.premultiply(Q2); } else { q.w.multiplyScalar(d); this.turn(m, q.w, dt); } } else this.turn(m, q.w, dt);
      const o = q.life - q.t; q.sc = o < 0.35 ? Math.max(0.001, back(o / 0.35)) : 1; m.scale.setScalar(q.sc); M1.makeRotationFromQuaternion(m.quaternion); const e = M1.elements, H = (q.round ? Math.hypot(e[1] * h.x, e[5] * h.y, e[9] * h.z) : Math.abs(e[1]) * h.x + Math.abs(e[5]) * h.y + Math.abs(e[9]) * h.z) * q.sc;
      if (q.rest) p.y = q.f + H; else if (p.y < q.f + H && v[1] < 0) { p.y = q.f + H; v[1] *= -0.42; v[0] *= 0.66; v[2] *= 0.66; q.w.multiplyScalar(0.55); q.w.z -= v[0] * 1.6; q.w.x += v[2] * 1.6; if (v[1] < 0.75) q.rest = true; }
    }
    turn(m, w, dt) { const l = w.length(); if (l < 1e-3) return; Q1.setFromAxisAngle(P3.copy(w).divideScalar(l), l * dt); m.quaternion.premultiply(Q1); }
  };

  // Předlohy trosek: tvar se postaví jednou a kousky sdílejí geometrii
  const measure = (m) => { const b = new T.Box3().setFromObject(m); m.userData.half = b.getSize(V()).multiplyScalar(0.5); return m; };
  const PR = new Map();
  const proto = (k, f, round) => { let a = PR.get(k); if (!a) { a = measure(G.bake(G.grp(f()))); PR.set(k, a); } const g = new T.Group(); for (const c of a.children) { const m = new T.Mesh(c.geometry, c.material); m.castShadow = c.castShadow; m.receiveShadow = c.receiveShadow; if (c.userData.out) m.userData = { out: true, ink: c.userData.ink }; g.add(m); } g.userData = { half: a.userData.half, round, shared: true }; return g; };
  const hdd = (i) => proto('hdd' + i % 3, () => K.PROPS.hdd(i % 3));

  // ------------------------------------------------------------ NAVLEČENÉ VĚCI: kabely, pláty, uši a čepice přibývají a mizí plynule
  const CC = [0x2e6fd0, 0xe8b12a, 0x2f2f35, 0xd23c2c, 0x49a34a], NB = 26, NA = 48, SN = Array.from({ length: NA }, (_, q) => Math.sin(q / NA * 2 * PI)), CS = SN.map((_, q) => Math.cos(q / NA * 2 * PI)), Y0 = -0.16, Y1 = 0.72, hulls = {};
  // poloměr těla (all = i s připaženýma rukama) podle výšky a úhlu, změřený na skutečném modelu
  function hull(rig, who) {
    if (hulls[who]) return hulls[who]; const J = rig.J, keep = {}, pose = Object.assign({}, rig.pose), up = Base.prototype.update, mk = () => Array.from({ length: NB }, () => new Float32Array(NA).fill(0.05)), sup = { all: mk(), body: mk() }, iv = new T.Matrix4(); for (const k in rig) if (typeof rig[k] !== 'object' && typeof rig[k] !== 'function') keep[k] = rig[k]; rig.play('wrapped');
    for (let s = 0; s < 6; s++) { for (let i = 0; i < (s ? 3 : 14); i++) up.call(rig, 0.045, 0, 0); rig.root.updateMatrixWorld(true); iv.copy(J.spine.matrixWorld).invert();
      for (const n of ['spine', 'aL', 'aR', 'eL', 'eR', 'hL', 'hR']) { if (n === 'spine' && s) continue; for (const m of J[n].children) { if (!m.isMesh || m.userData.out || !m.geometry.attributes.position) continue; M1.multiplyMatrices(iv, m.matrixWorld); const a = m.geometry.attributes.position, ix = m.geometry.index, put = () => { const b = (P1.y - Y0) / (Y1 - Y0) * NB; for (let y = Math.max(0, Math.floor(b - 1)); y <= Math.min(NB - 1, b + 1); y++) for (let q = 0; q < NA; q++) { const d = P1.x * SN[q] + P1.z * CS[q]; if (d > sup.all[y][q]) sup.all[y][q] = d; if (n === 'spine' && d > sup.body[y][q]) sup.body[y][q] = d; } };
        for (let i = 0; i < a.count; i++) { P1.fromBufferAttribute(a, i).applyMatrix4(M1); put(); }
        if (ix) for (let i = 0; i < ix.count; i++) { P2.fromBufferAttribute(a, ix.getX(i)).applyMatrix4(M1); P3.fromBufferAttribute(a, ix.getX(i % 3 === 2 ? i - 2 : i + 1)).applyMatrix4(M1); const c = Math.floor(Math.abs(P2.y - P3.y) / 0.03); for (let j = 1; j <= c; j++) { P1.lerpVectors(P2, P3, j / (c + 1)); put(); } } } } } // dlouhé plochy se vzorkují i mezi vrcholy
    Object.assign(rig, keep); Object.assign(rig.pose, pose); const res = {};
    for (const k in sup) { const r = sup[k].map((h) => { const o = new Float32Array(NA); for (let a = 0; a < NA; a++) { let m = 9; for (let q = -11; q <= 11; q++) m = Math.min(m, h[(a + q + NA) % NA] / Math.cos(q / NA * 2 * PI)); o[a] = m; } return o; }); res[k] = (y, a) => { const b = G.clamp((y - Y0) / (Y1 - Y0) * NB - 0.5, 0, NB - 1.001), i = Math.floor(b), t = ((a / (2 * PI) * NA) % NA + NA) % NA, j = Math.floor(t), f = (l) => G.lerp(l[j], l[(j + 1) % NA], t - j); return G.lerp(f(r[i]), f(r[i + 1]), b - i); }; }
    return (hulls[who] = res);
  }
  const cables = (rig, who) => { // pět kabelů v šroubovicích těsně kolem těla i rukou; konce mizí pod závity
    const r = hull(rig, who).all, maz = who === 'maz', rad = maz ? 0.027 : 0.024, N = new T.Group(), y0 = maz ? -0.08 : -0.07, y1 = maz ? 0.5 : 0.46; N.userData.dyn = true;
    CC.forEach((c, i) => {
      const n = 2.3 + (i % 2) * 0.35, a0 = i * 1.3 + 0.4, S = Math.round(n * 16), pts = [], dn = i % 2; for (let s = 0; s <= S; s++) { const k = s / S, q = dn ? 1 - k : k, a = a0 + k * n * 2 * PI, y = G.lerp(y0 + i * 0.028, y1 - (4 - i) * 0.024, q) + 0.028 * Math.sin(a * 2 + i * 2.1), e = Math.min(1, Math.min(s, S - s) / 3), d = r(y, a) * (0.78 + 0.22 * e) + rad * (0.75 + i * 0.32) * e; pts.push(new T.Vector3(Math.sin(a) * d, y, Math.cos(a) * d)); }
      const g = new T.Group(); g.userData.dyn = true; g.add(G.mk(new T.TubeGeometry(new T.CatmullRomCurve3(pts), S * 3, rad, 7), c)); G.bake(g); g.userData.seg = S * 3; N.add(g);
    });
    return N;
  };
  const plates = (rig) => { // disky přitažené magnetem: leží naplocho na těle, jeden zůstal na pleši
    const r = hull(rig, 'maz').body, L = [], put = (joint, x, y, z, nx, ny, nz, tw) => { const g = hdd(L.length); g.position.set(x, y, z); g.quaternion.setFromUnitVectors(UP, P3.set(nx, ny, nz).normalize()); g.quaternion.multiply(Q1.setFromAxisAngle(UP, tw)); g.scale.setScalar(0.001); g.visible = false; g.userData.dyn = true; joint.add(g); L.push({ g, k: 0, v: 0, on: false }); };
    for (const [a, y, t] of [[0.1, 0.06, 0.3], [-0.75, 0.2, -0.4], [0.8, 0.24, 0.5], [0.25, 0.36, -0.2], [2.6, 0.12, 0.3], [-2.7, 0.3, -0.5], [3.1, 0.47, 0.2], [-0.45, 0.44, 0.7], [2.2, 0.38, -0.3]]) { const d = r(y, a) + 0.012; put(rig.J.spine, Math.sin(a) * d, y, Math.cos(a) * d, Math.sin(a), (r(y - 0.06, a) - r(y + 0.06, a)) / 0.14, Math.cos(a), t); }
    put(rig.J.head, 0.03, 0.605, -0.01, 0.1, 1, -0.05, 0.4); put(rig.J.lL, 0.02, -0.2, 0.18, 0.05, 0, 1, 1.4); put(rig.J.lR, -0.02, -0.24, 0.18, -0.05, 0, 1, 1.7); return L;
  };
  // k = 0..1 s pružinou; sleduje, jestli je věc zapnutá, a teprve podle toho mění velikost
  const spring = (o, on, dt) => { if (!on) { o.k *= Math.exp(-17 * dt); o.v = 0; if (o.k < 0.02) o.k = 0; return; } const h = dt / 2; for (let i = 0; i < 2; i++) { o.v += ((1 - o.k) * 330 - o.v * 21) * h; o.k += o.v * h; } };
  const Base = K.Rig;
  K.Rig = class extends Base {
    constructor(who) {
      super(who); const J = this.J, gear = (this.gear = []), move = (flag) => { const n = new T.Group(); n.userData.dyn = true; n.position.copy(flag.position); n.rotation.copy(flag.rotation); [...flag.children].forEach((c) => n.add(c)); flag.parent.add(n); n.visible = false; return n; };
      if (this.wrapG) { this.wrapG.clear(); const n = cables(this, who); this.wrapG.parent.add(n); n.visible = false; gear.push({ flag: this.wrapG, n, k: 0, v: 0, wind: 0 }); }
      if (who === 'maz') { if (this.armor) { this.armor.clear(); this.plates = plates(this); } for (const f of [this.catears, this.nightcap]) if (f) gear.push({ flag: f, n: move(f), k: 0, v: 0 }); }
      if (this.flesh) this.flesh = this.flesh.filter((m) => { for (let p = m; p; p = p.parent) if (p === this.root) return true; return false; });
    }
    update(dt, yaw, moved) {
      const p = super.update(dt, yaw, moved);
      for (const g of this.gear) {
        const on = g.flag.visible; if (g.wind === undefined) { spring(g, on, dt); g.n.scale.setScalar(Math.max(0.001, g.k)); g.n.visible = g.k > 0; continue; }
        if (on) { if (!g.on) { g.wind = 0; g.k = 1; } g.wind = Math.min(1.4, g.wind + dt * 1.9); g.n.children.forEach((c, i) => { const s = c.userData.seg, k = smooth(g.wind - i * 0.1); for (const m of c.children) { const q = m.geometry; if (q.isInstancedBufferGeometry) { if (!q.userData.n) q.userData.n = q.instanceCount; q.instanceCount = Math.round(q.userData.n * k); } else q.setDrawRange(0, Math.round(s * k) * 42); } }); } else g.k = Math.max(0, g.k - dt * 5);
        g.on = on; const k = smooth(g.k); g.n.visible = g.k > 0; g.n.scale.set(1 + (1 - k) * 0.4, 0.15 + 0.85 * k, 1 + (1 - k) * 0.4); g.n.position.y = -(1 - k) * 0.35; // navíjí se kolem těla, povolí se a sklouzne
      }
      if (this.plates) for (const q of this.plates) { spring(q, q.on && this.armor.visible, dt); q.g.visible = q.k > 0; q.g.scale.setScalar(Math.max(0.001, q.k * 0.68)); if (!this.armor.visible) q.on = false; }
      return p;
    }
  };

  // ------------------------------------------------------------ EFEKTY LOTROVIN: v = pohled (rig, world, fx), a = parametr
  const at = (v) => { const p = V(); v.maz.J.head.getWorldPosition(p); p.y += 0.3; return p; }, base = (v) => v.mazPos, A = K.A;
  const rep = (v, n, dt, f) => { for (let i = 0; i < n; i++) v.fx.after(i * dt, f); }, SNV = 6.5;
  const room = (v) => { const r = K.ROOMS[v.sim.n.room]; return r && r.a !== undefined ? [r.a + 0.35, r.b - 0.35] : null; };
  // slovo vedle hlavy: strana -1 / 1, výška nad podlahou; nikdy přes obličej
  const say = (v, t, side, y, c, s, z) => { s = s || 0.8; const p = base(v); return v.fx.word(t, p.x + v.maz.pose.wx + side * (0.48 + 0.94 * s), p.y + y, p.z + (z || 0.5), c, s); };
  const follow = (v, n, x, y, z, o) => { const p = at(v); return v.fx.emit(n, p.x + x, p.y + y, p.z + z, Object.assign({ follow: () => at(v) }, o)); };
  const swapMap = (m, t) => { const o = m.map; m.map = t; if (o && o !== t) o.dispose(); };
  const coil = (i) => proto('coil' + i, () => G.tor(0.17 + i * 0.02, 0.026, CC[i], { rx: PI / 2 }));
  K.FXH = {
    screen: (v, [n, m]) => { v.world.screens[n].set(m); A.play('glitch'); },
    fwred: (v) => { v.world.screens.ph1.set('alarm'); v.world.screens.ph2.set('alarm'); v.fx.after(SNV, () => { v.world.screens.ph1.set('phone'); v.world.screens.ph2.set('phone2'); }); },
    alarm: (v) => { const p = at(v); A.play('alarm'); say(v, 'POPLACH!', 1, 2.55, '#ff4a3a', 0.8); rep(v, 5, 0.2, () => v.fx.emit('ring', p.x - 0.4, 1.9 + base(v).y, -1.7, { s: 0.3, grow: 5, life: 0.8, c: 0xff5a3a })); },
    thud: (v) => { const p = base(v), x = p.x + v.maz.pose.wx; A.play('thud'); v.fx.shake = 0.5; say(v, pick(['BUM!', 'PRÁSK!', 'BÁC!', 'ŽUCH!']), -1, 2.15, '#ffd21f', 0.85); for (let i = 0; i < 10; i++) { const d = i % 2 ? 1 : -1, k = R(0.35, 1); v.fx.emit('puff', x + d * k * 0.35, p.y + 0.16, p.z + 0.3 + i * 0.04, { v: [d * k * 3.4, R(0.4, 1.3), 0.3], drag: 3, s: R(0.26, 0.42), life: R(0.7, 1.05), grow: 0.7, rot: R(-0.4, 0.4), spin: -d * 0.7, c: 0xf3e6cf }); } },
    stars: (v) => { A.play('stars'); for (let i = 0; i < 5; i++) v.fx.emit('star', base(v).x, base(v).y + 2.4, 0, { s: 0.23, life: 1.8, spin: 2.4, orb: { a: i * 1.257, w: 5, r: 0.46, at: () => { const p = at(v); p.y += 0.28; return p; } } }); },
    phonesring: (v) => { A.play('ring'); v.world.screens.ph1.set('ring'); v.world.screens.ph2.set('ring'); const p = base(v); rep(v, 26, 0.15, () => v.fx.emit(pick(['♪', '📱', '🔔', '♫']), p.x + R(-1, 1), p.y + R(1, 2.6), -1.5, { v: [R(-0.6, 0.6), R(0.8, 1.6), 0.6], drag: 0.6, s: 0.3, life: 1.2, rot: R(-0.3, 0.3), spin: R(-1.6, 1.6) })); v.fx.after(4.4, () => { v.world.screens.ph1.set('phone'); v.world.screens.ph2.set('phone2'); }); },
    catrain: (v) => { const p = base(v); rep(v, 5, 0.6, () => A.play('meow')); rep(v, 30, 0.1, () => v.fx.emit(pick(['🐈', '😺', '😻', '🐾']), p.x + R(-1.7, 1.7), p.y + 3.1, R(-1, 0.9), { v: [R(-0.5, 0.5), -0.6, 0], g: 6.5, s: 0.42, life: 2.1, rot: R(-0.4, 0.4), spin: R(-2, 2), floor: p.y + 0.2 })); },
    hearts: (v) => { A.play('hearts'); rep(v, 12, 0.13, () => { const p = at(v), d = Math.random() < 0.5 ? -1 : 1; v.fx.emit('heart', p.x + d * R(0.25, 0.55), p.y + R(-0.1, 0.2), p.z + 0.3, { v: [d * R(0.1, 0.4), 1.1, 0], drag: 0.5, s: R(0.18, 0.32), life: 1.3, rot: R(-0.3, 0.3), spin: R(-0.8, 0.8) }); }); },
    steam: (v) => { A.play('steam'); rep(v, 12, 0.075, () => { const p = at(v); for (const d of [1, -1]) v.fx.emit('puff', p.x + 0.3 * d, p.y - 0.06, p.z + 0.05, { v: [3.4 * d, 0.5, 0], drag: 3.2, g: -1.1, s: 0.15, grow: 2, life: 0.7, spin: -d * 1.2, rot: R(-0.5, 0.5) }); }); },
    mouserun: (v) => { const p = base(v), c = V(); rep(v, 3, 0.55, () => A.play('stretch')); const q = v.fx.emit('🖱️', p.x, p.y + 1.05, p.z + 0.3, { s: 0.36, life: 3.8 }); q.orb = { a: 0, w: 3.4, r: 0.9, at: () => { q.rot = 0.35 * Math.sin(q.t * 9); return c.set(p.x + 0.1, p.y + 1 + Math.abs(Math.sin(q.t * 6)) * 0.35, p.z + 0.4); } }; },
    pop: (v) => { A.play('pop'); say(v, 'PLOP!', 1, 2.4, '#7bdcff', 0.75); },
    fart: (v) => { const p = base(v); A.play('fart'); v.fx.burst('puff', p.x - 0.35, p.y + 0.9, p.z + 0.3, 6, { sp: 0.9, s: 0.3, c: 0xc3e36a, life: 1, grow: 0.9, up: 0.2 }); say(v, 'PRRRT!', -1, 1.45, '#a9d04a', 0.62); },
    glyphs: (v) => { rep(v, 16, 0.16, () => { const p = at(v), d = Math.random() < 0.5 ? -1 : 1; v.fx.emit(pick([...'马兹加尔键盘是开关网猫']), p.x + d * R(0.3, 0.85), p.y + R(-0.2, 0.3), p.z + 0.3, { v: [d * R(0.05, 0.4), 0.9, 0], drag: 0.5, s: 0.3, life: 1.2, rot: R(-0.2, 0.2), spin: R(-0.7, 0.7) }); }); },
    aisay: (v, t) => { v.bubbleAt(t, base(v).x, base(v).y + 1.7, 'ai'); A.play('notif'); },
    tears: (v) => { A.play('cry'); const y = base(v).y + 0.03; rep(v, 26, 0.055, () => { const p = at(v); for (const d of [1, -1]) v.fx.emit('drop', p.x + 0.12 * d, p.y - 0.02, p.z + 0.27, { v: [R(0.6, 1.6) * d, R(1.4, 2.1), 0.2], g: 7.5, s: R(0.11, 0.17), life: 0.8, along: true, floor: y }); }); },
    dominoes: (v) => {
      const p = base(v), top = v.world.hddTop, b = room(v); A.play('crash'); say(v, 'RACHOT!', 1, 2.5, '#c7ced6', 0.9); top.parent.updateWorldMatrix(true, false);
      for (let i = 0; i < 16; i++) { P1.set(-0.24 + (i % 2) * 0.48, 1.16 + Math.floor(i / 2) * 0.14, 0).applyMatrix4(top.parent.matrixWorld); v.fx.debris(hdd(i), P1.x, P1.y, P1.z, { v: [R(-1.1, 1.1) + (i % 2 ? 0.5 : -0.5), R(0.4, 2.2) + i * 0.1, R(1.3, 2.7)], w: 6, floor: p.y, life: 6.5, bounds: b }); } top.visible = false; // padají přesně z místa, kde na hromadě ležely
    },
    disksfly: (v) => {
      const p = base(v), top = v.world.hddTop, L = v.maz.plates || [], F = v.fx; A.play('levit'); say(v, 'CVAK!', -1, 2.35, '#c7ced6', 0.75); v.maz.armor.visible = true; top.parent.updateWorldMatrix(true, false); const m = top.parent.matrixWorld.clone(); F.after(0.1, () => { top.visible = false; });
      L.forEach((q, i) => F.after(i * 0.12, () => { A.play('tinker'); P1.set(-0.24 + (i % 2) * 0.48, 2.0 - Math.floor(i / 2) * 0.14, 0.1).applyMatrix4(m); F.debris(hdd(i), P1.x, P1.y, P1.z, { v: [R(0.4, 1.6) * (i % 2 ? 1 : -1), R(1.4, 2.6), 1.3], w: 7, floor: p.y, life: 0.95, to: (o, r) => { q.g.getWorldPosition(o); q.g.getWorldQuaternion(r); }, done: () => { q.on = true; q.k = 0.96; q.v = 3; q.g.visible = true; } }); }));
      F.after(4.65, () => { v.maz.root.updateMatrixWorld(true); const b = room(v); L.forEach((q, i) => { if (!q.on) return; q.on = false; q.k = 0; const o = V(), r = new T.Quaternion(); q.g.getWorldPosition(o); q.g.getWorldQuaternion(r); F.debris(proto('plate' + i % 3, () => { const g = K.PROPS.hdd(i % 3); g.scale.multiplyScalar(0.64); return g; }), o.x, o.y, o.z, { q: r, v: [R(-1.6, 1.6), R(1.5, 3), R(0.2, 1.4)], floor: p.y, life: 3.2, bounds: b }); }); v.maz.armor.visible = false; }); // při pádu z něj odletí
    },
    powerdown: (v) => { A.play('powerdown'); v.world.screens.server.set('off'); v.world.screens.code.set('off'); },
    heartbeat: (v) => { A.play('heartbeat'); follow(v, 'heart', 0.72, -0.1, 0.2, { s: 0.42, life: 0.7, pop: true }).beat = 1; },
    clockfx: (v) => { A.play('clock'); rep(v, 9, 0.35, () => { const p = at(v); v.fx.emit(pick(['🕐', '🕓', '🕗', '📅']), p.x + R(-0.7, 0.7), p.y + 0.35, p.z + 0.2, { v: [R(-0.3, 0.3), 1, 0], drag: 0.5, s: 0.32, life: 1.3, spin: R(-0.8, 0.8) }); }); },
    growbeard: (v) => { v.maz.beardT = 2.35; A.play('stretch'); v.fx.after(5, () => { v.maz.beardT = 1; }); },
    bulb: (v) => { A.play('ding'); follow(v, 'ray', 0, 0.62, -0.1, { s: 1.5, life: 1.4, pop: true }); follow(v, '💡', 0, 0.62, 0, { s: 0.55, life: 1.4, pop: true }); },
    explosion: (v) => { const p = base(v), b = room(v); A.play('explosion'); v.fx.shake = 1; v.fx.burst('puff', p.x, p.y + 1.3, -0.4, 18, { sp: 2.8, s: 0.6, grow: 1.2, life: 1.15, c: 0x8d8580 }); v.fx.burst('flame', p.x, p.y + 1.3, -0.3, 12, { sp: 2.8, s: 0.42, life: 0.65 }); say(v, 'BUM!', 1, 2.45, '#ff7a1f', 1.15); for (let i = 0; i < 9; i++) v.fx.debris(proto('chip' + i % 3, () => G.box(0.13, 0.09, 0.17, [0xd23c2c, 0xe8b12a, 0x2e6fd0][i % 3])), p.x + R(-0.3, 0.3), p.y + 1.2, -0.7, { v: [R(-2.4, 2.4), R(2.5, 5), R(0.3, 2)], floor: p.y, bounds: b }); },
    tint: (v, c) => v.maz.tint(c), wallart: (v, m) => swapMap(v.world.wallMat, G.wallArt(m)), boardart: (v) => swapMap(v.world.boardMat, G.boardArt('dice')),
    potatorain: (v) => { const p = base(v), b = room(v); A.play('crash'); for (let i = 0; i < 12; i++) v.fx.after(i * 0.09, () => v.fx.debris(proto('potato' + i % 3, () => G.sph(0.115 + i % 3 * 0.015, [0xb98343, 0xc79352, 0xa97438][i % 3], { s: [1.3, 0.9, 1] }, 12), true), p.x + R(-1, 1), p.y + 3.1, R(-0.6, 0.9), { v: [R(-0.6, 0.6), -1, R(0, 0.6)], floor: p.y, life: 4.5, bounds: b })); },
    digits: (v) => { rep(v, 22, 0.13, () => v.fx.emit(pick(['7', '3', '+', '?', '🍌', '9', '=', '∞', '🎲']), base(v).x, base(v).y + 2.5, 0, { s: 0.25, life: 1.4, orb: { a: R(0, 6), w: R(2, 4.5), r: R(0.45, 0.8), at: () => { const q = at(v); q.y += 0.15; return q; } } })); },
    sign: (v, t) => { v.bubbleAt(t, base(v).x, base(v).y + 2.75, 'sign'); A.play('notif'); },
    question: (v) => { A.play('sus'); follow(v, '?', 0.42, 0.42, 0, { s: 0.55, life: 1.2, pop: true, top: true }); },
    foilwrap: (v) => { const f = v.world.foil; f.visible = true; v.fx.tween(0.45, (k) => f.scale.setScalar(Math.max(0.01, back(k)))); },
    nosignal: (v) => { v.bubbleAt('📶 ŽÁDNÝ SIGNÁL', base(v).x, base(v).y + 2.75, 'sign'); A.play('nope'); },
    lowbatt: (v) => { const p = at(v); A.play('alarm'); follow(v, '🪫', 0.75, 0.15, 0.2, { s: 0.6, life: 3, pop: true }).beat = 1; v.bubbleAt('BATERIE 1 %', p.x, p.y + 0.9, 'sign'); },
    spiral: (v) => { A.play('levit'); rep(v, 13, 0.18, () => { const p = at(v); v.fx.emit('🌀', p.x + R(-0.35, 0.35), p.y + 0.4, p.z + 0.1, { s: 0.36, life: 1, spin: 6, v: [R(-0.2, 0.2), 0.9, 0], drag: 0.6 }); }); },
    zap: (v) => { A.play('zap'); v.fx.shake = 0.7; const p = base(v); say(v, 'BZZZT!', 1, 2.55, '#7bdcff', 0.95); rep(v, 20, 0.065, () => { const a = R(0, 2 * PI), r = R(0.5, 0.85); v.fx.emit('spark', p.x + Math.cos(a) * r, p.y + 1.35 + Math.sin(a) * r * 1.3, p.z + 0.35, { s: R(0.26, 0.5), life: 0.28, rot: a - PI / 2 + R(-0.4, 0.4), v: [Math.cos(a) * 1.2, Math.sin(a) * 1.2, 0] }); }); },
    xray: (v, d) => { d = d || 1.5; for (let i = 0; i < d / 0.12; i++) v.fx.after(i * 0.12, () => v.maz.xray(i % 2 === 0)); v.fx.after(d + 0.1, () => v.maz.xray(false)); },
    blackout: (v) => { v.world.blackout = 3.2; },
    fire: (v) => { A.play('fire'); rep(v, 44, 0.045, () => { const p = at(v), k = Math.sin(v.maz.yaw), c = Math.cos(v.maz.yaw), f = R(3.2, 4.6); v.fx.emit('flame', p.x + k * 0.4, p.y - 0.22, p.z + c * 0.4, { v: [k * f + R(-0.2, 0.2), R(-0.2, 0.5), c * 1.6], drag: 0.9, g: -1.5, s: 0.17, grow: 2.6, life: R(0.6, 0.75), rot: -k * 1.45 + R(-0.15, 0.15) }); }); },
    smoke: (v) => rep(v, 14, 0.12, () => { const p = at(v); v.fx.emit('puff', p.x + R(-0.18, 0.18), p.y + 0.2, p.z, { v: [R(-0.3, 0.3), 1.2, 0], drag: 0.8, s: 0.2, grow: 1.8, life: 1.15, spin: R(-0.8, 0.8), c: 0xa39b95 }); }),
    flourboom: (v) => { const p = base(v); A.play('puff'); v.fx.shake = 0.4; v.fx.burst('puff', p.x, p.y + 1.35, p.z, 22, { sp: 2.2, s: 0.5, grow: 1.1, life: 1.4 }); say(v, 'PUF!', 1, 2.5, '#ffd21f', 0.85); },
    sirens: (v) => { A.play('sirens'); const p = base(v); say(v, 'TÚÚÚ!', 1, 2.6, '#ff4a3a', 1); rep(v, 24, 0.17, () => v.fx.emit(pick(['🔔', '📢', '🚨', '♪', '💬']), p.x + R(-1.1, 1.1), p.y + R(1, 2.4), -1.2, { v: [R(-1.6, 1.6), R(0.8, 1.8), 0.8], drag: 0.8, s: 0.34, life: 1.2, rot: R(-0.3, 0.3), spin: R(-2, 2) })); },
    soundwaves: (v) => { const p = base(v); rep(v, 8, 0.25, () => v.fx.emit('ring', p.x, p.y + 1.5, -1.2, { s: 0.4, grow: 7, life: 0.9 })); },
    stretch: () => A.play('stretch'), whistle: (v) => { A.play('whistle'); say(v, 'FÍÍÍ!', 1, 1.7, '#7bdcff', 0.7); },
    bubbles: (v) => { const p = base(v); A.play('bubbles'); rep(v, 20, 0.065, () => v.fx.emit('bubble', p.x + R(-0.6, 0.6), p.y + R(0.1, 1.2), p.z + 0.4, { v: [R(-0.5, 0.5), R(0.7, 1.4), 0], drag: 0.7, s: R(0.12, 0.3), life: R(1.1, 1.6) })); },
    chairbreak: (v) => { const p = base(v), b = room(v); A.play('crash'); v.world.props.rocking.visible = false; for (let i = 0; i < 12; i++) v.fx.debris(proto('stick' + i % 4, () => G.box(0.1, 0.07, 0.42 + (i % 4) * 0.12, i % 2 ? 0x9b6536 : 0x6b3f22)), p.x + R(-0.45, 0.45), p.y + 0.35 + i * 0.08, R(-1.2, -0.7), { v: [R(-2, 2), R(1.6, 4.4), R(0.4, 1.9)], w: 7, floor: p.y, life: 7, bounds: b }); },
    wrap: (v) => {
      const p = base(v); v.maz.wrapG.visible = true; A.play('stretch'); say(v, 'ŠMODRCH!', 1, 2.5, '#e8b12a', 0.95);
      v.fx.after(4.3, () => { if (!v.maz.wrapG.visible) return; v.maz.wrapG.visible = false; const b = room(v); for (let i = 0; i < 5; i++) v.fx.debris(coil(i), p.x + v.maz.pose.wx + (i % 2 ? 0.45 : -0.45), p.y + 0.75 + i * 0.1, p.z + 0.3, { v: [(i % 2 ? 1 : -1) * R(0.6, 2.4), R(1.6, 3.4), R(0.2, 1.2)], floor: p.y, life: 3, bounds: b }); }); // při pádu kabely povolí
    },
    boing: (v) => { A.play('boing'); say(v, 'BOING!', 1, 1.5, '#7bff8a', 0.9, 0.7); },
    ceiling: (v) => { const p = base(v), x = p.x + v.maz.pose.wx; A.play('thud'); v.fx.shake = 0.6; for (let i = 0; i < 9; i++) v.fx.emit('puff', x + R(-0.3, 0.3), p.y + 3.25, p.z + 0.2 + i * 0.03, { v: [(i / 8 - 0.5) * 5, R(-0.9, 0.1), 0.3], drag: 2.6, s: R(0.24, 0.36), life: R(0.7, 1), grow: 0.7, c: 0xf3e6cf }); say(v, 'KŘÁP!', -1, 2.75, '#ff9a4a', 0.85); },
    ouch: (v) => { const p = base(v); rep(v, 4, 0.05, () => v.fx.emit('🌵', p.x + R(-0.3, 0.3), p.y + 0.9, 0.2, { v: [R(-1.6, 1.6), 3.2, 0.5], g: 9, s: 0.4, life: 1.3, spin: R(-5, 5), floor: p.y + 0.2 })); },
    catears: (v) => { v.maz.catears.visible = true; A.play('ding'); v.fx.after(6.2, () => { v.maz.catears.visible = false; }); }, meow: () => { A.play('meow'); setTimeout(() => A.play('meow'), 500); },
    viewers: (v) => { const p = at(v); v.bubbleAt('👁 3 000 000 DIVÁKŮ', p.x, p.y + 0.9, 'sign'); A.play('notif'); rep(v, 16, 0.12, () => v.fx.emit(pick(['👍', '❤️', '😹', '🐱']), p.x + R(0.7, 1.15), p.y - 0.6, 0.4, { v: [R(-0.25, 0.25), 1.5, 0], drag: 0.4, s: 0.29, life: 1.4, rot: R(-0.2, 0.2) })); },
    solarblack: (v) => { v.world.solarMat.map = G.tex.solarB; v.world.solarMat.needsUpdate = true; },
    spray: (v) => { const p = base(v); A.play('bubbles'); v.fx.burst('drop', p.x, p.y + 1.3, p.z + 0.4, 18, { sp: 2.4, up: 1.6, g: 7, drag: 0, s: 0.2, life: 1, c: 0x7db4ff, along: true, floor: p.y + 0.05 }); },
    polka: (v) => { A.play('polka'); say(v, 'UMCA CA!', 1, 2.7, '#ffb01f', 0.9); rep(v, 24, 0.19, () => { const p = at(v), d = Math.random() < 0.5 ? -1 : 1; v.fx.emit(pick(['♪', '♫', '🎺', '🪗', '🍺']), p.x + d * R(0.35, 0.95), p.y + R(-0.3, 0.3), 0.1, { v: [d * R(0, 0.5), 1.3, 0], drag: 0.5, s: 0.33, life: 1.4, rot: R(-0.3, 0.3), spin: R(-1.2, 1.2) }); }); },
    fuse: (v) => { A.play('fuse'); const p = base(v); rep(v, 14, 0.057, () => v.fx.emit('spark', p.x + 0.7, p.y + 0.15, -0.5, { v: [R(-1.2, 1.2), R(0.8, 2), 0.4], g: 4, s: 0.17, life: 0.38, rot: R(-1.5, 1.5) })); },
    rocketgo: (v) => {
      const p = base(v), w = v.world, wc = w.props.wc, y0 = wc.position.y, F = v.fx; let acc = 0, n = 0, end = 0, vy = 0; A.play('explosion'); A.play('rocket'); F.shake = 1.2; say(v, '3… 2… 1…', 1, 2.6, '#ff7a1f', 0.95); w.wcDoor.rotation.y = -1.2;
      const an = (dt) => {
        if (v.maz.clip === 'rocketride') {
          wc.position.y = y0 + v.maz.pose.wy; wc.rotation.z = Math.sin(v.maz.ct * 14) * 0.12; acc += dt;
          while (acc > 0.024) { acc -= 0.024; F.emit('flame', p.x + R(-0.35, 0.35), wc.position.y - 0.1, -1.05, { v: [R(-0.6, 0.6), -4.5, 0], drag: 1.6, s: 0.5, life: 0.45, rot: PI + R(-0.2, 0.2), floor: p.y + 0.2 }); if (++n % 2) F.emit('puff', p.x + R(-0.4, 0.4), Math.max(p.y + 0.25, wc.position.y - 0.5), -1, { v: [R(-1.6, 1.6), -0.9, 0.3], drag: 1.4, g: -0.5, s: 0.42, grow: 1.4, life: 1.3, spin: R(-0.8, 0.8), floor: p.y + 0.2 }); }
          return;
        }
        end += dt; vy -= 26 * dt; wc.position.y += vy * dt; if (wc.position.y < y0) { wc.position.y = y0; vy = vy < -2 ? -vy * 0.28 : 0; } wc.rotation.z = G.damp(wc.rotation.z, 0.13, 9, dt); if (end > 1.6 && !vy) { wc.position.y = y0; wc.rotation.z = 0.13; const i = w.anim.indexOf(an); if (i >= 0) w.anim.splice(i, 1); } // budka dopadne a pérovitě dosedne
      }; w.anim.push(an);
    },
    rocketland: (v) => { A.play('explosion'); v.fx.shake = 1; const p = base(v); v.fx.burst('puff', p.x, p.y + 0.35, -0.4, 16, { sp: 2.4, s: 0.55, grow: 1.1, life: 1.2, c: 0xe6d3b2 }); },
    pyraglow: (v) => { A.play('levit'); const p = base(v); rep(v, 8, 0.2, () => v.fx.emit('ray', p.x, p.y + 1.1, -0.9, { s: 1.4, grow: 2, life: 1 })); },
    rays: (v) => { const p = base(v); rep(v, 26, 0.12, () => v.fx.emit(pick(['✨', '🔺', 'star']), p.x + R(-0.9, 0.9), p.y + 0.3, R(-0.6, 0.6), { v: [0, 2, 0], drag: 0.3, s: 0.25, life: 1.3, spin: R(-2, 2) })); },
    sparks: (v) => { const p = base(v); A.play('zap'); v.world.wheelV = 40; v.fx.after(2.6, () => { v.world.wheelV = 0; }); rep(v, 20, 0.05, () => { const x = R(-2.8, -0.3), y = R(0.8, 2.6); v.fx.emit('spark', p.x + R(-0.8, 0.5), p.y + 0.5, p.z + 0.4, { v: [x, y, 0.3], g: 6, s: 0.24, life: 0.5, rot: Math.atan2(-x, y) }); }); }
  };
})(window.K);
