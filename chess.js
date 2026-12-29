/* 西洋棋的畫面、指導模式和動畫。棋子是穿布偶裝的小孩 */
const ChessGame = (() => {
  'use strict';
  const C = ChessCore(), KEY = 'qipai-chess';
  const N = ['', TX('士兵'), TX('騎士'), TX('主教'), TX('城堡'), TX('皇后'), TX('國王')], SIDE = [TX('白方'), TX('黑方')];
  const LV = ['', TX('新手'), TX('初級'), TX('中級'), TX('高級'), TX('最強')];
  const LVT = ['', TX('常常走錯，適合第一次下棋'), TX('會看一步，偶爾失誤'), TX('不太送子，會抓你的漏洞'), TX('想一秒左右，很少失誤'), TX('想三秒左右，全力對付你')];
  const MOVES = ['', TX('往前走一格，第一步可以走兩格；吃子要斜前方一格。'), TX('走「日」字：直走兩格再橫一格，而且可以跳過別的棋子。'), TX('沿著斜線走，距離不限，所以永遠留在同一種顏色的格子。'), TX('直走或橫走，距離不限。'), TX('直、橫、斜都能走，距離不限，是最強的棋子。'), TX('每個方向都能走一格，不能走到會被吃的地方。')];
  let root, cfg = { foe: 'ai', color: 'w', level: 2, guide: true, sound: true }, moves = [], me = 0, flip = false, started = false;
  let sel = -1, mark = null, risks = [], say = null, busy = false, over = null, gen = 0, worker, jobs = new Map(), jid = 0, els = {}, shown = false, guard = null, audio;
  const $ = s => root.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms));
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify({ cfg, moves, me, flip, live: started && !over })); } catch { } };
  const saved = () => { const s = load(); return !!(s && s.live && s.moves.length); };
  const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  const human = () => cfg.foe === 'two' || C.stm >> 3 === me;

  /* 電腦在背景思考，畫面才不會卡住 */
  function ask(q) {
    q = Object.assign({ fen: C.START, moves: moves.slice() }, q);
    return new Promise(res => {
      const id = ++jid, direct = () => setTimeout(() => res(ChessCore().task(Object.assign(q, { ms: Math.min(q.ms || 500, 500) }))), 30);
      try {
        if (worker === undefined) {
          worker = new Worker(URL.createObjectURL(new Blob([I18N.prelude() + `const C=(${ChessCore.toString()})();onmessage=e=>postMessage({id:e.data.id,r:C.task(e.data.q)})`], { type: 'text/javascript' })));
          worker.onmessage = e => { const j = jobs.get(e.data.id); if (j) { jobs.delete(e.data.id); j.res(e.data.r); } };
          worker.onerror = () => { worker = null; const old = [...jobs.values()]; jobs.clear(); old.forEach(j => j.direct()); };
        }
        if (!worker) return direct();
        jobs.set(id, { res, direct }); worker.postMessage({ id, q });
      } catch { worker = null; direct(); }
    });
  }
  function cancel() { gen++; if (worker && jobs.size) { worker.terminate(); worker = undefined; } jobs.clear(); busy = false; guard = null; }

  /* ---------- 指導：把棋步翻成白話 ---------- */
  const P = p => N[p & 7], at = s => C.name(s);
  const desc = m => C.flag(m) & C.CASTLE ? (C.to(m) > C.from(m) ? TX('短入堡（國王往右兩格）') : TX('長入堡（國王往左兩格）')) : TX`${P(C.b[C.from(m)])} ${at(C.from(m))} 走到 ${at(C.to(m))}`;
  function hanging(side) { // side 方有哪些棋子會被白吃或虧著吃
    const r = []; for (let s = 0; s < 120; s++) if (!(s & 0x88) && C.b[s] && (C.b[s] & 8) === side && (C.b[s] & 7) < 6) { const g = C.exchange(s, side ^ 8); if (g >= 90) r.push({ s, g }); } return r.sort((a, b) => b.g - a.g);
  }
  function why(m, score) { // 輪到走的一方，這步的用意
    const f = C.from(m), t = C.to(m), fl = C.flag(m), p = C.b[f], me8 = p & 8, k = p & 7, r = [], early = C.full <= 12;
    const was = k < 6 && C.exchange(f, me8 ^ 8) >= 90, cap = fl & C.CAP ? (fl & C.EP ? 1 : C.b[t] & 7) : 0, checked = C.inCheck();
    C.make(m); const st = C.status(), ck = C.inCheck(), loss = k < 6 ? C.exchange(t, me8 ^ 8) : 0, gain = (cap ? C.VAL[cap] : 0) - loss;
    const aim = []; for (let s = 0; s < 120; s++) if (!(s & 0x88) && C.b[s] && (C.b[s] & 8) !== me8) { const q = C.b[s] & 7; if (C.attackersOf(s, me8).includes(t) && (q === 6 || C.VAL[q] > C.VAL[k] || C.exchange(s, me8) >= 90)) aim.push(s); }
    const aimN = aim.map(s => P(C.b[s])), th = loss < 90 ? C.threat() : 0, thT = th && TX`威脅下一步用${P(C.b[C.from(th)])}走到 ${at(C.to(th))} 將死對方。`; C.undo();
    if (st === 'mate') return [TX('將死對方，直接獲勝。')];
    if (score > C.MATE - 200) r.push(TX`再走 ${Math.ceil((C.MATE - score) / 2)} 步就能將死對方。`);
    if (C.promo(m)) r.push(TX`士兵走到底線，升變成${N[C.promo(m)]}。`);
    if (cap) { if (gain >= 90) r.push(loss > 0 ? TX`吃掉${N[cap]}，就算被吃回來還是賺。` : TX`吃掉${N[cap]}，對方吃不回來。`); else if (gain > -60) r.push(TX`用${N[k]}換掉對方的${N[cap]}，價值差不多。`); else r.push(TX`放棄${N[k]}吃${N[cap]}，換取後面的攻勢。`); }
    if (thT) r.push(thT);
    else if (aim.length > 1 && loss < 90) r.push(TX`同時攻擊${aimN.slice(0, 3).join(TX('和'))}，對方很難兩邊都救。`);
    else if (ck) r.push(TX('將軍，對方必須先處理國王。'));
    else if (aim.length === 1 && loss < 90) r.push(TX`攻擊對方的${aimN[0]}。`);
    if (checked) r.push(TX('解除對方的將軍。')); else if (was && loss < 90 && !cap) r.push(TX`原本的${N[k]}會被吃掉，這樣就安全了。`);
    if (fl & C.CASTLE) r.push(TX('國王躲到角落比較安全，城堡也跟著出來。'));
    else if (early && !cap) {
      if ((k === 2 || k === 3) && f >> 4 === (me8 ? 7 : 0)) r.push(TX`把${N[k]}帶出來參戰，也離入堡更近。`);
      else if (k === 1 && (t & 7) > 2 && (t & 7) < 5) r.push(TX('占住中央，也幫後面的棋子開路。'));
      else if (k === 1 && (t & 7) > 1 && (t & 7) < 6) r.push(TX('從旁邊支援中央。'));
    } else if (k === 1 && !cap && !C.promo(m) && (me8 ? t >> 4 <= 3 : t >> 4 >= 4)) r.push(TX('士兵離底線更近，走到底就能升變。'));
    else if (k === 4 && !cap && (t & 7) !== (f & 7)) { let open = true; for (let i = 0; i < 8; i++) if (C.b[i * 16 + (t & 7)] === (1 | me8)) open = false; if (open) r.push(TX('城堡放在沒有自己士兵擋住的直線上，力量最大。')); }
    else if (k === 6 && early === false && !checked) r.push(TX('棋子變少後，國王也要出來幫忙。'));
    if (!r.length) r.push(TX`讓${N[k]}站到更有用的位置，而且沒有留下漏洞。`);
    return r.slice(0, 2);
  }
  const bal = v => { const a = Math.abs(v), w = v > 0 ? TX('你') : TX('對方'); return a > C.MATE - 200 ? TX`${w}已經有將死的走法` : a < 60 ? TX('雙方差不多') : a < 180 ? TX`${w}稍微占優` : a < 450 ? TX`${w}明顯占優` : TX`${w}大幅領先`; };
  const find = u => C.parse(u);

  /* ---------- 畫面 ---------- */
  function shell() {
    root.innerHTML = TX`<div class="bar"><button class="ic" data-a="home">返回</button><h2>西洋棋</h2><div class="seg"><button data-mode="1">指導</button><button data-mode="0">正常</button></div><button class="ic" data-a="menu">選單</button></div>
    <div class="play"><div><div class="who" data-who="t"></div><div class="board"><div class="cells"></div><div class="pcs"></div><svg class="arrow" viewBox="0 0 80 80" aria-hidden="true"></svg><div class="fx"></div></div><div class="who" data-who="b"></div></div>
    <div class="side"><div class="say" aria-live="polite"></div><div class="acts"></div><details class="log"><summary>棋譜</summary><ol></ol></details></div></div>
    <dialog id="dNew"></dialog><dialog id="dMenu"></dialog><dialog id="dRule"></dialog><dialog id="dProm"></dialog>`;
    root.onclick = click;
    $('#dProm').addEventListener('cancel', e => e.preventDefault());
    $('#dNew').addEventListener('cancel', () => { if (!started) location.hash = ''; });
  }
  const xy = s => { const f = s & 7, r = s >> 4; return flip ? [7 - f, r] : [f, 7 - r]; };
  const tr = s => { const [x, y] = xy(s); return `translate(${x * 100}%,${y * 100}%)`; };
  function drawCells() {
    const can = sel >= 0 && cfg.guide ? C.legal().filter(m => C.from(m) === sel) : [], last = moves.length ? lastMove() : null, chk = C.inCheck() ? C.king[C.stm >> 3] : -1; let h = '';
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const r = flip ? y : 7 - y, f = flip ? 7 - x : x, s = r * 16 + f, p = C.b[s], m = can.find(q => C.to(q) === s);
      const c = ['cell', (r + f) & 1 ? '' : 'd', last && (s === last[0] || s === last[1]) ? 'last' : '', s === sel ? 'sel' : '', s === chk ? 'chk' : '', m ? 'can' : '', m && C.flag(m) & C.CAP ? 'eat' : '', risks.includes(s) && !m ? 'risk' : ''].filter(Boolean).join(' ');
      h += `<button class="${c}" data-s="${s}" aria-label="${at(s)} ${p ? SIDE[p >> 3] + P(p) : TX('空格')}">${y === 7 ? `<span class="co f">${'abcdefgh'[f]}</span>` : ''}${x === 0 ? `<span class="co r">${r + 1}</span>` : ''}</button>`;
    }
    const fo = document.activeElement, fs = fo && fo.dataset && fo.dataset.s; $('.cells').innerHTML = h; if (fs) { const e = $(`.cell[data-s="${fs}"]`); e && e.focus({ preventScroll: true }); }
    let a = ''; if (mark) { const [x1, y1] = xy(mark[0]), [x2, y2] = xy(mark[1]), X1 = x1 * 10 + 5, Y1 = y1 * 10 + 5, X2 = x2 * 10 + 5, Y2 = y2 * 10 + 5, g = Math.atan2(Y2 - Y1, X2 - X1), q = (l, o) => `${X2 - Math.cos(g + o) * l},${Y2 - Math.sin(g + o) * l}`; a = `<line x1="${X1}" y1="${Y1}" x2="${X2 - Math.cos(g) * 4}" y2="${Y2 - Math.sin(g) * 4}" stroke="${mark[2]}" stroke-width="1.8" stroke-linecap="round" opacity=".9"/><polygon points="${X2 + Math.cos(g)},${Y2 + Math.sin(g)} ${q(5, .5)} ${q(5, -.5)}" fill="${mark[2]}"/>`; }
    $('.arrow').innerHTML = a;
  }
  const lastMove = () => { const u = moves[moves.length - 1]; return [C.sq(u), C.sq(u.slice(2))]; };
  function drawPieces() { els = {}; const box = $('.pcs'); box.innerHTML = ''; for (let s = 0; s < 120; s++) if (!(s & 0x88) && C.b[s]) addPiece(s, C.b[s]); }
  function addPiece(s, p) { const d = document.createElement('div'); d.className = 'pc'; d.innerHTML = PIECE_ART(p); d.style.transform = tr(s); $('.pcs').append(d); els[s] = d; return d; }
  function drawInfo() {
    
    root.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(!!+b.dataset.mode === cfg.guide)));
    const have = [[0, 8, 2, 2, 2, 1], [0, 8, 2, 2, 2, 1]], pt = [0, 0], PV = [0, 1, 3, 3, 5, 9, 0];
    for (let s = 0; s < 120; s++) if (!(s & 0x88) && C.b[s]) { const p = C.b[s]; pt[p >> 3] += PV[p & 7]; if ((p & 7) < 6) have[p >> 3][p & 7]--; }
    for (const pos of ['t', 'b']) {
      const c = (pos === 'b') === flip ? 1 : 0, e = $(`[data-who=${pos}]`), foe = c ^ 1; let l = ''; for (let k = 5; k > 0; k--) for (let i = 0; i < have[foe][k]; i++) l += PIECE_ART(k | foe << 3);
      const nm = cfg.foe === 'two' ? SIDE[c] : c === me ? TX`你（${SIDE[c]}）` : TX`電腦 ${LV[cfg.level]}（${SIDE[c]}）`, df = pt[c] - pt[foe];
      e.className = 'who' + (!over && C.stm >> 3 === c ? ' on' : ''); e.innerHTML = `<i class="turn"></i>${nm}<span class="lost">${l}${df > 0 ? TX`<span>多 ${df} 分</span>` : ''}</span>`;
    }
    const g = cfg.guide; $('.acts').innerHTML = over ? TX`<button data-a="new">再下一盤</button>${g ? TX('<button data-a="undo">悔棋</button>') : ''}` : g ? TX`<button data-a="hint" ${busy || !human() || guard ? 'disabled' : ''}>提示</button><button data-a="undo" ${moves.length && (cfg.foe === 'two' || moves.length > me) ? '' : 'disabled'}>悔棋</button><button data-a="rule">規則</button>` : TX`<button data-a="resign">認輸</button><button data-a="new">重新開始</button>`;
  }
  function drawSay() {
    let h = say; const e = $('.say'); e.classList.toggle('warn', !!guard);
    if (!h) {
      if (over) h = over; else if (busy) h = TX('<p class="hd">電腦思考中…</p>');
      else {
        const who = cfg.foe === 'two' ? TX`輪到${SIDE[C.stm >> 3]}` : TX('輪到你'), ck = C.inCheck(); h = `<p class="hd">${who}${ck ? TX('，國王被將軍了') : ''}</p>`;
        if (cfg.guide) h += ck ? TX('<p>三種解法：移開國王、擋住中間，或吃掉將軍的棋子。</p>') : risks.length ? TX`<p>小心，${risks.slice(0, 2).map(s => P(C.b[s]) + TX('（') + at(s) + TX('）')).join(TX('和'))}可能會被吃掉。</p>` : moves.length < 2 ? TX('<p>點一個棋子看看它能走到哪。開局先占中央，再把騎士和主教帶出來。</p>') : TX('<p>走之前先看一眼：對方上一步想做什麼？</p>');
      }
    } e.innerHTML = h;
  }
  function drawLog() { const c = ChessCore(), l = []; for (const u of moves) { const m = c.parse(u); l.push(c.san(m)); c.make(m); } let h = ''; for (let i = 0; i < l.length; i += 2) h += `<li><span>${l[i]}</span> <span>${l[i + 1] || ''}</span></li>`; $('.log ol').innerHTML = h; }
  function refresh() { risks = cfg.guide && !over && !busy && human() ? hanging(C.stm).map(x => x.s) : []; drawCells(); drawInfo(); drawSay(); }
  function endText() {
    const s = C.status(); if (s === 'play' || s === 'check') return null;
    const win = C.stm >> 3 ^ 1; if (s === 'mate') return TX`<p class="hd">將死，${cfg.foe === 'two' ? SIDE[win] + TX('獲勝') : win === me ? TX('你贏了！') : TX('電腦獲勝')}</p><p>${cfg.foe !== 'two' && win !== me ? TX('可以悔棋回去，找找哪一步開始出問題。') : TX('國王被攻擊，而且沒有任何地方可以逃。')}</p>`;
    return TX('<p class="hd">和局</p><p>') + { stalemate: TX('逼和：輪到走的一方沒有棋可走，但國王沒有被將軍。'), material: TX('雙方剩下的棋子都不夠將死對方。'), fifty: TX('連續五十回合沒有吃子，也沒有動士兵。'), repeat: TX('同樣的局面出現了三次。') }[s] + '</p>';
  }

  /* ---------- 動畫和聲音 ---------- */
  function snd(type) {
    if (!cfg.sound) return; try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)(); const t = audio.currentTime, g = audio.createGain(); g.connect(audio.destination);
      if (type === 'chime') { g.disconnect(); [1047, 1319, 1568, 2093].forEach((q, i) => { const o = audio.createOscillator(), v = audio.createGain(), u = t + i * .07; o.frequency.value = q; v.gain.setValueAtTime(.0001, u); v.gain.exponentialRampToValueAtTime(.09, u + .015); v.gain.exponentialRampToValueAtTime(.0001, u + .55); o.connect(v); v.connect(audio.destination); o.start(u); o.stop(u + .6); }); }
      else if (type === 'smash') { const n = audio.sampleRate * .5, bf = audio.createBuffer(1, n, audio.sampleRate), d = bf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); const s = audio.createBufferSource(), f = audio.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1100; s.buffer = bf; s.connect(f); f.connect(g); g.gain.value = .5; s.start(); }
      else { const o = audio.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(type === 'bolt' ? 900 : type === 'step' ? 95 : 260, t); o.frequency.exponentialRampToValueAtTime(type === 'bolt' ? 160 : type === 'step' ? 50 : 120, t + .12); g.gain.setValueAtTime(type === 'bolt' ? .08 : .22, t); g.gain.exponentialRampToValueAtTime(.001, t + .16); o.connect(g); o.start(); o.stop(t + .17); }
    } catch { }
  }
  const run = (e, k, o) => e.animate(k, Object.assign({ fill: 'forwards', easing: 'ease-in-out' }, o)).finished.catch(() => { });
  function drift(s, p, v) { // 娃娃淡出，化成花瓣（白方）或星星（黑方）飄走
    const fx = $('.fx'), [x, y] = xy(s), w = !(p & 8); snd('chime'); const at0 = tr(s);
    run(v, [{ transform: at0, opacity: 1 }, { transform: at0 + ' translateY(-14%) scale(.9)', opacity: 0 }], { duration: 420, easing: 'ease-out' }).then(() => v.remove());
    for (let i = 0; i < 14; i++) {
      const d = document.createElement('div'); d.className = 'bit'; d.innerHTML = PIECE_ART.bit(w); d.style.cssText = `left:${x * 12.5 + 2 + Math.random() * 6}%;top:${y * 12.5 + 2 + Math.random() * 7}%;opacity:0`; fx.append(d);
      const a = (Math.random() * 2 - .6) * 260, b = -(170 + Math.random() * 330), r = Math.random() * 300 - 150, z = .6 + Math.random() * .8;
      run(d, [{ transform: `scale(${z * .4})`, opacity: 0 }, { transform: `translate(${a * .15}%,${b * .25}%) rotate(${r * .3}deg) scale(${z})`, opacity: 1, offset: .25 }, { transform: `translate(${a * .75}%,${b * .65}%) rotate(${r * .7}deg) scale(${z})`, opacity: .9, offset: .65 }, { transform: `translate(${a}%,${b}%) rotate(${r}deg) scale(${z * .7})`, opacity: 0 }], { duration: 950 + Math.random() * 500, delay: i * 18, easing: 'ease-out' }).then(() => d.remove());
    }
  }
  async function animate(m, p, cs, cp) { // 棋盤資料已更新，這裡只處理畫面
    const f = C.from(m), t = C.to(m), e = els[f], v = cs >= 0 ? els[cs] : null; delete els[f]; if (cs >= 0) delete els[cs]; els[t] = e; e.classList.add('up');
    const A = tr(f), B = tr(t), [x1, y1] = xy(f), [x2, y2] = xy(t), dx = x2 - x1, dy = y2 - y1, len = Math.max(Math.abs(dx), Math.abs(dy)), k = p & 7, T = (x, y, s = '') => `translate(${x * 100}%,${y * 100}%) ${s}`;
    if (calm() || document.hidden) { v && v.remove(); }
    else {
      const ranged = v && (k === 3 || k === 5), nx = v ? x2 - dx / len * .72 : x2, ny = v ? y2 - dy / len * .72 : y2;
      const walk = async (fx, fy, tx, ty) => {
        if (k === 2) { snd('step'); await run(e, [{ transform: T(fx, fy) }, { transform: T((fx + tx) / 2, (fy + ty) / 2 - .7, 'scale(1.25) rotate(-6deg)') }, { transform: T(tx, ty) }], { duration: 480 }); }
        else { const n = Math.max(2, Math.round(Math.hypot(tx - fx, ty - fy) * 2)), fr = []; for (let i = 0; i <= n; i++) fr.push({ transform: T(fx + (tx - fx) * i / n, fy + (ty - fy) * i / n - (i % 2 ? .07 : 0), `rotate(${i === 0 || i === n ? 0 : i % 2 ? 6 : -6}deg)`) }); const d = 300 + n * 55; for (let i = 0; i < Math.min(n, 5); i++) setTimeout(() => snd('step'), d / n * i); await run(e, fr, { duration: d, easing: 'linear' }); }
      };
      if (ranged) {
        await run(e, [{ transform: A }, { transform: A + ' scale(1.16)' }], { duration: 220 }); snd('bolt');
        const b = document.createElement('div'), col = p & 8 ? '#F2D27C' : '#F5A98C'; b.className = 'bolt'; b.style.cssText = `left:${x1 * 12.5 + 3.75}%;top:${y1 * 12.5 + 3}%;box-shadow:0 0 12px 6px ${col}`; $('.fx').append(b);
        await run(b, [{ transform: 'translate(0,0) scale(.5)' }, { transform: `translate(${dx * 250}%,${dy * 250}%) scale(1.3)` }], { duration: 140 + len * 45, easing: 'ease-in' }); b.remove(); drift(cs, cp, v); await wait(320); await walk(x1, y1, x2, y2);
      } else {
        await walk(x1, y1, nx, ny);
        if (v) { // 走到面前輕輕一跳，對方就飄走
          await run(e, [{ transform: T(nx, ny) }, { transform: T(nx, ny - .2, 'scale(1.08)') }, { transform: T(nx, ny) }], { duration: 300 });
          drift(cs, cp, v); await wait(240); await run(e, [{ transform: T(nx, ny) }, { transform: B }], { duration: 260 });
        }
      }
    }
    e.getAnimations().forEach(a => a.cancel()); e.style.transform = B; e.classList.remove('up');
  }

  /* ---------- 流程 ---------- */
  async function doMove(m) {
    const g = gen, f = C.from(m), t = C.to(m), p = C.b[f], fl = C.flag(m), cs = fl & C.CAP ? (fl & C.EP ? t + (p & 8 ? 16 : -16) : t) : -1, cp = cs >= 0 ? C.b[cs] : 0, u = C.uci(m);
    sel = -1; mark = null; say = null; busy = true; risks = []; C.make(m); moves.push(u); store(); drawCells(); drawInfo();
    const ro = fl & C.CASTLE ? (t > f ? [t + 1, t - 1] : [t - 2, t + 1]) : null;
    await Promise.all([animate(m, p, cs, cp), ro && (async () => { const e = els[ro[0]]; delete els[ro[0]]; els[ro[1]] = e; if (!calm()) await run(e, [{ transform: tr(ro[0]) }, { transform: tr(ro[1]) }], { duration: 320 }); e.getAnimations().forEach(a => a.cancel()); e.style.transform = tr(ro[1]); })()]);
    if (g !== gen) return false;
    if (C.promo(m)) els[t].innerHTML = PIECE_ART(C.promo(m) | p & 8);
    over = endText(); busy = false; drawLog(); store(); return true;
  }
  async function playHuman(m) {
    const checkIt = cfg.guide; if (!await doMove(m)) return; if (over) return refresh();
    if (checkIt && cfg.guide) {
      const g = gen; busy = true; say = TX('<p class="hd">看看這步有沒有漏洞…</p>'); refresh(); const r = await ask({ type: 'review', ms: 600 }); if (g !== gen) return; busy = false; say = null;
      const was = Math.min(r.score, 1500), now = Math.min(r.played, 1500), drop = was - now;
      if (cfg.guide && drop >= 130 && !(now > 700) && !(was < -900)) {
        const last = C.undo(), bd = desc(r.best), bw = why(r.best, r.score)[0]; C.make(last);
        let bad; const x = r.reply;
        if (r.played < -C.MATE + 200) bad = TX('這樣走，對方接下來有機會將死你。');
        else if (x && C.flag(x) & C.CAP && C.exchange(C.to(x), C.stm) >= 90) { bad = TX`對方可以用${P(C.b[C.from(x)])}吃掉你在 ${at(C.to(x))} 的${P(C.b[C.to(x)])}。`; mark = [C.from(x), C.to(x), '#C8321F']; }
        else if (x) { bad = TX`對方有一步厲害的回應：${desc(x)}。${why(x, 0)[0]}`; mark = [C.from(x), C.to(x), '#C8321F']; }
        else bad = TX('這步會讓你落後。');
        guard = { best: TX`<p class="hd">可以考慮：${bd}</p><p>${bw}</p>`, arrow: [C.from(r.best), C.to(r.best), '#F4BC3B'] };
        say = TX`<p class="hd">${drop > 350 ? TX('等等，這步很危險') : TX('這步可能會吃虧')}</p><p>${bad}</p><div class="row"><button data-a="back">收回重走</button><button class="q" data-a="keep">照樣走</button></div>`; busy = true; refresh(); return;
      }
    } next();
  }
  async function next() {
    guard = null; mark = null; if (over || human()) { busy = false; say = null; return refresh(); }
    const g = gen; busy = true; say = null; refresh(); const t0 = Date.now(), m = await ask({ type: 'move', level: cfg.level }); if (g !== gen) return; await wait(Math.max(0, 450 - (Date.now() - t0))); if (g !== gen) return;
    let txt = null; if (cfg.guide) txt = TX`<p class="hd">電腦：${desc(m)}</p><p>${why(m, 0).join('')}</p>`;
    if (!await doMove(m)) return; if (cfg.guide && !over) { say = txt; risks = hanging(C.stm).map(x => x.s); if (C.inCheck()) say += TX('<p>你的國王被將軍了，要先處理。</p>'); else if (risks.length) say += TX`<p>小心你的${P(C.b[risks[0]])}（${at(risks[0])}）。</p>`; } refresh();
  }
  async function hint() {
    const g = gen; busy = true; sel = -1; mark = null; say = TX('<p class="hd">正在找好棋…</p>'); refresh(); const r = await ask({ type: 'hint', ms: 900 }); if (g !== gen) return; busy = false;
    const m = r.move; mark = [C.from(m), C.to(m), '#F4BC3B']; say = TX`<p class="hd">可以走：${desc(m)}</p><p>${why(m, r.score).join('')}</p><p>目前局勢：${cfg.foe === 'two' ? bal(r.score).replace(TX('你'), TX('這一方')) : bal(r.score)}。</p>`; refresh();
  }
  function rebuild() { C.load(); for (const u of moves) C.make(C.parse(u)); over = endText(); sel = -1; mark = null; say = null; guard = null; $('.fx').innerHTML = ''; drawPieces(); drawLog(); store(); }
  function undo() { cancel(); if (cfg.foe === 'two') moves.pop(); else { do moves.pop(); while (moves.length && (moves.length & 1) !== me); } rebuild(); next(); }
  function cell(s) {
    if (busy || over || !human()) return; const p = C.b[s];
    if (sel >= 0 && s !== sel) {
      const L = C.legal().filter(m => C.from(m) === sel && C.to(m) === s);
      if (L.length === 1) return playHuman(L[0]); if (L.length) return promote(L);
    }
    if (p && (p & 8) === C.stm && s !== sel) {
      sel = s; mark = null; const n = C.legal().filter(m => C.from(m) === s).length;
      say = cfg.guide ? TX`<p class="hd">${P(p)}（${at(s)}）</p><p>${MOVES[p & 7]}</p>${n ? '' : `<p>${C.inCheck() ? TX('國王被將軍，動這個棋子沒有幫助，要換一個。') : TX('它現在沒有地方可以走。')}</p>`}` : null;
    } else { if (sel >= 0 && s !== sel) say = TX`<p class="hd">${P(C.b[sel])}不能走到 ${at(s)}</p><p>${C.inCheck() ? TX('國王正被將軍，要先解除。') : cfg.guide ? MOVES[C.b[sel] & 7] : TX('換一個位置試試。')}</p>`; else say = null; sel = -1; }
    refresh();
  }
  function promote(L) { const d = $('#dProm'); d.innerHTML = TX`<h3>士兵升變</h3><p>選一個棋子，通常選皇后最強。</p><div class="prom">${L.map((m, i) => `<button data-p="${i}" aria-label="${N[C.promo(m)]}">${PIECE_ART(C.promo(m) | C.stm)}${N[C.promo(m)]}</button>`).join('')}</div>`; d.onclick = e => { const b = e.target.closest('[data-p]'); if (b) { d.close(); playHuman(L[+b.dataset.p]); } }; d.showModal(); }

  /* ---------- 選單 ---------- */
  const opts = (n, t, l) => `<fieldset><legend>${t}</legend><div class="opts">${l.map(([v, x]) => `<label><input type="radio" name="${n}" value="${v}" ${String(cfg[n]) === String(v) ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div></fieldset>`;
  const lvl = LV.slice(1).map((x, i) => [i + 1, x]);
  function ask4new() {
    const d = $('#dNew'); d.innerHTML = TX`<h3>新的一盤</h3><form>${opts('foe', TX('對手'), [['ai', TX('電腦')], ['two', TX('旁邊的人')]])}<div class="ai">${opts('level', TX('電腦難度'), lvl)}<p class="hint"></p>${opts('color', TX('你拿'), [['w', TX('白棋（先走）')], ['b', TX('黑棋')], ['r', TX('隨機')]])}</div>${opts('guide', TX('模式'), [['true', TX('指導')], ['false', TX('正常')]])}<p class="hint gd"></p><button class="big">開始</button><button type="button" class="plain" data-x>取消</button></form>`;
    const F = d.querySelector('form'), up = () => { d.querySelector('.ai').hidden = F.foe.value === 'two'; d.querySelector('.hint').textContent = LVT[+F.level.value]; d.querySelector('.gd').textContent = F.guide.value === 'true' ? TX('顯示走法、給提示、走錯會提醒，也能悔棋。') : TX('沒有提示，也不能悔棋。'); };
    F.onchange = up; up(); d.querySelector('[data-x]').onclick = () => { d.close(); if (!started) location.hash = ''; };
    F.onsubmit = e => { e.preventDefault(); Object.assign(cfg, { foe: F.foe.value, level: +F.level.value, color: F.color.value, guide: F.guide.value === 'true' }); me = cfg.color === 'r' ? Math.random() < .5 ? 0 : 1 : cfg.color === 'b' ? 1 : 0; if (cfg.foe === 'two') me = 0; flip = me === 1; d.close(); cancel(); moves = []; started = true; rebuild(); next(); };
    if (!d.open) d.showModal();
  }
  function menu() {
    const d = $('#dMenu'); d.innerHTML = TX`<h3>選單</h3><form>${cfg.foe === 'ai' ? opts('level', TX('電腦難度'), lvl) : ''}${opts('sound', TX('音效'), [['true', TX('開')], ['false', TX('關')]])}${BGM.menu()}${I18N.menu()}</form><button class="big" data-m="close">回到棋盤</button><button class="plain" data-m="flip">翻轉棋盤</button><button class="plain" data-m="rule">規則說明</button><button class="plain" data-m="new">開新的一盤</button>${QUIT.btn}`;
    d.querySelector('form').onchange = e => { if (BGM.change(e) || I18N.change(e)) return; const { name: n, value: v } = e.target; cfg[n] = n === 'level' ? +v : n === 'sound' ? v === 'true' : v; store(); drawInfo(); };
    d.onclick = e => { const b = e.target.closest('[data-m]'); if (!b || !QUIT(b)) return; d.close(); if (b.dataset.m === 'quit') { started = false; store(); location.hash = ''; return; } const a = b.dataset.m; if (a === 'flip') { flip = !flip; for (const s in els) els[s].style.transform = tr(+s); store(); drawCells(); drawInfo(); } if (a === 'rule') rules(); if (a === 'new') ask4new(); };
    d.showModal();
  }
  function rules() {
    const V = ['', TX('1 分'), TX('3 分'), TX('3 分'), TX('5 分'), TX('9 分'), TX('不能被吃')], d = $('#dRule');
    d.innerHTML = TX`<h3>規則</h3><p>目標是將死對方的國王：國王被攻擊，而且逃不掉、擋不住，也吃不掉攻擊它的棋子。</p><h4>棋子走法</h4><div class="know">${[6, 5, 4, 3, 2, 1].map(k => PIECE_ART(k) + TX`<p><b>${N[k]}</b>（${V[k]}）${MOVES[k]}</p>`).join('')}</div>
    <h4>入堡</h4><p>國王往城堡方向走兩格，城堡跳到國王另一邊。兩個棋子都沒動過、中間沒有棋子、國王沒被將軍，經過和到達的格子也沒被攻擊，才可以入堡。</p>
    <h4>升變</h4><p>士兵走到對面底線，要換成皇后、城堡、主教或騎士。</p>
    <h4>吃過路兵</h4><p>對方士兵一次走兩格，剛好停在你的士兵旁邊時，你可以馬上斜走到它後面，把它吃掉。只有下一步有效。</p>
    <h4>和局</h4><p>逼和（沒棋可走但沒被將軍）、同樣局面三次、五十回合沒吃子也沒動士兵，或雙方棋子都不夠將死對方。</p><button class="big">知道了</button>`;
    d.querySelector('.big').onclick = () => d.close(); d.showModal(); d.scrollTop = 0;
  }
  function click(e) {
    const c = e.target.closest('.cell'); if (c) return cell(+c.dataset.s);
    const md = e.target.closest('[data-mode]'); if (md) { cfg.guide = !!+md.dataset.mode; store(); if (!cfg.guide) { mark = null; say = null; if (guard) return next(); } if (busy) return drawInfo(); say = null; return refresh(); }
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a;
    if (a === 'home') location.hash = ''; else if (a === 'menu') menu(); else if (a === 'new') ask4new(); else if (a === 'rule') rules(); else if (a === 'hint') hint(); else if (a === 'undo') undo();
    else if (a === 'keep') next();
    else if (a === 'back') { const g = guard; cancel(); moves.pop(); rebuild(); say = TX('<p class="hd">再想想看</p><p>想不到可以看建議，或自己找找別的走法。</p><div class="row"><button data-a="best">看建議</button></div>'); best = g; refresh(); }
    else if (a === 'best') { say = best.best; mark = best.arrow; refresh(); }
    else if (a === 'resign') { if (over) return; cancel(); over = TX`<p class="hd">${cfg.foe === 'two' ? SIDE[C.stm >> 3] + TX('認輸') : TX('你認輸了')}</p><p>可以切到指導模式再練一盤。</p>`; say = null; sel = -1; store(); refresh(); }
  }
  let best = null;
  function open(el) {
    root = el; shown = true; if (!root.firstChild) shell();
    const s = load(); if (s) { Object.assign(cfg, s.cfg); }
    if (s && s.live) { moves = s.moves; me = s.me; flip = s.flip; started = true; cancel(); rebuild(); next(); }
    else { moves = []; started = false; over = null; cancel(); rebuild(); refresh(); ask4new(); }
  }
  function close() { if (!shown) return; shown = false; store(); cancel(); root.querySelectorAll('dialog[open]').forEach(d => d.close()); }
  return { open, close, saved, again: () => ask4new() };
})();
