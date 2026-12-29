/* 象棋的畫面、指導模式和動畫。棋子是木頭動物，圖在 xiangqi.webp（三列：平常、嚇到、被吃） */
const XiangqiGame = (() => {
  'use strict';
  const C = XiangqiCore(), KEY = 'qipai-xiangqi', SIDE = [TX('紅方'), TX('黑方')], LV = ['', TX('新手'), TX('初級'), TX('中級'), TX('高級'), TX('最強')];
  const LVT = ['', TX('常常走錯，適合第一次下棋'), TX('會看一步，偶爾失誤'), TX('不太送子，會抓你的漏洞'), TX('想一秒左右，很少失誤'), TX('想三秒左右，全力對付你')];
  const COLS = [0, 3, 4, 0, 6, 5, 1, 2]; // 棋子種類 → 圖片欄
  const ANI = ['', TX('獅子和老虎'), TX('柴犬'), TX('大象'), TX('馬'), TX('犀牛'), TX('袋鼠'), TX('水獺')], PTS = ['', '', TX('2 分'), TX('2 分'), TX('4 分'), TX('9 分'), TX('4.5 分'), TX('1 分，過河 2 分')];
  const MOVES = ['', TX('直走或橫走一格，不能離開九宮（畫斜線的方格）。兩邊的王不能在同一條直線上面對面。'), TX('沿著斜線走一格，不能離開九宮。像護衛一樣守在王身邊。'), TX('斜走兩格，也就是「田」字的對角，不能過河。田字中間有棋子就走不過去，叫「塞象眼」。'), TX('先直走一格，再斜走一格，合起來是「日」字。直走的那一格有棋子就過不去，叫「拐馬腳」。'), TX('直走或橫走，距離不限，是最強的棋子。'), TX('走法和車一樣，但吃子時中間一定要剛好隔一顆棋子，像袋鼠跳過去。'), TX('過河前只能往前走一格，過河後也能左右走，但永遠不能後退。')];
  let root, cfg = { foe: 'ai', color: 'r', level: 2, guide: true, sound: true }, moves = [], me = 0, flip = false, started = false;
  let sel = -1, mark = null, risks = [], say = null, busy = false, over = null, gen = 0, worker, jobs = new Map(), jid = 0, els = {}, shown = false, guard = null, best = null, audio;
  const $ = s => root.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms));
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify({ cfg, moves, me, flip, live: started && !over })); } catch { } };
  const saved = () => { const s = load(); return !!(s && s.live && s.moves.length); };
  const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches, human = () => cfg.foe === 'two' || C.stm >> 3 === me;
  const art = (p, mood = 0) => `<span class="an" style="background-position:${(COLS[p & 7] * 2 + (p >> 3)) / 13 * 100}% ${mood * 50}%"></span>`;

  function ask(q) {
    q = Object.assign({ fen: C.START, moves: moves.slice() }, q);
    return new Promise(res => {
      const id = ++jid, direct = () => setTimeout(() => res(XiangqiCore().task(Object.assign(q, { ms: Math.min(q.ms || 500, 500) }))), 30);
      try {
        if (worker === undefined) {
          worker = new Worker(URL.createObjectURL(new Blob([I18N.prelude() + `const C=(${XiangqiCore.toString()})();onmessage=e=>postMessage({id:e.data.id,r:C.task(e.data.q)})`], { type: 'text/javascript' })));
          worker.onmessage = e => { const j = jobs.get(e.data.id); if (j) { jobs.delete(e.data.id); j.res(e.data.r); } };
          worker.onerror = () => { worker = null; const old = [...jobs.values()]; jobs.clear(); old.forEach(j => j.direct()); };
        }
        if (!worker) return direct(); jobs.set(id, { res, direct }); worker.postMessage({ id, q });
      } catch { worker = null; direct(); }
    });
  }
  function cancel() { gen++; if (worker && jobs.size) { worker.terminate(); worker = undefined; } jobs.clear(); busy = false; guard = null; }

  /* ---------- 指導 ---------- */
  const P = p => C.pname(p), K = p => p & 7, where = s => TX`${C.file(s, C.b[s] & 8)}路的${P(C.b[s])}`;
  const dir = m => { const f = C.from(m), t = C.to(m), sd = C.b[f] & 8, v = sd ? C.row(t) - C.row(f) : C.row(f) - C.row(t), h = (C.col(t) - C.col(f)) * (flip ? -1 : 1); return (v ? v > 0 ? TX('往前') : TX('往後') : '') + (h ? (v ? TX('偏') : TX('往')) + (h > 0 ? TX('右') : TX('左')) : ''); };
  const desc = m => TX`${C.text(m)}（${dir(m)}）`;
  const hanging = side => { const r = []; for (const s of C.SQ) { const p = C.b[s]; if (p && (p & 8) === side && K(p) > 1) { const g = C.exchange(s, side ^ 8); if (g >= 60) r.push({ s, g }); } } return r.sort((a, b) => b.g - a.g); };
  function why(m, score) {
    const f = C.from(m), t = C.to(m), p = C.b[f], sd = p & 8, k = K(p), cap = C.b[t], r = [], early = C.ply < 16, v = C.ev(p, f), capV = cap ? C.ev(cap, t) : 0;
    const was = k > 1 && C.exchange(f, sd ^ 8) >= 60, chk = C.inCheck(), mid = C.col(t) === 4, start = sd ? 0 : 9;
    C.make(m); const st = C.status(), ck = C.inCheck(), loss = k > 1 ? C.exchange(t, sd ^ 8) : 0, gain = capV - loss, aim = [];
    for (const s of C.SQ) { const q = C.b[s]; if (q && (q & 8) !== sd && K(q) > 1 && C.attackersOf(s, sd).includes(t) && C.exchange(s, sd) >= 100) aim.push(s); }
    const an = aim.map(s => P(C.b[s])), th = loss < 60 ? C.threat() : 0, thT = th && TX`威脅下一步「${C.text(th)}」將死對方。`; C.undo();
    if (st === 'mate') return [TX('將死對方，直接獲勝。')]; if (st === 'stuck') return [TX('對方沒有任何棋可走，直接獲勝。')];
    if (score > C.MATE - 200) r.push(TX`再走 ${Math.ceil((C.MATE - score) / 2)} 步就能將死對方。`);
    if (cap) r.push(gain >= 60 ? loss ? TX`吃掉${P(cap)}，就算被吃回來還是賺。` : TX`吃掉${P(cap)}，對方吃不回來。` : gain > -60 ? TX`用${P(p)}換掉對方的${P(cap)}，價值差不多。` : TX`放棄${P(p)}吃${P(cap)}，換取後面的攻勢。`);
    if (thT) r.push(thT); else if (aim.length > 1 && loss < 60) r.push(TX`同時攻擊${an.slice(0, 2).join(TX('和'))}，對方很難兩邊都救。`); else if (ck) r.push(TX('將軍，對方必須先處理。')); else if (aim.length && loss < 60 && !(early && k === 6 && mid)) r.push(TX`攻擊對方的${an[0]}。`);
    if (chk) r.push(TX('解除對方的將軍。')); else if (was && loss < 60 && !cap) r.push(TX`原本的${P(p)}會被吃掉，這樣就安全了。`);
    if (!cap && !chk) {
      if (k === 6 && mid && early) r.push(TX('叫「中炮」，對準對方的王，從中路施壓。'));
      else if (k === 4 && early && C.row(f) === start) r.push(TX`把${P(p)}跳出來，也順便保護中路的${P(7 | sd)}。`);
      else if (k === 5 && early && (C.row(f) === start || C.col(f) % 8 === 0)) r.push(TX`${P(p)}是最強的棋子，要早點走到開闊的直線。`);
      else if (k === 7 && early && !ck) r.push(TX('往前推一步，讓後面的馬有路可走。'));
      else if (k === 7 && C.own(f, sd) && !C.own(t, sd)) r.push(TX('過河了！之後可以左右走，威力變大。'));
      else if (k === 7 && !C.own(t, sd) && !r.length) r.push(TX('繼續逼近對方的九宮。'));
      else if (k === 3 && !r.length) r.push(TX('讓兩隻象互相保護，中路更穩。'));
      else if (k === 2 && !r.length) r.push(TX('加強九宮的防守。'));
      else if (k === 6 && C.row(t) === start && !r.length) r.push(TX('炮退到後面，可以隔著自己的棋子發揮威力。'));
    }
    if (!r.length) r.push(TX`讓${P(p)}站到更有用的位置，而且沒有留下漏洞。`); return r.slice(0, 2);
  }
  const bal = v => { const a = Math.abs(v), w = cfg.foe === 'two' ? v > 0 ? SIDE[C.stm >> 3] : SIDE[C.stm >> 3 ^ 1] : v > 0 ? TX('你') : TX('對方'); return a > C.MATE - 200 ? TX`${w}已經有將死的走法` : a < 60 ? TX('雙方差不多') : a < 180 ? TX`${w}稍微占優` : a < 450 ? TX`${w}明顯占優` : TX`${w}大幅領先`; };

  /* ---------- 畫面 ---------- */
  function shell() {
    const L = (a, b, c, d) => `<line x1="${a * 10 + 5}" y1="${b * 10 + 10}" x2="${c * 10 + 5}" y2="${d * 10 + 10}"/>`; let g = '';
    for (let j = 0; j < 10; j++) g += L(0, j, 8, j); for (let i = 0; i < 9; i++) g += i % 8 ? L(i, 0, i, 4) + L(i, 5, i, 9) : L(i, 0, i, 9); for (const a of [0, 7]) g += L(3, a, 5, a + 2) + L(5, a, 3, a + 2);
    root.innerHTML = TX`<div class="bar"><button class="ic" data-a="home">返回</button><h2>大盤象棋</h2><div class="seg"><button data-mode="1">指導</button><button data-mode="0">正常</button></div><button class="ic" data-a="menu">選單</button></div>
    <div class="play"><div><div class="who" data-who="t"></div><div class="xb"><svg class="grid" viewBox="0 0 90 105" aria-hidden="true"><rect class="river" x="5" y="50" width="80" height="10"/><g>${g}</g><text x="22" y="57">楚河</text><text x="68" y="57">漢界</text></svg><div class="xc"></div><div class="xp"></div><svg class="arrow" viewBox="0 0 90 105" aria-hidden="true"></svg><div class="fx"></div></div><div class="who" data-who="b"></div></div>
    <div class="side"><div class="say" aria-live="polite"></div><div class="acts"></div><details class="log"><summary>棋譜</summary><ol></ol></details></div></div><dialog data-d="new"></dialog><dialog data-d="menu"></dialog><dialog data-d="rule"></dialog>`;
    root.onclick = click; $('[data-d=new]').addEventListener('cancel', () => { if (!started) location.hash = ''; });
  }
  const xy = s => flip ? [8 - C.col(s), 9 - C.row(s)] : [C.col(s), C.row(s)], sqAt = (x, y) => y < 0 || y > 9 || x < 0 || x > 8 ? -1 : flip ? C.at(9 - y, 8 - x) : C.at(y, x);
  const pos = (x, y) => `translate(${x * 100}%,${(y + .5) * 100}%)`, tr = s => pos(...xy(s));
  function drawCells() {
    const can = sel >= 0 && cfg.guide ? C.legal().filter(m => C.from(m) === sel) : [], last = moves.length ? [C.sq(moves[moves.length - 1]), C.sq(moves[moves.length - 1].slice(2))] : [], chk = C.inCheck() ? C.king[C.stm >> 3] : -1; let h = '', a = '';
    for (let y = 0; y < 10; y++) for (let x = 0; x < 9; x++) { const s = sqAt(x, y), p = C.b[s]; h += TX`<button class="${['pt', last.includes(s) && 'last', s === sel && 'sel', s === chk && 'chk'].filter(Boolean).join(' ')}" data-s="${s}" aria-label="${p ? SIDE[p >> 3] + P(p) : TX('空位')}，第 ${y + 1} 列第 ${x + 1} 行"></button>`; }
    const fs = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.s; $('.xc').innerHTML = h; if (fs) { const e = $(`.pt[data-s="${fs}"]`); e && e.focus({ preventScroll: true }); }
    for (const m of can) { const [x, y] = xy(C.to(m)), X = x * 10 + 5, Y = y * 10 + 10; a += C.flag(m) ? `<ellipse cx="${X}" cy="${Y}" rx="4.9" ry="4.5" fill="none" stroke="#E2432C" stroke-width="1"/>` : `<circle cx="${X}" cy="${Y}" r="1.7" fill="#FFF6D6" stroke="#2F4A44" stroke-width=".5"/>`; }
    if (cfg.guide) for (const s of risks) { const [x, y] = xy(s); a += `<g transform="translate(${x * 10 + 8.6},${y * 10 + 7})"><circle r="1.9" fill="#C8321F"/><path d="M0 -1.1V.2M0 1v.05" stroke="#fff" stroke-width=".7" stroke-linecap="round"/></g>`; }
    if (mark) { const [x1, y1] = xy(mark[0]), [x2, y2] = xy(mark[1]), A = x1 * 10 + 5, B = y1 * 10 + 10, X = x2 * 10 + 5, Y = y2 * 10 + 10, g = Math.atan2(Y - B, X - A), q = (l, o) => `${X - Math.cos(g + o) * l},${Y - Math.sin(g + o) * l}`; a += `<line x1="${A}" y1="${B}" x2="${X - Math.cos(g) * 4}" y2="${Y - Math.sin(g) * 4}" stroke="${mark[2]}" stroke-width="1.8" stroke-linecap="round" opacity=".92"/><polygon points="${X + Math.cos(g)},${Y + Math.sin(g)} ${q(5, .5)} ${q(5, -.5)}" fill="${mark[2]}"/>`; }
    $('.arrow').innerHTML = a;
    for (const s in els) { const n = cfg.guide && risks.includes(+s) ? 1 : 0, p = C.b[s]; if (p && els[s].mood !== n) { els[s].mood = n; els[s].innerHTML = art(p, n); } }
  }
  function drawPieces() { els = {}; $('.xp').innerHTML = ''; for (const s of C.SQ) if (C.b[s]) { const d = document.createElement('div'); d.className = 'xq'; d.mood = 0; d.innerHTML = art(C.b[s]); d.style.transform = tr(s); d.style.zIndex = xy(s)[1] + 1; $('.xp').append(d); els[s] = d; } }
  function drawInfo() {
    root.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(!!+b.dataset.mode === cfg.guide)));
    const have = [0, 1].map(() => [0, 1, 2, 2, 2, 2, 2, 5]); for (const s of C.SQ) if (C.b[s]) have[C.b[s] >> 3][K(C.b[s])]--;
    for (const q of ['t', 'b']) {
      const c = (q === 'b') === flip ? 1 : 0, foe = c ^ 1, e = $(`[data-who=${q}]`); let l = ''; for (const k of [5, 6, 4, 3, 2, 7]) for (let i = 0; i < have[foe][k]; i++) l += `<i class="chip ${foe ? 'k' : 'r'}">${P(k | foe << 3)}</i>`;
      const nm = cfg.foe === 'two' ? SIDE[c] : c === me ? TX`你（${SIDE[c]}）` : TX`電腦 ${LV[cfg.level]}（${SIDE[c]}）`; e.className = 'who' + (!over && C.stm >> 3 === c ? ' on' : ''); e.innerHTML = `<i class="turn"></i>${nm}<span class="lost">${l}</span>`;
    }
    const g = cfg.guide; $('.acts').innerHTML = over ? TX`<button data-a="new">再下一盤</button>${g ? TX('<button data-a="undo">悔棋</button>') : ''}` : g ? TX`<button data-a="hint" ${busy || !human() || guard ? 'disabled' : ''}>提示</button><button data-a="undo" ${moves.length && (cfg.foe === 'two' || moves.length > me) ? '' : 'disabled'}>悔棋</button><button data-a="rule">規則</button>` : TX('<button data-a="resign">認輸</button><button data-a="new">重新開始</button>');
  }
  function drawSay() {
    let h = say; const e = $('.say'); e.classList.toggle('warn', !!guard);
    if (!h) {
      if (over) h = over; else if (busy) h = TX('<p class="hd">電腦思考中…</p>'); else {
        const ck = C.inCheck(); h = TX`<p class="hd">輪到${cfg.foe === 'two' ? SIDE[C.stm >> 3] : TX('你')}${ck ? TX('，被將軍了') : ''}</p>`;
        if (cfg.guide) h += ck ? TX('<p>四種解法：移開王、擋住中間、吃掉將軍的棋子；被炮將軍時，也可以把中間那顆棋子移走。</p>') : risks.length ? TX`<p>嚇到的動物有危險：${risks.slice(0, 2).map(where).join(TX('、'))}可能會被吃掉。</p>` : moves.length < 2 ? TX('<p>點一顆棋子看看它能走到哪。開局常見的走法是把炮移到中路，或先跳馬。</p>') : TX('<p>走之前先看一眼：對方上一步想做什麼？</p>');
      }
    } e.innerHTML = h;
  }
  function drawLog() { const c = XiangqiCore(), l = []; for (const u of moves) { const m = c.parse(u); l.push(c.text(m)); c.make(m); } let h = ''; for (let i = 0; i < l.length; i += 2) h += `<li><span>${l[i]}</span> <span>${l[i + 1] || ''}</span></li>`; $('.log ol').innerHTML = h; }
  function refresh() { risks = cfg.guide && !over && !busy && human() ? hanging(C.stm).map(x => x.s) : []; drawCells(); drawInfo(); drawSay(); }
  function endText() {
    const s = C.status(); if (s === 'play' || s === 'check') return null; const win = s === 'perpR' ? 1 : s === 'perpB' ? 0 : s === 'mate' || s === 'stuck' ? C.stm >> 3 ^ 1 : -1;
    const ex = { mate: TX('王被攻擊，而且怎麼走都解不開。'), stuck: TX('困斃：輪到走的一方沒有任何棋可走，算輸。'), perpR: TX('紅方一直重複將軍（長將），判輸。'), perpB: TX('黑方一直重複將軍（長將），判輸。'), material: TX('雙方都沒有能過河進攻的棋子了。'), sixty: TX('連續六十回合沒有吃子。'), repeat: TX('同樣的局面出現了三次。') }[s];
    return win < 0 ? TX`<p class="hd">和局</p><p>${ex}</p>` : `<p class="hd">${s === 'mate' ? TX('將死，') : ''}${cfg.foe === 'two' ? SIDE[win] + TX('獲勝') : win === me ? TX('你贏了！') : TX('電腦獲勝')}</p><p>${ex}</p>`;
  }

  /* ---------- 動畫和聲音 ---------- */
  function snd(type) { // 木頭敲擊聲
    if (!cfg.sound) return; try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)(); const hit = (f, v, at, d) => { const t = audio.currentTime + at, o = audio.createOscillator(), g = audio.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .55, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + d); };
      if (type === 'pop') { hit(620, .28, 0, .09); hit(930, .16, .07, .1); hit(330, .2, .3, .12); } else { hit(340, .34, 0, .08); hit(810, .1, 0, .04); }
    } catch { }
  }
  const run = (e, k, o) => e.animate(k, Object.assign({ fill: 'forwards', easing: 'ease-in-out' }, o)).finished.catch(() => { });
  async function animate(m, cp) {
    const f = C.from(m), t = C.to(m), e = els[f], v = cp ? els[t] : null; delete els[f]; els[t] = e; const A = tr(f), B = tr(t), [x1, y1] = xy(f), [x2, y2] = xy(t);
    if (!calm() && !document.hidden) {
      e.style.zIndex = 40; const n = Math.hypot(x2 - x1, y2 - y1), up = (K(C.b[t]) === 6 && cp) ? 1.5 : .35 + n * .06, d = 260 + n * 45;
      if (v) { v.innerHTML = art(cp, 2); }
      await run(e, [{ transform: A }, { transform: pos((x1 + x2) / 2, (y1 + y2) / 2 - up) + ' scale(1.1)' }, { transform: B }], { duration: d });
      if (v) { snd('pop'); v.style.zIndex = 50; const w = x2 < 4.5 ? 1 : -1; run(v, [{ transform: B, opacity: 1 }, { transform: pos(x2 + w * .9, y2 - 1.5) + ` rotate(${w * 150}deg)`, opacity: 1, offset: .45 }, { transform: pos(x2 + w * 1.9, y2 + 1.2) + ` rotate(${w * 380}deg) scale(.8)`, opacity: 0 }], { duration: 760, easing: 'ease-out' }).then(() => v.remove()); } else snd('put');
      await run(e, [{ transform: B + ' scale(1.07,.92)' }, { transform: B }], { duration: 110 });
    } else if (v) v.remove();
    e.getAnimations().forEach(a => a.cancel()); e.style.transform = B; e.style.zIndex = y2 + 1;
  }

  /* ---------- 流程 ---------- */
  async function doMove(m) {
    const g = gen, cp = C.b[C.to(m)], u = C.uci(m); sel = -1; mark = null; say = null; busy = true; risks = []; drawCells(); C.make(m); moves.push(u); store(); drawInfo();
    await animate(m, cp); if (g !== gen) return false; over = endText(); busy = false; drawLog(); store(); return true;
  }
  async function playHuman(m) {
    if (!await doMove(m)) return; if (over) return refresh();
    if (cfg.guide) {
      const g = gen; busy = true; say = TX('<p class="hd">看看這步有沒有漏洞…</p>'); refresh(); const r = await ask({ type: 'review', ms: 700 }); if (g !== gen) return; busy = false; say = null;
      const was = Math.min(r.score, 1500), now = Math.min(r.played, 1500), drop = was - now;
      if (cfg.guide && drop >= 130 && !(now > 700) && !(was < -900)) {
        const last = C.undo(), bd = desc(r.best), bw = why(r.best, r.score)[0]; C.make(last); const x = r.reply; let bad = TX('這步會讓你落後。');
        if (x) mark = [C.from(x), C.to(x), '#C8321F'];
        if (r.played < -C.MATE + 200) bad = TX('這樣走，對方接下來有機會將死你。');
        else if (x && C.flag(x) && C.exchange(C.to(x), C.stm) >= 60) bad = TX`對方可以用${P(C.b[C.from(x)])}吃掉你${where(C.to(x))}。`;
        else if (x) bad = TX`對方有一步厲害的回應：${C.text(x)}。${why(x, 0)[0]}`;
        guard = { best: TX`<p class="hd">可以考慮：${bd}</p><p>${bw}</p>`, arrow: [C.from(r.best), C.to(r.best), '#F4BC3B'] };
        say = TX`<p class="hd">${drop > 350 ? TX('等等，這步很危險') : TX('這步可能會吃虧')}</p><p>${bad}</p><div class="row"><button data-a="back">收回重走</button><button class="q" data-a="keep">照樣走</button></div>`; busy = true; refresh(); return;
      }
    } next();
  }
  async function next() {
    guard = null; mark = null; if (over || human()) { busy = false; say = null; return refresh(); }
    const g = gen; busy = true; say = null; refresh(); const t0 = Date.now(), m = await ask({ type: 'move', level: cfg.level }); if (g !== gen) return; await wait(Math.max(0, 450 - (Date.now() - t0))); if (g !== gen) return;
    const txt = cfg.guide ? TX`<p class="hd">電腦：${desc(m)}</p><p>${why(m, 0).join('')}</p>` : null; if (!await doMove(m)) return;
    if (cfg.guide && !over) { say = txt; const h = hanging(C.stm); if (C.inCheck()) say += TX('<p>你被將軍了，要先處理。</p>'); else if (h.length) say += TX`<p>小心${where(h[0].s)}，牠嚇到了。</p>`; } refresh();
  }
  async function hint() {
    const g = gen; busy = true; sel = -1; mark = null; say = TX('<p class="hd">正在找好棋…</p>'); refresh(); const r = await ask({ type: 'hint', ms: 1000 }); if (g !== gen) return; busy = false; const m = r.move;
    mark = [C.from(m), C.to(m), '#F4BC3B']; say = TX`<p class="hd">可以走：${desc(m)}</p><p>${why(m, r.score).join('')}</p><p>目前局勢：${bal(r.score)}。</p>`; refresh();
  }
  function rebuild() { C.load(); for (const u of moves) C.make(C.parse(u)); over = endText(); sel = -1; mark = null; say = null; guard = null; $('.fx').innerHTML = ''; drawPieces(); drawLog(); store(); }
  function undo() { cancel(); if (cfg.foe === 'two') moves.pop(); else { do moves.pop(); while (moves.length && (moves.length & 1) !== me); } rebuild(); next(); }
  const legalTo = s => sel >= 0 ? C.legal().find(m => C.from(m) === sel && C.to(m) === s) : 0;
  function cell(s) {
    if (busy || over || !human()) return; const p = C.b[s]; if (sel >= 0 && s !== sel) { const m = legalTo(s); if (m) return playHuman(m); }
    if (p && (p & 8) === C.stm && s !== sel) {
      sel = s; mark = null; const n = C.legal().some(m => C.from(m) === s); say = cfg.guide ? TX`<p class="hd">${P(p)}（${K(p) === 1 ? p & 8 ? TX('老虎') : TX('獅子') : ANI[K(p)]}）</p><p>${MOVES[K(p)]}</p>${n ? '' : `<p>${C.inCheck() ? TX('被將軍了，動這顆沒有幫助，要換一顆。') : TX('現在沒有地方可以走。')}</p>`}` : null;
    } else { say = sel >= 0 && s !== sel ? TX`<p class="hd">${P(C.b[sel])}不能走到那裡</p><p>${C.inCheck() ? TX('王正被將軍，要先解除。') : cfg.guide ? MOVES[K(C.b[sel])] : TX('換一個位置試試。')}</p>` : null; sel = -1; } refresh();
  }
  // 動物的頭會伸到上一格：點在頭上時，判斷成點那隻動物
  function pick(e, c) {
    const s = +c.dataset.s; if (!e.detail) return cell(s); const r = c.getBoundingClientRect(), fy = (e.clientY - r.top) / r.height, [x, y] = xy(s), b = sqAt(x, y + 1), low = fy > .55;
    if (b >= 0 && C.b[b] && b !== sel) { const mine = (C.b[b] & 8) === C.stm, hitB = mine || legalTo(b); if (hitB && !legalTo(s) && !C.b[s] && fy > .2) return cell(b); if (hitB && low && legalTo(b)) return cell(b); if (mine && low && !legalTo(s) && !(C.b[s] && (C.b[s] & 8) === C.stm && fy < .8)) return cell(b); } cell(s);
  }

  /* ---------- 選單 ---------- */
  const opts = (n, t, l) => `<fieldset><legend>${t}</legend><div class="opts">${l.map(([v, x]) => `<label><input type="radio" name="${n}" value="${v}" ${String(cfg[n]) === String(v) ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div></fieldset>`, lvl = LV.slice(1).map((x, i) => [i + 1, x]);
  function ask4new() {
    const d = $('[data-d=new]'); d.innerHTML = TX`<h3>新的一盤</h3><form>${opts('foe', TX('對手'), [['ai', TX('電腦')], ['two', TX('旁邊的人')]])}<div class="ai">${opts('level', TX('電腦難度'), lvl)}<p class="hint"></p>${opts('color', TX('你拿'), [['r', TX('紅棋（先走）')], ['b', TX('黑棋')], ['x', TX('隨機')]])}</div>${opts('guide', TX('模式'), [['true', TX('指導')], ['false', TX('正常')]])}<p class="hint gd"></p><button class="big">開始</button><button type="button" class="plain" data-x>取消</button></form>`;
    const F = d.querySelector('form'), up = () => { d.querySelector('.ai').hidden = F.foe.value === 'two'; d.querySelector('.hint').textContent = LVT[+F.level.value]; d.querySelector('.gd').textContent = F.guide.value === 'true' ? TX('顯示走法、給提示、走錯會提醒，也能悔棋。快被吃掉的動物會露出嚇到的表情。') : TX('沒有提示，也不能悔棋。'); };
    F.onchange = up; up(); d.querySelector('[data-x]').onclick = () => { d.close(); if (!started) location.hash = ''; };
    F.onsubmit = e => { e.preventDefault(); Object.assign(cfg, { foe: F.foe.value, level: +F.level.value, color: F.color.value, guide: F.guide.value === 'true' }); me = cfg.color === 'x' ? Math.random() < .5 ? 0 : 1 : cfg.color === 'b' ? 1 : 0; if (cfg.foe === 'two') me = 0; flip = me === 1; d.close(); cancel(); moves = []; started = true; rebuild(); next(); }; if (!d.open) d.showModal();
  }
  function menu() {
    const d = $('[data-d=menu]'); d.innerHTML = TX`<h3>選單</h3><form>${cfg.foe === 'ai' ? opts('level', TX('電腦難度'), lvl) : ''}${opts('sound', TX('音效'), [['true', TX('開')], ['false', TX('關')]])}${BGM.menu()}${I18N.menu()}</form><button class="big" data-m="close">回到棋盤</button><button class="plain" data-m="flip">翻轉棋盤</button><button class="plain" data-m="rule">規則說明</button><button class="plain" data-m="new">開新的一盤</button>${QUIT.btn}`;
    d.querySelector('form').onchange = e => { if (BGM.change(e) || I18N.change(e)) return; const { name: n, value: v } = e.target; cfg[n] = n === 'level' ? +v : v === 'true'; store(); drawInfo(); };
    d.onclick = e => { const b = e.target.closest('[data-m]'); if (!b || !QUIT(b)) return; d.close(); if (b.dataset.m === 'quit') { started = false; store(); location.hash = ''; return; } const a = b.dataset.m; if (a === 'flip') { flip = !flip; for (const s in els) { els[s].style.transform = tr(+s); els[s].style.zIndex = xy(+s)[1] + 1; } store(); drawCells(); drawInfo(); } if (a === 'rule') rules(); if (a === 'new') ask4new(); }; d.showModal();
  }
  function rules() {
    const d = $('[data-d=rule]'); d.innerHTML = TX`<h3>規則</h3><p>目標是將死對方的王。對方沒有任何棋可走時（困斃），也算你贏。</p><h4>棋子走法</h4><div class="know wide">${[1, 5, 6, 4, 3, 2, 7].map(k => TX`<span class="pair">${art(k)}${art(k | 8)}</span><p><b>${P(k)}／${P(k | 8)}</b>${PTS[k] ? TX`（${PTS[k]}）` : ''}　${MOVES[k]}</p>`).join('')}</div>
    <h4>怎麼看棋譜</h4><p>「炮二平五」是把第二路的炮橫移到第五路。直線叫「路」，各自從自己的右手邊數起，紅方用國字，黑方用數字。「進」是往前，「退」是往後，「平」是橫走。</p><p>車、炮、兵和王的最後一個字是走幾格；馬、象、士則是走到第幾路。</p>
    <h4>和局與判輸</h4><p>同樣的局面出現三次、六十回合沒有吃子，或雙方都沒有能進攻的棋子，算和局。但如果是其中一方一直重複將軍（長將），那一方判輸。</p><button class="big">知道了</button>`;
    d.querySelector('.big').onclick = () => d.close(); d.showModal(); d.scrollTop = 0;
  }
  function click(e) {
    const c = e.target.closest('.pt'); if (c) return pick(e, c);
    const md = e.target.closest('[data-mode]'); if (md) { cfg.guide = !!+md.dataset.mode; store(); if (!cfg.guide) { mark = null; say = null; if (guard) return next(); } if (busy) return drawInfo(); say = null; return refresh(); }
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a;
    if (a === 'home') location.hash = ''; else if (a === 'menu') menu(); else if (a === 'new') ask4new(); else if (a === 'rule') rules(); else if (a === 'hint') hint(); else if (a === 'undo') undo(); else if (a === 'keep') next();
    else if (a === 'back') { best = guard; cancel(); moves.pop(); rebuild(); say = TX('<p class="hd">再想想看</p><p>想不到可以看建議，或自己找找別的走法。</p><div class="row"><button data-a="best">看建議</button></div>'); refresh(); }
    else if (a === 'best') { say = best.best; mark = best.arrow; refresh(); }
    else if (a === 'resign') { if (over) return; cancel(); over = TX`<p class="hd">${cfg.foe === 'two' ? SIDE[C.stm >> 3] + TX('認輸') : TX('你認輸了')}</p><p>可以切到指導模式再練一盤。</p>`; say = null; sel = -1; store(); refresh(); }
  }
  function open(el) {
    root = el; shown = true; if (!root.firstChild) shell(); const s = load(); if (s) Object.assign(cfg, s.cfg);
    if (s && s.live) { moves = s.moves; me = s.me; flip = s.flip; started = true; cancel(); rebuild(); next(); } else { moves = []; started = false; over = null; cancel(); rebuild(); refresh(); ask4new(); }
  }
  function close() { if (!shown) return; shown = false; store(); cancel(); root.querySelectorAll('dialog[open]').forEach(d => d.close()); }
  return { open, close, saved, art, again: () => ask4new() };
})();
