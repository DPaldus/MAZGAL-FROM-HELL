/* Zvuk: skutečné nahrávky. Hudba je ve složce hudba/, zvuky v js/zvuky.js, Mazgalovy hlášky ve složce hlasky/.
   Synteticky vzniká už jen šum (pára, oheň, výbuch) a prdy. */
(function (K) {
  'use strict';
  const A = K.A = { ctx: null, opt: { music: 0.6, sfx: 0.8, voice: 0.9 } };
  let master, sfx, noise;
  A.init = () => {
    if (A.ctx) { A.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = A.ctx = new C(); master = c.createDynamicsCompressor(); master.threshold.value = -14; const out = c.createGain(); out.gain.value = 0.8; master.connect(out); out.connect(c.destination);
    sfx = c.createGain(); sfx.connect(master);
    noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    A.apply(); load(); setInterval(mix, 50);
  };
  A.apply = () => { if (!A.ctx) return; sfx.gain.value = A.opt.sfx; };
  // ------------------------------------------------------------ stavební kameny
  const tone = (f, t, d, o) => { // f = číslo nebo [od, do]
    o = o || {}; const c = A.ctx, a = c.createOscillator(), g = c.createGain(), T = c.currentTime + t; a.type = o.w || 'square';
    const F = Array.isArray(f) ? f : [f, f]; a.frequency.setValueAtTime(F[0], T); for (let i = 1; i < F.length; i++) a.frequency.exponentialRampToValueAtTime(Math.max(1, F[i]), T + d * i / (F.length - 1));
    const v = (o.v || 0.2) * (o.g || 1); g.gain.setValueAtTime(0.0001, T); g.gain.linearRampToValueAtTime(v, T + (o.a || 0.005)); g.gain.exponentialRampToValueAtTime(0.0005, T + d);
    let n = a; if (o.lp) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = o.lp; a.connect(q); n = q; }
    if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; l.connect(lg).connect(a.frequency); l.start(T); l.stop(T + d); }
    n.connect(g).connect(o.out || sfx); a.start(T); a.stop(T + d + 0.03);
  };
  const hiss = (t, d, o) => { o = o || {}; const c = A.ctx, s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(), T = c.currentTime + t; s.buffer = noise; s.loop = true; q.type = o.type || 'bandpass'; const F = Array.isArray(o.f) ? o.f : [o.f || 1000, o.f || 1000]; q.frequency.setValueAtTime(F[0], T); q.frequency.exponentialRampToValueAtTime(F[1], T + d); q.Q.value = o.q || 1; g.gain.setValueAtTime(0.0001, T); g.gain.linearRampToValueAtTime((o.v || 0.3) * (o.g || 1), T + (o.a || 0.004)); g.gain.exponentialRampToValueAtTime(0.0005, T + d); s.connect(q).connect(g).connect(o.out || sfx); s.start(T, Math.random()); s.stop(T + d + 0.03); };
  const R = (a, b) => a + Math.random() * (b - a);
  // ------------------------------------------------------------ nahrávky
  const buf = {}, last = {}, load = () => { for (const n in K.SND || {}) { buf[n] = []; K.SND[n].forEach((b) => { const q = atob(b), a = new Uint8Array(q.length); for (let i = 0; i < a.length; i++) a[i] = q.charCodeAt(i); A.ctx.decodeAudioData(a.buffer, (d) => buf[n].push(d), () => {}); }); } };
  // o.r = rychlost (číslo nebo průběh), o.d = délka, o.n = konkrétní nahrávka; jinak se střídají a nikdy nezní dvakrát táž po sobě
  const smp = (n, t, v, o) => {
    const L = buf[n]; if (!L || !L.length) return; o = o || {}; let k = o.n !== undefined ? o.n % L.length : Math.floor(Math.random() * L.length); if (o.n === undefined && L.length > 1 && k === last[n]) k = (k + 1) % L.length; last[n] = k;
    const c = A.ctx, a = c.createBufferSource(), g = c.createGain(), T = c.currentTime + (t || 0), r = o.r || 1; a.buffer = L[k];
    if (Array.isArray(r)) { a.playbackRate.setValueAtTime(r[0], T); for (let i = 1; i < r.length; i++) a.playbackRate.linearRampToValueAtTime(r[i], T + o.d * i / (r.length - 1)); } else a.playbackRate.value = r;
    g.gain.setValueAtTime(v * (o.g === undefined ? 1 : o.g), T); if (o.d) { g.gain.setValueAtTime(v * (o.g === undefined ? 1 : o.g), T + o.d * 0.75); g.gain.linearRampToValueAtTime(0.0001, T + o.d); }
    a.connect(g).connect(sfx); a.start(T); if (o.d) a.stop(T + o.d + 0.02);
  };
  const S = {
    stepW: (g) => smp('wood', 0, 0.3, { g, r: R(0.88, 1.08) }), stepG: (g) => smp('grass', 0, 0.26, { g, r: R(0.9, 1.1) }), stepC: (g) => smp('stone', 0, 0.26, { g, r: R(0.88, 1.08) }), slap: (g) => smp('soft', 0, 0.3, { g, r: R(1.1, 1.3) }),
    tick: () => smp('knock', 0, 0.12, { r: 1.5 }), click: () => smp('knock', 0, 0.4, { n: 0, r: 1.15 }), open: () => { smp('latch', 0, 0.35); smp('creak', 0.05, 0.35, { r: 1.2 }); }, door: (g) => { smp('dopen', 0, 0.6, { g }); smp('dclose', 0.55, 0.45, { g }); },
    pick: () => { smp('cloth', 0, 0.35); smp('pick', 0.02, 0.4); }, combine: () => { smp('latch', 0, 0.4); smp('combine', 0.08, 0.42); }, armed: () => { smp('latch', 0, 0.45); smp('armed', 0.08, 0.5); }, doc: () => { smp('page', 0, 0.8); smp('doc', 0.25, 0.42); }, nope: () => smp('nope', 0, 0.42, { r: 0.84 }),
    tinker: () => smp(Math.random() < 0.5 ? 'metal' : 'knock', 0, 0.16, { r: R(1, 1.3) }), hide: () => { smp('cloth', 0, 0.6); smp('cloth', 0.13, 0.4, { r: 0.85 }); }, unhide: () => smp('cloth', 0, 0.6, { r: 1.15 }),
    sus: () => smp('sus', 0, 0.55), chase: () => { smp('chase', 0, 0.8); smp('punch', 0, 0.4); }, thud: () => { smp('punch', 0, 0.8, { r: 0.8 }); smp('heavy', 0, 0.8, { r: 0.75 }); smp('plank', 0.03, 0.35, { r: 0.8 }); },
    boing: () => { smp('tin', 0, 0.65, { d: 0.8, r: [0.7, 1.7, 0.9, 1.5, 0.95, 1.3, 1] }); smp('creak', 0, 0.3, { r: 2 }); }, pop: () => smp('soft', 0, 0.8, { r: 2.1 }), whistle: () => smp('combine', 0, 0.45, { r: 1.35 }), fall: () => { smp('fallp', 0, 0.55, { r: 1.1 }); hiss(0, 0.7, { f: [2200, 400], v: 0.1, a: 0.2 }); },
    stars: () => { for (let i = 0; i < 5; i++) smp('glass', i * 0.2, 0.12, { r: 1.6 + (i % 3) * 0.15 }); }, zap: () => { for (let i = 0; i < 16; i++) { hiss(i * 0.09 + R(0, 0.03), R(0.03, 0.08), { f: R(2200, 6000), v: 0.38 }); if (i % 4 === 0) smp('plate', i * 0.09, 0.16, { r: R(1.4, 2) }); } },
    explosion: () => { hiss(0, 1.1, { type: 'lowpass', f: [2600, 70], v: 1.3 }); smp('punch', 0, 1, { r: 0.45 }); smp('heavy', 0.02, 1, { r: 0.4 }); [0.3, 0.42, 0.6].forEach((t) => smp('plank', t, 0.25)); }, puff: () => { hiss(0, 0.6, { type: 'lowpass', f: [1800, 200], v: 0.7 }); smp('soft', 0, 0.5, { r: 0.8 }); },
    steam: () => { hiss(0, 0.9, { type: 'highpass', f: 3200, v: 0.3, a: 0.08 }); smp('pot', 0.05, 0.25); }, fire: () => hiss(0, 1.9, { f: [500, 900], v: 0.8, a: 0.1, q: 0.6 }),
    alarm: () => { for (let i = 0; i < 5; i++) smp('bell', i * 0.24, 0.32, { n: i, r: 1.5, d: 0.5 }); }, sirens: () => { smp('phone', 0, 0.4); smp('phone', 1.1, 0.3, { r: 1.2 }); for (let i = 0; i < 10; i++) smp('bell', i * 0.36, 0.25, { n: i, r: 1.4, d: 0.5 }); smp('sad', 3.2, 0.5); },
    ring: () => { smp('phone', 0, 0.55); smp('phone', 0.35, 0.3, { r: 1.13 }); smp('phone', 1.6, 0.45, { r: 0.92 }); }, notif: () => A.notif(0),
    fart: () => { const d = R(0.3, 0.75), f = R(65, 105); tone([f * 1.3, f, f * 1.5, f * 0.8], 0, d, { w: 'sawtooth', v: 0.5, lp: 620, vib: [R(22, 34), 26] }); }, meow: () => smp('meow', 0, 0.55, { r: R(0.92, 1.15) }),
    powerdown: () => { smp('tin', 0, 0.6, { d: 1.3, r: [0.9, 0.2] }); smp('dclose', 0, 0.6, { r: 0.7 }); smp('sad', 0.25, 0.5, { r: 0.85 }); }, heartbeat: () => { smp('heavy', 0, 0.7, { r: 0.55 }); smp('heavy', 0.22, 0.5, { r: 0.5 }); }, clock: () => { for (let i = 0; i < 10; i++) smp('knock', i * 0.3, 0.3, { n: i % 2, r: i % 2 ? 1.3 : 1.6 }); },
    ding: () => smp('bell', 0, 0.4, { n: 0, r: 1.8 }), crash: () => { ['plank', 'metal', 'glassm', 'pot', 'plate', 'plank', 'tin', 'glass', 'metal'].forEach((n, i) => smp(n, i * 0.07 + R(0, 0.03), 0.42, { r: R(0.8, 1.15) })); }, stretch: () => { smp('creak', 0, 0.55, { r: 0.75 }); smp('creak', 0.35, 0.45, { r: 1.1 }); },
    bubbles: () => { for (let i = 0; i < 9; i++) smp('soft', i * 0.09, 0.22, { r: R(1.8, 3) }); }, cry: () => smp('sad', 0, 0.5, { r: 0.8 }), hearts: () => smp('hearts', 0, 0.35), rocket: () => { hiss(0, 3.2, { type: 'lowpass', f: [400, 1700], v: 1.1, a: 0.2 }); smp('heavy', 0, 0.8, { r: 0.4 }); }, fuse: () => hiss(0, 0.8, { type: 'highpass', f: 4500, v: 0.25 }),
    levit: () => smp('levit', 0, 0.4, { r: 0.7 }), glitch: () => { for (let i = 0; i < 5; i++) smp('plate', i * 0.07, 0.22, { r: R(0.8, 1.7) }); }, keys: (g) => { for (let i = 0; i < 5; i++) smp('knock', i * R(0.09, 0.14), 0.16, { g, r: R(1.7, 2.2) }); }, botAlarm: () => { for (let i = 0; i < 4; i++) smp('bell', i * 0.16, 0.3, { n: 1, r: 1.9, d: 0.3 }); smp('tin', 0, 0.4); },
    polka: () => { smp('polka', 0, 0.9); duckT = 6; }, win: () => { smp('win', 0, 0.9); A.crowd('clap', 0.4); }, lose: () => { smp('lose', 0, 0.9); A.crowd('', 1.2); }, star: () => smp('star', 0, 0.5)
  };
  A.notif = (t) => smp('glass', t, 0.22, { r: 1.25 });
  A.play = (n, g) => { if (A.ctx && A.ctx.state === 'running' && S[n] && (g === undefined || g > 0.03)) S[n](g === undefined ? 1 : g); };
  // smích a potlesk diváků
  A.crowd = (kind, t0) => {
    if (!A.ctx || A.ctx.state !== 'running') return;
    if (kind === 'clap') smp('clap', t0 || 0, 0.5); else if (kind === 'big') smp('big', t0 || 0, 0.6); else smp('laugh', t0 || 0, 0.42, { r: R(0.94, 1.06) });
  };
  // ------------------------------------------------------------ hlášky: jen skutečné nahrávky (hlasky/ a hlasky-wuandelle/). who: n = Mazgal, p = Wuandelle
  const clip = { n: null, p: null }, clips = {}, on = (w) => clip[w] && !clip[w].paused && !clip[w].ended;
  A.speak = (text, gain, who) => {
    who = who || 'n'; A.hush(who); const V = K.VOICE[text]; if (!V || A.opt.voice <= 0.01) return;
    const a = clip[who] = clips[text] || (clips[text] = new Audio(V.url)); a.g = Math.min(1, A.opt.voice * Math.max(0.5, gain === undefined ? 1 : gain)); a.volume = a.g; a.currentTime = 0; a.play().catch(() => {});
  };
  A.hush = (who) => { for (const w of who ? [who] : ['n', 'p']) if (clip[w]) { clip[w].pause(); clip[w] = null; } };
  // ------------------------------------------------------------ hudba: skutečné orchestry, volná díla (hudba/ZDROJE.txt)
  const base = new URL('../hudba/', document.currentScript.src).href, TR = { menu: ['menu'], calm: ['klid1', 'klid2'], tense: ['napeti'], chase: ['honicka'] }, el = {};
  let want = null, cur = null, wantT = 0, holdT = 0, side = 1, duckT = 0, duck = 1;
  A.music = (n) => { if (n !== want) { want = n; wantT = 0; } };
  const track = (n) => { const f = TR[n][n === 'calm' ? side % 2 : 0]; if (!el[f]) { const a = el[f] = new Audio(base + f + '.mp3'); a.preload = 'auto'; a.volume = 0; a.k = 0; a.loop = n !== 'calm'; if (n === 'calm') a.onended = () => { side++; a.currentTime = 0; a.k = 0; }; } return el[f]; };
  // Hladké přechody: klid a napětí pokračují, kde přestaly, honička začíná od začátku. Pod hlasem se hudba ztiší.
  function mix() {
    const dt = 0.05; wantT += dt; holdT += dt; duckT = Math.max(0, duckT - dt);
    if (want !== cur && (want === null || want === 'menu' || cur === null || cur === 'menu' || want === 'chase' || (want === 'tense' ? wantT > 0.5 : wantT > 2.5) && holdT > 2)) {
      if (want === 'calm' && cur === 'menu') side++; cur = want; holdT = 0; if (cur) { const a = track(cur); if (cur === 'chase' || cur === 'menu') a.currentTime = 0; }
    }
    if (on('n')) clip.n.volume = G01(clip.n.volume + (clip.n.g * (on('p') ? 0.2 : 1) - clip.n.volume) * 0.35); // když mluví Wuandelle, Mazgal je jen v pozadí
    const talk = on('n') || on('p'), D = duckT > 0 ? 0.05 : talk ? 0.4 : 1; duck += (D - duck) * (D < duck ? 0.22 : 0.06);
    const now = cur && !document.hidden ? track(cur) : null;
    for (const f in el) {
      const a = el[f], up = a === now && A.opt.music > 0.01; a.k = G01(a.k + (up ? dt / (cur === 'chase' ? 0.25 : 0.9) : -dt / 0.6)); a.volume = G01(a.k * a.k * A.opt.music * 0.6 * duck);
      if (up && a.paused && !a.ask) { a.ask = true; a.play().catch(() => {}).then(() => { a.ask = false; }); } else if (!up && a.k <= 0 && !a.paused) a.pause();
    }
  }
  const G01 = (v) => Math.max(0, Math.min(1, v));
  A.state = () => ({ want, cur, duck: +duck.toFixed(2), hlaska: ['n', 'p'].filter(on).map((w) => w + ': ' + decodeURIComponent(clip[w].src.split('/').pop()) + ' ' + clip[w].currentTime.toFixed(1) + 's ' + clip[w].volume.toFixed(2)), zvuky: Object.keys(buf).filter((n) => buf[n].length).length, hraje: Object.keys(el).filter((f) => !el[f].paused).map((f) => f + ' ' + el[f].currentTime.toFixed(1) + 's ' + el[f].volume.toFixed(2)) });
})(window.K);
