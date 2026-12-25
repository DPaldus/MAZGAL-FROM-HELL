/* Simulace hry - bez DOM a bez grafiky, aby ji mohl testovat bot. */
(function (K) {
  'use strict';
  const S = K.SPOTS, P = K.PRANKS, L = K.LINKS;
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const other = (e) => (e === 'a' ? 'b' : 'a');
  // Mazgal mluví jen skutečnými nahrávkami z js/hlasky.js. Hraje se ta, která k situaci patří a zazněla nejdávněji;
  // když by se měla brzy opakovat, sáhne se do širší zásoby (klidné, nebo naštvané hlášky).
  const used = {}; let usedN = 0;
  const wide = (keys) => [...new Set(keys.flatMap((k) => K.VOICED[k] || []))], POOL = { calm: wide([...Object.keys(S), 'giveup']), sus: wide(['suspicious', 'investigate', 'lost', 'bot', 'giveup']), angry: wide(['rage', 'chase', 'caught', 'lost', 'suspicious']) };
  const oldest = (c) => { const min = Math.min(...c.map((t) => used[t] || 0)); return pick(c.filter((t) => (used[t] || 0) === min)); };
  const voiced = (key, mood) => { let t = key && K.VOICED[key] ? oldest(K.VOICED[key]) : null; if (!t || (used[t] && usedN - used[t] < 15)) t = oldest(POOL[mood]); used[t] = ++usedN; return t; };
  // Wuandelle: nejdéle nehraná nahrávka k situaci; kdyby se měla brzy opakovat, řekne něco jen tak
  const quip = K.quip = (key) => { const q = K.VOICEDW; let t = oldest(q[key] || q.amb); if (used[t] && usedN - used[t] < 14) t = oldest(q.amb); used[t] = ++usedN; return t; };
  // Pauza mezi hláškami v sekundách podle toho, co zrovna dělá
  const GAP = { go: [0.9, 2.6], act: [0.9, 2.6], sus: [1, 2], inv: [0.6, 1.6], look: [0.6, 1.6], react: [0.25, 0.6], chase: [0.4, 1.1], search: [0.6, 1.6], caught: [0.4, 0.8] };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  K.closed = [];
  K.clampX = (s, x) => { const r = K.STRIPS[s]; return clamp(x, s === 'C' && K.closed.includes('energo') ? 0.6 : r[0], r[1]); };

  // Nejkratší cesta: chůze po pásu + okno / cestička / poklop / žebřík
  K.findPath = function (s, x, ts, tx, who) {
    let best = null;
    (function dfs(s, x, cost, used, segs) {
      if (best && cost >= best.cost) return;
      if (s === ts) {
        const c = cost + Math.abs(tx - x);
        if (!best || c < best.cost) best = { cost: c, segs: segs.concat({ x: tx }) };
      }
      for (const id in L) {
        if (used.includes(id) || (L[id].who === 'player' && who !== 'player') || K.closed.includes(L[id].room)) continue;
        for (const e of ['a', 'b']) {
          const n = L[id][e];
          if (n.s !== s) continue;
          const o = L[id][other(e)];
          dfs(o.s, o.x, cost + Math.abs(n.x - x) + L[id].len, used.concat(id), segs.concat({ x: n.x }, { link: id, from: e }));
        }
      }
    })(s, x, 0, [], []);
    return best;
  };

  class Actor {
    constructor(who, s, x) { this.who = who; this.s = s; this.x = x; this.dir = -1; this.path = []; this.link = null; this.moving = false; this.run = false; this.room = K.roomAt(s, x); }
    end() {
      if (!this.link) return { s: this.s, x: this.x };
      return L[this.link.id][other(this.link.from)];
    }
    goto(s, x) {
      const e = this.end(), p = K.findPath(e.s, e.x, s, x, this.who);
      this.path = p ? p.segs : [];
      return !!p;
    }
    stop() { this.path = []; this.moving = false; }
    step(dt, speed) { // vrací true, když právě došel do cíle
      let left = speed * dt;
      this.moving = false;
      while (left > 0) {
        if (this.link) {
          this.moving = true;
          const l = L[this.link.id], A = l[this.link.from], B = l[other(this.link.from)];
          this.link.k += left / l.len; left = 0;
          this.dir = Math.sign(B.x - A.x) || 1;
          if (this.link.k >= 1) { left = (this.link.k - 1) * l.len; this.s = B.s; this.x = B.x; this.link = null; }
          else { this.s = this.link.k < 0.5 ? A.s : B.s; this.x = this.link.k < 0.5 ? A.x : B.x; }
          this.room = K.roomAt(this.s, this.x);
          continue;
        }
        const g = this.path[0];
        if (!g) return false;
        if (g.link) { this.link = { id: g.link, from: g.from, k: 0 }; this.path.shift(); continue; }
        const d = g.x - this.x;
        if (Math.abs(d) <= left) {
          left -= Math.abs(d); this.x = g.x; this.path.shift();
          if (Math.abs(d) > 1e-4) { this.moving = true; this.dir = Math.sign(d); }
          this.room = K.roomAt(this.s, this.x);
          if (!this.path.length) return true;
        } else { this.dir = Math.sign(d); this.x += this.dir * left; left = 0; this.moving = true; this.room = K.roomAt(this.s, this.x); }
      }
      return false;
    }
  }

  K.SPAWN = { s: 'G', x: 32.2 };
  K.Sim = class {
    constructor(idx) {
      this.idx = idx; this.lv = K.LEVELS[idx]; this.ev = [];
      K.closed = this.lv.closed || [];
      this.t = 0; this.lives = 3; this.score = 0; this.rage = 0; this.chain = 0; this.best = 0; this.caughtN = 0;
      this.armed = {}; this.done = {}; this.opened = {}; this.inv = []; this.docTaken = false;
      const p = this.p = new Actor('player', K.SPAWN.s, K.SPAWN.x);
      p.hide = null; p.act = null; p.pend = null; p.sneak = false; p.key = 0; p.talkEnd = 0; p.want = { key: 'start', from: 0.7, to: 8 }; p.amb = 14;
      this.stops = [];
      this.lv.day.forEach((a, ph) => a.forEach((id) => this.stops.push({ id, ph })));
      const s0 = S[this.stops[0].id];
      const n = this.n = new Actor('nb', s0.s, s0.x);
      n.mode = 'act'; n.t = 0; n.act = { id: this.stops[0].id }; n.sus = 0; n.see = 0; n.lost = 0; n.goal = this.stops[0].id;
      this.si = 0; this.dayN = 1; this.lastPh = this.stops[0].ph; this.forced = []; this.lures = [];
      this.bots = (this.lv.bots || []).map((v) => ({ s: v.s, a: v.a, b: v.b, x: v.b, dir: -1, pause: 0, cool: 0, alarm: 0 }));
      this.grace = 3; this.n.talkEnd = 0; this.n.gap = 1.2; this.over = null; this.noiseT = 0;
      this.total = this.lv.pranks.length;
    }
    emit(type, d) { this.ev.push(Object.assign({ type }, d)); }
    say(who, text, mood) { this.emit('say', { who, text, mood: mood || 'calm' }); }
    // cut: 2 = skočí si do řeči, 1 = jen když zrovna mlčí, 0 = navíc počká na pauzu
    talk(key, mood, cut) {
      const n = this.n, p = this.p; mood = mood || 'calm'; if (cut === 2) this.shut(); else if (this.t < p.talkEnd + 0.3) return false; // neskáčou si do řeči, jen v nejhorším
      if (cut !== 2 && this.t < n.talkEnd + (cut ? 0.15 : n.gap)) return false;
      const t = voiced(key, mood), g = GAP[n.mode]; n.talkEnd = this.t + K.VOICE[t].d; n.gap = g[0] + Math.random() * (g[1] - g[0]); this.say('n', t, mood); return true;
    }
    shut() { const p = this.p; p.want = null; if (this.t < p.talkEnd) { p.talkEnd = this.t; this.emit('hushp'); } }
    hint(text) { this.emit('hint', { text }); }
    // Wuandelle k něčemu, co se právě stalo: řekne to hned, během Mazgalova řádění až v první pauze
    quip(key) {
      const n = this.n, p = this.p; if (this.t < p.talkEnd + 0.4 || n.mode === 'caught') return;
      if (n.mode === 'react' || n.mode === 'chase') p.want = { key, from: this.t, to: this.t + 6 }; else this.speakP(key);
    }
    speakP(key) { const p = this.p, t = quip(key); p.want = null; p.talkEnd = this.t + K.VOICE[t].d; p.amb = p.talkEnd + 7 + Math.random() * 9; this.say('p', t); }
    updTalk() {
      const n = this.n, p = this.p, w = p.want; if (w && this.t > w.to) p.want = null;
      if (n.mode === 'caught' || this.t < n.talkEnd + 0.15 || this.t < p.talkEnd + 0.15) return;
      if (p.want) { if (this.t >= p.want.from) this.speakP(p.want.key); return; }
      if (this.t < p.amb || p.act || p.link || !['go', 'act', 'look'].includes(n.mode) || (n.room === p.room && !this.asleep())) return; // Mazgalovi za zády radši mlčí
      this.speakP(p.run && p.moving && Math.random() < 0.5 ? 'run' : Math.random() < 0.6 ? p.room : 'amb');
    }
    get doneN() { return Object.keys(this.done).length; }
    get phase() { return this.stops[this.si].ph; }
    get nextStop() { return this.forced[0] || this.stops[(this.si + 1) % this.stops.length].id; }
    get state() { // pět stavů: klid, podezření, vyšetřování, extrémně naštvaný, hledá vetřelce
      const n = this.n;
      if (n.mode === 'chase' || n.mode === 'search' || n.mode === 'caught') return 'search';
      if (n.mode === 'react') return 'rage';
      if (n.mode === 'inv' || n.mode === 'look') return 'inv';
      if (n.mode === 'sus' || n.sus > 0.3 || n.see > 0.1) return 'sus';
      return this.rage > 40 ? 'rage' : 'normal';
    }
    prankAt(spot) { return this.lv.pranks.find((id) => P[id].spot === spot); }
    get docPos() { return { s: K.ROOMS[this.lv.doc[0]].s, x: this.lv.doc[1] }; }

    // ------------------------------------------------------------ PŘÍKAZY HRÁČE
    command(c) {
      const p = this.p;
      if (this.over || this.n.mode === 'caught') return;
      if (c.kind === 'key') {
        if (c.d && p.hide) this.unhide();
        if (c.d) { p.act = null; p.pend = null; if (!p.link) p.path = []; }
        p.key = c.d; if (c.run !== undefined) p.run = c.run;
        return;
      }
      p.key = 0;
      if (p.hide && c.kind === 'spot' && c.id === p.hide) { this.unhide(); return; }
      if (p.hide) this.unhide();
      p.act = null; p.pend = null; p.run = !!c.run;
      if (c.kind === 'floor') { p.goto(c.s, K.clampX(c.s, c.x)); return; }
      if (c.kind === 'spot') {
        const s = S[c.id];
        if (K.closed.includes(s.room)) { this.hint('🔒 Zamčeno'); this.quip('locked'); return; }
        p.pend = c; const e = p.end();
        if (!p.link && e.s === s.s && Math.abs(e.x - s.x) < 0.02) { p.path = []; this.arrive(); return; }
        p.goto(s.s, s.x); return;
      }
      if (c.kind === 'doc') { const d = this.docPos; p.pend = c; p.goto(d.s, d.x); if (Math.abs(p.x - d.x) < 0.02 && p.s === d.s) { p.path = []; this.arrive(); } return; }
      if (c.kind === 'link') {
        const l = L[c.id], e = p.end();
        if (K.closed.includes(l.room)) { this.hint('🔒 Zamčeno'); this.quip('locked'); return; }
        const pa = K.findPath(e.s, e.x, l.a.s, l.a.x, 'player'), pb = K.findPath(e.s, e.x, l.b.s, l.b.x, 'player');
        const from = pa.cost <= pb.cost ? 'a' : 'b', o = l[other(from)];
        p.path = (from === 'a' ? pa : pb).segs.concat({ link: c.id, from }, { x: o.x });
      }
    }
    unhide() { this.emit('unhide', { id: this.p.hide }); this.p.hide = null; this.hideSeen = false; }
    arrive() {
      const p = this.p, c = p.pend; p.pend = null;
      if (!c) return;
      if (c.kind === 'doc') { if (!this.docTaken) { this.docTaken = true; this.score += 50; this.emit('doc', { n: this.idx }); this.quip('doc'); } return; }
      const s = S[c.id];
      if (s.kind === 'hide') { p.act = { kind: 'hide', id: s.id, t: 0, dur: 0.4 }; return; }
      if (s.kind === 'exit') {
        if (this.doneN >= this.lv.need) this.finish(true); else { this.hint('😈 Ještě ' + (this.lv.need - this.doneN) + '×'); this.quip('exit'); }
        return;
      }
      if (s.kind === 'box') {
        if (this.opened[s.id]) { this.hint('🕸️ Prázdno'); this.quip('empty'); }
        else p.act = { kind: 'box', id: s.id, t: 0, dur: 1.3 };
        return;
      }
      const pr = this.prankAt(s.id);
      if (!pr) { this.hint('🤷 Tady nic'); return this.quip('none'); }
      if (this.done[pr]) { this.hint('✔️ Hotovo'); return this.quip('done'); }
      if (this.armed[s.id]) { this.hint('🪤 Už čeká'); return this.quip('done'); }
      const d = P[pr];
      if (d.item && !this.inv.includes(d.item)) { this.emit('need', { item: d.item }); return this.quip('need'); }
      p.act = { kind: 'arm', id: s.id, pr, t: 0, dur: d.t };
      this.emit('armstart', { pr });
    }
    combine(a, b) {
      const r = K.RECIPES.find((r) => (r[0] === a && r[1] === b) || (r[1] === a && r[0] === b));
      if (!r || !this.inv.includes(a) || !this.inv.includes(b)) { this.hint('🚫 Nejde to k sobě'); return false; }
      this.inv.splice(this.inv.indexOf(a), 1); this.inv.splice(this.inv.indexOf(b), 1); this.inv.push(r[2]);
      this.emit('combine', { item: r[2] }); this.quip('combine');
      return true;
    }
    alert(x, s) { // něco zaslechl
      const n = this.n;
      n.mode = 'sus'; n.t = 0; n.stop(); n.act = null; n.hear = { s, x }; n.dir = Math.sign(x - n.x) || 1;
      this.emit('sus'); this.talk('suspicious', 'sus', 2);
    }
    updPlayer(dt) {
      const p = this.p, n = this.n;
      if (n.mode === 'caught') { p.moving = false; return; }
      if (p.act) {
        const a = p.act; a.t += dt; p.moving = false;
        if (a.t < a.dur) return;
        p.act = null;
        if (a.kind === 'hide') {
          p.hide = a.id; this.emit('hide', { id: a.id }); if (n.room !== p.room && Math.random() < 0.5) this.quip('hide');
          this.hideSeen = n.mode === 'chase' && n.room === p.room && n.lost < 0.6;
        } else if (a.kind === 'box') {
          this.opened[a.id] = true;
          const it = this.lv.items[a.id] || [];
          this.inv.push(...it); this.emit('box', { id: a.id, items: it });
          if (!it.length) this.hint('🕸️ Prázdno'); this.quip(it.length ? 'box' : 'empty');
        } else if (a.kind === 'arm') {
          const d = P[a.pr];
          if (d.item) this.inv.splice(this.inv.indexOf(d.item), 1);
          this.armed[a.id] = a.pr; this.emit('armed', { pr: a.pr }); this.quip('armed');
          if (d.lure) this.lures.push({ spot: a.id, t: 5 });
        }
        return;
      }
      if (p.hide) return;
      const sp = p.run ? 4.6 : p.sneak ? 1.6 : 2.9;
      if (p.key && !p.link) {
        const x = K.clampX(p.s, p.x + p.key * sp * dt);
        p.moving = Math.abs(x - p.x) > 1e-5; p.dir = p.key; p.x = x; p.room = K.roomAt(p.s, x);
      } else if (p.step(dt, p.link && p.link.id === 'behind' ? Math.max(sp, 3.4) : sp)) { if (p.pend) this.arrive(); else p.run = false; }
      if (!p.moving || p.link || p.s !== n.s || this.asleep()) return;
      const dx = Math.abs(n.x - p.x);
      if (n.mode === 'go' || n.mode === 'act') {
        if (p.run && dx < 10) { n.sus += dt * 0.75; n.hear = { s: p.s, x: p.x }; }
        else if (!p.run && !p.sneak && n.mode === 'act' && n.room === p.room && dx < 4.5) { n.sus += dt * 0.5; n.hear = { s: p.s, x: p.x }; }
        if (n.sus >= 0.6) this.alert(p.x, p.s);
      }
    }
    asleep() { return this.n.mode === 'act' && this.n.act && S[this.n.act.id].anim === 'sleep'; }

    // ------------------------------------------------------------ MAZGAL
    resume() { const n = this.n; n.mode = 'go'; n.act = null; n.run = false; n.sus = 0; const g = S[n.goal]; n.goto(g.s, g.x); }
    next() {
      const n = this.n;
      if (this.forced.length) { n.goal = this.forced.shift(); this.resume(); n.run = true; return; }
      this.si++;
      if (this.si >= this.stops.length) {
        this.si = 0; this.dayN++; this.emit('day', { n: this.dayN });
        if (this.dayN > this.lv.days) { this.dayN = this.lv.days; this.finish(this.doneN >= this.lv.need); return; }
      }
      const ph = this.phase;
      if (ph !== this.lastPh) { this.lastPh = ph; this.emit('phase', { ph }); }
      n.goal = this.stops[this.si].id; this.resume();
    }
    trigger(pr) {
      const n = this.n, d = P[pr];
      n.stop(); n.mode = 'react'; n.t = 0; n.act = { id: d.spot, pr }; n.sus = 0; n.see = 0; n.said = 0;
      n.x = S[d.spot].x; n.link = null;
      delete this.armed[d.spot]; this.done[pr] = true;
      this.chain = this.rage > 0 ? this.chain + 1 : 1; this.best = Math.max(this.best, this.chain);
      const pts = Math.round(d.pts * (1 + 0.5 * (this.chain - 1)));
      this.score += pts; this.rage = Math.min(100, this.rage + 45);
      this.emit('react', { pr, pts, chain: this.chain });
    }
    canSee() {
      const n = this.n, p = this.p;
      if (this.grace > 0 || p.hide || n.link || p.link || n.room !== p.room || n.s !== p.s || this.asleep()) return false;
      const dx = Math.abs(p.x - n.x), front = Math.sign(p.x - n.x) === n.dir;
      if (n.mode === 'chase' || n.mode === 'search') return true;
      if (p.moving && p.run) return true;
      if (n.mode === 'act') return dx < (p.sneak ? 0.8 : this.lv.sight);
      return front || dx < (p.sneak ? 0.6 : 1.3);
    }
    startChase() {
      const n = this.n; n.mode = 'chase'; n.t = 0; n.rep = 0; n.lost = 0; n.act = null; n.see = 0; n.last = { s: this.p.s, x: this.p.x };
      this.emit('chase'); this.talk('chase', 'angry', 2); this.p.want = { key: 'chase', from: this.t, to: this.t + 7 };
    }
    catchP() {
      const n = this.n, p = this.p;
      n.stop(); p.stop(); p.act = null; p.pend = null; p.run = false; p.key = 0;
      n.mode = 'caught'; n.t = 0; n.variant = this.caughtN++ % 3;
      if (p.hide) { this.emit('unhide', { id: p.hide }); p.hide = null; }
      n.dir = Math.sign(p.x - n.x) || n.dir; this.emit('caught', { variant: n.variant }); this.talk('caught', 'angry', 2);
    }
    updNb(dt) {
      const n = this.n, p = this.p, base = this.lv.speed;
      n.t += dt;
      const calm = n.mode === 'go' || n.mode === 'act' || n.mode === 'sus' || n.mode === 'inv' || n.mode === 'look';
      if (calm) {
        n.sus = Math.max(0, n.sus - dt * 0.09);
        if (this.canSee()) { n.see += dt * (Math.abs(p.x - n.x) < 3 ? 3.2 : 1.7) * (p.sneak ? 0.7 : 1); if (n.see >= 1) return this.startChase(); }
        else n.see = Math.max(0, n.see - dt * 1.2);
      }
      const wasX = n.x; // namydlená rohožka funguje na každého, kdo přes ni jde
      const mat = () => {
        if (this.armed.mat && !n.link && n.s === 'G' && (wasX - S.mat.x) * (n.x - S.mat.x) <= 0 && wasX !== n.x) { this.trigger(this.armed.mat); return true; }
      };
      for (const l of this.lures) l.t -= dt;
      if ((n.mode === 'go' || n.mode === 'act' || n.mode === 'look') && !n.link) {
        const i = this.lures.findIndex((l) => l.t <= 0);
        if (i >= 0) { const l = this.lures.splice(i, 1)[0]; if (this.armed[l.spot]) { this.emit('lure', { spot: l.spot }); n.goal = l.spot; this.resume(); n.run = true; this.si = Math.max(0, this.si - 1); } }
      }
      const arrived = (a) => a || (!n.path.length && !n.link);
      switch (n.mode) {
        case 'go': {
          const a = n.step(dt, (n.run ? 3.7 : base * (this.rage > 40 ? 1.3 : 1)) * (n.link && n.link.id === 'behind' ? 1.5 : 1));
          if (mat()) return;
          if (arrived(a)) {
            n.mode = 'act'; n.t = 0; n.run = false; n.act = { id: n.goal }; this.emit('act', { id: n.goal });
            if (!this.armed[n.goal]) this.talk(n.goal, 'calm', 1);
          } else this.talk(null, this.rage > 40 ? 'angry' : 'calm');
          break;
        }
        case 'act': {
          n.moving = false;
          const pr = this.armed[n.act.id];
          if (pr && n.t > (P[pr].lure ? 0.1 : 0.9)) return this.trigger(pr);
          if (n.t >= S[n.act.id].dur) this.next(); else if (!pr && !this.asleep()) this.talk(n.act.id);
          break;
        }
        case 'react': {
          n.moving = false;
          const d = P[n.act.pr];
          if (!n.said) { if (n.t > d.dur * 0.25 && (this.t > p.talkEnd || n.t > d.dur * 0.5)) { n.said = 1; this.talk(d.id, 'angry', 2); } }
          else if (n.t < d.dur - 0.7 && this.talk(n.said % 2 ? 'rage' : d.id, 'angry')) n.said++;
          if (n.t >= d.dur) { this.emit('reactend', { pr: d.id }); p.want = { key: this.chain > 1 ? 'combo' : 'win', from: this.t + 0.2, to: this.t + 5 }; if (d.to && d.to !== d.spot && !K.closed.includes(S[d.to].room)) this.forced = [d.to]; this.next(); }
          break;
        }
        case 'sus':
          n.moving = false;
          if (n.t > 1.5) { n.mode = 'inv'; n.t = 0; const h = n.hear || { s: n.s, x: n.x }; n.goto(h.s, h.x); }
          break;
        case 'inv': { this.talk('investigate', 'sus'); const a = n.step(dt, n.run ? 3.7 : base * 1.25); if (mat()) return; if (arrived(a)) { n.mode = 'look'; n.t = 0; } break; }
        case 'look':
          n.moving = false; if (Math.floor(n.t / 0.9) !== Math.floor((n.t - dt) / 0.9)) n.dir *= -1;
          if (n.t > 2.7) { this.talk('giveup', 'calm', 1); this.resume(); } else this.talk('suspicious', 'sus');
          break;
        case 'chase': {
          const see = this.canSee(); this.talk('chase', 'angry');
          if (see || (p.hide && this.hideSeen)) { n.lost = 0; n.last = { s: p.s, x: p.x }; } else n.lost += dt;
          if (n.lost > 0 && n.lost < 1.1 && !p.hide) n.last = { s: p.end().s, x: p.end().x };
          n.rep -= dt;
          if (n.rep <= 0) { n.rep = 0.2; n.goto(n.last.s, n.last.x); }
          if (n.t > 0.6) n.step(dt, 3.95 + this.idx * 0.025); else { n.moving = false; n.dir = Math.sign(p.x - n.x) || 1; }
          if (mat()) return;
          if (!n.link && !p.link && n.s === p.s && Math.abs(n.x - p.x) < 0.85 && (!p.hide || this.hideSeen)) return this.catchP();
          if (n.lost > 2.2 || n.t > 18) { n.mode = 'search'; n.t = 0; n.phase = 0; n.goto(n.last.s, n.last.x); this.emit('lost'); this.talk('lost', 'sus', 1); }
          break;
        }
        case 'search': {
          this.talk('lost', 'sus');
          if (this.canSee()) { n.see += dt * 4; if (n.see > 1) return this.startChase(); } else n.see = 0;
          if (n.phase % 2 === 0) { const a = n.step(dt, 3.1); if (mat()) return; if (arrived(a)) { n.phase++; n.t = 0; } }
          else {
            n.moving = false; if (Math.floor(n.t / 0.7) !== Math.floor((n.t - dt) / 0.7)) n.dir *= -1;
            if (n.t > 2.1) {
              if (n.phase >= 3) { this.talk('giveup', 'calm', 1); this.resume(); }
              else { n.phase++; n.t = 0; const r = K.STRIPS[n.s], mid = (r[0] + r[1]) / 2; n.goto(n.s, K.clampX(n.s, n.x + (n.x < mid ? 7 : -7))); }
            }
          }
          break;
        }
        case 'caught':
          n.moving = false; if (n.t < 4.5) this.talk('caught', 'angry');
          if (n.t > 6) {
            this.lives--;
            if (this.lives <= 0) return this.finish(false);
            p.s = K.SPAWN.s; p.x = K.SPAWN.x; p.link = null; p.room = K.roomAt(p.s, p.x); p.dir = -1; this.grace = 4;
            this.emit('respawn'); n.talkEnd = p.talkEnd = this.t; p.want = { key: 'caught', from: this.t + 0.8, to: this.t + 6 }; this.resume();
          }
          break;
      }
    }
    updBot(v, dt) {
      v.cool -= dt; v.alarm = Math.max(0, v.alarm - dt); v.moving = false;
      if (v.alarm > 0) return;
      if (v.pause > 0) { v.pause -= dt; return; }
      v.moving = true; v.x += v.dir * dt;
      if (v.x < v.a) { v.x = v.a; v.dir = 1; v.pause = 1.6; } if (v.x > v.b) { v.x = v.b; v.dir = -1; v.pause = 1.6; }
      const p = this.p, n = this.n, d = Math.abs(p.x - v.x);
      if (v.cool <= 0 && this.grace <= 0 && !p.hide && !p.link && p.s === v.s && p.moving && d < (p.sneak ? 0.55 : 1.5)) {
        v.cool = 10; v.alarm = 2.4; this.emit('bot', { x: v.x, s: v.s });
        if (['go', 'act', 'sus', 'inv', 'look'].includes(n.mode)) { n.mode = 'inv'; n.t = 0; n.act = null; n.run = true; n.goto(p.s, p.x); this.talk('bot', 'sus', 2); }
      }
    }
    finish(ok) {
      if (this.over) return;
      const all = this.doneN === this.total;
      if (ok) this.score += this.lives * 50;
      const stars = !ok ? 0 : !all ? 1 : this.best >= (this.idx ? 3 : 2) ? 3 : 2;
      this.over = { ok, stars, score: this.score, done: this.doneN, total: this.total, best: this.best, time: this.t, lives: this.lives };
      this.emit('over', this.over);
    }
    update(dt) {
      if (this.over) return;
      this.t += dt; if (this.grace > 0) this.grace -= dt;
      this.updPlayer(dt); if (this.over) return;
      this.updNb(dt); if (this.over) return;
      for (const v of this.bots) this.updBot(v, dt);
      this.updTalk();
      if (this.n.mode !== 'react' && this.n.mode !== 'caught' && this.rage > 0) { this.rage = Math.max(0, this.rage - dt * 2.4); if (this.rage === 0) this.chain = 0; }
      if (this.doneN === this.total && this.n.mode !== 'react') { this.endT = (this.endT || 0) + dt; if (this.endT > 1.2) this.finish(true); }
    }
  };
})(window.K);
