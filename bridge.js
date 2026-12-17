/* 橋牌（不叫牌的迷你橋牌）的牌桌、指導模式和動畫 */
const BridgeGame = (() => {
  'use strict';
  const G = BridgeCore(), KEY = 'qipai-bridge', { suit, rank, side } = G, { ic } = GongzhuGame, card = HongdianGame.face;
  const WHO = ['你', '左家', '夥伴', '右家'], LV = ['', '新手', '初級', '中級', '高級', '最強'], LVT = ['', '常常亂出牌，夥伴也一樣', '會跟著大牌走，偶爾失誤', '會算牌點，知道什麼時候該省大牌', '每張牌先模擬幾十次', '會推算別人的牌，最後幾墩幾乎不會出錯'];
  const SU = ['黑桃', '紅心', '方塊', '梅花', '無王'], RK = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'], cname = c => `${SU[suit(c)]} ${RK[rank(c)]}`, sg = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
  let root, cfg = { level: 2, guide: true, sound: true, len: '4' }, D = null, S = null, tot = [0, 0], round = 1, phase = '', hist = [], rev = [], started = false, shown = false, gen = 0, busy = false, sel = -1, say = null, guard = null, over = null, result = null, worker, jobs = new Map(), jid = 0, audio;
  const $ = s => root.querySelector(s), calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches, wait = ms => new Promise(r => setTimeout(r, calm() ? Math.min(ms, 450) : ms));
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, store = () => { try { localStorage.setItem(KEY, JSON.stringify({ cfg, D, S, tot, round, phase, rev, result, live: started && !over })); } catch { } };
  const saved = () => { const s = load(); return !!(s && s.live && s.D); };
  const ours = () => S && side(S.decl) === 0, mineT = p => p === 0 || p === 2 && ours(), goalName = (t, g) => g === 13 ? '大滿貫' : g === 12 ? '小滿貫' : g === G.GAME[t] ? '成局' : '部分合約', cont = s => `${SU[s.trump]}${s.trump < 4 ? '王牌' : ''} ${s.goal} 墩`;

  function ask(q) { // 電腦在背景思考
    return new Promise(res => {
      const id = ++jid, direct = () => setTimeout(() => res(BridgeCore().task(Object.assign(q, { N: Math.min(q.N || 20, 30), level: Math.min(q.level || 1, 4), dd: 4 }))), 20);
      try {
        if (worker === undefined) { worker = new Worker(URL.createObjectURL(new Blob([`const C=(${BridgeCore.toString()})();onmessage=e=>postMessage({id:e.data.id,r:C.task(e.data.q)})`], { type: 'text/javascript' }))); worker.onmessage = e => { const j = jobs.get(e.data.id); if (j) { jobs.delete(e.data.id); j.res(e.data.r); } }; worker.onerror = () => { worker = null; const o = [...jobs.values()]; jobs.clear(); o.forEach(j => j.direct()); }; }
        if (!worker) return direct(); jobs.set(id, { res, direct }); worker.postMessage({ id, q });
      } catch { worker = null; direct(); }
    });
  }
  function cancel() { gen++; if (worker && jobs.size) { worker.terminate(); worker = undefined; } jobs.clear(); }
  function snd(t) { if (!cfg.sound) return; try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); const n = (f, at, d, v = .05, ty = 'triangle') => { const o = audio.createOscillator(), g = audio.createGain(), u = audio.currentTime + at; o.type = ty; o.frequency.value = f; g.gain.setValueAtTime(v, u); g.gain.exponentialRampToValueAtTime(.001, u + d); o.connect(g); g.connect(audio.destination); o.start(u); o.stop(u + d); }; if (t === 'card') n(210, 0, .05, .08); else if (t === 'win') { n(660, 0, .09, .07); n(880, .08, .14, .07); } else if (t === 'lose') n(196, 0, .16, .07); else if (t === 'done') [523, 659, 784, 1047].forEach((f, i) => n(f, i * .1, .2, .06, 'square')); else if (t === 'fail') [330, 262, 196].forEach((f, i) => n(f, i * .13, .2, .05, 'square')); } catch { } }

  /* ---------- 畫面 ---------- */
  function shell() {
    root.innerHTML = `<div class="bar"><button class="ic" data-a="home">返回</button><h2>橋牌</h2><div class="seg"><button data-mode="1">指導</button><button data-mode="0">正常</button></div><button class="ic" data-a="menu">選單</button></div>
    <div class="gz"><div class="ct"></div><div class="dml"></div><div class="dmy"></div><div class="trk"><div class="tg g1"></div><div class="tg g2"></div><div class="tg g3"></div><div class="mid"></div></div><div class="seat bme"></div><div class="hand"></div><div class="say" aria-live="polite"></div><div class="acts"></div></div>
    <dialog data-d="new"></dialog><dialog data-d="menu"></dialog><dialog data-d="rule"></dialog><dialog data-d="con"></dialog><dialog data-d="res"></dialog>`;
    root.onclick = click; for (const k of ['res', 'con']) $(`[data-d=${k}]`).addEventListener('cancel', e => e.preventDefault()); $('[data-d=new]').addEventListener('cancel', () => { if (!started) location.hash = ''; }); addEventListener('resize', () => { if (shown) lay(); });
  }
  const active = () => S && phase === 'play' && !busy && !over && !result && mineT(S.turn);
  function order() { const t = S ? S.trump : 4; return t === 4 ? [0, 1, 3, 2] : { 0: [0, 1, 3, 2], 1: [1, 0, 2, 3], 2: [2, 0, 1, 3], 3: [3, 1, 0, 2] }[t]; }
  const sort = h => { const o = order(); return h.slice().sort((a, b) => o.indexOf(suit(a)) - o.indexOf(suit(b)) || b - a); };
  function row(h, p) { const on = (active() || guard) && S.turn === p, L = on ? G.legal(S) : []; return sort(h).map(c => `<button class="hc${on && cfg.guide && !L.includes(c) ? ' no' : ''}${c === sel ? ' up' : ''}${S && suit(c) === S.trump ? ' tm' : ''}" data-c="${c}" data-p="${p}" aria-label="${WHO[p]}的${cname(c)}${c === sel ? '，已選' : ''}">${card(c)}</button>`).join(''); }
  function hands() {
    const h = S ? S.h : D ? D.h : [[], [], [], []], dp = S ? S.dummy : -1, show = ours() ? 2 : dp; $('.hand').innerHTML = row(h[0], 0); $('.hand').className = 'hand' + (S && S.turn === 0 && active() ? ' now' : '');
    $('.dmy').innerHTML = show > 0 ? row(h[show], show) : ''; $('.dmy').className = 'dmy' + (S && S.turn === show && active() && mineT(show) ? ' now' : ''); $('.dml').innerHTML = show > 0 ? `<b>${ours() ? '夥伴的牌' : WHO[dp] + '的明牌'}</b><span>${ours() ? '攤開來，由你出牌' : `由${WHO[S.decl]}出牌`}</span>` : D ? '<span>決定合約後，明牌會攤在這裡</span>' : ''; lay();
  }
  function lay() { for (const [s, mn, k] of [['.hand', 66, .185], ['.dmy', 54, .155]]) { const h = $(s), n = h.children.length, W = h.clientWidth - 8; if (!n) { h.style.height = s === '.dmy' ? '88px' : '120px'; continue; } const w = Math.min(s === '.hand' ? 86 : 70, Math.max(mn, W * k)), st = n > 1 ? Math.min(w * .78, (W - w) / (n - 1)) : 0, x0 = (W - st * (n - 1) - w) / 2 + 4;[...h.children].forEach((e, i) => { e.style.width = w + 'px'; e.style.left = x0 + i * st + 'px'; }); h.style.height = w * 1.52 + 18 + 'px'; } }
  function info() {
    const b = $('.ct'); if (!S) { b.innerHTML = `<b>第 ${round} 副</b><span>我方 ${tot[0]}　對方 ${tot[1]}</span>`; } else { const me = side(S.decl), need = S.goal - S.won[me], left = 13 - S.n; b.innerHTML = `<b class="cn">${S.trump < 4 ? ic(S.trump) : ''}${cont(S)}</b><span class="wn">我方 <strong>${S.won[0]}</strong>　對方 <strong>${S.won[1]}</strong></span><small>${need <= 0 ? `${me ? '對方' : '合約'}已完成` : need > left ? `${me ? '對方' : '合約'}做不到了` : me ? `對方還要 ${need} 墩` : `還要 ${need} 墩`}</small>`; }
    for (const p of [1, 2, 3]) { const e = $('.g' + p), on = S && S.turn === p && !result && !over; e.className = `tg g${p}${on ? ' on' : ''}`; e.innerHTML = `<b>${WHO[p]}</b>${D ? `<small>${D.pt[p]} 點${S && S.decl === p ? '，莊家' : ''}</small>` : ''}`; }
    const m = $('.bme'); m.className = 'seat bme' + (S && S.turn === 0 && !result && !over ? ' on' : ''); m.innerHTML = `<b><i class="turn"></i>你</b>${D ? `<small>${D.pt[0]} 點${S && S.decl === 0 ? '，莊家' : ''}</small>` : ''}<small class="sc">累計　我方 ${tot[0]}，對方 ${tot[1]}</small>`;
  }
  function mid() { $('.mid').innerHTML = S ? S.tr.map(t => `<div class="bt b${t.p}${suit(t.c) === S.trump ? ' tm' : ''}" data-x="${t.c}">${card(t.c)}</div>`).join('') : ''; }
  function acts() { const g = cfg.guide; root.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(!!+b.dataset.mode === g))); $('.acts').hidden = !!guard; $('.acts').innerHTML = over ? '<button data-a="new">再玩一場</button>' : `<button class="pl" data-a="play" ${sel >= 0 && active() ? '' : 'disabled'}>出牌</button>${g ? `<button data-a="hint" ${active() ? '' : 'disabled'}>提示</button><button data-a="undo" ${hist.length && !busy ? '' : 'disabled'}>退回</button>` : ''}<button data-a="rule">規則</button>`; }
  function words() { const e = $('.say'); e.classList.toggle('warn', !!guard); let h = say; if (!h) { if (over) h = over; else if (result) h = `<p class="hd">第 ${round} 副打完了</p>`; else if (active()) { const ld = S.tr.length ? suit(S.tr[0].c) : -1, has = ld >= 0 && S.h[S.turn].some(c => suit(c) === ld), w = S.turn ? '輪到夥伴的牌，由你出' : '輪到你'; h = `<p class="hd">${w}${ld < 0 ? '，先出牌' : has ? `，要跟${SU[ld]}` : `，沒有${SU[ld]}了`}</p>`; if (cfg.guide) h += `<p>${tip(ld, has)}</p>`; } else h = S ? `<p class="hd">${WHO[S.turn]}出牌中…</p>` : '<p class="hd">發牌中…</p>'; } e.innerHTML = h; }
  function draw() { info(); hands(); mid(); acts(); words(); }

  /* ---------- 指導 ---------- */
  const inSuit = (h, u) => h.filter(c => suit(c) === u), boss = c => { for (let r = 12; r > rank(c); r--) { const x = suit(c) * 13 + r; if (!S.out[x]) return false; } return true; };
  function tip(ld, has) {
    const T = S.trump, p = S.turn, k = S.tr.length; if (ours() && k === 0) {
      const n = G.sure(S), need = S.goal - S.won[0], out = T < 4 ? 13 - inSuit(S.h[0], T).length - inSuit(S.h[2], T).length - S.out.filter((x, c) => x && suit(c) === T).length : 0; if (need <= 0) return '合約已經完成，多拿幾墩還能加分。';
      return `${n ? `兩手合起來大約有 ${n} 墩穩贏` : '目前沒有穩贏的大牌'}，${n >= need ? '已經夠完成合約' : `還差 ${need - n} 墩要想辦法`}。${out ? `外面還有 ${out} 張王牌，${out > 3 ? '通常先出王牌，把對方的王牌清掉' : '清掉以後，你的大牌才不會被王吃'}。` : T < 4 ? '對方沒有王牌了，大牌可以放心出。' : '找最長的花色先打，把小牌也變成贏張。'}`;
    }
    if (!k) return S.n ? '先出沒有危險的花色，或出夥伴需要的花色。' : T < 4 ? '由你首攻。常見的選擇：連續大牌的最上面一張，或單張花色。' : '由你首攻。打無王時，通常從自己最長的花色出。';
    if (!has) return T < 4 && ld !== T && inSuit(S.h[p], T).length ? '可以用王牌吃下來，也可以丟掉沒用的牌。夥伴已經贏的話，就不必用王牌。' : '丟一張最沒用的牌，留住有機會贏的大牌。';
    const b = G.best(S.tr, T), par = side(b.p) === side(p); if (k === 3) return par ? '夥伴已經贏了，出最小的就好。' : '你是最後一家，能贏就用剛好夠大的牌贏。'; return k === 1 ? '第二家通常出小牌，把大牌留著。' : par ? '夥伴的牌夠大就出小牌，不夠大再幫忙出大牌。' : '第三家通常要出大牌，替夥伴爭取這一墩。';
  }
  function reason(c) {
    const T = S.trump, p = S.turn, u = suit(c), L = G.legal(S), pa = (p + 2) & 3, kn = ours() || pa === S.dummy; if (L.length === 1) return '只有這張可以出。';
    if (!S.tr.length) { if (u === T) return ours() ? '出王牌，把對方的王牌清掉，之後大牌才安全。' : '出王牌，減少對方用王牌吃牌的機會。'; if (boss(c)) return '這張是目前最大的，可以直接拿一墩。'; if (kn && inSuit(S.h[pa], u).some(x => rank(x) > 8 && x > c)) return `從小牌打向${WHO[pa]}的大牌，讓大牌更有機會贏。`; if (kn && T < 4 && !inSuit(S.h[pa], u).length && inSuit(S.h[pa], T).length) return `${WHO[pa]}沒有${SU[u]}，可以用王牌吃下來。`; if (T < 4 && !ours() && inSuit(S.h[p], u).length === 1) return '打出單張，以後這個花色就能用王牌吃。'; if (rank(c) > 7 && S.h[p].includes(c - 1)) return '從連續的大牌最上面出，安全又能逼出對方更大的牌。'; return inSuit(S.h[p], u).length > 3 ? '打最長的花色，慢慢把小牌也變成贏張。' : '模擬起來，出這張對我方最有利。'; }
    const ld = suit(S.tr[0].c), b = G.best(S.tr, T), par = side(b.p) === side(p), w = u === T && ld !== T ? suit(b.c) !== T || c > b.c : u === suit(b.c) && c > b.c, last = S.tr.length === 3;
    if (u === T && ld !== T) return w ? '沒有這個花色，用王牌吃下這一墩。' : '沒有更好的牌可以丟，只好丟王牌。'; if (u !== ld) return '跟不到花色，丟一張最沒用的牌。'; if (w) return last ? '用剛好夠大的牌贏下來，更大的留著。' : boss(c) ? '出最大的牌，直接拿下這一墩。' : '出大一點，爭取這一墩，或逼對方用更大的牌。'; return par ? '夥伴已經領先，出小牌就好，不要浪費大牌。' : last ? '贏不了這墩，出最小的，把大牌留著。' : '先出小牌，把大牌留到更好的時機。';
  }
  const stat = r => ours() ? `我方平均拿 ${r.t.toFixed(1)} 墩，成功機會約 ${Math.round(r.ok * 100)}%` : `我方平均拿 ${r.t.toFixed(1)} 墩，擋下機會約 ${Math.round(100 - r.ok * 100)}%`;

  /* ---------- 流程 ---------- */
  function newDeal() { cancel(); const g = gen; D = G.deal(); S = null; phase = 'bid'; hist = []; rev = []; result = null; over = null; sel = -1; guard = null; busy = true; store(); say = `<p class="hd">第 ${round} 副，大家報牌點</p><p>A 算 4 點、K 算 3、Q 算 2、J 算 1。點數多的那一隊主打。</p>`; draw(); say = null; wait(1500).then(() => { if (g === gen) bid(); }); }
  async function bid() {
    const g = gen, pt = D.pt, us = pt[0] + pt[2], them = pt[1] + pt[3]; if (us > them) return chooser(); const decl = pt[1] >= pt[3] ? 1 : 3; say = `<p class="hd">對方 ${them} 點，我方 ${us} 點，由對方主打</p><p>${WHO[decl]}點數比較多，當莊家，正在選合約…</p>`; draw(); say = null; const [c] = await Promise.all([ask({ type: 'choose', h: D.h, pt, decl, level: cfg.level }), wait(1300)]); if (g !== gen) return; begin(decl, c.trump, c.goal);
    say = `<p class="hd">${WHO[decl]}選了${cont(S)}</p><p>${cfg.guide ? `你和夥伴要合作擋住他們，拿到 ${14 - c.goal} 墩就成功。` : ''}</p>`; draw(); say = null; await wait(cfg.guide ? 2600 : 1600); if (g === gen) run();
  }
  function begin(decl, trump, goal) { S = G.start(D.h, D.pt, decl, trump, goal); phase = 'play'; store(); }
  const lines = h => [0, 1, 2, 3].map(u => `<span class="sl">${ic(u)}<b>${inSuit(h, u).sort((a, b) => b - a).map(c => RK[rank(c)]).join(' ') || '—'}</b></span>`).join('');
  function chooser() {
    const d = $('[data-d=con]'), g = gen, pt = D.pt, us = pt[0] + pt[2], len = [0, 1, 2, 3].map(u => inSuit(D.h[0], u).length + inSuit(D.h[2], u).length), lg = len.indexOf(Math.max(...len)); let A = null, T = lg, Q = 'p'; const GM = G.GAME;
    if (len[lg] < 8) T = 4; if (us >= 25) Q = 'g'; d.innerHTML = `<h3>選合約</h3><p>我方 ${us} 點，對方 ${40 - us} 點，由你主打，夥伴的牌也由你出。</p><div class="two"><div><h4>你（${pt[0]} 點）</h4>${lines(D.h[0])}</div><div><h4>夥伴（${pt[2]} 點）</h4>${lines(D.h[2])}</div></div>${cfg.guide ? '<p class="adv">正在估算哪個合約最好…</p>' : ''}<form><fieldset><legend>王牌</legend><div class="opts tr5">${[0, 1, 2, 3, 4].map(t => `<label><input type="radio" name="t" value="${t}" ${t === T ? 'checked' : ''}><span>${t < 4 ? ic(t) + `<em>${len[t]} 張</em>` : '無王'}</span></label>`).join('')}</div></fieldset><fieldset><legend>目標</legend><div class="opts gl4">${[['p', '部分合約'], ['g', '成局'], ['s', '小滿貫'], ['z', '大滿貫']].map(([v, x]) => `<label><input type="radio" name="q" value="${v}" ${v === Q ? 'checked' : ''}><span><b>${x}</b><em></em></span></label>`).join('')}</div></fieldset><p class="hint"></p><button class="big">就打這個</button></form>`;
    const F = d.querySelector('form'), goal = () => ({ p: 7, g: GM[+F.t.value], s: 12, z: 13 })[F.q.value], up = () => { const t = +F.t.value, gs = [7, GM[t], 12, 13]; d.querySelectorAll('.gl4 em').forEach((e, i) => { e.textContent = `${gs[i]} 墩`; }); const v = G.value(t, goal(), goal()), a = A && A.find(x => x.trump === t && x.goal === goal()); d.querySelector('.hint').textContent = `做到得 ${v} 分，少一墩扣 50 分。${a ? `估計成功機會約 ${Math.round(a.ok * 100)}%。` : ''}`; };
    F.onchange = up; up(); F.onsubmit = e => { e.preventDefault(); const t = +F.t.value, q = goal(); d.close(); begin(pt[0] >= pt[2] ? 0 : 2, t, q); say = `<p class="hd">合約：${cont(S)}</p><p>${WHO[S.turn]}先出牌。</p>`; draw(); say = null; wait(900).then(() => { if (g === gen) run(); }); };
    draw(); d.showModal(); if (cfg.guide) ask({ type: 'con', h: D.h, pt, decl: 0, N: 80 }).then(r => { if (g !== gen || !d.open) return; A = r; const b = r[0]; d.querySelector('.adv').innerHTML = `<b>建議：${SU[b.trump]}，${goalName(b.trump, b.goal)} ${b.goal} 墩。</b>${b.trump < 4 ? `兩手合起來有 ${len[b.trump]} 張${SU[b.trump]}${len[b.trump] >= 8 ? '，有 8 張以上就很適合當王牌' : ''}。` : '沒有特別長的花色，或大牌很平均，打無王比較划算。'}${b.goal === 7 ? '牌力還不夠成局，先求穩。' : b.goal < 12 ? '成局有 300 分獎勵，值得挑戰。' : '牌非常強，可以挑戰滿貫！'}`; up(); });
  }
  async function run() {
    const g = gen; while (g === gen) { if (S.n >= 13) return finish(); if (mineT(S.turn)) { if (S.h[S.turn].length === 1) { busy = true; draw(); await wait(500); if (g !== gen) return; if (!await drop(S.h[S.turn][0])) return; continue; } busy = false; draw(); say = null; return; } busy = true; info(); acts(); if (!say) words(); hands(); const [c] = await Promise.all([ask({ type: 'move', s: S, level: cfg.level }), wait(650)]); if (g !== gen) return; if (!await drop(c)) return; }
  }
  async function drop(c) {
    const g = gen, p = S.turn; sel = -1; guard = null; say = null; busy = true; const prev = S.tr.slice(), r = G.play(S, c); snd('card'); store(); if (r) S.tr = prev.concat({ p, c }); const tn = S.turn; if (r) S.turn = p; draw(); const e = $(`.b${p}`); if (e && !calm()) e.animate([{ transform: ['translateY(110%)', 'translateX(-120%)', 'translateY(-100%)', 'translateX(120%)'][p] + ' scale(.85)', opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: 'ease-out' }); if (!r) return true;
    $(`.b${r.p}`).classList.add('win'); snd(side(r.p) ? 'lose' : 'win'); $('.say').innerHTML = `<p class="hd">${WHO[r.p]}贏了這一墩</p><p>${side(r.p) ? '對方' : '我方'}拿到第 ${S.won[side(r.p)]} 墩。</p>`; info(); await wait(cfg.guide ? 1350 : 1000); S.tr = []; S.turn = tn; if (g !== gen) return false; if (!calm()) { root.querySelectorAll('.bt').forEach(x => x.animate([{ opacity: 1 }, { transform: ['translateY(120%)', 'translateX(-160%)', 'translateY(-110%)', 'translateX(160%)'][r.p] + ' scale(.4)', opacity: 0 }], { duration: 260, fill: 'forwards', easing: 'ease-in' })); await wait(260); if (g !== gen) return false; } store(); mid(); return true;
  }
  async function choose(c, sure) {
    if (!active()) return; if (!G.legal(S).includes(c)) { say = `<p class="hd">現在不能出${cname(c)}</p><p>${WHO[S.turn]}手上還有${SU[suit(S.tr[0].c)]}，一定要跟。</p>`; sel = -1; draw(); say = null; return; }
    const g = gen; if (cfg.guide && !sure && G.legal(S).length > 1) { busy = true; sel = c; acts(); const A = await ask({ type: 'analyze', s: S, N: 40, dd: 4 }); if (g !== gen) return; busy = false; const me = A.find(x => x.c === c), b = A[0]; me.d = b.t - me.t; if (b.v - me.v > 40 && me.d > .3) { guard = { c, b: b.c, d: me.d }; say = `<p class="hd">等等，有更好的打法</p><p>改出${cname(b.c)}：${reason(b.c)}平均可以多拿 ${me.d.toFixed(1)} 墩。</p><div class="row"><button data-a="back">換一張</button><button class="q" data-a="keep">照樣出</button></div>`; draw(); say = null; return; } }
    if (guard || sure) { const k = sure || guard; rev.push({ n: S.n + 1, p: S.turn, c: k.c, b: k.b, d: k.d }); } hist.push(JSON.stringify({ S, r: rev.length - (sure ? 1 : 0) })); if (await drop(c) && g === gen) run();
  }
  async function hint() { const g = gen; busy = true; acts(); $('.say').innerHTML = '<p class="hd">正在推算…</p>'; const A = await ask({ type: 'analyze', s: S, N: 70, dd: 5 }); if (g !== gen) return; busy = false; const b = A[0]; sel = b.c; say = `<p class="hd">可以出：${cname(b.c)}</p><p>${reason(b.c)}</p>${A.length > 1 ? `<p>${stat(b)}。</p>` : ''}`; draw(); say = null; }
  function undo() { if (!hist.length) return; cancel(); const o = JSON.parse(hist.pop()); S = o.S; rev.length = o.r; phase = 'play'; busy = false; guard = null; sel = -1; result = null; say = '<p class="hd">退回到你出牌之前</p><p>換個打法試試看。</p>'; store(); draw(); say = null; }
  async function finish() { const g = gen; busy = true; say = null; const d = side(S.decl), t = S.won[d], v = G.value(S.trump, S.goal, t); if (v > 0) tot[d] += v; else tot[1 - d] += -v; result = { t, v, d, end: round >= +cfg.len }; store(); draw(); snd(v > 0 === (d === 0) ? 'done' : 'fail'); await wait(500); if (g === gen) res(); }
  function res() {
    const { t, v, d: dc, end } = result, d = $('[data-d=res]'), ok = v > 0, good = ok === (dc === 0), w = rev.length ? rev.reduce((a, b) => b.d > a.d ? b : a) : null, f = t - S.goal;
    d.innerHTML = `<h3>${end ? tot[0] > tot[1] ? '你們贏了！' : tot[0] === tot[1] ? '平手' : '對方獲勝' : dc ? ok ? '對方完成合約' : '擋下合約了！' : ok ? '合約完成！' : '合約沒完成'}</h3><p>${dc ? WHO[S.decl] : '你'}主打${cont(S)}（${goalName(S.trump, S.goal)}），拿到 <b>${t} 墩</b>${f > 0 ? `，多了 ${f} 墩` : f < 0 ? `，少了 ${-f} 墩` : '，剛剛好'}。</p><table><tr><th></th><th>這一副</th><th>累計</th></tr>${['我方', '對方'].map((n, i) => `<tr class="${i ? '' : 'me'}"><th>${n}</th><td class="ps">${v > 0 === (dc === i) ? '+' + Math.abs(v) : 0}</td><td>${tot[i]}</td></tr>`).join('')}</table>${cfg.guide ? `<p>${w ? `最可惜的一步：第 ${w.n} 墩${w.p ? '夥伴' : '你'}出了${cname(w.c)}，改出${cname(w.b)}，平均可以多拿 ${w.d.toFixed(1)} 墩。` : good ? '這一副打得很穩，沒有明顯的失誤！' : '沒有明顯的失誤，這副牌本來就不好打。'}</p>` : ''}<details class="all"><summary>看四家原本的牌</summary><div class="two">${[2, 0, 1, 3].map(p => `<div><h4>${WHO[p]}（${D.pt[p]} 點）</h4>${lines(D.h[p])}</div>`).join('')}</div></details><button class="big">${end ? '再玩一場' : '下一副'}</button>${end ? '<button class="plain" data-x>回首頁</button>' : cfg.guide ? '<button class="big alt" data-re>同一副再打一次</button>' : ''}`;
    d.querySelector('.big').onclick = () => { d.close(); if (end) { over = '<p class="hd">這一場結束了</p>'; result = null; store(); draw(); ask4new(); } else { round++; newDeal(); } }; const x = d.querySelector('[data-x]'); if (x) x.onclick = () => { over = '<p class="hd">這一場結束了</p>'; result = null; store(); location.hash = ''; };
    const q = d.querySelector('[data-re]'); if (q) q.onclick = () => { d.close(); if (v > 0) tot[dc] -= v; else tot[1 - dc] += v; const { decl, trump, goal } = S; cancel(); result = null; hist = []; rev = []; sel = -1; if (dc === 0) { S = null; phase = 'bid'; store(); chooser(); } else { begin(decl, trump, goal); busy = true; draw(); run(); } }; d.showModal(); d.scrollTop = 0;
  }

  /* ---------- 選單 ---------- */
  const opts = (n, t, l) => `<fieldset><legend>${t}</legend><div class="opts">${l.map(([v, x]) => `<label><input type="radio" name="${n}" value="${v}" ${String(cfg[n]) === String(v) ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div></fieldset>`, lvl = LV.slice(1).map((x, i) => [i + 1, x]);
  function ask4new() {
    const d = $('[data-d=new]'); d.innerHTML = `<h3>新的一場</h3><p>你和對面的夥伴一隊，對抗左右兩家。這個版本不用叫牌，點數多的隊伍直接選合約。</p><form>${opts('level', '電腦的難度（夥伴也一樣）', lvl)}<p class="hint"></p>${opts('guide', '模式', [['true', '指導'], ['false', '正常']])}<p class="hint gd"></p>${opts('len', '打多久', [['1', '一副'], ['4', '四副'], ['8', '八副']])}<button class="big">發牌</button><button type="button" class="plain" data-r>先看規則</button><button type="button" class="plain" data-x>取消</button></form>`;
    const F = d.querySelector('form'), up = () => { d.querySelector('.hint').textContent = LVT[+F.level.value]; d.querySelector('.gd').textContent = F.guide.value === 'true' ? '建議合約、提示好牌、說明原因，走錯會提醒，也能退回。' : '沒有提示，也不能退回。'; }; F.onchange = up; up(); d.querySelector('[data-r]').onclick = rules; d.querySelector('[data-x]').onclick = () => { d.close(); if (!started || over) location.hash = ''; };
    F.onsubmit = e => { e.preventDefault(); Object.assign(cfg, { level: +F.level.value, guide: F.guide.value === 'true', len: F.len.value }); root.querySelectorAll('dialog[open]').forEach(x => x.close()); tot = [0, 0]; round = 1; started = true; newDeal(); }; if (!d.open) d.showModal();
  }
  function menu() { const d = $('[data-d=menu]'); d.innerHTML = `<h3>選單</h3><form>${opts('level', '電腦難度', lvl)}${opts('sound', '聲音', [['true', '開'], ['false', '關']])}</form><button class="big" data-m="close">回到牌桌</button><button class="plain" data-m="rule">規則說明</button><button class="plain" data-m="new">開新的一場</button>`; d.querySelector('form').onchange = e => { const { name: n, value: v } = e.target; cfg[n] = n === 'level' ? +v : v === 'true'; store(); }; d.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; d.close(); if (b.dataset.m === 'rule') rules(); if (b.dataset.m === 'new') ask4new(); }; d.showModal(); }
  function rules() {
    const d = $('[data-d=rule]'); d.innerHTML = `<h3>規則</h3><p>四個人分兩隊，你和對面的夥伴一隊。每人 13 張牌，一共打 13 墩，目標是跟夥伴合作，多贏幾墩。</p><h4>怎麼贏一墩</h4><p>一人先出，其他人順時針輪流，<b>一定要跟同樣的花色</b>，沒有才能出別的。跟對花色而且最大的人贏，下一墩由他先出。A 最大，2 最小。</p><h4>王牌</h4><p>王牌是最大的花色。沒有要跟的花色時，可以用王牌把這一墩吃下來，王牌 2 也比其他花色的 A 大。也可以選「無王」，就是沒有王牌。</p><h4>誰主打</h4><p>發牌後報牌點：A 算 4、K 算 3、Q 算 2、J 算 1，全部共 40 點。點數多的那一隊主打，20 比 20 就重發。主打方點數多的人是莊家，夥伴的牌攤開來叫「明牌」，由莊家一起出。</p><p>我方主打時，不管莊家是你還是夥伴，兩手牌都由你來打。</p><h4>選合約</h4><p>莊家看過兩手牌後，選王牌和目標墩數。</p><table><tr><th>目標</th><th>無王</th><th>黑桃、紅心</th><th>方塊、梅花</th></tr><tr><td>部分合約</td><td>7 墩</td><td>7 墩</td><td>7 墩</td></tr><tr><td>成局</td><td>9 墩</td><td>10 墩</td><td>11 墩</td></tr><tr><td>小滿貫</td><td colspan="3">12 墩</td></tr><tr><td>大滿貫</td><td colspan="3">13 墩</td></tr></table><p>口訣：<b>兩手合起來 8 張以上的花色適合當王牌，25 點以上可以挑戰成局</b>，33 點以上再考慮小滿貫。</p><h4>算分</h4><p>從第 7 墩開始算分。黑桃、紅心每墩 30 分，方塊、梅花每墩 20 分，無王第一墩 40、之後每墩 30。</p><p>完成合約再加獎勵：部分合約 50，成局 300，小滿貫另加 500，大滿貫另加 1000。沒完成的話，每少一墩對方得 50 分。</p><h4>常用技巧</h4><p>1. <b>清王牌</b>：主打時先出王牌，把對方的王牌打光，大牌才安全。<br>2. <b>小牌打向大牌</b>：從一手出小牌，讓另一手的 K、Q 最後決定要不要出。<br>3. <b>第二家出小，第三家出大</b>。<br>4. <b>夥伴贏了就出小牌</b>，不要浪費。</p><button class="big">知道了</button>`;
    d.querySelector('.big').onclick = () => d.close(); d.showModal(); d.scrollTop = 0;
  }
  function click(e) {
    const c = e.target.closest('.hc'); if (c) { if (!active()) return; const v = +c.dataset.c, p = +c.dataset.p; if (p !== S.turn) { say = `<p class="hd">現在要出的是${S.turn ? '夥伴' : '你'}的牌</p><p>${S.turn ? '點上面那一排。' : '點下面那一排。'}</p>`; draw(); say = null; return; } if (guard) { guard = null; sel = v; return draw(); } if (sel === v || !G.legal(S).includes(v)) return choose(v); sel = v; return draw(); }
    const md = e.target.closest('[data-mode]'); if (md) { cfg.guide = !!+md.dataset.mode; guard = null; if (!cfg.guide) hist = []; store(); if (S && !busy) draw(); else acts(); return; }
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a; if (a === 'home') location.hash = ''; else if (a === 'menu') menu(); else if (a === 'rule') rules(); else if (a === 'new') ask4new(); else if (a === 'play') choose(sel); else if (a === 'hint') hint(); else if (a === 'undo') undo(); else if (a === 'back') { guard = null; sel = -1; draw(); } else if (a === 'keep') { const k = guard; guard = null; choose(k.c, k); }
  }
  function open(el) {
    root = el; shown = true; if (!root.firstChild) shell(); const s = load(); if (s) Object.assign(cfg, s.cfg); cancel(); hist = []; sel = -1; guard = null; say = null;
    if (s && s.live && s.D) { ({ D, S, tot, round, phase, result } = s); rev = s.rev || []; started = true; over = null; busy = true; draw(); if (result) res(); else if (phase === 'bid') bid(); else run(); } else { started = false; over = null; result = null; D = S = null; phase = ''; tot = [0, 0]; round = 1; busy = true; say = '<p class="hd">選好難度就發牌</p>'; draw(); say = null; ask4new(); }
  }
  function close() { if (!shown) return; shown = false; cancel(); root.querySelectorAll('dialog[open]').forEach(d => d.close()); say = null; }
  const home = () => `<span class="gzh">${card(25)}${card(51)}</span>`;
  return { open, close, saved, home, again: () => ask4new() };
})();
