/* 撿紅點的牌桌、指導模式和動畫。四張 A 的角色在 hongdian.png（像素塔羅） */
const HongdianGame = (() => {
  'use strict';
  const G = HongdianCore(), KEY = 'qipai-hongdian', { suit, rank, red, num, SA, CA } = G, HA = 25, DA = 38, { ic, tile } = GongzhuGame;
  const LV = ['', '新手', '初級', '中級', '高級', '最強'], LVT = ['', '常常亂丟牌，適合先熟悉湊十', '看到就吃，偶爾失誤', '會先吃分數高的牌', '會記牌，也會猜牌堆剩什麼', '每張牌都先模擬上百次再出'];
  const SU = ['黑桃', '紅心', '方塊', '梅花'], RK = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'], SEATS = { 2: ['你', '對家'], 3: ['你', '下家', '上家'], 4: ['你', '下家', '對家', '上家'] };
  const ART = { [HA]: [0, 'I', '紅心刺蝟', '#d98476'], [DA]: [1, 'I', '方塊神偷狐', '#e3b57a'], [SA]: [2, 'I', '黑桃烏鴉騎士', '#8f95b5'], [CA]: [3, 'I', '梅花森林熊', '#93b48f'] };
  let root, cfg = { N: 2, level: 2, guide: true, sound: true, len: '4', ba: false }, S = null, tot = [], round = 1, head = 0, hist = [], started = false, shown = false, gen = 0, busy = false, sel = -1, say = null, guard = null, over = null, result = null, audio;
  const $ = s => root.querySelector(s), calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches, wait = ms => new Promise(r => setTimeout(r, calm() ? Math.min(ms, 500) : ms)), who = p => SEATS[S.N][p];
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, store = () => { try { localStorage.setItem(KEY, JSON.stringify({ cfg, S, tot, round, head, result, live: started && !over })); } catch { } };
  const saved = () => { const s = load(); return !!(s && s.live && s.S); };
  const rk = c => RK[rank(c)], cname = c => `${SU[suit(c)]} ${rk(c)}`, sg = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n), V = c => G.val(S, c), eq = (a, b) => num(a) > 9 ? `${rk(a)} 配 ${rk(b)}` : `${rk(a)}＋${rk(b)}＝10`;

  function face(c, pts = cfg.guide && S && S.N) {
    const r = rk(c), a = ART[c], v = pts ? V(c) : 0, ix = `<span class="ix ${r === '10' ? 'n' : ''}">${r}${ic(suit(c))}${v ? `<em class="pv">${v}分</em>` : ''}</span>`, k = `kd ${red(c) ? 'r' : ''}`;
    return a ? `<div class="${k}">${ix}<span class="ro">${a[1]}</span><div class="fr" style="--w:${a[3]}">${ic(suit(c), 'wm')}${tile}<div class="ac" style="--r:${a[0] * 100 / 3}%"></div></div><span class="na">${a[2]}</span></div>` : `<div class="${k}">${ix}${ic(suit(c), 'bigs')}</div>`;
  }
  const home = () => `<span class="gzh">${face(DA, false)}${face(SA, false)}</span>`;
  function snd(t) { if (!cfg.sound) return; try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); const n = (f, at, d, v = .05, ty = 'square') => { const o = audio.createOscillator(), g = audio.createGain(), u = audio.currentTime + at; o.type = ty; o.frequency.value = f; g.gain.setValueAtTime(v, u); g.gain.exponentialRampToValueAtTime(.001, u + d); o.connect(g); g.connect(audio.destination); o.start(u); o.stop(u + d); }; if (t === 'card') n(210, 0, .05, .07, 'triangle'); else if (t === 'eat') { n(523, 0, .08, .04); n(784, .07, .12, .04); } else if (t === 'big') [523, 659, 784, 1047].forEach((f, i) => n(f, i * .08, .14)); else if (t === 'five') [523, 523, 698, 880, 1047].forEach((f, i) => n(f, i * .11, .2, .06)); } catch { } }

  /* ---------- 畫面 ---------- */
  function shell() {
    root.innerHTML = `<div class="bar"><button class="ic" data-a="home">返回</button><h2>撿紅點</h2><div class="seg"><button data-mode="1">指導</button><button data-mode="0">正常</button></div><button class="ic" data-a="menu">選單</button></div>
    <div class="gz"><div class="opp"></div><div class="pool"><div class="pt2"></div><div class="stk"></div><div class="fx2"></div></div><div class="seat me"></div><div class="hand"></div><div class="say" aria-live="polite"></div><div class="acts"></div></div>
    <dialog data-d="new"></dialog><dialog data-d="menu"></dialog><dialog data-d="rule"></dialog><dialog data-d="res"></dialog>`;
    root.onclick = click; $('[data-d=res]').addEventListener('cancel', e => e.preventDefault()); $('[data-d=new]').addEventListener('cancel', () => { if (!started) location.hash = ''; }); addEventListener('resize', () => { if (shown && S) layHand(); });
  }
  const idle = () => S && !busy && !over && !result && S.turn === 0, myTurn = () => idle() && S.up < 0, choosing = () => idle() && S.up >= 0;
  function seats() {
    const z = G.score(S), b = G.base(S), ord = { 2: [1], 3: [2, 1], 4: [3, 2, 1] }[S.N], on = p => S.turn === p && !over && !result && !G.done(S) ? ' on' : '';
    $('.opp').innerHTML = ord.map(p => `<div class="seat${on(p)}"><b><i class="turn"></i>${who(p)}</b><span class="tt">${z[p]}<u>分</u></span><span class="bk">${'<i></i>'.repeat(S.h[p].length)}</span></div>`).join('');
    const m = $('.me'); m.className = 'seat me' + on(0); m.innerHTML = `<b><i class="turn"></i>你</b><span class="tt">${z[0]}<u>分</u></span><span class="pg"><i style="width:${Math.max(0, Math.min(100, z[0] / b * 100))}%"></i></span><small>${z[0] > b ? `超過標準 ${z[0] - b} 分` : z[0] === b ? '剛好標準分' : `標準 ${b} 分，還差 ${b - z[0]}`}</small>${cfg.len !== '1' ? `<small>累計 ${sg(tot[0]) || 0}</small>` : ''}`;
  }
  function pool() {
    const c = choosing() ? S.up : myTurn() || guard ? sel : -1, M = c >= 0 ? G.opts(S, c) : []; $('.pt2').className = 'pt2' + (S.tb.length > 10 ? ' many' : ''); $('.pt2').innerHTML = S.tb.map(t => `<button class="tcd${M.includes(t) && (cfg.guide || choosing()) ? ' fit' : ''}${guard && guard.t === t ? ' aim' : ''}" data-t="${t}" aria-label="桌上的${cname(t)}">${face(t)}</button>`).join('') || '<p class="emp">桌上沒有牌了</p>';
    $('.stk').innerHTML = `${S.up >= 0 ? `<div class="upc">${face(S.up)}</div>` : S.st.length ? '<div class="bkc"></div>' : ''}<small>${S.st.length ? `牌堆 ${S.st.length}` : '牌堆空了'}</small>`;
  }
  const sorted = () => S.h[0].slice().sort((a, b) => num(a) - num(b) || red(b) - red(a) || a - b);
  function hand() { const g = cfg.guide && myTurn(); $('.hand').innerHTML = sorted().map(c => `<button class="hc${c === sel ? ' up' : ''}${g && G.opts(S, c).length ? ' can' : ''}" data-c="${c}" aria-label="${cname(c)}${c === sel ? '，已選' : ''}">${face(c)}</button>`).join(''); layHand(); }
  function layHand() { const h = $('.hand'), n = h.children.length, W = h.clientWidth - 8; if (!n) return; const w = Math.min(88, Math.max(68, W * .19)), st = n > 1 ? Math.min(w + 5, (W - w) / (n - 1)) : 0, x0 = (W - st * (n - 1) - w) / 2 + 4;[...h.children].forEach((e, i) => { e.style.width = w + 'px'; e.style.left = x0 + i * st + 'px'; }); h.style.height = w * 1.52 + 20 + 'px'; }
  function acts() { const g = cfg.guide; root.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(!!+b.dataset.mode === g))); $('.acts').hidden = !!guard; $('.acts').innerHTML = over ? '<button data-a="new">再玩一場</button>' : `<button class="pl" data-a="play" ${sel >= 0 && myTurn() ? '' : 'disabled'}>出牌</button>${g ? `<button data-a="hint" ${myTurn() ? '' : 'disabled'}>提示</button><button data-a="undo" ${hist.length && !busy ? '' : 'disabled'}>退回</button>` : ''}<button data-a="rule">規則</button>`; }
  function words() {
    const e = $('.say'); e.classList.toggle('warn', !!guard); let h = say; if (!h) {
      if (over) h = over; else if (result) h = `<p class="hd">第 ${round} 局打完了</p>`; else if (choosing()) h = `<p class="hd">翻到${cname(S.up)}，選一張來吃</p><p>點桌上發亮的牌，分數高的優先。</p>`;
      else if (myTurn()) { const L = S.h[0].filter(c => G.opts(S, c).length); h = `<p class="hd">輪到你出牌</p>`; if (cfg.guide) h += `<p>${tip(L)}</p>`; } else h = `<p class="hd">${who(S.turn)}出牌中…</p>`;
    } e.innerHTML = h;
  }
  function draw() { seats(); pool(); hand(); acts(); words(); }

  /* ---------- 指導 ---------- */
  const gone = c => S.tb.includes(c) || S.got.some(g => g.includes(c));
  function tip(L) {
    if (!S.h[0].length) return ''; if (L.length) { let b = -1, x = null; for (const c of L) { const o = G.opts(S, c), t = G.bestT(S, c, o), v = V(c) + V(t); if (S.N === 4 && num(c) === 5 && red(c) && red(t)) return '你可以吃雙紅五！用紅 5 吃紅 5，另外三家每人還要給你 20 分。'; if (v > b) { b = v; x = [c, t]; } } return `有底線的牌可以吃。例如 ${eq(x[0], x[1])}，${b ? `拿 ${b} 分` : '雖然沒有分數，也能讓桌上少一張牌'}。`; }
    const big = [HA, DA].filter(c => !gone(c) && !S.h[0].includes(c)); return `現在沒有牌能吃，要丟一張到桌上。丟黑色或分數小的牌${big.length && S.h[0].some(c => num(c) === 9) ? '；紅 A 還沒出現，9 先留著等它' : ''}。`;
  }
  function reason(m) {
    const o = G.opts(S, m.c); if (G.trio(S, o)) return `桌上有三張 ${rk(m.c)}，出第四張可以全部收走！`; if (o.length) { if (S.N === 4 && num(m.c) === 5 && red(m.c) && red(m.t)) return '雙紅五！其他人每人要給你 20 分。'; const v = V(m.c) + V(m.t); return `${eq(m.c, m.t)}，${v ? `拿到 ${v} 分` : '沒有分數，但可以避免更大的牌被丟出去'}。${o.length > 1 ? '桌上有好幾張能配，選分數最高的。' : ''}`; }
    let left = 0; for (let x = 0; x < 52; x++) if (G.fits(m.c, x) && x !== m.c && !gone(x) && !S.h[0].includes(x)) left++; return `沒得吃就丟這張：${V(m.c) ? `只有 ${V(m.c)} 分` : '它沒有分數'}，${left ? `能配它的牌外面還有 ${left} 張` : '而且能配它的牌別人都沒有了，不怕被吃走'}。`;
  }

  /* ---------- 流程 ---------- */
  async function show(p, c, got, flipd) { // 吃牌時把兩張牌放大，順便秀出算式
    if (!got.length) return; const ot = got.filter(x => x !== c), v = got.reduce((a, x) => a + V(x), 0), five = S.N === 4 && ot.length === 1 && num(c) === 5 && red(c) && red(ot[0]), d = document.createElement('div'); snd(five ? 'five' : v >= 20 ? 'big' : 'eat'); d.className = 'eatbox'; d.innerHTML = `<b>${p ? who(p) : '你'}${flipd ? '翻牌' : ''}吃到</b><div>${[c, ...ot].map(x => face(x, false)).join('')}</div><strong>${ot.length > 1 ? `四張 ${rk(c)} 全收` : eq(c, ot[0])}</strong><em>${five ? `雙紅五！每人給 20 分` : v ? `+${v} 分` : '0 分'}</em>`;
    $('.fx2').innerHTML = ''; $('.fx2').append(d); if (!calm()) d.animate([{ transform: 'translate(-50%,-44%) scale(.7)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], { duration: 170, easing: 'ease-out' }); await wait(five ? 1900 : cfg.guide ? 1250 : 850); if (d.isConnected && !calm()) await d.animate([{ opacity: 1 }, { opacity: 0, transform: `translate(-50%,${p ? '-110%' : '20%'}) scale(.5)` }], { duration: 200, fill: 'forwards' }).finished.catch(() => { }); d.remove();
  }
  async function doPlay(c, t) { // 出牌 → 翻牌堆；翻到能選的就停下來問
    const g = gen, p = S.turn; if (p === 0) hist.push(JSON.stringify(S)); sel = -1; guard = null; say = null; busy = true; const r = G.play(S, c, t); snd('card'); draw(); if (p) $('.say').innerHTML = `<p class="hd">${who(p)}出了${cname(c)}</p>`; if (r.length) await show(p, c, r, false); else await wait(p ? 750 : 350); if (g !== gen) return; G.flip(S); snd('card'); store(); seats(); pool(); await wait(650); if (g !== gen) return; return turnUp();
  }
  async function turnUp() { const g = gen, p = S.turn, o = G.opts(S, S.up); if (p === 0 && o.length > 1 && !G.trio(S, o)) { busy = false; store(); return draw(); } await settle(G.bestT(S, S.up, o)); if (g === gen) run(); }
  async function settle(t) { const g = gen, p = S.turn, c = S.up; busy = true; const r = G.settle(S, t); store(); seats(); pool(); acts(); if (!p) $('.say').innerHTML = '<p class="hd">你翻完牌了，換下一位</p>'; if (r.length) await show(p, c, r, true); else await wait(250); return g === gen; }
  async function run() {
    const g = gen; if (G.done(S)) return finish(); if (S.up >= 0) { busy = true; draw(); return turnUp(); } if (S.turn === 0) { busy = false; draw(); say = null; return; }
    busy = true; sel = -1; draw(); await wait(550); if (g !== gen) return; const m = G.pick(S, cfg.level); return doPlay(m.c, m.t);
  }
  function choose(c, t, sure) {
    if (!myTurn()) return; const o = G.opts(S, c); if (o.length > 1 && !G.trio(S, o) && !o.includes(t)) { sel = c; say = `<p class="hd">${cname(c)}可以吃好幾張</p><p>點桌上發亮的牌，選一張來吃。</p>`; draw(); say = null; return; } t = o.includes(t) ? t : o.length ? o[0] : -1;
    if (cfg.guide && !sure && G.moves(S).length > 1) { const A = G.analyze(S, 160), me = A.find(x => x.c === c && x.t === t) || A.find(x => x.c === c), b = A[0]; if (b.u - me.u > 9) { guard = { c, t }; sel = c; say = `<p class="hd">等等，有更好的打法</p><p>改出${cname(b.c)}：${reason(b)}模擬起來平均會多拿 ${Math.round(b.u - me.u)} 分。</p><div class="row"><button data-a="back">換一張</button><button class="q" data-a="keep">照樣出</button></div>`; draw(); say = null; return; } } doPlay(c, t);
  }
  function hint() { const b = G.analyze(S, 260)[0]; sel = b.c; say = `<p class="hd">可以出：${cname(b.c)}${b.t >= 0 ? `，吃${cname(b.t)}` : ''}</p><p>${reason(b)}</p>`; draw(); say = null; }
  function undo() { if (!hist.length) return; gen++; S = JSON.parse(hist.pop()); busy = false; guard = null; sel = -1; result = null; $('.fx2').innerHTML = ''; say = '<p class="hd">退回到你出牌之前</p><p>換個打法試試看。</p>'; store(); draw(); say = null; }
  function newRound() { gen++; const g = gen; S = G.deal(cfg.N, head, cfg.ba && cfg.N === 3); hist = []; result = null; over = null; sel = -1; guard = null; busy = true; $('.fx2').innerHTML = ''; say = `<p class="hd">第 ${round} 局，${head ? who(head) : '你'}先出</p><p>每人 ${G.DEAL[S.N]} 張，標準分是 ${G.base(S)} 分，超過就贏。</p>`; store(); draw(); say = null; wait(1300).then(() => { if (g === gen) run(); }); }
  async function finish() { const g = gen; busy = true; say = null; const z = G.score(S), b = G.base(S); z.forEach((x, p) => { tot[p] += x - b; }); result = { z, b, end: round >= +cfg.len }; store(); draw(); await wait(450); if (g === gen) res(); }
  function res() {
    const { z, b, end } = result, d = $('[data-d=res]'), f = S.five.reduce((a, x) => a + x, 0), t = Math.max(...tot), q = x => `<td class="${x > 0 ? 'ps' : x < 0 ? 'ng' : ''}">${sg(x) || 0}</td>`;
    d.innerHTML = `<h3>${end ? tot[0] === t ? '你贏了！' : `${who(tot.indexOf(t))}獲勝` : `第 ${round} 局結算`}</h3><table><tr><th></th><th>吃到</th>${f ? '<th>雙紅五</th>' : ''}<th>標準</th><th>輸贏</th>${cfg.len !== '1' ? '<th>累計</th>' : ''}</tr>${z.map((x, p) => `<tr class="${p ? '' : 'me'}"><th>${who(p)}</th><td>${G.raw(S, p)}</td>${f ? q(x - G.raw(S, p)) : ''}<td>${b}</td>${q(x - b)}${cfg.len !== '1' ? q(tot[p]) : ''}</tr>`).join('')}</table>${cfg.guide ? `<p>${comment(z[0], b)}</p>` : ''}<button class="big">${end ? '再玩一場' : '下一局'}</button>${end ? '<button class="plain" data-x>回首頁</button>' : ''}`;
    d.querySelector('.big').onclick = () => { d.close(); if (end) { over = '<p class="hd">這一場結束了</p>'; result = null; store(); draw(); ask4new(); } else { round++; head = (head + 1) % cfg.N; newRound(); } }; const x = d.querySelector('[data-x]'); if (x) x.onclick = () => { over = '<p class="hd">這一場結束了</p>'; result = null; store(); location.hash = ''; }; d.showModal();
  }
  function comment(x, b) { const g = S.got[0]; if (S.five[0]) return '吃到雙紅五，這局最漂亮的一手！'; if (x > b) return g.includes(HA) && g.includes(DA) ? '兩張紅 A 都拿到，光這樣就有 40 分。' : '超過標準分，贏了這一局！'; if (x === b) return '剛好標準分，不輸不贏。'; if (!g.includes(HA) && !g.includes(DA)) return '兩張紅 A 都被別人拿走了。手上有 9 的時候，可以多留一下等紅 A。'; return '差一點。9 到 K 的紅牌每張都有 10 分，記得優先吃。'; }

  /* ---------- 選單 ---------- */
  const opts = (n, t, l) => `<fieldset data-f="${n}"><legend>${t}</legend><div class="opts">${l.map(([v, x]) => `<label><input type="radio" name="${n}" value="${v}" ${String(cfg[n]) === String(v) ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div></fieldset>`, lvl = LV.slice(1).map((x, i) => [i + 1, x]);
  function ask4new() {
    const d = $('[data-d=new]'); d.innerHTML = `<h3>新的一場</h3><form>${opts('N', '幾個人玩（含你）', [[2, '二人'], [3, '三人'], [4, '四人']])}<p class="hint nn"></p>${opts('ba', '黑桃 A 和梅花 A', [['false', '不算分'], ['true', '各 30 分']])}${opts('level', '電腦的難度', lvl)}<p class="hint lv"></p>${opts('guide', '模式', [['true', '指導'], ['false', '正常']])}${opts('len', '打多久', [['1', '一局'], ['4', '四局'], ['8', '八局']])}<button class="big">發牌</button><button type="button" class="plain" data-x>取消</button></form>`;
    const F = d.querySelector('form'), up = () => { const n = F.N.value; d.querySelector('[data-f=ba]').hidden = n !== '3'; d.querySelector('.nn').textContent = { 2: '每人 12 張，標準 105 分，只算紅牌。', 3: `每人 8 張，標準 ${F.ba.value === 'true' ? 90 : 70} 分。`, 4: '每人 6 張，標準 70 分。黑桃 A 有 30 分、梅花 A 有 40 分，還有雙紅五。' }[n]; d.querySelector('.lv').textContent = LVT[+F.level.value]; }; F.onchange = up; up(); d.querySelector('[data-x]').onclick = () => { d.close(); if (!started || over) location.hash = ''; };
    F.onsubmit = e => { e.preventDefault(); Object.assign(cfg, { N: +F.N.value, ba: F.ba.value === 'true', level: +F.level.value, guide: F.guide.value === 'true', len: F.len.value }); root.querySelectorAll('dialog[open]').forEach(x => x.close()); tot = new Array(cfg.N).fill(0); round = 1; head = Math.floor(Math.random() * cfg.N); started = true; newRound(); }; if (!d.open) d.showModal();
  }
  function menu() { const d = $('[data-d=menu]'); d.innerHTML = `<h3>選單</h3><form>${opts('level', '電腦難度', lvl)}${opts('sound', '聲音', [['true', '開'], ['false', '關']])}</form><button class="big" data-m="close">回到牌桌</button><button class="plain" data-m="rule">規則說明</button><button class="plain" data-m="new">開新的一場</button>`; d.querySelector('form').onchange = e => { const { name: n, value: v } = e.target; cfg[n] = n === 'level' ? +v : v === 'true'; store(); }; d.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; d.close(); if (b.dataset.m === 'rule') rules(); if (b.dataset.m === 'new') ask4new(); }; d.showModal(); }
  function rules() {
    const d = $('[data-d=rule]'), p = (a, b) => `<span class="prx">${face(a, false)}${face(b, false)}</span>`; d.innerHTML = `<h3>規則</h3><p>用手上的牌跟桌上的牌配對，把牌吃下來。紅色的牌才有分數，所以叫撿紅點。</p><h4>怎麼配對</h4><div class="prs"><div>${p(DA, 7)}<p><b>湊成 10</b>：A 配 9、2 配 8、3 配 7、4 配 6、5 配 5。</p></div><div>${p(22, 48)}<p><b>10、J、Q、K 配自己</b>：10 配 10、J 配 J，依此類推。</p></div></div><h4>輪到你時</h4><p>先從手上出一張。配得起來就把兩張都收走，配不起來就留在桌上。接著翻開牌堆最上面的一張，一樣能配就收走，不能就留下。然後換下一個人，逆時針輪流。</p><p>桌上有好幾張能配時，自己挑一張。如果一開始桌上就有三張一樣的 5、10、J、Q 或 K，出第四張可以全部收走。</p><h4>算分</h4><table><tr><th>牌</th><th>分數</th></tr><tr><td>紅 A</td><td>20</td></tr><tr><td>紅 2 到紅 8</td><td>照數字</td></tr><tr><td>紅 9 到紅 K</td><td>10</td></tr><tr><td>黑桃 A</td><td>四人 30</td></tr><tr><td>梅花 A</td><td>四人 40</td></tr><tr><td>其他黑牌</td><td>0</td></tr></table><p>三人局可以選擇黑桃 A 和梅花 A 各算 30 分。</p><h4>輸贏</h4><p>二人局標準 105 分，三人局 70 分（黑 A 算分時 90 分），四人局 70 分。超過標準多少就贏多少，不夠多少就輸多少。</p><h4>雙紅五（四人局）</h4><p>用紅 5 吃到紅 5，其他三人每人要給你 20 分。</p><button class="big">知道了</button>`;
    d.querySelector('.big').onclick = () => d.close(); d.showModal(); d.scrollTop = 0;
  }
  function click(e) {
    const t = e.target.closest('.tcd'); if (t) { const v = +t.dataset.t; if (choosing()) { if (G.opts(S, S.up).includes(v)) { const g = gen; settle(v).then(ok => ok && g === gen && run()); } return; } if (!myTurn()) return; if (guard) { guard = null; } if (sel >= 0 && G.fits(sel, v)) return choose(sel, v); const L = S.h[0].filter(c => G.fits(c, v)); if (L.length === 1) sel = L[0]; else sel = -1; say = `<p class="hd">${cname(v)}${V(v) ? `（${V(v)} 分）` : ''}</p><p>${num(v) > 9 ? `要用另一張 ${rk(v)} 來吃` : `要用 ${num(v) === 9 ? 'A' : 10 - num(v)} 來吃`}，${L.length ? L.length > 1 ? '你手上有，點一張來出。' : `你手上有${cname(L[0])}，再點一次這張牌就能吃。` : '你手上沒有。'}</p>`; draw(); say = null; return; }
    const c = e.target.closest('.hc'); if (c) { if (!myTurn()) return; const v = +c.dataset.c; if (guard) { guard = null; sel = v; return draw(); } if (sel === v) return choose(v, -1); sel = v; const o = G.opts(S, v); say = cfg.guide ? `<p class="hd">${cname(v)}${V(v) ? `（${V(v)} 分）` : ''}</p><p>${o.length ? `可以吃${o.map(cname).join('、')}。${o.length > 1 && !G.trio(S, o) ? '點桌上的牌來選。' : '再點一次就出牌。'}` : '桌上沒有能配的牌，出這張會留在桌上。'}</p>` : null; draw(); say = null; return; }
    const md = e.target.closest('[data-mode]'); if (md) { cfg.guide = !!+md.dataset.mode; guard = null; if (!cfg.guide) hist = []; store(); if (S) { seats(); pool(); hand(); acts(); if (!busy) words(); } return; }
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a; if (a === 'home') location.hash = ''; else if (a === 'menu') menu(); else if (a === 'rule') rules(); else if (a === 'new') ask4new(); else if (a === 'play') choose(sel, -1); else if (a === 'hint') hint(); else if (a === 'undo') undo(); else if (a === 'back') { guard = null; sel = -1; draw(); } else if (a === 'keep') { const k = guard; guard = null; choose(k.c, k.t, true); }
  }
  function open(el) {
    root = el; shown = true; if (!root.firstChild) shell(); const s = load(); if (s) Object.assign(cfg, s.cfg); gen++; hist = []; sel = -1; guard = null; say = null;
    if (s && s.live && s.S) { ({ S, tot, round, head, result } = s); started = true; over = null; busy = true; draw(); if (result) res(); else run(); } else { started = false; over = null; result = null; S = G.deal(2, 0); S.h = [[], []]; S.tb = []; tot = [0, 0]; busy = true; say = '<p class="hd">選好人數就發牌</p>'; draw(); say = null; ask4new(); }
  }
  function close() { if (!shown) return; shown = false; gen++; root.querySelectorAll('dialog[open]').forEach(d => d.close()); $('.fx2').innerHTML = ''; }
  return { open, close, saved, home, again: () => ask4new() };
})();
