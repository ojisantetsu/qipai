/* 拱豬的牌桌、指導模式和動畫。角色圖在 gongzhu.png（像素塔羅） */
const GongzhuGame = (() => {
  'use strict';
  const G = GongzhuCore(), KEY = 'qipai-gongzhu', { PIG, HA, GOAT, DBL, suit, rank } = G;
  const WHO = [TX('你'), TX('下家'), TX('對家'), TX('上家')], LV = ['', TX('新手'), TX('初級'), TX('中級'), TX('高級'), TX('最強')], LVT = ['', TX('常常亂丟牌，適合先熟悉規則'), TX('知道要躲豬，偶爾失誤'), TX('會躲豬、會搶羊'), TX('會記牌，也會猜別人手上有什麼'), TX('每張牌都先模擬上百次再出')];
  const SU = [TX('黑桃'), TX('紅心'), TX('方塊'), TX('梅花')], RK = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'], NICK = { [PIG]: TX('豬'), [GOAT]: TX('羊'), [DBL]: TX('變壓器') };
  const PATH = ['M50 8C62 28 88 42 88 62C88 78 68 84 56 72C57 84 61 90 66 94H34C39 90 43 84 44 72C32 84 12 78 12 62C12 42 38 28 50 8z', 'M50 92C22 68 8 52 8 34C8 10 40 4 50 28C60 4 92 10 92 34C92 52 78 68 50 92z', 'M50 4L86 50L50 96L14 50z', 'M50 6a21 21 0 0 1 17 33a21 21 0 1 1-11 33c1 10 5 17 10 22H34c5-5 9-12 10-22a21 21 0 1 1-11-33A21 21 0 0 1 50 6z'];
  let root, cfg = { level: 2, guide: true, sound: true, show: false, len: '4' }, S = null, tot = [0, 0, 0, 0], round = 1, lead = -1, hist = [], started = false, shown = false, gen = 0, busy = false, sel = -1, say = null, guard = null, changed = false, over = null, asking = false, result = null, audio;
  const $ = s => root.querySelector(s), all = s => [...root.querySelectorAll(s)], calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches, wait = ms => new Promise(r => setTimeout(r, calm() ? Math.min(ms, 350) : ms));
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify({ cfg, S, tot, round, lead, changed, asking, result, live: started && !over })); } catch { } };
  const saved = () => { const s = load(); return !!(s && s.live && s.S); };
  const cname = c => NICK[c] ? TX`${NICK[c]}（${SU[suit(c)]} ${RK[rank(c)]}）` : `${SU[suit(c)]} ${RK[rank(c)]}`, num = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);

  /* ---------- 牌面 ---------- */
  const red = c => suit(c) === 1 || suit(c) === 2, ic = (u, cl = '') => `<svg class="${cl}" viewBox="0 0 100 100"><path d="${PATH[u]}" fill="${u === 1 || u === 2 ? '#A8261F' : '#2B2A38'}"/></svg>`;
  const ART = { [PIG]: [['p0', 'XII', TX('黑騎士豬'), '#8f95b5'], ['p1', 'XII', TX('金騎士豬'), '#f2cf6b']], [GOAT]: [['s0', 'XI', TX('白袍羊'), '#d9b79a'], ['s1', 'XI', TX('黑袍羊'), '#6d4a86']], [DBL]: [['rb', 'X', TX('雷電巫師兔'), '#7fc4d6']], [HA]: [['hg', 'I', TX('紅心刺蝟'), '#d98476']] };
  const tile = '<svg class="ti" viewBox="0 0 64 36" shape-rendering="crispEdges"><path d="M32 2L62 17L32 32L2 17z" fill="#8f97ad"/><path d="M32 2L47 9.5L17 24.5L2 17z" fill="#a5adc0"/><path d="M2 17L32 32V36L2 21z" fill="#5c627a"/><path d="M62 17L32 32V36L62 21z" fill="#474c62"/></svg>';
  function face(c) {
    const r = RK[rank(c)], ix = `<span class="ix ${r === '10' ? 'n' : ''}">${r}${ic(suit(c))}</span>`, a = ART[c]; if (!a) return `<div class="kd ${red(c) ? 'r' : ''}">${ix}${ic(suit(c), 'bigs')}</div>`;
    const v = a[changed && a[1] ? 1 : 0]; return `<div class="kd ${red(c) ? 'r' : ''}">${ix}<span class="ro">${v[1]}</span><div class="fr" style="--w:${v[3]}">${ic(suit(c), 'wm')}${tile}<div class="sp ${v[0]}"></div></div><span class="na">${v[2]}</span></div>`;
  }
  const mini = c => `<i class="mi ${ART[c][changed && ART[c][1] ? 1 : 0][0]}"></i>`, home = () => `<span class="gzh">${face(PIG)}${face(GOAT)}</span>`;

  /* ---------- 聲音：八位元風 ---------- */
  function snd(t) {
    if (!cfg.sound) return; try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)(); const n = (f, at, d, v = .05, ty = 'square') => { const o = audio.createOscillator(), g = audio.createGain(), u = audio.currentTime + at; o.type = ty; o.frequency.value = f; g.gain.setValueAtTime(v, u); g.gain.exponentialRampToValueAtTime(.001, u + d); o.connect(g); g.connect(audio.destination); o.start(u); o.stop(u + d); };
      if (t === 'card') n(210, 0, .05, .07, 'triangle'); else if (t === 'good') [523, 659, 784, 1047].forEach((f, i) => n(f, i * .08, .14)); else if (t === 'bad') [330, 262, 196].forEach((f, i) => n(f, i * .12, .18)); else if (t === 'rise') for (let i = 0; i < 12; i++) n(220 * Math.pow(1.09, i), i * .09, .1, .035); else if (t === 'fan') [[523, 0], [523, .13], [523, .26], [698, .39], [1047, .6]].forEach(([f, a]) => { n(f, a, .24, .06); n(f / 2, a, .24, .04); });
    } catch { }
  }

  /* ---------- 畫面 ---------- */
  function shell() {
    root.innerHTML = TX`<div class="bar"><button class="ic" data-a="home">返回</button><h2>拱豬</h2><div class="seg"><button data-mode="1">指導</button><button data-mode="0">正常</button></div><button class="ic" data-a="menu">選單</button></div>
    <div class="gz"><div class="tbl"><div class="seat s2"></div><div class="seat s3"></div><div class="seat s1"></div><div class="mid"></div><div class="fx2"></div></div><div class="seat s0"></div><div class="hand"></div><div class="say" aria-live="polite"></div><div class="acts"></div></div>
    <div class="stage" hidden></div><dialog data-d="new"></dialog><dialog data-d="menu"></dialog><dialog data-d="rule"></dialog><dialog data-d="res"></dialog><dialog data-d="show"></dialog>`;
    root.onclick = click; for (const k of ['res', 'show']) $(`[data-d=${k}]`).addEventListener('cancel', e => e.preventDefault()); $('[data-d=new]').addEventListener('cancel', () => { if (!started) location.hash = ''; }); addEventListener('resize', () => { if (shown && S) layHand(); });
  }
  const MO = SKY.moods(() => cfg.level, () => { if (shown && S) seats(); }), cast = () => cfg.cast || (cfg.cast = SKY.cast([1, 2, 3]));
  function feel() { for (let p = 1; p < 4; p++) { const h = S.h[p], sp = h.filter(c => suit(c) === 0).length; if (h.includes(PIG) && sp <= 3) MO.set(p, 'sad', TX('豬在我手上…')); else if (h.includes(GOAT)) MO.set(p, 'happy', TX('嘿嘿')); else if (h.filter(c => suit(c) === 1).length >= 6) MO.set(p, 'sleepy', TX('好多紅心…')); } }
  function react(w, cs) { const pig = cs.includes(PIG), goat = cs.includes(GOAT), hs = cs.filter(c => suit(c) === 1).length; for (let p = 1; p < 4; p++) { const me = p === w; if (pig) MO.set(p, me ? (changed ? 'excited' : 'angry') : (changed ? 'sad' : 'laugh'), me ? (changed ? TX('豬變好了！') : TX('被拱到豬了！')) : changed ? TX('可惜') : TX('哈哈，豬是你的')); else if (goat) MO.set(p, me ? 'excited' : 'scorn', me ? TX('羊是我的！') : TX('哼')); else if (cs.includes(DBL)) MO.set(p, me ? 'wow' : 'happy', me ? TX('變壓器？！') : ''); else if (me && hs >= 3) MO.set(p, 'sad', TX('紅心好重…')); } }
  function seats() {
    const d = G.detail(S.won, S.shown); for (let p = 0; p < 4; p++) {
      const w = S.won[p], hs = w.filter(c => suit(c) === 1).length, sh = G.KEY.filter(c => S.shown[c] === p && !S.out[c]);
      $('.s' + p).className = `seat s${p}${S.turn === p && !over && !result ? ' on' : ''}`; $('.s' + p).innerHTML = `${p ? SKY.head(cast()[p], MO.get(p), cfg.level) : ''}<b><i class="turn"></i>${WHO[p]}</b><span class="tt">${num(tot[p]) || 0}</span><span class="got">${[PIG, GOAT, DBL].filter(c => w.includes(c)).map(mini).join('')}${hs ? `<em>♥${hs}</em>` : ''}${w.length && cfg.guide ? TX`<small>本局 ${num(d[p].total) || 0}</small>` : ''}${sh.map(c => TX`<small class="lit">亮${NICK[c] || TX('紅心 A')}</small>`).join('')}</span>${p ? `<span class="bk">${'<i></i>'.repeat(S.h[p].length)}</span>` : ''}`;
    }
  }
  function mid() { $('.mid').innerHTML = S.tr.map(t => `<div class="tc t${t.p}">${face(t.c)}</div>`).join(''); }
  const order = [0, 1, 3, 2], mine = () => S.h[0].slice().sort((a, b) => order[suit(a)] - order[suit(b)] || b - a), myTurn = () => S && !busy && !over && !asking && !result && S.turn === 0;
  function hand() {
    const L = myTurn() || guard ? G.legal(S) : [], can = cfg.guide && (myTurn() || guard); $('.hand').innerHTML = mine().map(c => `<button class="hc${can && !L.includes(c) ? ' no' : ''}${c === sel ? ' up' : ''}" data-c="${c}" aria-label="${cname(c)}${c === sel ? TX('，已選') : ''}">${face(c)}</button>`).join(''); layHand();
  }
  function layHand() { const h = $('.hand'), n = h.children.length, W = h.clientWidth - 8; if (!n) return; const w = Math.min(92, Math.max(70, W * .2)), st = n > 1 ? Math.min(w * .74, (W - w) / (n - 1)) : 0, x0 = (W - st * (n - 1) - w) / 2 + 4; [...h.children].forEach((e, i) => { e.style.width = w + 'px'; e.style.left = x0 + i * st + 'px'; }); h.style.height = w * 1.52 + 20 + 'px'; }
  function acts() {
    const g = cfg.guide; root.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(!!+b.dataset.mode === g)));
    $('.acts').hidden = !!guard; $('.acts').innerHTML = over ? TX('<button data-a="new">再玩一場</button>') : TX`<button class="pl" data-a="play" ${sel >= 0 && myTurn() ? '' : 'disabled'}>出牌</button>${g ? TX`<button data-a="hint" ${myTurn() ? '' : 'disabled'}>提示</button><button data-a="undo" ${hist.length && !busy ? '' : 'disabled'}>退回</button>` : ''}<button data-a="rule">規則</button>`;
  }
  function words() {
    const e = $('.say'); e.classList.toggle('warn', !!guard); let h = say;
    if (!h) { if (over) h = over; else if (result) h = TX`<p class="hd">第 ${round} 局打完了</p>`; else if (asking) h = TX('<p class="hd">先決定要不要亮牌</p>'); else if (myTurn()) { const ld = S.tr.length ? suit(S.tr[0].c) : -1, has = ld >= 0 && S.h[0].some(c => suit(c) === ld); h = `<p class="hd">${ld < 0 ? TX('輪到你先出，什麼牌都可以') : has ? TX`輪到你，要跟${SU[ld]}` : TX`你沒有${SU[ld]}了，可以丟任何牌`}</p>`; if (cfg.guide) h += `<p>${tip(ld, has)}</p>`; } else h = TX`<p class="hd">${WHO[S.turn]}出牌中…</p>`; } e.innerHTML = h;
  }
  function draw() { seats(); mid(); hand(); acts(); words(); }

  /* ---------- 指導 ---------- */
  function hunter() { for (let p = 0; p < 4; p++) { const n = S.won[p].filter(c => suit(c) === 1).length; if (n >= 5 && S.won.every((w, q) => q === p || !w.some(c => suit(c) === 1))) return [p, n]; } return null; }
  function tip(ld, has) {
    const x = hunter(), h = S.h[0]; if (x && !changed) return x[0] ? TX`小心！${WHO[x[0]]}已經吃了 ${x[1]} 張紅心，別人都沒有。想辦法吃一張紅心，阻止豬羊變色。` : TX`你已經吃了 ${x[1]} 張紅心，別人都沒有。可以考慮吃齊 13 張，來個豬羊變色！`;
    const pigOut = !S.out[PIG], mineP = h.includes(PIG); if (S.tr.some(t => t.c === PIG)) return has ? TX('豬在桌上！能出小的就別贏這墩。') : TX('豬在桌上，你跟不了花色，不會吃到牠。'); if (S.tr.some(t => t.c === GOAT)) return has ? TX('羊在桌上！有更大的方塊就搶。') : TX('羊在桌上，可惜你沒有方塊可以搶。');
    if (ld < 0) return mineP ? TX('豬在你手上。等你缺某個花色時，就能把牠丟給別人。') : pigOut && h.some(c => suit(c) === 0 && c < PIG) ? TX('豬還沒出現。出比 Q 小的黑桃可以逼牠現身，這就是「拱豬」。') : TX('想少吃牌，就先出小牌。'); if (!has) return mineP ? TX('好機會，現在可以把豬丟出去！') : TX('趁現在丟掉危險的牌：黑桃 A、K（豬還沒出現時）或大紅心。');
    if (ld === 0 && mineP) return S.tr.some(t => t.c > PIG && suit(t.c) === 0) ? TX('桌上有比豬大的黑桃，現在打出豬，就會由別人吃走！') : TX('豬在你手上。先出別的黑桃，等有人打出 A 或 K 再把豬交出去。');
    if (ld === 0 && pigOut && h.some(c => c > PIG && suit(c) === 0)) return TX('豬還沒出現，黑桃 A 和 K 容易吃到牠，小心出。'); return TX('點一下選牌，再點一次或按「出牌」。灰色的牌現在不能出。');
  }
  function reason(c) {
    const L = G.legal(S), t = S.tr, u = suit(c); if (L.length === 1) return TX('只有這張可以出。');
    if (!t.length) { if (u === 0 && c < PIG && !S.out[PIG] && !S.h[0].includes(PIG)) return TX('出小黑桃，逼拿豬的人把牠打出來。'); if (u === 1) return rank(c) < 6 ? TX('小紅心不容易贏，讓別人去吃。') : TX('用紅心搶主導權。'); return rank(c) < 6 ? TX('小牌先出，比較不會贏到麻煩。') : TX('趁大家都還有這個花色，先把大牌用掉。'); }
    const b = G.best(t).c, last = t.length === 3; if (u !== suit(t[0].c)) return c === PIG ? TX('你沒有這個花色，正好把豬丟給別人！') : u === 1 ? TX('把扎手的紅心丟給別人。') : u === 0 && rank(c) > 10 && !S.out[PIG] ? TX`先丟掉黑桃 ${RK[rank(c)]}，以後就不會被豬纏上。` : TX('丟掉用處不大的牌，讓自己早點缺一個花色。');
    if (c < b) return c === PIG ? TX('桌上有更大的黑桃，現在出豬，會由別人吃走。') : TX('比桌上最大的牌小，不會贏這一墩。'); if (t.some(x => x.c === GOAT) || c === GOAT) return last ? TX('最後一個出，穩穩把羊帶走。') : TX('用大牌搶羊。'); if (last) return t.some(x => suit(x.c) === 1 || x.c === PIG) ? TX('躲不掉，就用最划算的牌吃下來。') : TX('這墩沒有扣分牌，趁現在用掉大牌最安全。'); return TX('模擬起來，這張的風險最小。');
  }
  const chance = r => `${S.out[PIG] ? '' : TX`吃到豬的機會約 ${Math.round(r.pig * 100)}%`}${S.out[PIG] || S.out[GOAT] ? '' : TX('，')}${S.out[GOAT] ? '' : TX`吃到羊約 ${Math.round(r.goat * 100)}%`}`;

  /* ---------- 流程 ---------- */
  const snap = () => JSON.stringify({ S, changed });
  async function drop(c) { // 出一張牌；一墩結束時收牌
    const g = gen, p = S.turn; if (p === 0) hist.push(snap()); sel = -1; guard = null; say = null; busy = true; const last = S.tr.length === 3 ? S.tr.concat({ p, c }) : null, r = G.play(S, c); snd('card'); if (last) { S.tr = last; } draw();
    const e = $('.t' + p); if (e && !calm()) e.animate([{ transform: ['translateY(120%)', 'translateX(130%)', 'translateY(-110%)', 'translateX(-130%)'][p] + ' scale(.8)', opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 210, easing: 'ease-out' });
    if (!r) { store(); return true; }
    const win = r.p, keys = r.cards.filter(x => ART[x]), hs = r.cards.filter(x => suit(x) === 1).length; S.tr = []; store(); S.tr = last; await wait(850); if (g !== gen) return false;
    $('.t' + win) && $('.t' + win).classList.add('win'); await wait(250); if (g !== gen) return false;
    react(win, r.cards); if (!calm()) { all('.tc').forEach(x => x.animate([{ transform: 'none', opacity: 1 }, { transform: ['translateY(190%)', 'translateX(210%)', 'translateY(-170%)', 'translateX(-210%)'][win] + ' scale(.4)', opacity: 0 }], { duration: 330, fill: 'forwards', easing: 'ease-in' })); await wait(330); if (g !== gen) return false; } S.tr = [];
    if (cfg.guide) say = TX`<p class="hd">${win ? WHO[win] : TX('你')}贏了這墩${keys.length || hs ? TX`，吃到${[...r.cards.filter(x => NICK[x]).map(x => NICK[x]), hs ? TX`${hs} 張紅心` : ''].filter(Boolean).join(TX('、'))}` : ''}</p>`; seats(); mid(); words(); if (!say) words();
    const flipNow = !changed && G.full(S.won) >= 0; if (keys.length && !flipNow) { pop(win, keys); await wait(900); if (g !== gen) return false; }
    if (flipNow) { await stage(G.full(S.won)); if (g !== gen) return false; changed = true; draw(); } store(); return true;
  }
  function pop(p, keys) { const good = keys.includes(GOAT) !== changed && keys.includes(GOAT) || keys.includes(PIG) && changed; snd(good ? 'good' : 'bad'); const m = { [PIG]: changed ? '+100' : '−100', [GOAT]: changed ? '−100' : '+100', [DBL]: '×2', [HA]: '−50' }, d = document.createElement('div'); d.className = 'pop q' + p; d.innerHTML = keys.map(c => `<span><i class="sp ${ART[c][changed && ART[c][1] ? 1 : 0][0]}"></i><b>${changed && c === HA ? TX('紅心 A') : m[c]}</b></span>`).join(''); $('.fx2').append(d); if (!calm()) d.animate([{ transform: 'translate(-50%,-30%) scale(.4)', opacity: 0 }, { transform: 'translate(-50%,-62%) scale(1.12)', opacity: 1, offset: .3 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .8 }, { transform: 'translate(-50%,-60%)', opacity: 0 }], { duration: 1150, fill: 'forwards' }); setTimeout(() => d.remove(), 1200); }
  async function run() {
    const g = gen; while (g === gen) {
      if (S.n >= 13) return finish(); if (S.turn === 0) { busy = false; if (S.h[0].length === 1) { busy = true; draw(); await wait(500); if (g !== gen) return; if (!await drop(S.h[0][0])) return; hist.pop(); continue; } const k = say; draw(); if (k && cfg.guide) { $('.say').innerHTML = k + `<p>${tip(S.tr.length ? suit(S.tr[0].c) : -1, S.tr.length && S.h[0].some(c => suit(c) === suit(S.tr[0].c)))}</p>`; } say = null; return; }
      busy = true; seats(); acts(); if (!say) words(); await wait(S.tr.length ? 480 : 700); if (g !== gen) return; const c = G.pick(S, cfg.level); if (!await drop(c)) return;
    }
  }
  async function choose(c, sure) {
    if (!myTurn()) return; if (!G.legal(S).includes(c)) { sel = -1; const ld = S.tr.length ? suit(S.tr[0].c) : suit(c); say = TX`<p class="hd">現在不能出 ${cname(c)}</p><p>${S.tr.length && suit(c) !== ld ? TX`你手上還有${SU[ld]}，一定要跟。` : TX('亮過的牌，在這個花色第一次出現時不能打。')}</p>`; draw(); say = null; return; }
    if (cfg.guide && !sure && G.legal(S).length > 1) { const A = G.analyze(S, 160), me = A.find(x => x.c === c), b = A[0]; if (b.u - me.u > 38) { guard = { c, b: b.c }; sel = c; const dp = !S.out[PIG] && me.pig - b.pig > .1, dg = !S.out[GOAT] && b.goat - me.goat > .1; say = TX`<p class="hd">等等，這張可能會吃虧</p><p>${dp ? TX`打 ${cname(c)}，吃到豬的機會約 ${Math.round(me.pig * 100)}%；換成 ${cname(b.c)} 約 ${Math.round(b.pig * 100)}%。` : dg ? TX`打 ${cname(c)}，搶到羊的機會約 ${Math.round(me.goat * 100)}%；換成 ${cname(b.c)} 約 ${Math.round(b.goat * 100)}%。` : TX`模擬起來，換成 ${cname(b.c)}，跟對手的差距平均會好 ${Math.round(b.u - me.u)} 分。`}</p><div class="row"><button data-a="back">換一張</button><button class="q" data-a="keep">照樣出</button></div>`; draw(); say = null; return; } }
    const g = gen; if (await drop(c) && g === gen) run();
  }
  function hint() { if (!myTurn()) return; const A = G.analyze(S, 260), b = A[0]; sel = b.c; say = TX`<p class="hd">可以出：${cname(b.c)}</p><p>${reason(b.c)}</p>${A.length > 1 && !(S.out[PIG] && S.out[GOAT]) ? TX`<p>模擬 260 次：${chance(b)}。</p>` : ''}`; draw(); say = null; }
  function undo() { if (!hist.length) return; gen++; const o = JSON.parse(hist.pop()); S = o.S; changed = o.changed; busy = false; guard = null; sel = -1; say = TX('<p class="hd">退回到你出牌之前</p><p>換個打法試試看。</p>'); result = null; $('.stage').hidden = true; $('.fx2').innerHTML = ''; store(); draw(); say = null; }
  function newRound() {
    gen++; const g = gen, h = G.deal(); S = G.fresh(h, lead >= 0 ? lead : G.first(h)); changed = false; hist = []; result = null; over = null; sel = -1; guard = null; busy = true; say = TX`<p class="hd">第 ${round} 局，${S.lead ? WHO[S.lead] : TX('你')}先出</p><p>${lead >= 0 ? TX('上一局吃到豬的人先出牌。') : TX('拿到梅花 2 的人先出牌。')}</p>`;
    MO.clear(); feel(); if (cfg.show) { for (let p = 1; p < 4; p++) for (const c of G.wantShow(h[p])) S.shown[c] = p; if (G.KEY.some(c => h[0].includes(c))) { asking = true; store(); draw(); return askShow(); } } store(); draw(); wait(900).then(() => { if (g === gen) run(); });
  }
  function askShow() {
    const d = $('[data-d=show]'), K = G.KEY.filter(c => S.h[0].includes(c)), o = [1, 2, 3].flatMap(p => G.KEY.filter(c => S.shown[c] === p).map(c => TX`${WHO[p]}亮了${NICK[c] || TX('紅心 A')}`));
    d.innerHTML = TX`<h3>要亮牌嗎？</h3><p><b>亮牌就是開打前先把特殊牌給大家看，讓它的分數加倍。</b>有把握把豬丟給別人、或有把握搶到羊時再亮。沒把握就不要亮。</p><p>亮過的牌，在那個花色第一次出現時不能打，除非你只有那一張。</p>${o.length ? TX`<p><b>${o.join(TX('，'))}。</b></p>` : ''}<form><div class="shw">${K.map(c => `<label><input type="checkbox" value="${c}">${face(c)}<span>${{ [PIG]: TX('豬變 −200'), [GOAT]: TX('羊變 +200'), [DBL]: TX('改成 ×4'), [HA]: TX('紅心全部加倍') }[c]}</span></label>`).join('')}</div><button class="big" disabled>點牌選要亮哪張</button><button type="button" class="big alt" data-n>我不亮，直接開始</button><button type="button" class="plain" data-off>關掉亮牌規則，以後都不問</button></form>`;
    const go = () => { asking = false; d.close(); store(); draw(); run(); }, b = d.querySelector('.big'), sels = () => [...d.querySelectorAll('input:checked')].map(i => +i.value);
    d.querySelector('form').onchange = () => { const n = sels().length; b.disabled = !n; b.textContent = n ? TX`亮出這 ${n} 張` : TX('點牌選要亮哪張'); }; d.querySelector('form').onsubmit = e => { e.preventDefault(); for (const c of sels()) S.shown[c] = 0; go(); }; d.querySelector('[data-n]').onclick = go; d.querySelector('[data-off]').onclick = () => { cfg.show = false; S.shown = {}; go(); }; if (!d.open) d.showModal();
  }
  async function finish() {
    const g = gen; busy = true; say = null; const z = G.detail(S.won, S.shown); S.won.forEach((w, p) => { if (w.includes(PIG)) lead = p; }); z.forEach((d, p) => { tot[p] += d.total; }); result = { z, f: G.full(S.won) };
    const end = cfg.len === '4' ? round >= 4 : Math.min(...tot) <= -1000; result.end = end; store(); draw(); await wait(500); if (g === gen) showRes();
  }
  function showRes() {
    const { z, f, end } = result, d = $('[data-d=res]'), top = Math.max(...tot), low = Math.min(...tot), q = x => `<td class="${x > 0 ? 'ps' : x < 0 ? 'ng' : ''}">${num(x) || 0}</td>`;
    d.innerHTML = TX`<h3>${end ? (tot[0] === top ? TX('你贏了！') : TX`${WHO[tot.indexOf(top)]}獲勝`) : TX`第 ${round} 局結算`}</h3>${f >= 0 ? TX`<p><b>${WHO[f]}吃齊 13 張紅心，豬羊變色！</b></p>` : ''}<table><tr><th></th><th>紅心</th><th>豬</th><th>羊</th><th>變壓器</th><th>本局</th><th>總分</th></tr>${z.map((r, p) => `<tr class="${p ? '' : 'me'}"><th>${WHO[p]}</th>${q(r.h)}${q(r.pig)}${q(r.goat)}<td>${r.dbl ? r.alone ? num(r.total) : '×' + r.k : '0'}</td>${q(r.total)}${q(tot[p])}</tr>`).join('')}</table>${cfg.guide ? `<p>${comment(z[0], f)}</p>` : ''}${end ? `<p>${cfg.len === '4' ? TX('四局打完，總分最高的獲勝。') : TX`${WHO[tot.indexOf(low)]}先到 −1000 分，被趕出豬圈，遊戲結束。`}</p>` : ''}<button class="big">${end ? TX('再玩一場') : TX('下一局')}</button>${end ? TX('<button class="plain" data-x>回首頁</button>') : ''}`;
    d.querySelector('.big').onclick = () => { d.close(); if (end) { over = TX('<p class="hd">這一場結束了</p>'); result = null; store(); draw(); ask4new(); } else { round++; newRound(); } }; const x = d.querySelector('[data-x]'); if (x) x.onclick = () => { over = TX('<p class="hd">這一場結束了</p>'); result = null; store(); location.hash = ''; }; d.showModal();
  }
  function comment(r, f) { if (f === 0) return TX('全部紅心都到手，這是拱豬最帥的贏法！'); if (f > 0) return TX('下次看到有人一直吃紅心，記得搶一張來擋。'); if (r.pig < 0 && r.dbl) return TX('豬加上變壓器，扣分翻倍，最痛的組合。看到梅花 10 出現時，手上有豬就要躲。'); if (r.pig < 0) return TX('這局吃到豬了。下次黑桃 A、K 要早點丟，或等安全的時候再出。'); if (r.goat > 0) return r.dbl ? TX('羊配變壓器，漂亮！加分翻倍。') : TX('搶到羊了，很好！'); if (r.alone) return TX('單獨吃到變壓器，加 50 分。'); if (r.hearts > 5) return TX('紅心吃得有點多，缺花色時可以先丟大紅心。'); return r.total === 0 ? TX('一分都沒扣，躲得很乾淨！') : TX('扣分不多，防守得不錯。'); }

  /* ---------- 豬羊變色 ---------- */
  async function stage(who) {
    const e = $('.stage'); let skip = calm(), fl = ''; const W = t => new Promise(r => { const t0 = performance.now(), f = () => skip || performance.now() - t0 >= t ? r() : requestAnimationFrame(f); f(); }), an = (x, k, o) => x.animate(k, Object.assign({ fill: 'forwards', easing: 'ease-out' }, o));
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const x = 160 + (i - j) * 26, y = 20 + (i + j) * 13; fl += `<path d="M${x} ${y}l26 13l-26 13l-26 -13z" fill="${(i + j) % 2 ? '#8c93ad' : '#a7aec3'}" stroke="#5f6580" stroke-width=".7"/>`; } fl += '<path d="M4 98L160 176V188L4 110z" fill="#4d5270"/><path d="M316 98L160 176V188L316 110z" fill="#3a3e58"/>';
    e.innerHTML = TX`<svg class="fl" viewBox="0 0 320 190">${fl}</svg><h2>豬羊變色！</h2><p class="by">${WHO[who]}吃齊 13 張紅心</p>${[['a', 'p0'], ['b', 's0']].map(([c, s]) => `<div class="un ${c}"><div class="sh"></div><i></i><div class="sp ${s}"></div></div>`).join('')}<div class="lb" style="left:4%"><b>−100</b><span>豬</span></div><div class="lb" style="left:50%"><b>+100</b><span>羊</span></div>${Array.from({ length: 13 }, () => `<svg class="ht2" viewBox="0 0 100 100"><path d="${PATH[1]}" fill="#e2493a"/></svg>`).join('')}<div class="wh"></div><small>點一下跳過</small>`;
    e.hidden = false; e.onclick = x => { x.stopPropagation(); skip = true; }; const q = s => e.querySelector(s), U = [...e.querySelectorAll('.un')], sp = U.map(u => u.querySelector('.sp')); snd('rise');
    if (!skip) { an(q('.fl'), [{ transform: 'translate(-50%,40%)', opacity: 0 }, { transform: 'translate(-50%,-50%)', opacity: 1 }], { duration: 380 }); U.forEach((x, i) => { const d = i ? 1 : -1; an(x, [{ transform: `translate(${d * 90}%,-260%)` }, { transform: `translate(${d * 25}%,-190%)`, offset: .45 }, { transform: 'translate(0,-100%)', offset: .85 }, { transform: 'translate(0,-106%)', offset: .93 }, { transform: 'translate(0,-100%)' }], { duration: 760, delay: 180 + i * 110, fill: 'both', easing: 'ease-in' }); }); }
    e.querySelectorAll('.lb').forEach(x => an(x, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: skip ? 0 : 900 })); await W(1150);
    if (!skip) { [...e.querySelectorAll('.ht2')].forEach((x, i) => { const t = i / 13 * 6.283; an(x, [{ opacity: 0, transform: `translate(${Math.cos(t) * 210}px,${Math.sin(t) * 210}px) scale(1.4)` }, { opacity: 1, transform: `translate(${Math.cos(t + 1) * 110}px,${Math.sin(t + 1) * 110}px) scale(1.2)`, offset: .5 }, { opacity: 1, transform: 'scale(.3)', offset: .95 }, { opacity: 0, transform: 'scale(0)' }], { duration: 850, delay: i * 25, easing: 'ease-in' }); }); await W(1150); }
    if (!skip) { an(q('.wh'), [{ opacity: 0 }, { opacity: .5, offset: .3 }, { opacity: 0 }], { duration: 700 }); U.forEach(x => an(x.querySelector('i'), [{ height: '0%', opacity: 0 }, { height: '230%', opacity: .95, offset: .25 }, { height: '230%', opacity: .8, offset: .8 }, { height: '230%', opacity: 0 }], { duration: 1500 })); }
    for (let i = 0; i < 5 && !skip; i++) { sp[0].className = 'sp p' + (i % 2 ? 0 : 1); sp[1].className = 'sp s' + (i % 2 ? 0 : 1); await W(320); }
    sp[0].className = 'sp p1 cheer'; sp[1].className = 'sp s1 slump'; snd('fan'); e.querySelectorAll('.lb').forEach((x, i) => { x.getAnimations().forEach(a => a.finish()); const b = x.querySelector('b'); b.textContent = i ? '−100' : '+100'; b.style.color = i ? '#ff8a7a' : '#ffd95e'; x.querySelector('span').textContent = i ? TX('白袍 → 黑袍') : TX('黑騎士 → 金騎士'); if (!skip) an(b, [{ transform: 'scale(1.9)' }, { transform: 'scale(1)' }], { duration: 320 }); }); U.forEach(x => x.getAnimations().forEach(a => a.finish())); an(q('h2'), [{ opacity: 0, transform: 'scale(2)' }, { opacity: 1, transform: 'scale(1)' }], { duration: skip ? 1 : 300 }); an(q('.by'), [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }); q('small').textContent = TX('點一下繼續'); skip = false; await W(4000); e.hidden = true; e.innerHTML = '';
  }

  /* ---------- 選單 ---------- */
  const opts = (n, t, l) => `<fieldset><legend>${t}</legend><div class="opts">${l.map(([v, x]) => `<label><input type="radio" name="${n}" value="${v}" ${String(cfg[n]) === String(v) ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div></fieldset>`, lvl = LV.slice(1).map((x, i) => [i + 1, x]);
  function ask4new() {
    const d = $('[data-d=new]'); d.innerHTML = TX`<h3>新的一場</h3><form>${opts('level', TX('三個電腦的難度'), lvl)}<p class="hint"></p>${opts('guide', TX('模式'), [['true', TX('指導')], ['false', TX('正常')]])}<p class="hint gd"></p>${opts('len', TX('打多久'), [['4', TX('四局')], ['1000', TX('到 −1000 分')]])}${opts('show', TX('亮牌（分數加倍）'), [['false', TX('不用')], ['true', TX('使用')]])}<p class="hint sw"></p><fieldset class="skf"></fieldset><button class="big">發牌</button><button type="button" class="plain" data-x>取消</button></form>`;
    const F = d.querySelector('form'), up = () => { d.querySelector('.hint').textContent = LVT[+F.level.value]; d.querySelector('.gd').textContent = F.guide.value === 'true' ? TX('提示好牌、說明原因，出危險的牌會先提醒，也能退回。') : TX('沒有提示，也不能退回。'); d.querySelector('.sw').textContent = F.show.value === 'true' ? TX('每局開打前，可以先公開豬、羊等特殊牌，讓分數加倍。每局都會問你，也可以不亮。') : TX('第一次玩建議不用，規則比較單純。'); }; let nc = cast().slice(); const pk = () => SKY.picker(d.querySelector('.skf'), [1, 2, 3], WHO, () => nc, c => nc = c); F.onchange = () => { up(); pk(); }; up(); pk(); d.querySelector('[data-x]').onclick = () => { d.close(); if (!started || over) location.hash = ''; };
    F.onsubmit = e => { e.preventDefault(); Object.assign(cfg, { cast: nc, level: +F.level.value, guide: F.guide.value === 'true', len: F.len.value, show: F.show.value === 'true' }); root.querySelectorAll('dialog[open]').forEach(x => x.close()); tot = [0, 0, 0, 0]; round = 1; lead = -1; started = true; asking = false; newRound(); }; if (!d.open) d.showModal();
  }
  function menu() { const d = $('[data-d=menu]'); d.innerHTML = TX`<h3>選單</h3><form>${opts('level', TX('電腦難度'), lvl)}${opts('show', TX('亮牌（下一局生效）'), [['false', TX('不用')], ['true', TX('使用')]])}${opts('sound', TX('音效'), [['true', TX('開')], ['false', TX('關')]])}${BGM.menu()}${I18N.menu()}${SKY.menu()}</form><button class="big" data-m="close">回到牌桌</button><button class="plain" data-m="rule">規則說明</button><button class="plain" data-m="new">開新的一場</button>${QUIT.btn}`; d.querySelector('form').onchange = e => { if (BGM.change(e) || I18N.change(e)) return; const { name: n, value: v } = e.target; if (n === 'sky') return SKY.setPref(v, root); cfg[n] = n === 'level' ? +v : v === 'true'; store(); }; d.onclick = e => { const b = e.target.closest('[data-m]'); if (!b || !QUIT(b)) return; d.close(); if (b.dataset.m === 'quit') { started = false; store(); location.hash = ''; return; } if (b.dataset.m === 'rule') rules(); if (b.dataset.m === 'new') ask4new(); }; d.showModal(); }
  function rules() {
    const d = $('[data-d=rule]'), k = changed; changed = false; d.innerHTML = TX`<h3>規則</h3><p>每人 13 張牌。一人先出，其他人要跟同樣的花色，沒有才能丟別的牌。跟對花色而且最大的人贏走這一墩，吃下裡面的牌，再由他先出。A 最大，2 最小。</p><h4>四張角色牌</h4><div class="rc">${[[PIG, TX('扣 100 分，大家都想躲')], [GOAT, TX('加 100 分，大家都想搶')], [DBL, TX('你的總分乘 2；只吃到它就加 50')], [HA, TX('扣 50 分，紅心裡最重')]].map(([c, t]) => `<div>${face(c)}<p>${t}</p></div>`).join('')}</div><h4>紅心都扣分</h4><p>A 扣 50、K 扣 40、Q 扣 30、J 扣 20，其他照數字扣，只有 4 是扣 10。全部加起來是 200 分。</p><h4>豬羊變色</h4><p>有人一個人吃齊 13 張紅心，紅心變成加 200，豬變加 100，羊變扣 100。吃齊的人如果豬和羊也都吃到，兩張合計加 300；再加上變壓器，就是 1000 分！</p><h4>什麼是拱豬</h4><p>豬還沒出現時，一直出小黑桃，逼拿豬的人不得不把牠打出來。</p><h4>亮牌（選用）</h4><p>開始前可以把豬、羊、變壓器或紅心 A 亮出來，分數效果加倍。亮過的牌，在那個花色第一次出現時不能打，除非你只有那一張。</p><h4>誰先出</h4><p>第一局由拿到梅花 2 的人先出，之後由上一局吃到豬的人先出。</p><button class="big">知道了</button>`; changed = k;
    d.querySelector('.big').onclick = () => d.close(); d.showModal(); d.scrollTop = 0;
  }
  function click(e) {
    const c = e.target.closest('.hc'); if (c) { const v = +c.dataset.c; if (!myTurn()) return; if (guard) { guard = null; sel = v; return draw(); } if (sel === v) return choose(v); if (!G.legal(S).includes(v)) return choose(v); sel = v; return draw(); }
    const md = e.target.closest('[data-mode]'); if (md) { cfg.guide = !!+md.dataset.mode; guard = null; if (!cfg.guide) { sel = -1; hist = []; } store(); if (S) { if (busy) { seats(); hand(); acts(); } else draw(); } return; }
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a; if (a === 'home') location.hash = ''; else if (a === 'menu') menu(); else if (a === 'rule') rules(); else if (a === 'new') ask4new(); else if (a === 'play') choose(sel); else if (a === 'hint') { guard = null; hint(); } else if (a === 'undo') undo(); else if (a === 'back') { guard = null; sel = -1; draw(); } else if (a === 'keep') { const v = guard.c; guard = null; choose(v, true); }
  }
  function open(el) {
    root = el; shown = true; if (!root.firstChild) shell(); SKY.theme(root); const s = load(); if (s) Object.assign(cfg, s.cfg); gen++; hist = []; sel = -1; guard = null; say = null;
    if (s && s.live && s.S) { ({ S, tot, round, lead, changed, asking, result } = s); started = true; over = null; busy = true; draw(); if (asking) askShow(); else if (result) showRes(); else run(); } else { started = false; over = null; result = null; changed = false; S = G.fresh([[], [], [], []], 0); tot = [0, 0, 0, 0]; busy = true; say = TX('<p class="hd">選好難度就發牌</p>'); draw(); ask4new(); }
  }
  function close() { if (!shown) return; shown = false; gen++; root.querySelectorAll('dialog[open]').forEach(d => d.close()); $('.stage').hidden = true; $('.fx2').innerHTML = ''; }
  return { open, close, saved, home, ic, tile, again: () => ask4new() };
})();
