/* Rozhraní: HUD, bubliny, nabídky, archiv spisů, výsledky */
(function (K) {
  'use strict';
  const T = window.THREE, S = K.SPOTS, P = K.PRANKS, $ = (q, e) => (e || document).querySelector(q), esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const ST = { normal: 'V KLIDU', sus: 'PODEZŘENÍ', inv: 'PÁTRÁ', rage: 'ZUŘÍ!', search: 'HLEDÁ TĚ!' }, PI = ['☀️', '🌤️', '🌇', '🌙'];
  const EP = [['📱', '#ffcf6b'], ['🐈', '#ffb3cb'], ['📡', '#a6d8ff'], ['💽', '#cfe08a'], ['🤖', '#ffc08a'], ['🗄️', '#a5b4d8'], ['🔺', '#f3d574'], ['🎥', '#e6a3d8'], ['🧠', '#b9e6c0'], ['🌙', '#8f9fd6'], ['🕵️', '#f0a89a'], ['🔥', '#ff9a4a']];
  const mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  // krátká animace jedné vlastnosti; `scale` se skládá s transform prvku, takže nic neposkočí
  const pop = (el, o) => { if (el && el.animate && !mq.matches) el.animate(o || { scale: [0.8, 1.1, 1] }, { duration: 260, easing: 'cubic-bezier(.3,1.3,.5,1)' }); };
  const back = (k) => { k = Math.min(1, k) - 1; return 1 + 2.4 * k * k * k + 1.4 * k * k; }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), hit = (x, y, w, h, r, g) => x < r[0] + r[2] + g && x + w > r[0] - g && y < r[1] + r[3] + g && y + h > r[1] - g;
  // najde nejbližší volné místo mimo překážky (hrany překážek dávají kandidáty), nikdy ne za okrajem okna
  const dodge = (x, y, w, h, rs, W, H, g) => {
    const free = (a, b) => !rs.some((r) => hit(a, b, w, h, r, g - 0.5)); if (free(x, y)) return [x, y];
    const X = [x], Y = [y]; for (const r of rs) { X.push(r[0] - w - g, r[0] + r[2] + g); Y.push(r[1] - h - g, r[1] + r[3] + g); } let best = null;
    for (const a of X) { if (a < 6 || a + w > W - 6) continue; for (const b of Y) { if (b < 6 || b + h > H - 6) continue; const d = Math.hypot(a - x, b - y); if ((!best || d < best[2]) && free(a, b)) best = [a, b, d]; } }
    return best || [x, y];
  };
  // zalomený text nechá v rámečku prázdné boky: rámeček se stáhne na skutečnou šířku řádků
  const snug = (el) => { el.style.width = ''; const q = document.createRange(); q.selectNodeContents(el); const k = el.offsetWidth / (el.getBoundingClientRect().width || 1), c = getComputedStyle(el), pad = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((a, n) => a + parseFloat(c[n]), 0), w = Math.ceil(q.getBoundingClientRect().width * k + pad) + 2; if (w < el.offsetWidth - 3) el.style.width = w + 'px'; };
  K.stars = (n) => '⭐'.repeat(n) + '<s>' + '⭐'.repeat(3 - n) + '</s>';

  K.UI = class {
    constructor(game) {
      this.g = game; this.scr = $('#screen'); this.hud = $('#hud'); this.bl = $('#bubbles'); this.v = new T.Vector3();
      this.scr.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) { K.A.init(); K.A.play('click'); game.action(b.dataset.a, b.dataset.v); } });
      this.scr.addEventListener('input', (e) => { const i = e.target; if (i.dataset.o) game.option(i.dataset.o, i.type === 'checkbox' ? i.checked : i.value / 100); });
      this.hud.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) game.action(b.dataset.a, b.dataset.v); });
      this.tip = document.createElement('div'); this.tip.id = 'tip'; document.body.appendChild(this.tip); this.tp = null; this.toasts = []; this.wait = []; this.lay = null;
      this.scr.addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) { K.A.init(); K.A.play('click'); this.page(+b.dataset.p); } });
      addEventListener('resize', () => { this.dirty = true; if ($('.album', this.scr)) this.album(game.save, this.pg); });
    }
    show(h) {
      const old = $('.back', this.scr), next = h.startsWith('<div class="back"'); if (this.ghost) { this.ghost.remove(); this.ghost = null; }
      if (old && !next && !mq.matches) { const g = this.ghost = old; g.remove(); g.classList.add('out'); g.querySelectorAll('[data-a],[data-o],[id]').forEach((n) => { n.removeAttribute('data-a'); n.removeAttribute('data-o'); n.removeAttribute('id'); }); document.body.appendChild(g); setTimeout(() => { g.remove(); if (this.ghost === g) this.ghost = null; }, 190); }
      this.scr.innerHTML = old && next ? h.replace('class="back"', 'class="back keep"') : h; const f = $('.panel .btn, .menu .btn', this.scr); if (f) f.focus({ preventScroll: true }); }
    panel(h, cls) { this.show('<div class="back"><div class="panel ' + (cls || '') + '">' + h + '</div></div>'); }
    static() { const s = $('#static'); s.classList.remove('on'); void s.offsetWidth; s.classList.add('on'); }
    // ---------------------------------------------------------- NABÍDKY
    menu(save) {
      const n = Math.min(save.open, 11);
      this.show('<div class="menu"><h1 class="logo" aria-label="Mazgal From Hell"><span aria-hidden="true">' + 'MAZGAL'.split('').map((c) => '<b>' + c + '</b>').join('') + '<i>FROM HELL</i></span></h1>'
        + '<button class="btn big" data-a="brief" data-v="' + n + '">Hrát!' + (save.open ? ' <small>' + (n + 1) + '. díl</small>' : '') + '</button><div class="tiles">' + [['levels', '📺', 'Díly'], ['album', '😈', 'Lotroviny <small>' + save.pranks.length + '/40</small>'], ['docs', '📜', 'Spisy'], ['help', '🎮', 'Ovládání'], ['settings', '⚙️', 'Nastavení']].map((b) => '<button class="btn b" data-a="' + b[0] + '"><i>' + b[1] + '</i>' + b[2] + '</button>').join('') + '</div><p class="by">Made by <b>DPaldus</b></p></div>');
    }
    levels(save) {
      this.panel('<button class="x" data-a="menu" aria-label="Zavřít">✕</button><h2>Díly</h2><div class="eps">' + K.LEVELS.map((l, i) => { const s = save.lv[i], open = i <= save.open; return '<button class="ep" data-a="brief" data-v="' + i + '"' + (open ? '' : ' disabled') + '><span class="th" style="background:' + EP[i][1] + '"><u>' + (i + 1) + '</u>' + (open ? EP[i][0] : '🔒') + '</span><span class="tx"><span>' + esc(l.name) + '</span><span class="st">' + K.stars(s ? s.stars : 0) + (s ? ' <small>' + s.score + '</small>' : '') + '</span></span></button>'; }).join('') + '</div>');
    }
    brief(i, save) {
      const l = K.LEVELS[i];
      this.panel('<button class="x" data-a="levels" aria-label="Zpět">✕</button><img class="bf" alt="" src="' + K.FACE[['calm', 'think', 'grumpy', 'smoke', 'argue', 'tired', 'content', 'smug', 'think', 'tired', 'surprised', 'shout'][i]] + '"><h2>' + (i + 1) + '. ' + esc(l.name) + '</h2><p>' + esc(l.intro) + '</p><div class="goal"><span>😈 ' + l.need + ' z ' + l.pranks.length + '</span><span>📅 ' + l.days + ' dny</span>' + (l.bots ? '<span>🤖 ' + l.bots.length + '×</span>' : '') + '</div><div class="tip">💡 ' + esc(l.tip) + '</div><div class="row"><button class="btn" data-a="play" data-v="' + i + '">Vysíláme!</button></div>', 'brief');
    }
    help(back) {
      const k = (a, b) => '<span>' + a.split(' ').map((q) => '<kbd>' + q + '</kbd>').join(' ') + '</span><span>' + b + '</span>';
      this.panel('<img class="ful" alt="Wuandelle" src="' + K.FACE.hero + '"><h2>Ovládání</h2><p>Jsi <b>Wuandelle</b>. Nastraž past, schovej se a užij si to. Další past, dokud Mazgal zuří = <b>kombo</b>.</p><div class="keys">' + k('Klik', 'jít, použít') + k('Dvojklik', 'běžet (hlučné)') + k('A D', 'chůze') + k('C', 'plížit se') + k('E', 'použít') + k('F', 'sledovat Mazgala') + k('H', 'ukázat, co jde použít') + k('Esc', 'pauza') + '</div><p style="margin-top:12px">⭐ úkol &nbsp; ⭐⭐ všechny pasti &nbsp; ⭐⭐⭐ všechny + kombo<br>Víc o pastech: najeď myší na jejich seznam.</p><div class="row"><button class="btn" data-a="' + (back || 'menu') + '">Jasně!</button></div>');
    }
    settings(back) {
      const o = K.A.opt, r = (n, t) => '<label for="o' + n + '">' + t + '</label><input id="o' + n + '" type="range" min="0" max="100" value="' + Math.round(o[n] * 100) + '" data-o="' + n + '">';
      this.panel('<h2>Nastavení</h2><div class="set">' + r('music', 'Hudba') + r('sfx', 'Efekty') + r('voice', 'Hlášky') + '</div><div class="row"><button class="btn" data-a="' + (back || 'menu') + '">Hotovo</button>' + (back ? '' : '<button class="btn r s" data-a="wipe">Smazat postup</button>') + '</div><p class="note">Made by <b>DPaldus</b>. Příběh a teorie jsou smyšlené. Hudba, zvuky a písma: volné licence.</p>');
    }
    docs(save) { this.panel('<button class="x" data-a="menu" aria-label="Zavřít">✕</button><h2>Tajné spisy</h2><div class="docs">' + K.DOCS.map((d, i) => save.docs.includes(i) ? '<button class="doc" data-a="doc" data-v="' + i + '"><svg viewBox="0 0 260 190">' + d.art + '</svg>' + esc(d.t.split(': ')[1]) + '</button>' : '<button class="doc" disabled><div class="q">?</div>' + (i + 1) + '. díl</button>').join('') + '</div>'); }
    doc(i, back) { const d = K.DOCS[i]; this.panel('<h2>' + esc(d.t) + '</h2><svg viewBox="0 0 260 190">' + d.art + '</svg><p>' + esc(d.b) + '</p><div class="row"><button class="btn" data-a="' + back + '">Geniální</button></div>', 'bigdoc'); }
    // sbírka se stránkuje podle velikosti okna, takže se nikdy neposouvá
    album(save, pg) {
      const a = Object.values(P), c = innerWidth >= 1100 ? 4 : innerWidth >= 760 ? 3 : 2, r = Math.max(2, Math.floor((innerHeight * 0.94 - 158) / 87)), n = c * r, m = Math.ceil(a.length / n); this.pg = pg = Math.max(0, Math.min(m - 1, pg || 0));
      this.panel('<button class="x" data-a="menu" aria-label="Zavřít">✕</button><h2>Sbírka lotrovin <small>' + save.pranks.length + '/' + a.length + '</small></h2><div class="album" style="grid-template-columns:repeat(' + c + ',1fr);' + (m > 1 ? 'grid-template-rows:repeat(' + r + ',78px)' : 'grid-auto-rows:78px') + '">' + a.slice(pg * n, pg * n + n).map((p) => { const ok = save.pranks.includes(p.id); return '<div class="pr' + (ok ? '' : ' no') + '"><i>' + (ok ? S[p.spot].icon + '</i><b>' + esc(p.name) + '</b>' : '❓</i><span>' + esc(p.hint) + '</span>') + '</div>'; }).join('') + '</div>' + (m > 1 ? '<div class="pg"><button class="btn b s" data-p="-1" aria-label="Předchozí strana"' + (pg ? '' : ' disabled') + '>◀</button><span>' + (pg + 1) + ' / ' + m + '</span><button class="btn b s" data-p="1" aria-label="Další strana"' + (pg < m - 1 ? '' : ' disabled') + '>▶</button></div>' : ''), 'alb');
    }
    page(d) { this.album(this.g.save, this.pg + d); const b = $('[data-p="' + d + '"]:not(:disabled)', this.scr) || $('[data-p]:not(:disabled)', this.scr); if (b) b.focus({ preventScroll: true }); }
    pause() { this.panel('<h2>Reklamní pauza</h2><div class="row"><button class="btn" data-a="resume">Pokračovat</button><button class="btn b s" data-a="retry">Znovu</button><button class="btn b s" data-a="phelp">Ovládání</button><button class="btn b s" data-a="psettings">Nastavení</button><button class="btn r s" data-a="quit">Menu</button></div>'); }
    result(o, i, rec) {
      const t = o.ok ? ['', 'Slušný díl!', 'Diváci šílí!', 'Televizní legenda!'][o.stars] : o.lives <= 0 ? 'Mazgal tě chytil!' : 'Vypršel vysílací čas!';
      this.panel('<h2>' + t + '</h2>' + (o.ok ? this.strip('anger', 2.2, 1.15) : this.strip('idle', 2.5, 1.25)) + '<div class="big">' + [0, 1, 2].map((k) => k < o.stars ? '<span style="animation-delay:' + (0.3 + k * 0.35) + 's">⭐</span>' : '<s>⭐</s>').join('') + '</div><div class="sum"><span>😈 ' + o.done + '/' + o.total + '</span><span>💥 ×' + Math.max(1, o.best) + '</span><span>🏆 ' + o.score + (rec ? ' rekord!' : '') + '</span></div>' + (o.ok && i === 11 ? '<p style="margin:auto">🎬 <b>To byl poslední díl!</b></p>' : '') + '<div class="row">' + (o.ok && i < 11 ? '<button class="btn" data-a="brief" data-v="' + (i + 1) + '">Další díl</button>' : '') + '<button class="btn ' + (o.ok ? 'b s' : '') + '" data-a="play" data-v="' + i + '">Znovu</button><button class="btn b s" data-a="quit">Menu</button></div>', 'res');
    }
    // ---------------------------------------------------------- HUD
    hudOn(sim) {
      const l = sim.lv; this.hud.hidden = false; this.hud.className = ''; this.sig = {}; this.new = null; this.big = false; this.toasts = []; this.wait = []; this.sc = sim.score; this.last = 0; this.dirty = true; this.live = performance.now() + 420; this.pr = this.hot = null; this.cg = false; this.ny = 0; this.lay = null; this.faces = {};
      this.hud.innerHTML = '<div class="tl"><div class="meta"><span class="ttl">' + (sim.idx + 1) + '. díl</span><span id="hd"></span><span id="hl"></span></div><div class="list" id="hp"><h4><span>LOTROVINY</span><span id="hpn"></span></h4>' + l.pranks.map(() => '<div class="it"></div>').join('') + '</div></div>'
        + '<div class="mid" id="hm"><div class="tut" id="ht"></div><div class="toast" id="hts" aria-live="polite"></div></div>'
        + '<div class="pip" id="pip"><div class="fr" id="pf"><span class="rec">REC</span><div class="state" id="hs"></div></div><div class="now" id="hn"></div></div>'
        + '<div class="bot" id="hb"><div class="gau"><div class="por" id="hf"></div><div class="vz"><div class="bar" title="Mazgalův vztek"><i id="hr"></i></div><div class="t"><span id="hk">0</span><span id="hc"></span></div></div></div><div class="shelf" id="hi"></div><div class="ics"><button class="ic" data-a="sneak" id="hsn" title="Plížení" aria-label="Plížení">🤫<em>C</em></button><button class="ic" data-a="hint" title="Zvýraznit použitelné věci" aria-label="Nápověda">💡<em>H</em></button><button class="ic" data-a="pause" title="Pauza" aria-label="Pauza">⏸<em>Esc</em></button></div></div>';
      this.e = {}; for (const k of ['hd', 'hl', 'hp', 'hpn', 'hm', 'ht', 'hts', 'pip', 'pf', 'hs', 'hn', 'hb', 'hc', 'hr', 'hk', 'hi', 'hsn', 'hf']) this.e[k] = $('#' + k);
      this.items = [...this.e.hp.querySelectorAll('.it')];
    }
    // výraz z listu podle nálady a právě hraného klipu
    mood(sim) {
      const n = sim.n, t = n.t; if (n.mode === 'react') { const d = P[n.act.pr].dur; return t < 0.7 ? 'calm' : t < d * 0.35 ? 'shock' : t < d * 0.5 ? 'surprised' : t < d * 0.72 ? 'shout' : t < d * 0.88 ? 'argue' : 'facepalm'; }
      if (n.mode === 'caught') return t < 1 ? 'shout' : 'smug'; if (n.mode === 'chase') return 'shout'; if (sim.state === 'search') return 'argue'; if (n.mode === 'sus') return 'surprised'; if (sim.state === 'inv' || sim.state === 'sus') return 'think'; if (sim.rage > 20) return 'grumpy';
      const id = n.mode === 'act' ? n.act.id : ''; return { bed: 'content', rocking: 'smoke', chair: 'smug', hdd: 'think', board: 'think', wall: 'think', bench: 'think', cam: 'argue', mailbox: 'grumpy', wc: 'tired', server: 'tired', charger: 'content', pyramid: 'content' }[id] || 'calm';
    }
    strip(k, fps, z) { const s = K.STRIP[k], w = s.w * z; return '<div class="strip" style="width:' + w + 'px;height:' + s.h * z + 'px;background-image:url(' + s.src + ');background-size:' + w * s.n + 'px 100%;--e:-' + w * s.n + 'px;animation:strip ' + s.n / fps + 's steps(' + s.n + ') infinite"></div>'; }
    set(k, v) { if (this.sig[k] === v) return false; this.sig[k] = v; this.e[k].innerHTML = v; return true; }
    hudOff() { this.hud.hidden = true; this.tooltip(); this.tip.classList.remove('on'); this.bl.innerHTML = ''; this.lay = null; }
    // Rozvržení se měří jen po změně (okno, obraz kamery, text), ne v každém snímku
    layout() {
      this.dirty = false; const e = this.e; if (this.sig.tut) snug(e.ht); e.hp.classList.remove('tight'); if (e.hp.offsetWidth && e.hp.parentNode.offsetTop + e.hp.parentNode.offsetHeight > e.hb.offsetTop - 14) e.hp.classList.add('tight'); const W = innerWidth, H = innerHeight, rc = (n) => [n.offsetLeft, n.offsetTop, n.offsetWidth, n.offsetHeight], L = rc(e.hp.parentNode), P0 = rc(e.pip);
      let l = L[0] + L[2] + 18, r = W - P0[0] + 18, t = 14; if (W - l - r < 300) { t = P0[1] + P0[3] + 12; r = 14; l = e.hp.offsetWidth ? l : 14; if (!e.hp.offsetWidth) t = Math.max(t, L[1] + L[3] + 12); }
      e.hm.style.left = l + 'px'; e.hm.style.top = t + 'px'; e.hm.style.width = W - l - r + 'px';
      this.lay = { W, H, list: L, pip: P0, mid: [l, t, W - l - r], bot: rc(e.hb), obs: [] }; this.stack();
    }
    stack() { // tutoriál nahoře, pod ním lístečky; všechno se posouvá přes transform
      if (!this.lay) return; const [mx, my, mw] = this.lay.mid, e = this.e, on = !!this.sig.tut && !this.hot; let y = on ? e.ht.offsetHeight + 12 : 0; const mid = []; if (on) mid.push([mx + (mw - e.ht.offsetWidth) / 2, my, e.ht.offsetWidth, e.ht.offsetHeight]);
      for (const t of this.toasts) { if (t.out) continue; if (t.y !== y) { t.y = y; t.el.style.translate = '0 ' + y + 'px'; } const w = t.el.offsetWidth, h = t.el.offsetHeight; mid.push([mx + (mw - w) / 2, my + y, w, h]); y += h + 10; }
      this.ny = y;
      this.lay.obs = this.cg ? [] : [this.lay.list, this.lay.pip, this.lay.bot, ...mid];
    }
    hudTick(sim, sel) {
      const n = sim.n, l = sim.lv, e = this.e, now = performance.now(), dt = this.last ? (now - this.last) / 1000 : 9; this.last = now;
      this.set('hd', PI[sim.phase] + ' ' + sim.dayN + '/' + l.days); if (this.set('hl', '👟'.repeat(sim.lives)) && sim.lives < 3) pop(e.hl);
      if (this.set('hpn', sim.doneN + '/' + l.need + (l.need < sim.total ? ' <small>(' + sim.total + ')</small>' : ''))) this.dirty = true;
      l.pranks.forEach((id, i) => {
        const p = P[id], ok = sim.done[id], ar = sim.armed[p.spot], has = !p.item || sim.inv.includes(p.item), sub = ok ? '' : ar ? 'čeká na Mazgala' : esc(K.ROOMS[S[p.spot].room].name) + (has ? ' · připraveno!' : ' · chce to ' + K.NEED[p.item]) + (p.to && !K.closed.includes(S[p.to].room) ? '<br>pak běží k: ' + esc(S[p.to].name) : '');
        const h = '<span>' + (ok ? '✅' : ar ? '🪤' : has ? '😈' : '🔍') + '</span><span><b>' + esc(p.short) + '</b><small>' + sub + '</small></span><span>' + S[p.spot].icon + '</span>', el = this.items[i], c = 'it' + (ok ? ' ok' : ar ? ' arm' : ''); if (this.sig['i' + i] === h) return;
        const first = this.sig['i' + i] === undefined; this.sig['i' + i] = h; el.innerHTML = h; el.className = c; this.dirty = true; if (!first) { pop(el, { scale: [0.94, 1.05, 1] }); pop(el.firstChild, { scale: [0, 1.5, 1] }); }
      });
      const st = sim.state; if (this.sig.st !== st) { const f = this.sig.st; this.sig.st = st; e.hs.className = 'state ' + st; e.hs.textContent = ST[st]; e.hf.className = 'por ' + st; if (f) pop(e.hs); }
      const big = n.mode === 'react' || n.mode === 'caught', hot = n.mode === 'react'; if (this.hot !== hot) { this.hot = hot; this.hud.classList.toggle('hot', hot); this.dirty = true; }
      if (this.big !== big) this.pipSize(big);
      const f = this.mood(sim); if (this.sig.f !== f) { this.sig.f = f; let im = this.faces[f]; if (!im) { im = this.faces[f] = new Image(); im.alt = ''; im.src = K.FACE[f]; e.hf.appendChild(im); } for (const k in this.faces) this.faces[k].classList.toggle('on', k === f); pop(im, { scale: [0.8, 1.06, 1], rotate: ['-7deg', '2deg', '0deg'] }); }
      e.hn.hidden = n.mode !== 'react' && n.mode !== 'act' && n.mode !== 'go'; const nx = S[sim.nextStop], cur = n.mode === 'act' || n.mode === 'go' ? S[n.goal] : null; if (this.set('hn', n.mode === 'react' ? '💢 <b>' + esc(P[n.act.pr].name) + '</b>' : cur ? (n.mode === 'go' ? '👣 ' : '') + cur.icon + ' <b>' + esc(K.ROOMS[cur.room].name) + '</b><s>▶</s>' + nx.icon + ' ' + esc(K.ROOMS[nx.room].name) : '')) this.dirty = true;
      const rg = Math.round(sim.rage * 5) / 5; if (this.sig.rg !== rg) { if (rg > (this.sig.rg || 0) + 8) pop(e.hr.parentNode, { scale: [1, 1.06, 1] }); this.sig.rg = rg; e.hr.style.transform = 'translateX(' + (rg - 100) + '%)'; }
      this.set('hc', sim.chain > 1 ? '<span class="combo">×' + sim.chain + '</span>' : '');
      if (this.sc !== sim.score) { if (this.sct !== sim.score) { this.sct = sim.score; pop(e.hk, { scale: [1, 1.3, 1] }); } const d = sim.score - this.sc, q = d * (1 - Math.exp(-7 * dt)); this.sc = Math.abs(d) < 1 || dt > 0.5 ? sim.score : this.sc + (Math.abs(q) < 0.4 ? Math.sign(d) * 0.4 : q); } this.set('hk', '🏆 ' + Math.round(this.sc));
      this.shelf(sim, sel); e.hsn.classList.toggle('on', sim.p.sneak); this.flow(now); if (this.dirty) this.layout();
    }
    shelf(sim, sel) { // police: přihrádky zůstávají, mění se jen ta, které se něco stalo
      const box = this.e.hi, n = Math.max(6, sim.inv.length); while (box.children.length < n) { const d = document.createElement('div'); d.className = 'slot'; box.appendChild(d); this.dirty = true; } while (box.children.length > n) { box.lastChild.remove(); this.dirty = true; }
      for (let i = 0; i < n; i++) {
        const it = sim.inv[i] || '', el = box.children[i], k = 's' + i; el.classList.toggle('sel', !!it && sel === i); if (this.sig[k] === it) continue; this.sig[k] = it; el.classList.toggle('f', !!it);
        if (it) { el.innerHTML = '<i>' + K.ITEMS[it][1] + '</i><span>' + esc(K.ITEMS[it][0]) + '</span>'; el.setAttribute('role', 'button'); el.dataset.a = 'slot'; el.dataset.v = i; if (this.new === it) { this.new = null; pop(el.firstChild, { scale: [0, 1.35, 1], rotate: ['-30deg', '8deg', '0deg'] }); } } else { el.innerHTML = ''; el.removeAttribute('role'); delete el.dataset.a; delete el.dataset.v; }
      }
    }
    // Obraz skryté kamery: rozvržení skočí na cílovou velikost a přechod se dokreslí přes transform
    pipSize(big) {
      const e = this.e, a = e.pip.offsetWidth, ha = e.pf.offsetHeight; this.big = big; e.pip.classList.toggle('big', big); this.dirty = true; const b = e.pip.offsetWidth, hb = e.pf.offsetHeight;
      if (a === b || mq.matches || !e.pf.animate) { this.pr = null; return; } const o = { duration: 300, easing: 'cubic-bezier(.3,1.15,.5,1)' }; e.pf.animate({ transform: ['scale(' + a / b + ')', 'none'] }, o); e.hn.animate({ transform: ['translateY(' + (ha - hb) + 'px)', 'none'] }, o); this.live = performance.now() + 340;
    }
    tut(t) {
      t = t || ''; if (this.sig.tut === t) return; const was = this.sig.tut; this.sig.tut = t; const el = this.e.ht; this.dirty = true;
      if (t) { el.textContent = t; if (was) pop(el, { scale: [0.96, 1.02, 1] }); } el.classList.toggle('on', !!t);
    }
    // ---------------------------------------------------------- LÍSTEČKY: nejvýš tři naráz, zbytek čeká ve frontě
    toast(t, c) { const im = c === 'hit' || c === 'cmb'; if (im) { const i = this.wait.findIndex((w) => !w.im); this.wait.splice(i < 0 ? this.wait.length : i, 0, { t, c, im }); } else this.wait.push({ t, c, im }); while (this.wait.length > 5) this.wait.splice(Math.max(0, this.wait.findIndex((w) => !w.im)), 1); this.flow(performance.now()); }
    flow(now) {
      if (!this.e) return; let ch = false; const act = this.toasts.filter((t) => !t.out), full = act.length >= 3; if (this.wait.length && full) { const w = this.wait[0], o = act.find((t) => !t.im) || (w.im ? act[0] : null); if (o && (w.im || now - o.t0 > 900)) o.end = now; }
      for (const t of this.toasts) if (!t.out && now >= t.end) { t.out = now; t.el.classList.add('out'); ch = true; }
      if (this.toasts.some((t) => t.out && now - t.out > 260)) this.toasts = this.toasts.filter((t) => { if (!t.out || now - t.out <= 260) return true; t.el.remove(); return false; });
      while (this.wait.length && this.toasts.filter((t) => !t.out).length < 3) { const w = this.wait.shift(), el = document.createElement('div'), d = document.createElement('div'); el.className = 'to ' + (w.c || ''); d.textContent = w.t; el.appendChild(d); el.style.translate = '0 ' + (this.ny || 0) + 'px'; this.e.hts.appendChild(el); this.toasts.push({ el, im: w.im, t0: now, end: now + (w.im ? 3000 : 2600), y: -1 }); ch = true; }
      if (ch) { if (this.lay) this.stack(); else this.dirty = true; }
    }
    caught(on) { this.cg = on; this.dirty = true; this.hud.classList.toggle('bars', on); const o = $('.caught', this.hud); if (o) o.remove(); if (on) { const d = document.createElement('div'); d.className = 'caught'; d.textContent = 'CHYCEN!'; this.hud.appendChild(d); } }
    pipRect(H) { if (this.cg) return null; const w = innerWidth, h = innerHeight; if (!this.pr || this.prk !== w + 'x' + h + this.big || performance.now() < this.live || !this.prs) { const f = this.e.pf, r = f.getBoundingClientRect(), k = f.offsetWidth ? r.width / f.offsetWidth : 1, i = 7 * k; this.prs = performance.now() >= this.live + 60; this.prk = w + 'x' + h + this.big; this.pr = [r.left + i, r.bottom - i, r.width - 2 * i, r.height - 2 * i]; } const r = this.pr; return [r[0], H - r[1], r[2], r[3]]; }
    tooltip(x, y, t, s) {
      const el = this.tip, o = this.tp; if (!t) { if (o) { this.tp = null; el.classList.remove('on'); } return; }
      const h = '<span>' + esc(t) + '</span>' + (s ? '<small>' + esc(s) + '</small>' : ''); if (this.th !== h) { this.th = h; el.innerHTML = h; this.tw = el.offsetWidth; this.tt = el.offsetHeight; }
      const W = innerWidth, H = innerHeight, w = this.tw, q = this.tt, now = performance.now(), dt = Math.min(0.1, o ? (now - o.t) / 1000 : 1); let X = Math.max(8, Math.min(W - w - 8, x + 16)), Y = Math.max(8, Math.min(H - q - 8, y - q - 10)); if (this.lay && !this.hud.hidden) [X, Y] = dodge(X, Y, w, q, this.lay.obs, W, H, 8);
      const p = this.tp = o || { ox: X - x, oy: Y - y }; p.t = now; p.ox = damp(p.ox, X - x, 18, dt); p.oy = damp(p.oy, Y - y, 18, dt); el.style.transform = 'translate3d(' + (x + p.ox).toFixed(1) + 'px,' + (y + p.oy).toFixed(1) + 'px,0)'; if (!o) el.classList.add('on');
    }
    // ---------------------------------------------------------- BUBLINY
    bubble(view, text, pos, cls, life, who) { const el = document.createElement('div'); el.className = 'bb ' + cls; const sp = document.createElement('span'); sp.textContent = text; el.appendChild(sp); el.style.opacity = 0; this.bl.appendChild(el); view.bub.push({ el, pos, t: 0, life, who, a: 0 }); }
    bubbles(view, dt, W, H) {
      const placed = [], ly = this.lay, rs = ly ? ly.obs : [], v = this.v; if (view.fx) view.fx.safe = { cam: view.cam, W, H, rs };
      view.bub = view.bub.filter((b) => {
        b.t += dt; const end = b.t > b.life; if (end) { b.a -= dt / 0.16; if (b.a <= 0) { b.el.remove(); return false; } } else b.a = Math.min(1, b.a + dt / 0.22);
        if (b.pos) v.set(b.pos.x, b.pos.y, b.pos.z); else { // hlava se klepe, bublina ne: kotva se ve světě vyhlazuje
          const r = b.who === 'n' ? view.maz : view.pl; r.J.head.getWorldPosition(v); v.y += b.who === 'n' ? 0.85 : 1.02; if (!r.root.visible) { v.copy(view.eyes.position); v.y += 0.45; }
          if (!b.w || b.w.distanceTo(v) > 3) b.w = (b.w || v.clone()).copy(v); else b.w.lerp(v, 1 - Math.exp(-11 * dt)); v.copy(b.w); }
        v.project(view.cam); const ax = (v.x + 1) / 2 * W, ay = (1 - v.y) / 2 * H, off = ax < -20 || ax > W + 20; if (b.off !== off || !b.sz) { b.off = off; b.el.classList.toggle('off', off); if (off) b.el.style.width = ''; else { const tr = b.el.style.transform; b.el.style.transform = 'none'; snug(b.el); b.el.style.transform = tr; } b.sz = [b.el.offsetWidth, b.el.offsetHeight]; } const [w, h] = b.sz;
        if (off && b.who !== 'n') { b.el.style.opacity = 0; b.ox = undefined; return true; }
        const cx = off ? (ax < 0 ? 0 : W) : ax; let x = Math.max(10, Math.min(W - w - 10, cx - w / 2)), y = Math.max(10, ay - h - 16); if (off) y = Math.max(y, H * 0.42); [x, y] = dodge(x, y, w, h, rs, W, H, 10); for (const q of placed) if (hit(x, y, w, h, q, 6)) y = q[1] - h - 14 > 6 ? q[1] - h - 14 : q[1] + q[3] + 14; if (!end) placed.push([x, y, w, h]);
        if (b.ox === undefined) { b.ox = x - cx; b.oy = y - ay; } else { b.ox = damp(b.ox, x - cx, 13, dt); b.oy = damp(b.oy, y - ay, 13, dt); } x = cx + b.ox; y = Math.max(6, ay + b.oy); if (off) { b.fy = b.fy === undefined ? y : damp(b.fy, y, 13, dt); y = b.fy; } else b.fy = undefined;
        const dx = Math.round(Math.max(-w / 2 + 28, Math.min(w / 2 - 28, ax - x - w / 2))); if (dx !== b.dx) { b.dx = dx; b.el.style.setProperty('--dx', dx + 'px'); }
        b.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scale(' + (end ? 0.7 + 0.3 * b.a : Math.max(0, back(b.a))).toFixed(3) + ')'; b.el.style.opacity = Math.min(1, b.a * 2.5).toFixed(2); return true;
      });
    }
  };
})(window.K);
