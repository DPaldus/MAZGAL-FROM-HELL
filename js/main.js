/* Start hry, smyčka, ovládání, ukládání */
(function (K) {
  'use strict';
  const T = window.THREE, G = K.G, S = K.SPOTS, L = K.LINKS, P = K.PRANKS, A = K.A, KEY = 'mazgal-from-hell';
  const load = () => { let s = {}; try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { s = {}; } return Object.assign({ open: 0, lv: {}, docs: [], pranks: [], opt: {} }, s); };

  class Game {
    constructor() {
      this.cv = document.getElementById('c'); this.save = load(); Object.assign(A.opt, this.save.opt);
      this.ren = new T.WebGLRenderer({ canvas: this.cv, antialias: true, powerPreference: 'high-performance' }); this.ren.shadowMap.enabled = true; this.ren.shadowMap.type = T.PCFSoftShadowMap;
      this.ui = new K.UI(this); this.mode = 'menu'; this.keys = {}; this.sel = -1; this.last = performance.now(); this.slow = 0; this.hz = 1 / 60; this.drift = 0; this.q = 0; this.v3 = new T.Vector3();
      this.resize(); addEventListener('resize', () => this.resize()); this.input(); this.toMenu();
      document.getElementById('boot').remove(); requestAnimationFrame((t) => this.loop(t));
    }
    store() { this.save.opt = Object.assign({}, A.opt); try { localStorage.setItem(KEY, JSON.stringify(this.save)); } catch (e) { /* bez ukládání */ } }
    resize() { this.W = innerWidth; this.H = innerHeight; this.ren.setPixelRatio(Math.max(0.8, Math.min(2, Math.max(devicePixelRatio, 1.5)) - this.q * 0.25)); // tenké linky se na běžném monitoru kreslí ve vyšším rozlišení, na pomalém stroji ubírá
      this.ren.setSize(this.W, this.H, false); }
    toMenu() { this.dropView(); if (!this.dio) this.dio = new K.Diorama(this.ren); this.mode = 'menu'; this.ui.hudOff(); this.ui.menu(this.save); A.music('menu'); A.hush(); }
    dropView() { if (this.view) { this.view.dispose(); this.view = null; this.sim = null; } }
    play(i) {
      A.hush(); this.dropView(); this.ui.static(); this.idx = i; this.sim = new K.Sim(i); this.view = new K.View(this.sim, this.ren, this.ui); this.mode = 'play'; this.sel = -1; this.ui.show(''); this.ui.hudOff(); this.ui.hudOn(this.sim); this.endT = 0; this.moved = false; this.goalTold = false; this.watch = false; A.play('doc'); this.view.camera(9, this.W / this.H); this.view.warm(); this.skip = 2; A.music('calm');
      document.activeElement && document.activeElement.blur();
    }
    option(k, v) { A.opt[k] = v; A.apply(); this.store(); }
    action(a, v) {
      const u = this.ui, s = this.save; v = +v;
      switch (a) {
        case 'menu': if (this.mode !== 'menu') this.toMenu(); else u.menu(s); break;
        case 'quit': u.static(); this.toMenu(); break;
        case 'levels': if (this.view) this.toMenu(); u.levels(s); break;
        case 'brief': if (this.view) this.toMenu(); u.brief(v, s); break;
        case 'play': this.play(v); break; case 'retry': this.play(this.idx); break;
        case 'docs': u.docs(s); break; case 'doc': u.doc(v, 'docs'); break; case 'album': u.album(s); break; case 'help': u.help(); break; case 'settings': u.settings(); break; case 'phelp': u.help('pause'); break; case 'psettings': u.settings('pause'); break;
        case 'pause': this.pause(); break; case 'resume': this.mode = 'play'; u.show(''); break;
        case 'wipe': if (this.wipeAsk) { this.save = { open: 0, lv: {}, docs: [], pranks: [], opt: {} }; this.store(); this.wipeAsk = false; u.menu(this.save); } else { this.wipeAsk = true; const b = document.querySelector('[data-a=wipe]'); b.textContent = 'Opravdu smazat?'; setTimeout(() => { this.wipeAsk = false; }, 4000); } break;
        case 'sneak': this.sim.p.sneak = !this.sim.p.sneak; break; case 'hint': this.view.hint = 4; break;
        case 'slot': if (this.sel >= 0 && this.sel !== v) { if (this.sim.combine(this.sim.inv[this.sel], this.sim.inv[v])) this.ui.new = this.sim.inv[this.sim.inv.length - 1]; this.sel = -1; } else this.sel = this.sel === v ? -1 : v; break;
      }
    }
    pause() { if (this.mode !== 'play') return; this.mode = 'pause'; this.ui.pause(); this.ui.tooltip(); A.hush(); this.sim.command({ kind: 'key', d: 0 }); this.keys = {}; }
    // ---------------------------------------------------------- OVLÁDÁNÍ
    input() {
      const c = this.cv; let down = null;
      const nd = (e) => [e.clientX / this.W * 2 - 1, 1 - e.clientY / this.H * 2];
      c.addEventListener('contextmenu', (e) => e.preventDefault());
      c.addEventListener('pointerdown', (e) => { A.init(); if (this.mode !== 'play') return; down = { x: e.clientX, y: e.clientY, pan: this.view.pan, py: this.view.panY, drag: false, b: e.button, v: this.view }; c.setPointerCapture(e.pointerId); });
      c.addEventListener('pointermove', (e) => {
        this.mouse = [e.clientX, e.clientY]; if (this.mode !== 'play') return; this.view.mx = e.clientX / this.W - 0.5;
        if (down) { const dx = e.clientX - down.x; if (down.drag || Math.hypot(dx, e.clientY - down.y) > 12) { if (!down.drag) { down.drag = true; down.x = e.clientX; down.y = e.clientY; } this.view.grab = true; const k = this.view.dist * 0.5 / this.H; this.view.pan = G.clamp(down.pan - (e.clientX - down.x) * k, -56, 56); this.view.panY = Math.max(-5, Math.min(4, down.py + (e.clientY - down.y) * k)); this.view.hover = null; return; } }
        this.view.hover = this.view.pick(...nd(e)); this.stale = false;
      });
      c.addEventListener('pointerup', (e) => {
        if (!down) return; const d = down; down = null; d.v.grab = false; if (d.drag || this.mode !== 'play' || d.b === 2) return;
        const now = performance.now(), h = this.view.pick(...nd(e)); h.run = now - (this.lc || 0) < 330 || e.shiftKey; this.lc = now; this.go(h, e);
      });
      c.addEventListener('pointercancel', () => { if (down) down.v.grab = false; down = null; });
      c.addEventListener('pointerleave', () => { if (this.view) { this.view.hover = null; this.view.mx = 0; } });
      c.addEventListener('wheel', (e) => { if (this.view) { this.view.zoom = Math.max(9, Math.min(27, this.view.zoom * Math.exp(Math.max(-240, Math.min(240, e.deltaY * (e.deltaMode === 1 ? 33 : 1))) * 0.0011))); e.preventDefault(); } }, { passive: false });
      addEventListener('keydown', (e) => {
        A.init(); const k = e.code; if (k === 'Escape') { if (this.mode === 'play') this.pause(); else if (this.mode === 'pause') this.action('resume'); return; }
        if (this.mode !== 'play' || e.repeat) { if (this.mode === 'play' && ['Space', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault(); return; }
        this.keys[k] = true; if (k === 'KeyC') this.action('sneak'); if (k === 'KeyH') this.action('hint'); if (k === 'KeyE' || k === 'Space' || k === 'ArrowUp' || k === 'KeyW') { e.preventDefault(); this.use(); } if (/^Digit\d/.test(k)) { const i = +k[5] - 1; if (this.sim.inv[i]) this.action('slot', i); }
        if (k.startsWith('Arrow')) e.preventDefault(); this.keyMove();
      });
      addEventListener('keyup', (e) => { this.keys[e.code] = false; if (this.mode === 'play') this.keyMove(); }); addEventListener('blur', () => { this.keys = {}; if (this.mode === 'play') this.keyMove(); });
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); });
    }
    keyMove() { const k = this.keys, d = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0), run = !!(k.ShiftLeft || k.ShiftRight); if (d || this.kd) { if (d) this.view.pan = this.view.panY = 0; this.sim.command({ kind: 'key', d, run }); if (d) this.moved = true; } this.kd = d; }
    go(h) { this.view.pan = this.view.panY = 0; this.moved = true; if (h.kind === 'floor') this.view.fx.emit('ring', h.x, K.floorY(h.s, h.x) + 0.1, 1.2, { s: 0.2, grow: 2.5, life: 0.4 }); else A.play('tick'); this.sim.command(h); this.sel = -1; }
    near() { // nejbližší použitelná věc pro klávesnici
      const p = this.sim.p, s = this.sim; if (p.link) return null; let b = null; const add = (h, x, bias) => { const d = Math.abs(x - p.x) + (bias || 0); if (d < 1.0 && (!b || d < b.d)) b = { h, d }; };
      for (const id in S) { const q = S[id]; if (q.s !== p.s || K.closed.includes(q.room)) continue; const pr = s.prankAt(id), use = q.kind === 'use' ? (pr && !s.done[pr] && !s.armed[id] ? 0 : 0.8) : q.kind === 'box' && s.opened[id] ? 0.8 : q.kind === 'hide' ? 0.12 : 0; add({ kind: 'spot', id }, q.x, use); }
      for (const id in L) for (const e of ['a', 'b']) if (L[id][e].s === p.s && !K.closed.includes(L[id].room)) add({ kind: 'link', id }, L[id][e].x, 0.1); const d = s.docPos; if (!s.docTaken && d.s === p.s) add({ kind: 'doc' }, d.x, -0.2); return b && b.h;
    }
    use() { if (this.sim.p.hide) { this.sim.command({ kind: 'spot', id: this.sim.p.hide }); return; } const h = this.near(); if (h) this.go(h); }
    label(h) {
      const s = this.sim; if (!h || h.kind === 'floor') return null; if (h.kind === 'doc') return ['Tajný spis', 'Sebrat']; if (h.kind === 'link') return [L[h.id].name, K.closed.includes(L[h.id].room) ? 'Zamčeno' : h.id === 'window' ? 'Prolézt (Mazgal neumí)' : 'Projít'];
      const q = S[h.id], pr = s.prankAt(h.id), d = pr && P[pr]; if (q.kind === 'hide') return [q.name, s.p.hide === h.id ? 'Vylézt' : 'Schovat se']; if (q.kind === 'box') return [q.name, s.opened[h.id] ? 'Prázdno' : 'Prohledat']; if (q.kind === 'exit') return [q.name, s.doneN >= s.lv.need ? 'Ukončit díl' : 'Ještě zbývá ' + (s.lv.need - s.doneN)];
      if (!d) return [q.name, '']; if (s.done[pr]) return [q.name, 'Hotovo!']; if (s.armed[h.id]) return [q.name, 'Nastraženo']; return [q.name, !d.item || s.inv.includes(d.item) ? '😈 ' + d.name : '🔍 Chce to ' + K.NEED[d.item]];
    }
    tutorial() { // jen krátké pokyny
      const s = this.sim, p = s.p, n = s.n, arm = Object.keys(s.armed).length; if (s.doneN >= s.lv.need && s.doneN < s.total) return 'Splněno! Odejdi brankou →'; if (s.idx > 0) return '';
      if (!this.moved) return 'Klikni, kam chceš jít'; if (n.mode === 'chase') return p.hide ? 'Ani nedutej!' : 'Uteč a schovej se!'; if (p.hide && n.room === p.room) return 'Ani nedutej!';
      if (n.room === p.room && !p.hide && n.mode !== 'react') return 'Schovej se!'; if (!s.opened.pot) return 'Prohledej květináč na verandě'; if (!arm && !s.doneN) { // doporučí jen past v místnosti, kam Mazgal zrovna nejde
        const R = K.ROOMS, busy = [n.room, S[n.goal] && S[n.goal].room, S[s.nextStop].room], q = s.lv.pranks.map((i) => P[i]).find((d) => (!d.item || s.inv.includes(d.item)) && !busy.includes(S[d.spot].room));
        return q ? S[q.spot].icon + ' Nastraž past: ' + R[S[q.spot].room].name : 'Počkej, až Mazgal odejde';
      } if (arm && !p.hide && !s.doneN) return 'Past čeká. Schovej se!'; if (arm) return 'Teď počkej…'; return 'Honem další past! Kombo!';
    }
    // ---------------------------------------------------------- UDÁLOSTI ZE SIMULACE
    events() {
      const s = this.sim, v = this.view, u = this.ui, lit = (id) => v.vol(S[id].x, S[id].s);
      for (const e of s.ev.splice(0)) switch (e.type) {
        case 'say': v.say(e.who, e.text); A.speak(e.text, e.who === 'n' ? v.vol(s.n.x, s.n.s) : 1, e.who); break; case 'hushp': A.hush('p'); v.pl.talk = 0; break; case 'hint': A.play('nope'); u.toast(e.text); break;
        case 'box': A.play(e.items.length ? 'pick' : 'nope'); for (const i of e.items) { u.toast(K.ITEMS[i][1] + ' ' + K.ITEMS[i][0]); u.new = i; } break;
        case 'combine': A.play('combine'); u.toast('🔧 ' + K.ITEMS[e.item][1] + ' ' + K.ITEMS[e.item][0]); break; case 'need': A.play('nope'); u.toast('🤔 Chce to ' + K.NEED[e.item]); break;
        case 'armed': A.play('armed'); u.toast('🪤 Nastraženo!'); break;
        case 'hide': A.play('hide'); break; case 'unhide': A.play('unhide'); break; case 'sus': A.play('sus'); v.fx.emit('?', v.mazPos.x + 0.3, v.mazPos.y + 2.9, 0.6, { s: 0.6, life: 1.3, pop: true, top: true }); break;
        case 'act': { const a = S[e.id].anim; if (a === 'type') A.play('keys', lit(e.id)); break; } case 'lure': A.play('botAlarm'); u.toast('🔔 Běží sem!'); break;
        case 'react': A.hush('n'); v.maz.talk = 0; v.react(e.pr); if (!this.save.pranks.includes(e.pr)) { this.save.pranks.push(e.pr); this.store(); } u.toast('+' + e.pts, 'hit'); if (e.chain > 1) u.toast('KOMBO ×' + e.chain + '!', 'cmb'); setTimeout(() => A.crowd(e.chain > 1 ? 'big' : 'laugh'), 1700); setTimeout(() => A.crowd(e.chain > 1 ? 'clap' : 'laugh'), 4300); break;
        case 'reactend': v.endReact(e.pr); break; case 'chase': A.play('chase'); v.fx.emit('!', v.mazPos.x + 0.3, v.mazPos.y + 2.9, 0.6, { s: 0.8, life: 1.3, pop: true, top: true }); break;
        case 'caught': u.caught(true); A.play('fall'); v.landed = false; if (e.variant === 1) setTimeout(() => A.play('boing'), 700); setTimeout(() => A.crowd('big'), 1500); break; case 'respawn': A.hush(); v.pl.talk = 0; u.caught(false); u.static(); v.pl.reset(); v.jump('p'); v.camera(9, this.W / this.H); u.toast('👟'.repeat(s.lives)); break;
        case 'bot': A.play('botAlarm'); v.fx.word('PÍP PÍP!', e.x, K.floorY(e.s, e.x) + 1.6, 1.3, '#ff4a3a', 0.8); break; case 'phase': v.world.phase(e.ph); break; case 'day': if (e.n === s.lv.days) u.toast('Poslední den!', 'cmb'); break;
        case 'doc': A.play('doc'); u.toast('📜 Tajný spis!'); if (!this.save.docs.includes(e.n)) { this.save.docs.push(e.n); this.store(); } break;
        case 'over': this.over(e); break;
      }
    }
    over(o) { const q = this.save.lv[this.idx] || { stars: 0, score: 0 }, rec = o.ok && o.score > q.score; if (o.ok) { this.save.lv[this.idx] = { stars: Math.max(q.stars, o.stars), score: Math.max(q.score, o.score) }; this.save.open = Math.max(this.save.open, Math.min(11, this.idx + 1)); this.store(); } this.res = [o, rec]; this.endT = 1.1; A.music(null); A.play(o.ok ? 'win' : 'lose'); if (o.ok) { const r = this.view.pl; r.over = (p, t) => K.CLIPS.cheer(p, t, r.ctx); } }
    // ---------------------------------------------------------- SMYČKA
    step(dt) { // jeden krok hry; volá ho smyčka i automatický test
      const s = this.sim; if (!s.over && (this.keys.KeyA || this.keys.KeyD || this.keys.ArrowLeft || this.keys.ArrowRight)) s.p.run = !!(this.keys.ShiftLeft || this.keys.ShiftRight);
      if (!s.over) s.update(dt); this.events(); if (!this.view) return; this.view.tick(dt);
      if (s.p.act && (this.tk = (this.tk || 0) + dt) > 0.2) { this.tk = 0; if (s.p.act.kind === 'arm') { A.play('tinker'); this.view.fx.emit('spark', this.view.plPos.x + (Math.random() - 0.5) * 0.7, this.view.plPos.y + 1.2, 0.1, { v: [(Math.random() - 0.5) * 2, 1.2, 0], s: 0.18, life: 0.4 }); } }
      if (!s.over) A.music(['chase', 'caught'].includes(s.n.mode) ? 'chase' : ['sus', 'inv', 'look', 'search'].includes(s.n.mode) || (s.n.room === s.p.room && s.n.mode !== 'react') ? 'tense' : 'calm');
    }
    // Délka snímku se zaokrouhlí na násobek obnovovací periody, aby drobné kolísání časovače nebylo vidět; rozdíl se postupně dorovná.
    pace(raw) {
      if (!(raw > 0) || raw > 0.25) { this.drift = 0; return this.hz; } // návrat z jiného panelu nebo dlouhé zaseknutí
      if (raw > 0.0035 && raw < 0.036 && Math.abs(raw - this.hz) < this.hz * 0.3) this.hz += (raw - this.hz) * 0.04; else if (raw > 0.0035 && raw < this.hz * 0.7) this.hz += (raw - this.hz) * 0.12;
      const k = Math.max(1, Math.round(raw / this.hz)); let dt = Math.abs(raw - k * this.hz) < this.hz * 0.3 ? k * this.hz : raw; this.drift = Math.max(-0.02, Math.min(0.02, this.drift + raw - dt)); const c = this.drift * 0.08; this.drift -= c; dt += c; return Math.min(0.05, Math.max(0.001, dt));
    }
    loop(t) {
      requestAnimationFrame(this.tickF || (this.tickF = (q) => this.loop(q))); const raw = (t - this.last) / 1000; this.last = t; const dt = this.pace(this.skip > 0 ? (this.skip--, 0) : raw);
      if (raw > 0.0225 && raw < 0.25) this.slow++; else this.slow = Math.max(0, this.slow - 1.5); if (this.slow > 70 && this.q < 4) { this.slow = 0; this.q++; this.resize(); }
      const W = this.W, H = this.H;
      if (this.mode === 'menu') { this.dio.tick(dt); const sh = document.querySelector('.menu') ? 1 : 0; this.shift = this.shift === undefined ? sh : G.damp(this.shift, sh, 5, dt); this.dio.render(W, H, this.shift); return; }
      if (this.mode === 'play' || this.mode === 'end') {
        this.step(dt); if (!this.view) return; const v = this.view;
        if (this.endT > 0 && (this.endT -= dt) <= 0) { this.mode = 'end'; this.ui.result(this.res[0], this.idx, this.res[1]); A.hush(); this.ui.caught(false); const ok = this.res[0].ok; setTimeout(() => { if (this.mode === 'end') A.speak(K.quip(ok ? 'finish' : 'lose'), 1, 'p'); }, 900); }
        v.camera(dt, W / H, this.keys.KeyF); this.ui.hudTick(this.sim, this.sel); this.ui.tut(this.mode === 'play' ? this.tutorial() : ''); this.ui.bubbles(v, dt, W, H);
        let h = v.hover, xy = this.mouse; if (this.kd || !this.moused) { const k = this.near(); if ((!h || h.kind === 'floor') && k && !this.sim.p.moving && !this.sim.p.act) { h = k; const w = this.v3.set(v.plPos.x, v.plPos.y + 3, 1).project(v.cam); xy = [(w.x + 1) / 2 * W, (1 - w.y) / 2 * H]; const l = this.label(h); if (l && this.mode === 'play') { this.ui.tooltip(xy[0] - 20, xy[1], '[E] ' + l[0], this.sim.p.hide ? 'Vylézt' : l[1]); h = null; } } }
        if (this.sim.n.mode === 'caught') h = null, this.ui.tooltip(); else if (h) { const l = this.label(h); this.cv.style.cursor = l ? 'pointer' : 'default'; if (this.mode === 'play' && l && xy) this.ui.tooltip(xy[0], xy[1], l[0], l[1]); else this.ui.tooltip(); } else if (!(this.near() && !this.sim.p.moving && !this.sim.p.act)) this.ui.tooltip();
      }
      if (this.view) { this.view.lite = this.q > 1; this.view.render(W, H, this.ui.pipRect(H)); }
    }
  }
  Promise.race([document.fonts ? Promise.all(['400 20px "Luckiest Guy"', '500 20px "Baloo 2"', '800 20px "Baloo 2"'].map((f) => document.fonts.load(f, 'aěšřů'))).catch(() => {}) : 0, new Promise((r) => setTimeout(r, 3000))]).then(() => { try { K.game = new Game(); } catch (e) { console.error(e); const b = document.getElementById('boot'); if (b) b.textContent = 'Hru se nepodařilo spustit. Zkontroluj, že prohlížeč podporuje WebGL. (' + e.message + ')'; } });
})(window.K);
