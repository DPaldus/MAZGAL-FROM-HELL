/* Pohled: převádí simulaci na 3D scénu, vede kameru a hledá, na co hráč ukazuje */
(function (K) {
  'use strict';
  const T = window.THREE, G = K.G, S = K.SPOTS, L = K.LINKS, P = K.PRANKS, PI = Math.PI, A = K.A;
  const seg = (t, a, b) => G.clamp((t - a) / (b - a), 0, 1);
  const SEAT = new Set(['sit', 'rock', 'sleep', 'wcsit', 'ride', 'ridefast', 'rocketride', 'chairfall']);
  const DOORG = [-3.5, 7, 16.5], DOORC = [0]; // nízké dveře, ve kterých se Wuandelle sehne
  const LANE = { p: 1.05, n: 0.5 }, WALK = new Set(['walk', 'run', 'chase', 'sneak', 'stompwalk']), smooth = (t, a, b) => { t = seg(t, a, b); return t * t * (3 - 2 * t); };
  // Osa polohy: cíl sleduje tlumená pružina bez trvalého zpoždění, skoky cíle se rozpustí v doznívající odchylce.
  class Axis {
    constructor(x) { this.set(x); }
    set(x) { this.q = this.x = x; this.v = this.o = this.ov = 0; return x; }
    to(q, dt, w, jump, off, lag) {
      const J = q - this.q; let d = J; if (jump || Math.abs(J) > 1.2) { this.x += J; this.o -= J; d = 0; } this.q = q;
      const v = d / dt, k = lag ? G.clamp(v, -4.5, 4.5) * lag : 0; let e = this.x - q + d + k, u = this.v - v; const E = Math.exp(-w * dt), n = u + w * e; e = (e + n * dt) * E; u = u * E - n * w * dt * E; this.x = q - k + e; this.v = v + u;
      const O = Math.exp(-off * dt), m = this.ov + off * this.o; this.o = (this.o + m * dt) * O; this.ov = this.ov * O - m * off * dt * O; return this.x + this.o;
    }
  }
  class Shot { // hodnota kamery: kriticky tlumená pružina přesná při libovolném dt
    constructor(x) { this.x = x; this.v = 0; }
    to(q, w, dt) { K.spring(this, 'x', 'v', q, w, 1, dt); return this.x; }
    set(x) { this.x = x; this.v = 0; }
  }

  function linkPos(l, from, u0, lane) {
    const u = from === 'a' ? u0 : 1 - u0, go = from === 'a' ? 1 : -1, o = { x: 0, y: 0, z: lane, clip: 'walk', yaw: go * 1.3 };
    if (l === 'window') { o.x = G.lerp(-13.1, -11.7, u); o.y = G.lerp(-0.5, 0, u) + Math.sin(PI * u) * 1.15; o.z = 1.1; o.clip = 'vault'; return o; }
    if (l === 'behind') { // zaoblené rohy, natočení sleduje směr běhu
      const w = go > 0 ? u : 1 - u, k = seg(u, 0.08, 0.92); o.y = -0.5; o.clip = 'run'; o.x = G.lerp(-13.6, 25.6, k * 0.5 + smooth(k, 0, 1) * 0.5); o.z = G.lerp(lane, -5, smooth(u, 0, 0.17) - smooth(u, 0.83, 1)); o.yaw = PI - go * PI / 2 * (smooth(w, 0.08, 0.17) + smooth(w, 0.85, 0.95)); return o;
    }
    const [xa, ya, xb] = l === 'hatch' ? [-14.8, -0.5, -14.4] : [15.7, 0, 15.6];
    const k = seg(u, 0.18, 0.84) * 0.6 + smooth(u, 0.18, 0.84) * 0.4; o.x = G.lerp(xa, xb, k); o.y = G.lerp(ya, -4.3, k); o.z = u < 0.18 ? G.lerp(lane, -1.0, u / 0.18) : u > 0.84 ? G.lerp(-1.0, lane, (u - 0.84) / 0.16) : -1.0;
    o.yaw = u < 0.18 ? (go > 0 ? PI : 0) : u > 0.84 ? (go > 0 ? 0 : PI) : PI; o.clip = k > 0 && k < 1 ? 'ladder' : 'walk'; return o;
  }

  K.View = class {
    constructor(sim, ren, ui) {
      this.sim = sim; this.ren = ren; this.ui = ui; this.world = new K.World(sim.lv); this.scene = this.world.scene; this.fx = new K.FX(this.scene);
      this.maz = new K.Rig('maz'); this.pl = new K.Rig('pl'); this.scene.add(this.maz.root, this.pl.root); this.mazPos = new T.Vector3(); this.plPos = new T.Vector3();
      this.botG = sim.bots.map(() => this.world.addBot()); this.eyes = G.dyn(K.PROPS.eyes()); this.eyes.visible = false; this.scene.add(this.eyes);
      this.cam = new T.PerspectiveCamera(28, 1.6, 1, 140); this.pip = new T.PerspectiveCamera(27, 1.5, 0.5, 120); this.dist = 17; this.zoom = 17; this.tx = sim.p.x - 4; this.ty = 1; this.pan = 0; this.panY = 0; this.mx = 0; this.grab = false; this.camT = 0;
      this.sh = { x: new Shot(this.tx), y: new Shot(1), d: new Shot(17), m: new Shot(0), la: new Shot(0), px: new Shot(0), py: new Shot(0), pz: new Shot(0), pb: new Shot(0) }; this.ax = {}; for (const w of 'np') { const a = sim[w]; this.ax[w] = { x: new Axis(a.x), y: new Axis(K.floorY(a.s, a.x)), z: new Axis(LANE[w]), k: '', vx: 0, vz: 0 }; } this.snapT = new T.Vector3(); this.glows = {}; this.glowPool = []; this.want = {}; this.exN = 0; this.hidK = 0; this.hidV = 0; this.jump('n'); this.jump('p');
      this.ray = new T.Raycaster(); this.bub = []; this.step = { n: 0, p: 0 }; this.giggle = 0; this.time = 0; this.hover = null; this.hint = 0; this.mark = {};
      this.world.phase(sim.phase); this.world.fast = true; this.world.onDoor = (x) => A.play('door', this.vol(x, 'G'));
      const can = G.dyn(G.grp(K.PROPS.can())), ph = G.dyn(G.grp(K.PROPS.phone(this.world.screens.ph1.mat, 0.14, 0.24))), pa = G.dyn(G.grp(G.box(0.02, 0.36, 0.28, 0xfbf5df))), ch = G.dyn(G.grp(G.cyl(0.02, 0.02, 0.14, 0xffffff))), sl = G.dyn(G.grp(G.box(0.1, 0.32, 0.05, 0x5b3a26)));
      ph.rotation.set(-1.2, 0, 0); const bat = G.dyn(G.grp(G.cyl(0.055, 0.025, 0.85, 0xa8703c, { y: -0.02, z: 0.38, rx: Math.PI / 2 }))); this.held = { chase: bat, drink: can, checkphone: ph, hugphone: ph, answermany: ph, read: pa, draw: ch, swat: sl, hit: sl, theorize: ch };
      for (let i = 0; i < 30; i++) this.place(0.04); // ustálit pózy, ať se díl neotevře uprostřed přechodu
      this.world.tick(0.016, [sim.n, sim.p], sim.p.x);
    }
    vol(x, s) { const d = Math.abs(x - this.tx) + (s === 'C') * 0 + ((s === 'C') !== (this.sim.p.s === 'C') ? 5 : 0); return G.clamp(1.15 - d / 17, 0, 1); }
    // ---------------------------------------------------------- UMÍSTĚNÍ POSTAV
    actor(a, lane, who) {
      if (a.link) { const o = linkPos(a.link.id, a.link.from, a.link.k, lane); o.key = a.link.id; o.link = true; return o; }
      const o = { x: a.x, y: K.floorY(a.s, a.x), z: lane, clip: 'idle', yaw: a.dir * 1.25, key: a.s, link: false }; if (!a.moving) return o;
      // ke stolu se jde šikmo už pár kroků předem, ne až po zastavení
      const id = who === 'n' ? a.goal : a.pend && a.pend.kind === 'spot' ? a.pend.id : null, g = a.path[0]; if (id && a.path.length === 1 && g.x === S[id].x && this.sim.n.mode !== 'chase') { const q = this.world.sp[id], z = who === 'p' ? (S[id].kind === 'hide' ? 0.2 : Math.max(q.sz, -0.35)) : Math.max(q.sz, -0.5); o.z = G.lerp(lane, z, smooth(1.5 - Math.abs(g.x - a.x), 0, 1.4)); }
      return o;
    }
    jump(w) { const a = this.sim[w], A = this.ax[w], P = w === 'p' ? this.plPos : this.mazPos; P.set(A.x.set(a.x), A.y.set(K.floorY(a.s, a.x)), A.z.set(LANE[w])); if (w === 'p') { this.hidK = this.hidV = 0; } } // přenesení bez přejezdu (nový pokus)
    // rig dojde na místo o: plynulý rozjezd i zastavení, žádné skoky mezi hloubkami a patry
    apply(rig, pos, o, dt, w) {
      const A = this.ax[w], a = this.sim[w], key = o.key + (o.seat || ''), J = key !== A.k; A.k = key; if (!(dt > 0)) dt = 1e-3; if (Math.abs(o.x - A.x.q) > 3 || Math.abs(o.y - A.y.q) > 2.5) { pos.set(A.x.set(o.x), A.y.set(o.y), A.z.set(o.z)); } // přenesení jinam, ne pohyb
      const px = pos.x, py = pos.y, pz = pos.z;
      pos.x = A.x.to(o.x, dt, o.link ? 24 : 20, J, 7.5, o.link || o.free ? 0 : 0.028); pos.y = A.y.to(o.y, dt, 24, J, 9, 0); const dz = Math.abs(o.z - A.z.q) > 0.08; pos.z = A.z.to(o.z, dt, 20, J || (dz && !o.link), WALK.has(o.clip) ? 5 : 7, 0);
      const mx = pos.x - px, mz = pos.z - pz, d = Math.hypot(mx, mz), v = d / dt; A.vz = G.damp(A.vz, mz / dt, 14, dt); let yaw = o.yaw; if (WALK.has(o.clip) && !o.link && v > 0.3) yaw = Math.atan2(a.dir * Math.max(1, Math.abs(mx / dt)), Math.max(1, Math.abs(mx / dt)) * 0.332 + G.clamp(A.vz, -4, 4) * 0.8);
      rig.play(o.clip); if (o.skip && rig.ct === 0) rig.ct = o.skip; rig.mvx = mx; rig.mvz = mz; if (d < 1e-5) rig.mvx = rig.mvz = 1e-6; rig.rate = o.clip === 'ladder' ? G.clamp(Math.abs(pos.y - py) / dt * 0.45, 0, 1.9) : 1;
      const p = rig.update(dt, yaw, Math.min(d, 6.5 * dt)); rig.root.position.set(pos.x + p.wx, pos.y + p.wy, pos.z + p.wz);
      const k = Math.floor(rig.ph / PI - 0.5); if (k !== this.step[w]) { this.step[w] = k; if (WALK.has(o.clip) && o.clip !== 'sneak' && v > 0.4) { const s = o.s === 'C' ? 'stepC' : (o.s === 'L' || pos.x > 25) ? 'stepG' : 'stepW', q = this.vol(pos.x, o.s); if (w === 'n') { K.A.play('slap', q * (o.clip === 'walk' ? 0.55 : 1)); } else K.A.play(s, 0.45); if (o.clip === 'run' || o.clip === 'chase') this.fx.emit('puff', pos.x, pos.y + 0.1, pos.z, { v: [0, 0.3, 0], s: 0.16, grow: 1.6, life: 0.45, c: 0xe8d8bc }); } }
    }
    place(dt) {
      const s = this.sim, n = s.n, p = s.p, W = this.world;
      // ---- Mazgal
      let o = this.actor(n, LANE.n, 'n'); o.s = n.s;
      const m = n.mode, seatFor = (id, clip) => { const q = W.sp[id]; o.z = q.sz; o.yaw = q.yaw * (id === 'cam' || q.yaw === 0 ? 1 : 1); if (q.seat && SEAT.has(clip)) { const g = W.props[id]; o.x = g.position.x + q.seat.x; o.z = q.seat.z > -1 && id !== 'wc' ? g.position.z + q.seat.z : q.seat.z; o.y += q.seat.y || 0; o.yaw = q.seat.yaw; o.seat = id; } };
      if (!n.link) {
        if (m === 'act') { o.clip = S[n.act.id].anim; seatFor(n.act.id, o.clip); }
        else if (m === 'react') { const d = P[n.act.pr]; let c = d.seq[0][1]; for (const q of d.seq) if (n.t >= q[0]) c = q[1]; o.clip = c; seatFor(d.spot, c); if (!SEAT.has(c)) o.z = Math.max(o.z, -0.2); if (c === 'ejected') this.ej = 1; else if (this.ej) { this.ej = 0; this.exN = 2; this.ax.n.x.set(this.ax.n.x.x + 2); this.mazPos.x += 2; this.maz.shift(2); } }
        else if (m === 'sus') o.clip = 'listen'; else if (m === 'look' || (m === 'search' && n.phase % 2 === 1)) o.clip = 'look';
        else if (m === 'chase') o.clip = n.t < 0.6 ? 'argue' : 'chase';
        else if (m === 'caught') { o.clip = ['lecture', 'kick', 'lasso'][n.variant]; o.z = 0.8; }
        else if (n.moving) o.clip = n.run || m === 'search' ? 'run' : m === 'inv' ? 'sneak' : s.rage > 40 ? 'stompwalk' : 'walk';
      }
      if (m !== 'react') { this.ej = 0; if (this.exN > 0 && !n.link) this.exN = Math.max(0, this.exN - dt * 2.4); } if (this.exN > 0) { if (n.link) this.exN = 0; o.x += this.exN; o.key += 'x'; }
      this.maz.nightcap.visible = W.duvet.visible = o.clip === 'sleep';
      const h = this.held[o.clip]; if (this.maz.held !== (h || null)) this.maz.hold(h);
      if (m === 'react' && n.lastPr !== n.act.pr) { this.fxT = 0; n.lastPr = n.act.pr; } if (m !== 'react') n.lastPr = null;
      this.apply(this.maz, this.mazPos, o, dt, 'n');
      W.wheelV = o.clip === 'ride' ? 9 : o.clip === 'ridefast' ? 40 : 0; W.fanFast = o.clip === 'blown';
      // ---- Wuandelle
      o = this.actor(p, LANE.p, 'p'); o.s = p.s; let hid = 0;
      if (m === 'caught') {
        const d = n.dir, t = n.t; o.yaw = -d * 1.25; o.x = n.x + d * 0.95; o.free = true; o.key = 'caught'; o.z = 0.8; o.clip = 'caughtscare';
        if (n.variant === 0) { if (t > 0.9) { o.clip = 'bored'; if (t > 2.4 && Math.random() < dt * 3) this.fx.emit('💤', o.x + 0.3, o.y + 1.2, 1.2, { v: [0.3, 0.8, 0], s: 0.35, life: 1.4 }); } }
        else if (n.variant === 1) { if (t > 0.66) { const k = seg(t, 0.66, 2.5); o.clip = k < 1 ? 'flying' : 'faint'; o.skip = k < 1 ? 0 : 0.8; const lim = K.STRIPS[p.s], room = K.ROOMS[n.room]; let ex = G.clamp(n.x + d * 7.5, room.a + 0.9, room.b - 0.9); if (Math.abs(ex - n.x) < 2) ex = G.clamp(n.x - d * 5, lim[0], lim[1]); o.x = G.lerp(n.x + d * 0.95, ex, k); o.y = K.floorY(p.s, o.x) + Math.sin(k * PI) * 1.35; if (k >= 1 && !this.landed) { this.landed = true; A.play('crash'); A.play('thud'); this.fx.shake = 0.7; this.fx.word('ŽUCH!', o.x, o.y + 1.6, 1.3, '#ffd21f'); this.fx.burst('puff', o.x, o.y + 0.3, 1.2, 12, { sp: 2, s: 0.4, grow: 1 }); } } }
        else if (t > 0.9) { o.clip = t > 3.2 ? 'hopwrapped' : 'wrapped'; if (!this.pl.wrapG.visible) { this.pl.wrapG.visible = true; A.play('stretch'); this.fx.word('CVAK!', o.x, o.y + 2.7, 1.3, '#e8b12a'); } }
      } else if (!p.link) {
        if (p.hide) { hid = 1; o.clip = 'sneakidle'; const g = W.props[p.hide]; if (g) { o.x = g.position.x; o.z = Math.min(0.2, g.position.z + 0.35); o.key = p.hide; } }
        else if (p.act) { o.clip = p.act.kind === 'arm' ? 'tinker' : p.act.kind === 'box' ? 'rummage' : 'sneak'; const q = W.sp[p.act.id]; if (q) { o.z = p.act.kind === 'hide' ? 0.2 : Math.max(q.sz, -0.35); o.yaw = p.act.id === 'cam' ? 0 : PI * 0.88; } }
        else if (p.moving) o.clip = p.run ? 'run' : p.sneak ? 'sneak' : 'walk';
        else if (this.giggle > 0) { o.clip = 'giggle'; this.giggle -= dt; } else o.clip = p.sneak ? 'sneakidle' : 'idle';
      }
      const vis = this.hidK < 0.85; K.spring(this, 'hidK', 'hidV', hid, hid ? 17 : 21, 1, dt); this.pl.hide = G.clamp(this.hidK, 0, 1); { const c = p.s === 'C', x = this.plPos.x + p.dir * 0.2; let d = 9; for (const q of c ? DOORC : DOORG) d = Math.min(d, Math.abs(x - q)); this.pl.duck = G.damp(this.pl.duck || 0, p.s === 'L' || p.link || p.hide || m === 'caught' ? 0 : (1 - smooth(d, 0.5, 1.15)) * (c ? 0.3 : 0.2) * (p.sneak ? 0.4 : 1), 13, dt); } this.apply(this.pl, this.plPos, o, dt, 'p'); this.pl.root.visible = this.hidK < 0.85; if (vis !== this.pl.root.visible && !(m === 'caught')) for (let i = 0; i < 4; i++) this.fx.emit('puff', this.plPos.x + (i - 1.5) * 0.22, this.plPos.y + 0.5 + (i % 2) * 0.3, Math.max(0.5, this.plPos.z + 0.4), { v: [(i - 1.5) * 0.7, 0.5, 0], s: 0.22, grow: 1.3, life: 0.45, c: 0xe8d8bc });
      // oči v úkrytu
      const q = p.hide && W.sp[p.hide]; this.eyes.visible = !!(q && q.eyes) && this.hidK > 0.8; if (q && q.eyes) { const g = W.props[p.hide]; this.eyes.position.set(g.position.x + q.eyes[0], g.position.y + q.eyes[1], g.position.z + q.eyes[2]); const bt = this.time % 2.7, bl = bt < 0.05 ? 1 - bt * 18 : bt < 0.08 ? 0.1 : Math.min(1, 0.1 + (bt - 0.08) * 6), ek = seg(this.hidK, 0.8, 0.97); this.eyes.scale.set(ek, Math.max(0.02, bl * ek), 1); this.eyes.rotation.y = G.damp(this.eyes.rotation.y, G.clamp((this.mazPos.x - g.position.x) * 0.12, -0.6, 0.6), 9, dt); const near = n.room === p.room ? 1 : 0.15; g.rotation.z = Math.sin(this.time * 38) * 0.008 * near; }
      if (this.lastHide && this.lastHide !== p.hide) W.props[this.lastHide].rotation.z = 0; this.lastHide = p.hide;
      s.bots.forEach((v, i) => { const g = this.botG[i]; g.position.set(v.x, K.floorY(v.s, v.x), 1.1); g.rotation.y = G.damp(g.rotation.y, v.dir * 1.3, 6, dt); if (v.alarm > 0) g.rotation.y += dt * 14; const c = g.userData.cone.material; c.color.set(v.alarm > 0 ? 0xff0000 : v.cool > 0 ? 0x888888 : 0xff7a3a); c.opacity = v.alarm > 0 ? 0.5 : 0.2 + Math.sin(this.time * 4) * 0.05; if (v.moving && Math.random() < dt * 2) this.fx.emit('puff', v.x - v.dir * 0.45, g.position.y + 0.1, 1.1, { s: 0.1, grow: 1, life: 0.4, v: [0, 0.2, 0] }); });
      W.doc.visible = !s.docTaken; W.docHit.visible = !s.docTaken; if (!s.docTaken && Math.random() < dt * 2.5) this.fx.emit('✨', W.doc.position.x + (Math.random() - 0.5) * 0.6, W.doc.position.y + 0.1, 1.5, { v: [0, 0.6, 0], s: 0.16, life: 0.8 });
    }
    // ---------------------------------------------------------- KAMERA
    camera(dt, aspect, focusMaz) {
      const n = this.sim.n, l = this.sim.p.link, c = this.cam, s = this.sh, P = this.plPos, M = this.mazPos, w = this.maz.pose; let x = P.x, y = P.y, z = this.zoom, la = 0;
      if (focusMaz) { x = M.x + w.wx; y = M.y; } else if (n.mode === 'caught') { x = n.variant === 1 && n.t > 0.7 ? P.x : (P.x + M.x) / 2; y = M.y; z = Math.min(z, 9.5); } else if (l && l.id === 'behind') y = -0.4; else if (this.sim.p.moving && !l) la = this.sim.p.dir * (this.sim.p.run ? 1.9 : 1.2);
      if (aspect < 1.2) z *= 1.25;
      const k = smooth(-y, 0.9, 3.4), cy = G.lerp(Math.min(y, 0.4) + 1.35, y + 1.9, k) - 0.1 * smooth(z, 11, 15) * (1 - k), snap = dt > 1.5, T1 = G.clamp(x + this.pan, -23, 33), T2 = cy + this.panY;
      if (snap || this.fx1 === undefined) { this.fx1 = T1; this.fy1 = T2; this.fz1 = z; } if (snap) { s.x.set(T1); s.y.set(T2); s.d.set(z); s.la.set(0); dt = 0.016; }
      const q = this.grab ? 40 : 10; this.fx1 = G.damp(this.fx1, T1, q, dt); this.fy1 = G.damp(this.fy1, T2, q, dt); this.fz1 = G.damp(this.fz1, z, 12, dt); // cíl se rozjíždí měkce, i když se přepne naráz
      // předvídání směru se rozjíždí pomalu, uprostřed je měkká mrtvá zóna
      const L = s.la.to(la, 2.6, dt), gx = this.grab ? 16 : 5, N = Math.max(1, Math.ceil(dt / 0.009)), h = dt / N; for (let i = 0; i < N; i++) { const D = G.clamp(this.fx1 + L, -23, 33) - s.x.x, e = Math.abs(D), f = this.grab || e > 6 ? 1 : e / (e + 0.28); s.x.to(s.x.x + D * f, gx, h); s.y.to(this.fy1, this.grab ? 16 : 5, h); }
      this.tx = s.x.x; this.ty = s.y.x; this.dist = s.d.to(this.fz1, 6.5, dt); const mx = s.m.to(this.mx, 7, dt) * 1.2;
      // otřes: krátký, doznívá, nezávisí na počtu snímků
      const t = this.camT += dt, sh = Math.min(1.2, this.fx.shake), a = sh * sh * 0.085, sx = a * (Math.sin(t * 61) + 0.6 * Math.sin(t * 97 + 1)), sy = a * (Math.sin(t * 71 + 2) + 0.6 * Math.sin(t * 113));
      c.aspect = aspect; c.position.set(this.tx + mx + sx, this.ty + this.dist * 0.155 + sy, this.dist); c.lookAt(this.tx + sx, this.ty + sy, 0); c.updateProjectionMatrix();
      // malý obraz: vlastní kameraman
      const px = M.x + w.wx, py = M.y + w.wy + 1.45, b = smooth(-M.z, 1.6, 4.2); if (snap || Math.abs(px - s.px.x) > 9) { s.px.set(px); s.py.set(py); s.pz.set(M.z); s.pb.set(b); } const fast = n.link ? 15 : 8; s.px.to(px, fast, dt); s.py.to(py, fast, dt); s.pz.to(M.z, 11, dt); s.pb.to(b, 11, dt);
    }
    ink(cam, h) { G.outU.value = 2 * Math.tan(cam.fov * PI / 360) / h * Math.max(1.5, h / 520); }
    // Stín se posouvá jen po celých bodech stínové mapy, hrany stínů se proto při jízdě kamery nevlní.
    steady() {
      const d = this.world.sun, c = d.shadow.camera, m = d.shadow.mapSize, a = d.position, b = d.target.position, v = this.snapT.subVectors(a, b).normalize(), l = Math.hypot(v.x, v.z) || 1, rx = v.z / l, rz = -v.x / l, ux = v.y * rz, uy = v.z * rx - v.x * rz, uz = -v.y * rx;
      const X = (c.right - c.left) / m.x, Y = (c.top - c.bottom) / m.y, e = b.x * rx + b.z * rz, f = b.x * ux + b.y * uy + b.z * uz, p = Math.round(e / X) * X - e, q = Math.round(f / Y) * Y - f, sx = p * rx + q * ux, sy = q * uy, sz = p * rz + q * uz; a.x += sx; a.y += sy; a.z += sz; b.x += sx; b.y += sy; b.z += sz;
    }
    // Vše skryté se jednou vykreslí do pár bodů, aby první použití (kostra, klobouky, částice) necuklo.
    warm() {
      const r = this.ren, hid = [], cull = []; for (const n of ['puff', 'star', 'drop', 'spark', 'heart', 'bubble', 'flame', 'ring', 'ray', '?', '!', '✨', '💤', '♪', '♫', '💡', '👍']) r.initTexture(K.emojiTex(n));
      this.fx.emit('puff', 0, 1, 0, { life: 0.01, s: 0.01 }); this.scene.traverse((o) => { if (!o.visible) { hid.push(o); o.visible = true; } if (o.isMesh && o.frustumCulled) { cull.push(o); o.frustumCulled = false; } });
      r.compile(this.scene, this.cam); r.setScissorTest(true); r.setViewport(0, 0, 8, 8); r.setScissor(0, 0, 8, 8); r.render(this.scene, this.cam); r.setScissorTest(false); hid.forEach((o) => (o.visible = false)); cull.forEach((o) => (o.frustumCulled = true));
    }
    render(W, H, pip) { // pip = obdélník [x, y zdola, š, v] v CSS pixelech
      const r = this.ren, sm = r.shadowMap; if (this.lite) { sm.autoUpdate = false; if ((this.odd = !this.odd)) sm.needsUpdate = true; } else sm.autoUpdate = true; // slabý stroj: stíny každý druhý snímek
      r.setScissorTest(false); r.setViewport(0, 0, W, H); this.ink(this.cam, H); r.render(this.scene, this.cam);
      if (!pip) return;
      const c = this.pip, s = this.sh, b = s.pb.x, X = s.px.x, Y = s.py.x, Z = s.pz.x; c.aspect = pip[2] / pip[3]; c.fov = G.lerp(27, 62, b); c.position.set(X + 0.2, Y + G.lerp(0.55, 0.1, b), Z + G.lerp(7.6, 2.45, b)); c.lookAt(X, Y - 0.1, Z); c.updateProjectionMatrix();
      const au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setScissorTest(true); r.setScissor(...pip); r.setViewport(...pip); this.ink(c, pip[3] * 1.5); r.render(this.scene, c); r.setScissorTest(false); r.shadowMap.autoUpdate = au;
    }
    // ---------------------------------------------------------- UKAZOVÁNÍ
    pick(nx, ny) {
      this.ray.setFromCamera({ x: nx, y: ny }, this.cam); const h = this.ray.intersectObjects(this.world.hits, false).filter((q) => q.object.visible || q.object.userData.spot);
      for (const q of h) { const u = q.object.userData; if (u.doc) { if (this.sim.docTaken) continue; return { kind: 'doc' }; } if (u.link) return { kind: 'link', id: u.link, end: u.end }; if (u.spot && !K.closed.includes(S[u.spot].room)) return { kind: 'spot', id: u.spot }; }
      const o = this.ray.ray.origin, d = this.ray.ray.direction, k = (1 - o.z) / d.z, x = o.x + d.x * k, y = o.y + d.y * k;
      const s = y < -0.95 && x > -15.5 && x < 16.5 && !(K.closed.includes('server') && K.closed.includes('energo')) ? 'C' : x < -12.5 ? 'L' : 'G'; return { kind: 'floor', s, x };
    }
    glow(dt) { // zvýraznění: žlutá = pod kurzorem, zelená = nastražená past; plynule se rozsvítí i zhasne
      const s = this.sim, W = this.world, want = this.want; for (const k in want) want[k] = null;
      for (const id in s.armed) want[id] = G.glowArm;
      if (this.hint > 0) for (const id in W.props) { const k = S[id].kind; if (K.closed.includes(S[id].room)) continue; if (k === 'hide' || (k === 'box' && !s.opened[id])) want[id] = G.glow; else if (k === 'use') { const pr = s.prankAt(id); if (pr && !s.done[pr] && !s.armed[id]) want[id] = G.glow; } }
      const h = this.hover; if (h && h.kind === 'spot') want[h.id === 'underbed' ? 'bed' : h.id] = G.glow; else if (h && h.kind === 'link') want['@' + h.id + h.end] = G.glow;
      for (const id in want) {
        let q = this.glows[id]; const m = want[id]; if (!q && !m) continue; const g = id[0] === '@' ? W.linkG[id.slice(1)] : W.props[id]; if (!g) continue;
        if (!q) { const mat = this.glowPool.pop() || G.glow.clone(); q = this.glows[id] = { mat, k: 0, v: 0, m }; G.setGlow(g, mat); }
        if (m && q.m !== m) q.m = m; K.spring(q, 'k', 'v', m ? 1 : 0, m ? 24 : 15, 1, dt);
        if (!m && q.k < 0.02) { G.setGlow(g, null); this.glowPool.push(q.mat); delete this.glows[id]; continue; }
        const U = q.mat.uniforms, a = G.ink.uniforms, b = q.m.uniforms, k = G.clamp(q.k, 0, 1); for (const n in b) { const x = a[n], y = b[n]; if (!x || x === y) U[n] = y; else if (typeof y.value === 'number') U[n].value = G.lerp(x.value, y.value, k); else if (y.value && y.value.isColor) U[n].value.copy(x.value).lerp(y.value, Math.min(1, k * 1.6)); }
      }
    }
    // ---------------------------------------------------------- BUBLINY
    bubbleAt(text, x, y, cls, life) { this.ui.bubble(this, text, { x, y, z: 0.4 }, cls, life || 2.6); }
    say(who, text) { (who === 'n' ? this.maz : this.pl).talk = K.VOICE[text].d; } // oba mluví jen nahrávkami, tady se podle jejich délky hýbe pusa
    react(id) { const d = P[id]; this.queue = d.fx.map((f) => ({ t: f[0], n: f[1], a: f[2] })); if (!this.sim.p.moving) this.giggle = 3; }
    tick(dt) {
      this.time += dt; if (this.hint > 0) this.hint -= dt; const n = this.sim.n;
      if (this.queue && n.mode === 'react') this.queue = this.queue.filter((f) => { if (n.t < f.t) return true; K.FXH[f.n](this, f.a); return false; });
      this.place(dt); this.fx.tick(dt); this.world.tick(dt, [n, this.sim.p], this.tx); this.steady(); this.world.fast = false; this.glow(dt);
    }
    endReact(id) { const w = this.world, r = this.maz; this.queue = null; r.xray(false); r.wrapG.visible = r.armor.visible = false; if (id !== 'dye' && id !== 'toner' && id !== 'bench') r.tint(''); else this.fx.after(9, () => r.tint('')); for (const [k, m] of [['pc', 'google'], ['pcbed', 'chat'], ['tv', 'video'], ['server', 'servers']]) if (P[id].spot === k) this.fx.after(6, () => w.screens[k].set(m)); }
    project(v) { const p = v.clone().project(this.cam); return p; }
    dispose() { for (const m of this.glowPool) m.dispose(); for (const k in this.glows) this.glows[k].mat.dispose(); G.dispose(this.scene); this.scene.clear(); }
  };

  // ------------------------------------------------------------ ÚVODNÍ DIORAMA: chata přesně podle předlohy (7,6 × 4,2 m)
  K.Diorama = class {
    constructor(ren) {
      this.ren = ren; G.reseed(5); const s = this.scene = new T.Scene(), Q = K.PROPS, B = G.box, Cy = G.cyl, X = G.tex, D = 0x3f2514, W = 0x6b3f22, L = []; this.t = 0; this.fx = new K.FX(s);
      const pl = G.matT(X.plaster), bl = G.matT(X.blue), w = (x0, x1, y0, y1, z, m) => L.push(B(x1 - x0, y1 - y0, 0.12, m, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z, t: 2.2, ol: true }));
      w(-3.8, 0.9, 1.0, 2.75, 2.1, pl); w(-3.8, 0.9, 0.2, 1.0, 2.1, bl); w(-3.8, 3.8, 0.2, 3.3, -2.1, pl); w(0.9, 3.8, 0.2, 2.9, 0.5, pl); w(2.6, 3.8, 0.2, 0.75, 0.57, bl);
      for (const [x, z0, z1] of [[-3.8, -2.1, 2.1], [0.9, 0.5, 2.1], [3.8, -2.1, 0.5]]) { const g = new T.Shape(); const hy = (z) => 2.78 + (2.1 - z) * 0.17; g.moveTo(-z1, 0.2); g.lineTo(-z0, 0.2); g.lineTo(-z0, hy(z0)); g.lineTo(-z1, hy(z1)); const e = new T.ExtrudeGeometry(g, { depth: 0.12, bevelEnabled: false }), u = e.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 2.2, u.getY(i) / 2.2); L.push(G.mk(e, pl, { x: x - 0.06, ry: PI / 2, ol: true })); L.push(B(0.16, 0.75, z1 - z0 + 0.02, bl, { x, y: 0.58, z: (z0 + z1) / 2, t: 1.9 })); for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / (z1 - z0 > 3 ? 3 : 2)) L.push(B(0.2, hy(z) - 0.2, 0.09, D, { x, y: (hy(z) + 0.2) / 2, z })); }
      for (const x of [-3.8, 0.9]) L.push(B(0.1, 2.6, 0.1, D, { x, y: 1.5, z: 2.14 }));
      L.push(Q.roof(-4.3, 4.35, -2.7, 2.75, 2.85, 3.78)); L.push(B(8.4, 0.18, 5.0, G.matT(X.conc), { y: 0.1, x: 0, t: 2, ol: true }));
      // okno se třemi mřížemi
      const wn = G.grp(); for (let i = 0; i < 3; i++) wn.add(G.plane(0.78, 1.05, G.matT(X.lattice), { x: -0.84 + i * 0.84 })); wn.add(B(2.7, 0.12, 0.14, 0xe2d2a6, { y: 0.58 }), B(2.8, 0.12, 0.2, 0xe2d2a6, { y: -0.58 }), ...[0, 1, 2, 3].map((i) => B(0.11, 1.2, 0.14, 0xe2d2a6, { x: -1.26 + i * 0.84 }))); L.push(G.at(wn, -2.0, 1.72, 2.19));
      // komín s kolenem, dveře, veranda
      L.push(Cy(0.13, 0.13, 2.3, 0x7a3f26, { x: -0.1, y: 3.3, z: 2.55 }), Cy(0.17, 0.15, 0.13, 0x5d2f1c, { x: -0.1, y: 4.45, z: 2.55 }), G.tube([[-0.1, 2.3, 2.55], [-0.14, 2.05, 2.5], [-0.3, 1.98, 2.3], [-0.35, 1.98, 2.1]], 0.13, 0x7a3f26), G.at(Q.door(0.85, 1.95), 1.2, 0.35, 0.62), B(0.12, 2.1, 0.12, D, { x: 1.12, y: 1.35, z: 0.6 }), B(0.12, 2.1, 0.12, D, { x: 2.13, y: 1.35, z: 0.6 }));
      L.push(B(2.95, 0.16, 1.85, G.matT(X.deck), { x: 2.35, y: 0.3, z: 1.45, t: 2, ol: true })); for (const x of [2.05, 3.72]) L.push(B(0.16, 2.6, 0.16, W, { x, y: 1.55, z: 2.25 })); L.push(B(0.12, 0.7, 0.12, W, { x: 3.4, y: 2.65, z: 2.25, rz: 0.8 }), G.at(Q.rail(2.05, 3.72, 0), 0, 0.3, 2.25)); const sr = G.at(Q.rail(-0.75, 0.75, 0), 3.72, 0.3, 1.4); sr.rotation.y = PI / 2; L.push(sr);
      for (let i = 0; i < 3; i++) L.push(B(1.0, 0.12, 0.34, 0x8a5630, { x: 1.45, y: 0.3 - i * 0.13, z: 2.55 + i * 0.32 })); L.push(B(0.08, 0.1, 1.2, W, { x: 0.93, y: 0.16, z: 2.85, rx: 0.35 }), B(0.08, 0.1, 1.2, W, { x: 1.98, y: 0.16, z: 2.85, rx: 0.35 }));
      const sm = G.matT(X.solar); for (const x of [2.0, 3.2]) { const p = Q.solarPanel(sm, 1.05, 1.4); G.at(p, x, 4.0, 0.7); p.rotation.x = -0.85; L.push(p, B(0.06, 0.9, 0.06, W, { x: x - 0.4, y: 3.7, z: 0.2 }), B(0.06, 0.9, 0.06, W, { x: x + 0.4, y: 3.7, z: 0.2 })); }
      // okolí
      L.push(G.at(Q.solarStand(sm), -4.5, 0, 3.9, 0.12, 1.05), G.at(Q.solarStand(sm), -2.95, 0, 4.1, 0.05, 1.05), G.at(Q.solarStand(sm), 4.6, 0, 4.1, 0.25, 1.2), G.at(Q.tarp(1.3, 0.7), -2.6, 0, 3.0), G.at(Q.tarp(1.1, 0.85), 3.7, 0, 3.3), G.at(Q.ibc(), 5.4, 0, 1.6, -0.3, 0.9), G.at(Q.blocks(), 3.0, 0, 2.75), G.at(Q.logs(12), 5.3, 0, -0.2, -0.4), G.at(Q.barrel(), -4.7, 0, 1.3));
      for (let i = 0; i < 4; i++) L.push(B(0.16, 1.7, 0.1, [0x5a3a22, 0x7d5230, 0x4a2f1c, 0x8a6238][i], { x: -4.4 - i * 0.14, y: 0.75, z: -0.7 + i * 0.28, rz: -0.35 - i * 0.05 }));
      for (const [x, z, r] of [[-5.9, 0.4, 1.0], [-5.3, -2.2, 1.3], [6.6, -1.6, 1.3], [6.4, 2.4, 0.7], [0.35, 3.0, 0.45], [-6.6, 3.2, 0.7], [3.2, -4, 1.2]]) L.push(G.at(Q.bush(r, 0x6aa83a), x, 0, z));
      for (const [x, z] of [[-5.6, 5.4], [-0.6, 4.3], [4.2, 5.0], [6.2, 3.8], [0.2, 5.9], [-3.4, 6.0]]) L.push(G.at(Q.flowers(9, 1.6), x, 0, z), G.at(Q.tuft(14, 1.8), x + 0.4, 0, z + 0.3));
      for (let i = 0; i < 20; i++) L.push(B(0.6, 0.04, 0.45, G.matT(X.path), { x: 1.5 + Math.sin(i * 0.5) * 0.5 + (G.rnd() - 0.5) * 0.9, y: 0.02, z: 3.6 + i * 0.17, ry: G.rnd() * 3, ol: false }));
      for (let i = 0; i < 30; i++) { const a = -0.3 + i / 29 * (PI + 0.6), r = 9 + G.rnd() * 7; L.push(G.at(Q.spruce(6 + G.rnd() * 6, 1.4 + G.rnd() * 0.8), Math.cos(a) * r * 1.35, 0, -Math.sin(a) * r * 0.75 - 1.5)); } L.push(G.at(Q.spruce(7.2, 1.7), -6.7, 0, -1.4));
      L.push(B(90, 0.2, 60, G.matT(X.grass), { y: -0.1, t: 4, ol: false }));
      const g = G.grp(L); s.add(g); G.bake(g);
      const sky = new T.Mesh(new T.SphereGeometry(70, 20, 12), new T.MeshBasicMaterial({ side: T.BackSide, map: G.canvas(4, 128, (c) => { const l = c.createLinearGradient(0, 0, 0, 128); l.addColorStop(0.2, '#e0683f'); l.addColorStop(0.36, '#f59a4a'); l.addColorStop(0.5, '#ffdf94'); c.fillStyle = l; c.fillRect(0, 0, 4, 128); }, false) })); s.add(sky);
      s.add(new T.HemisphereLight(0xffe6c8, 0x7a6a50, 1.7)); const d = new T.DirectionalLight(0xffd9a0, 2.7); d.position.set(-9, 12, 13); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); const c = d.shadow.camera; c.left = c.bottom = -13; c.right = c.top = 13; c.far = 50; d.shadow.normalBias = 0.03; d.shadow.bias = -0.0008; s.add(d);
      this.cam = new T.PerspectiveCamera(30, 1.6, 1, 160); this.maz = new K.Rig('maz'); this.pl = new K.Rig('pl'); s.add(this.maz.root, this.pl.root); this.k = 0; this.next = 0;
    }
    tick(dt) {
      this.t += dt; const t = this.t, m = this.maz, SEQ = [['checkphone', 4], ['argue', 3], ['rage', 2.4], ['listen', 2.4], ['look', 3], ['theorize', 4], ['polka', 4], ['dizzy', 2]];
      this.next -= dt; if (this.next < 0) { const q = SEQ[this.k++ % SEQ.length]; this.next = q[1]; m.play(q[0]); if (q[0] === 'rage') for (let i = 0; i < 8; i++) this.fx.after(i * 0.12, () => { for (const d of [1, -1]) this.fx.emit('puff', m.root.position.x + 0.25 * d, m.root.position.y + 2.4, m.root.position.z, { v: [1.8 * d, 0.7, 0], s: 0.18, grow: 2, life: 0.6 }); }); if (q[0] === 'polka') for (let i = 0; i < 14; i++) this.fx.after(i * 0.25, () => this.fx.emit(['♪', '♫'][i % 2], m.root.position.x + (Math.random() - 0.5) * 1.4, m.root.position.y + 2.5, m.root.position.z, { v: [0, 1, 0], s: 0.3, life: 1.2 })); }
      const p = m.update(dt, 0.1, 0); m.root.position.set(0.95 + p.wx * 0.4, p.wy, 5.6); this.pl.play(this.k % 8 === 3 || this.k % 8 === 0 ? 'giggle' : 'peek'); const q = this.pl.update(dt, 0.5, 0); this.pl.root.position.set(-1.15 + q.wx, 0, 3.55);
      if (Math.random() < dt * 4) this.fx.emit("puff", -0.1, 4.6, 2.55, { v: [0.25, 0.7, 0], s: 0.24, grow: 2.4, life: 2.4, c: 0xd8d0c8 }); this.fx.tick(dt);
    }
    render(W, H, shift) { const c = this.cam, a = W / H; c.aspect = a; c.fov = a < 1.2 ? 46 : 31; const s = Math.sin(this.t * 0.12) * 1.6; c.position.set(-6.5 + s, 4.9, 15.5); const f = shift * (a > 1.2 ? 2.7 : 0); c.lookAt(0.2 - f, 1.75, 0.5); c.updateProjectionMatrix(); const r = this.ren; r.setScissorTest(false); r.setViewport(0, 0, W, H); G.outU.value = 2 * Math.tan(c.fov * PI / 360) / H * Math.max(1.5, H / 520); r.render(this.scene, c); }
  };
})(window.K);
