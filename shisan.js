/* 十三支的牌桌：排三墩、亮牌比牌、指導模式和機率小教室。牌面沿用撿紅點的像素塔羅牌，角色是天空小夥伴 */
const ShisanGame = (() => {
  'use strict';
  const G = ShisanCore(), KEY = 'qipai-shisan', { suit, rank, RN, TYPE, POS, SIZE } = G, card = c => HongdianGame.face(c), { ic } = GongzhuGame;
  const LV = ['', TX('新手'), TX('初級'), TX('中級'), TX('高級'), TX('最強')], LVT = ['', TX('大牌都往後墩放，常常排得不好'), TX('大致會排，偶爾放錯墩'), TX('會考慮每一墩贏的機會'), TX('幾乎都排出最好的組合'), TX('算過每一種排法的平均得分，連打槍都算進去')];
  const WHO = [TX('你'), TX('下家'), TX('對家'), TX('上家')], ORD = [3, 2, 1];
  let root, cfg = { level: 2, guide: true, sound: true, len: '4', special: false }, S = null, tot = [0, 0, 0, 0], round = 1, started = false, shown = false, gen = 0, busy = false, say = null, guard = null, over = null, sortBy = 'rank', hist = [], sel = [], tips = null, labN = new Array(9).fill(0), labT = 0, audio;
  const $ = s => root.querySelector(s), calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches, wait = ms => new Promise(r => setTimeout(r, calm() ? Math.min(ms, 400) : ms));
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, store = () => { try { localStorage.setItem(KEY, JSON.stringify({ cfg, S, tot, round, live: started && !over })); } catch { } };
  const saved = () => { const s = load(); return !!(s && s.live && s.S); };
  const sg = n => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n), pct = x => x >= .01 ? (x * 100).toFixed(x >= .1 ? 1 : 2) + '%' : (x * 100).toFixed(4).replace(/0+$/, '') + '%';
  const cn = c => G.cname(c), list = cs => cs.map(c => RN[rank(c)] + G.SS[suit(c)]).join(' ');
  const MO = SKY.moods(() => cfg.level, () => { if (shown && S) opps(); }), cast = () => cfg.cast || (cfg.cast = SKY.cast([1, 2, 3]));
  function snd(t) { if (!cfg.sound) return; try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); const n = (f, at, d, v = .05, ty = 'square') => { const o = audio.createOscillator(), g = audio.createGain(), u = audio.currentTime + at; o.type = ty; o.frequency.value = f; g.gain.setValueAtTime(v, u); g.gain.exponentialRampToValueAtTime(.001, u + d); o.connect(g); g.connect(audio.destination); o.start(u); o.stop(u + d); }; if (t === 'card') n(210, 0, .05, .07, 'triangle'); else if (t === 'flip') { n(330, 0, .06, .04, 'triangle'); n(440, .05, .06, .04, 'triangle'); } else if (t === 'win') { n(523, 0, .08, .04); n(784, .07, .12, .04); } else if (t === 'lose') { n(330, 0, .12, .04); n(247, .1, .16, .04); } else if (t === 'gun') { n(110, 0, .25, .09, 'sawtooth'); n(880, .02, .1, .05); } else if (t === 'done') [523, 659, 784, 1047].forEach((f, i) => n(f, i * .08, .14)); } catch { } }

  function shell() {
    root.innerHTML = TX`<div class="bar"><button class="ic" data-a="home">返回</button><h2>十三支</h2><div class="seg"><button data-mode="1">指導</button><button data-mode="0">正常</button></div><button class="ic" data-a="menu">選單</button></div>
    <div class="gz ssz"><div class="sop"></div><div class="smine"></div><div class="shand"></div><div class="say" aria-live="polite"></div><div class="acts"></div></div>
    <dialog data-d="new"></dialog><dialog data-d="menu"></dialog><dialog data-d="rule"></dialog><dialog data-d="res"></dialog><dialog data-d="lab"></dialog>`;
    root.onclick = click; $('[data-d=res]').addEventListener('cancel', e => e.preventDefault()); $('[data-d=new]').addEventListener('cancel', () => { if (!started) location.hash = ''; }); addEventListener('resize', () => { if (shown) size(); });
  }
  const size = () => { const W = $('.gz').clientWidth; root.style.setProperty('--rw', Math.min(64, (W - 112) / 5 - 4) + 'px'); root.style.setProperty('--hw', Math.min(60, W / 7 - 5) + 'px'); };
  const arr = () => S && S.ph === 'arr', idle = () => arr() && !busy && !guard && !over;
  const left = () => S.hand.slice().sort(sortBy === 'rank' ? G.byRank : G.bySuit);

  /* ---------- 畫面 ---------- */
  function draw() { if (!shown) return; size(); opps(); mine(); hand(); acts(); words(); }
  function opps() {
    const show = S && S.ph !== 'arr', st = S ? S.st : -1;
    $('.sop').innerHTML = ORD.map(p => { const R = S && S.res, x = show && R ? R.pair.find(q => q.i === 0 && q.j === p) : null;
      const rows = !S ? '' : [0, 1, 2].map(i => { const on = show && st >= i, a = S.A[p][i], mk = on && x ? (x.r[i] > 0 ? TX('<b class="mwi">你贏</b>') : x.r[i] < 0 ? TX('<b class="mlo">你輸</b>') : TX('<b class="mti">平手</b>')) : ''; return `<div class="mr">${on ? `<span class="mn">${G.name(G.ev(a, i), a)}</span>${a.map(mc).join('')}` : `<span class="mn">${POS[i]}</span>${'<i class="mc mbk"></i>'.repeat(SIZE[i])}`}${mk}</div>`; }).join('');
      const gun = show && x && st >= 3 && x.gun ? `<em class="gun">${x.x > 0 ? TX('你打槍！') : TX('被打槍！')}</em>` : '', dl = show && R && st >= 3 ? `<small class="sdl ${R.tot[p] > 0 ? 'up' : R.tot[p] < 0 ? 'dn' : ''}">${sg(R.tot[p])}</small>` : '';
      return `<div class="ssp">${gun}<div class="ssh">${SKY.head(cast()[p], MO.get(p), cfg.level)}<b>${WHO[p]}</b><span class="stt">${tot[p]}</span>${dl}</div><div class="mrs">${S && S.ph === 'arr' ? TX('<p class="thk">排牌中…</p>') : rows}</div></div>`; }).join('');
  }
  const mc = c => `<i class="mc ${suit(c) === 1 || suit(c) === 2 ? 'r' : ''}">${RN[rank(c)]}<b>${G.SS[suit(c)]}</b></i>`;
  function rowInfo(i) { const a = S.R[i]; if (a.length < SIZE[i]) return `${a.length}/${SIZE[i]}`; const v = G.ev(a, i); return G.name(v, a); }
  function mine() {
    if (!S) { $('.smine').innerHTML = ''; return; }
    const show = S.ph !== 'arr', R = S.res, bad = S.R.every((a, i) => a.length === SIZE[i]) && G.foul(S.R);
    $('.smine').innerHTML = [0, 1, 2].map(i => { const a = S.R[i], full = a.length === SIZE[i], can = idle() && sel.length && !full;
      const mk = show && R && S.st >= i ? (() => { const w = R.pair.filter(q => q.i === 0).map(q => q.r[i]); const n = w.filter(x => x > 0).length, l = w.filter(x => x < 0).length; return TX`<small class="rk">贏 ${n}・輸 ${l}</small>`; })() : '';
      return `<div class="srow${can ? ' can' : ''}${bad && full ? ' bad' : ''}" data-row="${i}"><div class="ssl"><b>${POS[i]}</b><span>${rowInfo(i)}</span>${mk}</div><div class="ssc">${a.map(c => `<button class="sx" data-c="${c}" ${idle() ? '' : 'tabindex="-1"'}>${card(c)}</button>`).join('')}${'<i class="slot"></i>'.repeat(SIZE[i] - a.length)}</div></div>`; }).join('') + (bad ? TX('<p class="foul">倒水了：後墩要最大，中墩第二，前墩最小</p>') : '');
  }
  function hand() { if (!S || !arr()) { $('.shand').innerHTML = ''; $('.shand').hidden = true; return; } $('.shand').hidden = false; const L = left(); $('.shand').innerHTML = L.length ? L.map(c => `<button class="sx${sel.includes(c) ? ' up' : ''}" data-h="${c}">${card(c)}</button>`).join('') + `<button class="srt" data-a="sort">${sortBy === 'rank' ? TX('按花色排') : TX('按點數排')}</button>` : TX('<p class="thk">牌都放好了，可以亮牌。</p>'); }
  function acts() {
    const g = cfg.guide; $('.seg').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(!!+b.dataset.mode === g))); const a = $('.acts'); a.hidden = !!guard;
    if (over) { a.innerHTML = TX('<button data-a="new">再玩一場</button><button data-a="lab">機率小教室</button>'); return; }
    const done = S && S.hand.length === 0;
    a.innerHTML = TX`<button class="pl" data-a="go" ${idle() && done ? '' : 'disabled'}>亮牌</button>${g ? TX`<button data-a="hint" ${idle() ? '' : 'disabled'}>提示</button><button data-a="undo" ${idle() && hist.length ? '' : 'disabled'}>退回</button>` : TX`<button data-a="clear" ${idle() && S && S.hand.length < 13 ? '' : 'disabled'}>重排</button>`}<button data-a="lab">機率</button><button data-a="rule">規則</button>`;
  }
  function words() {
    const e = $('.say'); e.classList.remove('warn'); if (guard) { e.innerHTML = guard.html; e.classList.add('warn'); return; } if (say) { e.innerHTML = say; return; }
    if (over) { e.innerHTML = over; return; } if (!S) { e.innerHTML = ''; return; }
    if (S.ph !== 'arr') { e.innerHTML = TX('<p class="hd">比牌中…</p>'); return; }
    const n = S.hand.length; let h = TX`<p class="hd">第 ${round} 副：把 13 張排成三墩</p>`;
    if (n === 13) h += TX`<p>點一張或幾張牌，再點要放的那一墩。${cfg.guide ? TX('後墩放最大的五張、中墩第二、前墩三張最小，不然會倒水。') : ''}</p>`;
    else if (n) h += TX`<p>還有 ${n} 張沒放。${sel.length ? TX`已選 ${sel.length} 張，點一墩放進去。` : TX('點已放好的牌可以拿回來。')}</p>`;
    else h += `<p>${G.foul(S.R) ? TX('現在倒水了，亮牌前再調整一下。') : TX('排好了！按「亮牌」和大家比。')}</p>`;
    if (cfg.guide && S.note) h += `<p class="pn">${S.note}</p>`; e.innerHTML = h;
  }

  /* ---------- 排牌 ---------- */
  const snap = () => { hist.push(JSON.stringify([S.R, S.hand])); if (hist.length > 60) hist.shift(); };
  function put(i) { if (!idle() || !sel.length) return; const room = SIZE[i] - S.R[i].length; if (room <= 0) return; snap(); const m = sel.slice(0, room); S.R[i].push(...m); S.R[i].sort(G.byRank); S.hand = S.hand.filter(c => !m.includes(c)); sel = []; auto(); after(i); }
  function back(c) { if (!idle()) return; snap(); for (const r of S.R) { const k = r.indexOf(c); if (k >= 0) r.splice(k, 1); } S.hand.push(c); S.note = ''; snd('card'); store(); draw(); }
  function auto() { const open = [0, 1, 2].filter(i => S.R[i].length < SIZE[i]); if (open.length === 1 && S.hand.length === SIZE[open[0]] - S.R[open[0]].length) { S.R[open[0]].push(...S.hand); S.R[open[0]].sort(G.byRank); S.hand = []; } }
  function after(i) { snd('card'); S.note = ''; const a = S.R[i]; if (cfg.guide) { const full = [0, 1, 2].filter(k => S.R[k].length === SIZE[k]); const k = full.includes(i) ? i : full[full.length - 1]; if (k !== undefined) { const b = S.R[k], v = G.ev(b, k), c = G.catOf(v); S.note = k ? TX`${POS[k]}是${G.name(v, b)}：隨便拿 5 張，平均約 ${every(G.COUNT[c])} 手才會出現 1 次${TYPE[c]}${c >= 4 ? TX('，很難得！') : TX('。')}想知道怎麼算，按「機率」。` : TX`前墩是${G.name(v, b)}${c ? TX('，前墩只有 3 張，有對子就很不錯。') : TX('。前墩最大的是 A 時，常常能贏一兩家。')}`; } } store(); draw(); }
  function apply(a) { snap(); S.R = a.map(x => x.slice().sort(G.byRank)); S.hand = []; sel = []; S.note = ''; snd('card'); store(); draw(); }

  /* ---------- 指導 ---------- */
  function why(t) { const [f, m, b] = t.a, nm = i => G.name(t.v[i], t.a[i]), r = [];
    r.push(TX`後墩${nm(2)}、中墩${nm(1)}、前墩${nm(0)}（${list(f)}）`);
    if (G.catOf(t.v[0]) >= 1) r.push(TX('前墩有對子，這一墩很有機會贏')); else if (rank(f[0]) >= 11) r.push(TX`前墩用 ${RN[rank(f[0])]} 帶頭，三張的前墩通常這樣就能贏一兩家`);
    if (G.catOf(t.v[1]) >= 4) r.push(TX`中墩的${nm(1)}也很強`);
    r.push(t.s >= 0 ? TX`預估平均每副 ${sg(Math.round(t.s * 10) / 10)} 分` : TX`這手牌不太好，預估平均 ${sg(Math.round(t.s * 10) / 10)} 分，這已經是輸最少的排法`); return r.join(TX('；')) + TX('。'); }
  function hint() { if (!idle()) return; const T = G.top(S.h[0], 3); tips = T; guard = { html: TX`<p class="hd">建議這樣排</p><p>${why(T[0])}</p>${T[1] ? TX`<p class="pn">另一種：${why(T[1])}</p>` : ''}<div class="row"><button data-a="use" data-i="0">照建議排好</button>${T[1] ? TX('<button data-a="use" data-i="1">用另一種</button>') : ''}<button class="q" data-a="gback">我自己排</button></div>` }; draw(); }
  function go(sure) { if (!idle() || S.hand.length) return; const bad = G.foul(S.R);
    if (!sure && (bad || cfg.guide)) { const T = G.top(S.h[0], 1)[0], my = G.value(S.R), d = T.s - my;
      if (bad) { guard = { html: TX`<p class="hd">倒水了！</p><p>${G.ev(S.R[0], 0) > G.ev(S.R[1], 1) ? TX('前墩比中墩大') : TX('中墩比後墩大')}。倒水的話三墩都算輸給每一家。</p><div class="row"><button data-a="gback">回去調整</button><button class="q" data-a="gok">照樣亮牌</button></div>` }; draw(); return; }
      if (cfg.guide && d > 1.2) { tips = [T]; guard = { html: TX`<p class="hd">還有更好的排法</p><p>${why(T)}</p><p class="pn">你現在的排法預估 ${sg(Math.round(my * 10) / 10)} 分，少了大約 ${d.toFixed(1)} 分。</p><div class="row"><button data-a="use" data-i="0">照建議排</button><button data-a="gback">再想想</button><button class="q" data-a="gok">照樣亮牌</button></div>` }; draw(); return; } }
    guard = null; reveal(); }

  /* ---------- 比牌 ---------- */
  async function reveal() {
    const g = gen; S.A[0] = S.R.map(x => x.slice()); S.ph = 'show'; S.st = -1; busy = true; hist = []; S.res = G.score(S.A, { special: cfg.special }); store(); draw();
    for (let i = 0; i < 3; i++) { await wait(i ? 1200 : 500); if (g !== gen) return; S.st = i; snd('flip'); react(i); draw(); }
    await wait(900); if (g !== gen) return; S.st = 3; const R = S.res; R.pair.filter(q => q.gun).forEach(q => { const w = q.x > 0 ? q.i : q.j, l = q.x > 0 ? q.j : q.i; if (w) MO.set(w, 'excited', TX('砰！打槍！')); if (l) MO.set(l, 'angry', TX('被打槍了…')); }); if (R.pair.some(q => q.gun && (q.i === 0))) snd('gun');
    for (let p = 0; p < 4; p++) tot[p] += R.tot[p]; S.ph = 'done'; store(); draw(); await wait(1300); if (g !== gen) return; busy = false; res();
  }
  function react(i) { const R = S.res; for (let p = 1; p < 4; p++) { const w = R.pair.filter(q => q.i === p || q.j === p).map(q => (q.i === p ? 1 : -1) * q.r[i]), n = w.reduce((a, x) => a + x, 0); if (n >= 2) MO.set(p, 'laugh', i === 2 ? TX('後墩贏了！') : ''); else if (n <= -2) MO.set(p, 'sad', ''); } const me = R.pair.filter(q => q.i === 0).reduce((a, q) => a + q.r[i], 0); snd(me > 0 ? 'win' : me < 0 ? 'lose' : 'flip'); }
  function res() {
    const R = S.res, d = $('[data-d=res]'), end = round >= +cfg.len, best = cfg.guide ? G.top(S.h[0], 1)[0] : null; let alt = null;
    if (best && !G.foul(S.A[0]) && best.v.join() !== S.A[0].map((x, i) => G.ev(x, i)).join()) { const B = S.A.slice(); B[0] = best.a; alt = G.score(B, { special: cfg.special }).tot[0]; }
    else if (best && G.foul(S.A[0])) { const B = S.A.slice(); B[0] = best.a; alt = G.score(B, { special: cfg.special }).tot[0]; }
    const rank4 = [0, 1, 2, 3].sort((a, b) => tot[b] - tot[a]);
    d.innerHTML = TX`<h3>${end ? rank4[0] === 0 ? TX('你是這一場的冠軍！') : TX`這一場由${WHO[rank4[0]]}拿第一` : R.tot[0] > 0 ? TX`這一副 ${sg(R.tot[0])} 分！` : R.tot[0] < 0 ? TX`這一副 ${sg(R.tot[0])} 分` : TX('這一副打平')}</h3>
      <table><tr><th></th><th>前</th><th>中</th><th>後</th><th>這副</th><th>累計</th></tr>${[0, 1, 2, 3].map(p => `<tr class="${p ? '' : 'me'}"><th>${WHO[p]}</th>${[0, 1, 2].map(i => `<td class="ty">${G.foul(S.A[p]) ? TX('倒水') : G.name(G.ev(S.A[p][i], i), S.A[p][i])}</td>`).join('')}<td class="ps">${sg(R.tot[p])}</td><td>${tot[p] < 0 ? '−' + -tot[p] : tot[p]}</td></tr>`).join('')}</table>
      <p class="hint">每一墩跟每一家比一次，贏 +1、輸 −1；三墩全贏是「打槍」，分數加倍。${R.pair.some(q => q.gun) ? TX`這副有打槍：${R.pair.filter(q => q.gun).map(q => TX`${WHO[q.x > 0 ? q.i : q.j]}打${WHO[q.x > 0 ? q.j : q.i]}`).join(TX('、'))}。` : ''}${R.SP.some(Boolean) ? TX`特殊牌型：${R.SP.map((x, p) => x ? `${WHO[p]}${x.name}` : '').filter(Boolean).join(TX('、'))}。` : ''}</p>
      ${alt !== null ? `<p>${alt > R.tot[0] ? TX`照建議排（${why(best).split(TX('；'))[0]}），這副會拿 <b>${sg(alt)}</b> 分。` : TX`建議的排法這副拿 ${sg(alt)} 分，你的排法 ${sg(R.tot[0])}，這次運氣站在你這邊。`}</p>` : cfg.guide ? TX('<p>你的排法就是最好的排法！</p>') : ''}
      <button class="big">${end ? TX('再玩一場') : TX('下一副')}</button>${end ? TX('<button class="plain" data-x>回首頁</button>') : cfg.guide ? TX('<button class="big alt" data-re>同一副重排一次</button>') : ''}`;
    d.querySelector('.big').onclick = () => { d.close(); if (end) { over = TX('<p class="hd">這一場結束了</p>'); store(); draw(); ask4new(); } else { round++; deal(); } };
    const x = d.querySelector('[data-x]'); if (x) x.onclick = () => { over = TX('<p class="hd">這一場結束了</p>'); store(); location.hash = ''; };
    const q = d.querySelector('[data-re]'); if (q) q.onclick = () => { d.close(); for (let p = 0; p < 4; p++) tot[p] -= R.tot[p]; S.ph = 'arr'; S.res = null; S.st = -1; S.R = [[], [], []]; S.hand = S.h[0].slice(); hist = []; sel = []; store(); draw(); };
    d.showModal(); d.scrollTop = 0;
  }

  function deal() { gen++; const H = G.deal(); S = { h: H, A: H.map((h, p) => p ? G.arrange(h, cfg.level).a : null), R: [[], [], []], hand: H[0].slice(), ph: 'arr', st: -1, res: null, note: '' }; hist = []; sel = []; guard = null; say = null; busy = false; MO.clear();
    for (let p = 1; p < 4; p++) { const v = S.A[p].map((x, i) => G.ev(x, i)); if (G.catOf(v[2]) >= 6) MO.set(p, 'excited', TX('這手牌不錯！')); else if (G.catOf(v[2]) <= 2 && G.catOf(v[1]) <= 1) MO.set(p, 'sleepy', TX('牌好爛…')); }
    const sp = cfg.special && G.special(H[0]); if (sp) S.note = TX`你拿到特殊牌型「${sp.name}」！不管怎麼排，都直接跟每一家算 ${sp.pt} 分。`;
    store(); draw(); }

  /* ---------- 機率小教室：用國中的乘法原理算，顯示「平均幾手出現一次」 ---------- */
  const EX = ['A♦ K♣ Q♥ 10♦ 3♣', '6♠ 6♣ A♣ K♣ 3♣', '5♠ 5♥ 6♠ 6♥ 9♣', '6♠ 6♥ 6♣ K♣ 3♣', '10♥ J♣ Q♥ K♥ A♥', 'A♦ J♦ 10♦ 3♦ 2♦', '6♠ 6♥ 6♣ K♣ K♥', '2♠ 2♥ 2♣ 2♦ 9♣', '10♥ J♥ Q♥ K♥ A♥'];
  const TIP = [TX('五張都不同點數，也湊不成順子、同花'), TX('一個對子＋三張不同的單張'), TX('兩個對子＋一張單張'), TX('三張同點數＋兩張不同的單張'), TX('五張連號、花色不全相同'), TX('五張同花色、不連號'), TX('三條＋一對'), TX('四張同點數＋一張'), TX('同花色又連號')];
  const STEP = [
    [TX('用全部減掉上面八種最快：'), TX('40＋624＋3,744＋5,108＋10,200＋54,912＋123,552＋1,098,240＝1,296,420'), TX('2,598,960 − 1,296,420 ＝ 1,302,540')],
    [TX('對子的點數有 13 種；這個點數有 4 張，選 2 張：4×3÷2＝6 種（兩張不分先後，所以 ÷2）'), TX('另外三張要三個不同點數：從剩下 12 個點數選 3 個，12×11×10÷6＝220（3 個排順序有 3×2×1＝6 種，所以 ÷6）'), TX('三張單張各有 4 種花色：4×4×4＝64'), TX('13 × 6 × 220 × 64 ＝ 1,098,240')],
    [TX('兩個對子的點數：13×12÷2＝78 種（不分哪個先選）'), TX('每個對子都是 4 張選 2 張，各 6 種：6×6＝36'), TX('最後一張不能跟兩個對子同點數：52 − 8 ＝ 44 張'), TX('78 × 36 × 44 ＝ 123,552')],
    [TX('三條的點數 13 種；4 張選 3 張＝挑 1 張不要，4 種'), TX('另外兩張要不同點數：剩下 12 個點數選 2 個，12×11÷2＝66；花色各 4 種，4×4＝16'), TX('13 × 4 × 66 × 16 ＝ 54,912')],
    [TX('連號的點數有 10 種：A2345、23456……10JQKA'), TX('每一張都可以是 4 種花色：4×4×4×4×4＝1,024'), TX('10 × 1,024 ＝ 10,240，其中 40 種是同花順要扣掉：10,240 − 40 ＝ 10,200')],
    [TX('選一種花色 4 種；這個花色 13 張選 5 張：13×12×11×10×9÷120＝1,287（5 張排順序有 120 種，所以 ÷120）'), TX('4 × 1,287 ＝ 5,148，其中 40 種是同花順要扣掉'), TX('5,148 − 40 ＝ 5,108')],
    [TX('三條的點數 13 種；4 張選 3 張，4 種'), TX('對子的點數剩 12 種；4 張選 2 張，6 種'), TX('13 × 4 × 12 × 6 ＝ 3,744')],
    [TX('四張同點數有 13 種，這 4 張全部要拿'), TX('第五張從剩下的 48 張任選'), TX('13 × 48 ＝ 624')],
    [TX('連號的點數有 10 種（A2345 到 10JQKA）'), TX('每一種都要 5 張同花色，花色有 4 種'), TX('10 × 4 ＝ 40，其中 10JQKA 的 4 種就是同花大順')]];
  const gcd = (a, b) => b ? gcd(b, a % b) : a, nf = n => n.toLocaleString(), frac = n => { const g = gcd(n, G.TOTAL); return `${nf(n / g)}/${nf(G.TOTAL / g)}`; };
  const every = n => { const x = G.TOTAL / n; return x < 10 ? (Math.round(x * 10) / 10) : Math.round(x).toLocaleString(); };
  const chips = t => t.split(' ').map(x => { const su = x.slice(-1); return `<i class="mc ${su === '♥' || su === '♦' ? 'r' : ''}">${x.slice(0, -1)}<b>${su}</b></i>`; }).join('');
  function lab() { const d = $('[data-d=lab]');
    const drawLab = () => { d.innerHTML = TX`<h3>機率小教室</h3>
      <div class="pt0"><p><b>先從抽一張牌開始</b>：52 張牌裡隨便抽 1 張，每張機會一樣。</p><ul class="stp"><li>抽到黑桃：黑桃有 13 張，13/52 ＝ <b>1/4</b></li><li>抽到 7：每種花色各一張 7，共 4 張，4/52 ＝ <b>1/13</b></li><li>抽到黑桃 7：只有 1 張，<b>1/52</b></li></ul><p>機率 ＝ 想要的情況有幾種 ÷ 全部有幾種。拿 5 張也是一樣的道理：5 張牌一共有 <b>2,598,960</b> 種拿法，下面每種牌型的組數除以這個數，就是機率。越難拿到的牌型，排名就越大。</p><details><summary>2,598,960 是怎麼來的（進階）</summary><ol class="stp"><li>一張一張拿：52×51×50×49×48 種</li><li>同樣 5 張換順序還是同一手，5 張排順序有 5×4×3×2×1＝120 種，所以 ÷120</li><li>52×51×50×49×48 ÷ 120 ＝ 2,598,960</li></ol></details></div>
      ${[8, 7, 6, 5, 4, 3, 2, 1, 0].map(i => TX`<div class="ptc"><div class="pth"><b>${TYPE[i]}</b><span class="pce">${chips(EX[i])}</span></div><p class="ptd">${TIP[i]}</p><p class="ptn"><span>${nf(G.COUNT[i])} 種</span><span>平均約 <b>${every(G.COUNT[i])}</b> 手出現 1 次</span></p>${labT ? TX`<p class="ptx">實驗：出現 <b>${nf(labN[i])}</b> 次${labN[i] ? TX`（每 ${(labT / labN[i] < 10 ? Math.round(labT / labN[i] * 10) / 10 : Math.round(labT / labN[i])).toLocaleString()} 手 1 次）` : ''}</p>` : ''}<details><summary>怎麼算（進階，高中會學到）</summary><ol class="stp">${STEP[i].map(x => `<li>${x}</li>`).join('')}</ol><p class="pq">機率 ＝ ${nf(G.COUNT[i])} ÷ 2,598,960 ＝ <b>${frac(G.COUNT[i])}</b></p></details></div>`).join('')}
      <div class="row"><button data-l="1000">洗 1,000 手</button><button data-l="10000">洗 10,000 手</button>${labT ? TX('<button class="q" data-l="0">清除</button>') : ''}</div>
      <p class="hint">實驗洗得越多次，「每幾手出現 1 次」就越接近上面算出來的數字。同花順要 6 萬多手才會出現一次，洗少少幾千手常常一次都看不到。</p>
      <details class="ptc"><summary>13 張可以排成幾種三墩？</summary><ol class="stp"><li>後墩：13 張選 5 張，13×12×11×10×9 ÷ 120 ＝ 1,287 種</li><li>中墩：剩下 8 張選 5 張，8×7×6×5×4 ÷ 120 ＝ 56 種</li><li>前墩：剩下的 3 張，只有 1 種</li><li>1,287 × 56 ＝ <b>72,072</b> 種，其中有不少會倒水。電腦每一副都把這 72,072 種全部算過。</li></ol></details>
      <button class="big" data-l="x">關閉</button>`; };
    d.onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; const v = b.dataset.l; if (v === 'x') { d.close(); return; } if (v === '0') { labN = new Array(9).fill(0); labT = 0; } else { const n = +v, c = G.lab(n); c.forEach((x, i) => labN[i] += x); labT += n; snd('flip'); } const y = d.scrollTop; drawLab(); d.scrollTop = y; };
    drawLab(); d.showModal(); d.scrollTop = 0; }

  /* ---------- 對話框 ---------- */
  const opts = (n, t, l) => `<fieldset data-f="${n}"><legend>${t}</legend><div class="opts">${l.map(([v, x]) => `<label><input type="radio" name="${n}" value="${v}" ${String(cfg[n]) === String(v) ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div></fieldset>`, lvl = LV.slice(1).map((x, i) => [i + 1, x]);
  function ask4new() {
    const d = $('[data-d=new]'); d.innerHTML = TX`<h3>新的一場</h3><p>你和三位電腦各拿 13 張，排成前墩 3 張、中墩 5 張、後墩 5 張，再一起亮牌比大小。</p><form>${opts('level', TX('電腦的難度'), lvl)}<p class="hint"></p>${opts('guide', TX('模式'), [['true', TX('指導')], ['false', TX('正常')]])}<p class="hint gd"></p>${opts('len', TX('打多久'), [['4', TX('四副')], ['8', TX('八副')], ['12', TX('十二副')]])}${opts('special', TX('特殊牌型（一條龍、六對半）'), [['false', TX('不算')], ['true', TX('算')]])}<fieldset class="skf"></fieldset><button class="big">發牌</button><button type="button" class="plain" data-r>先看規則</button><button type="button" class="plain" data-x>取消</button></form>`;
    const F = d.querySelector('form'), up = () => { d.querySelector('.hint:not(.gd)').textContent = LVT[+F.level.value] + TX('。'); d.querySelector('.gd').textContent = F.guide.value === 'true' ? TX('提示好的排法和原因，倒水或排得不好會提醒，也能退回。') : TX('沒有提示，也不能退回。'); };
    let nc = cast().slice(); const pk = () => SKY.picker(d.querySelector('.skf'), [1, 2, 3], WHO, () => nc, c => nc = c); F.onchange = () => { up(); pk(); }; up(); pk();
    d.querySelector('[data-r]').onclick = rules; d.querySelector('[data-x]').onclick = () => { d.close(); if (!started || over) location.hash = ''; };
    F.onsubmit = e => { e.preventDefault(); Object.assign(cfg, { cast: nc, level: +F.level.value, guide: F.guide.value === 'true', len: F.len.value, special: F.special.value === 'true' }); root.querySelectorAll('dialog[open]').forEach(x => x.close()); tot = [0, 0, 0, 0]; round = 1; started = true; over = null; deal(); }; if (!d.open) d.showModal();
  }
  function menu() { const d = $('[data-d=menu]'); d.innerHTML = TX`<h3>選單</h3><form>${opts('level', TX('電腦難度（下一副開始）'), lvl)}${opts('sound', TX('音效'), [['true', TX('開')], ['false', TX('關')]])}${BGM.menu()}${I18N.menu()}${SKY.menu()}</form><button class="big" data-m="close">回到牌桌</button><button class="plain" data-m="lab">機率小教室</button><button class="plain" data-m="rule">規則說明</button><button class="plain" data-m="new">開新的一場</button>${QUIT.btn}`; d.querySelector('form').onchange = e => { if (BGM.change(e) || I18N.change(e)) return; const { name: n, value: v } = e.target; if (n === 'sky') return SKY.setPref(v, root); cfg[n] = n === 'level' ? +v : v === 'true'; store(); }; d.onclick = e => { const b = e.target.closest('[data-m]'); if (!b || !QUIT(b)) return; d.close(); const m = b.dataset.m; if (m === 'quit') { started = false; store(); location.hash = ''; return; } if (m === 'rule') rules(); if (m === 'lab') lab(); if (m === 'new') ask4new(); }; d.showModal(); }
  function rules() { const d = $('[data-d=rule]'); d.innerHTML = TX`<h3>十三支規則</h3>
    <p>四個人各拿 13 張，自己排成三墩：<b>前墩 3 張、中墩 5 張、後墩 5 張</b>。排好後一起亮牌，每一墩跟另外三家各比一次。</p>
    <h4>牌型大小（由大到小）</h4><div class="rtl">${[8, 7, 6, 5, 4, 3, 2, 1, 0].map(i => `<div><b>${TYPE[i]}</b><span class="pce">${chips(EX[i])}</span><small>${TIP[i]}</small></div>`).join('')}</div><p><b>順子、同花順的大小</b>：10JQKA 最大，A2345 第二大，接著 KQJ109、QJ1098……最小的是 23456。10JQKA 同花色叫同花大順。</p><p>前墩只有 3 張，只會有三條、對子或散牌。牌型一樣時先比主要的點數（例如對子比對子的大小），再比剩下的牌；完全一樣就平手，花色不分大小。</p>
    <h4>倒水</h4><p>一定要<b>後墩 ≥ 中墩 ≥ 前墩</b>，不然就是倒水，三墩都算輸給每一家。</p>
    <h4>計分</h4><p>每一墩跟每一家比：贏 +1、輸 −1、平手 0。跟同一家三墩全贏叫<b>打槍</b>，那一家的分數加倍（＋6）。打完說好的副數，累計分數最高的人獲勝。</p>
    <h4>特殊牌型（選項）</h4><p>開局時選「算」才有：<b>一條龍</b>（2 到 A 各一張）直接跟每家拿 13 分；<b>六對半</b>（六個對子加一張）跟每家拿 3 分。各地家規不一樣，玩之前先講好。</p>
    <h4>排牌的訣竅</h4><p>先找出最大的牌型放後墩，再看剩下的牌能不能湊成中墩；前墩留一個對子或 A 帶頭，常常比把所有好牌都塞進後墩更划算。</p>
    <button class="big" data-x>知道了</button>`; d.querySelector('[data-x]').onclick = () => d.close(); d.showModal(); d.scrollTop = 0; }

  function click(e) {
    const md = e.target.closest('[data-mode]'); if (md) { cfg.guide = !!+md.dataset.mode; guard = null; if (!cfg.guide) hist = []; store(); draw(); return; }
    const h = e.target.closest('[data-h]'); if (h) { if (!idle()) return; const c = +h.dataset.h, k = sel.indexOf(c); if (k >= 0) sel.splice(k, 1); else sel.push(c); snd('card'); hand(); mine(); words(); return; }
    const x = e.target.closest('.sx[data-c]'); if (x) { back(+x.dataset.c); return; }
    const rw = e.target.closest('[data-row]'); if (rw) { put(+rw.dataset.row); return; }
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a;
    if (a === 'home') location.hash = ''; else if (a === 'menu') menu(); else if (a === 'rule') rules(); else if (a === 'lab') lab(); else if (a === 'new') ask4new();
    else if (a === 'sort') { sortBy = sortBy === 'rank' ? 'suit' : 'rank'; hand(); }
    else if (a === 'go') go(false); else if (a === 'gok') { guard = null; go(true); } else if (a === 'gback') { guard = null; draw(); }
    else if (a === 'hint') hint(); else if (a === 'use') { const t = tips && tips[+b.dataset.i]; guard = null; if (t) apply(t.a); }
    else if (a === 'undo') { if (!hist.length) return; const [R, H] = JSON.parse(hist.pop()); S.R = R; S.hand = H; sel = []; S.note = ''; store(); draw(); }
    else if (a === 'clear') { snap(); S.hand = S.h[0].slice(); S.R = [[], [], []]; sel = []; store(); draw(); }
  }
  function home() { return `<span class="ssf">${[8, 9, 10, 11, 12].map(card).join('')}</span>`; }
  function open(el) {
    root = el; shown = true; if (!root.firstChild) shell(); SKY.theme(root); const s = load(); if (s) Object.assign(cfg, s.cfg); gen++; guard = null; say = null; sel = []; hist = [];
    if (s && s.live && s.S) { ({ S, tot, round } = s); started = true; over = null; busy = false; if (S.ph !== 'arr') { if (S.ph === 'show') for (let p = 0; p < 4; p++) tot[p] += S.res.tot[p]; S.st = 3; S.ph = 'done'; store(); draw(); res(); } else draw(); }
    else { started = false; over = null; S = null; draw(); ask4new(); }
  }
  function close() { if (!shown) return; shown = false; gen++; root.querySelectorAll('dialog[open]').forEach(d => d.close()); }
  return { open, close, saved, home, again: () => ask4new() };
})();
