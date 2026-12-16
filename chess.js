/* 西洋棋／巫師棋的畫面、指導模式和動畫 */
const ChessGame = (() => {
  'use strict';
  const C = ChessCore(), KEY = 'qipai-chess';
  const N = ['', '士兵', '騎士', '主教', '城堡', '皇后', '國王'], SIDE = ['白方', '黑方'];
  const LV = ['', '新手', '初級', '中級', '高級', '最強'];
  const LVT = ['', '常常走錯，適合第一次下棋', '會看一步，偶爾失誤', '不太送子，會抓你的漏洞', '想一秒左右，很少失誤', '想三秒左右，全力對付你'];
  const MOVES = ['', '往前走一格，第一步可以走兩格；吃子要斜前方一格。', '走「日」字：直走兩格再橫一格，而且可以跳過別的棋子。', '沿著斜線走，距離不限，所以永遠留在同一種顏色的格子。', '直走或橫走，距離不限。', '直、橫、斜都能走，距離不限，是最強的棋子。', '每個方向都能走一格，不能走到會被吃的地方。'];
  let root, cfg = { foe: 'ai', color: 'w', level: 2, guide: true, skin: 'classic', sound: true }, moves = [], me = 0, flip = false, started = false;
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
          worker = new Worker(URL.createObjectURL(new Blob([`const C=(${ChessCore.toString()})();onmessage=e=>postMessage({id:e.data.id,r:C.task(e.data.q)})`], { type: 'text/javascript' })));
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
  const desc = m => C.flag(m) & C.CASTLE ? (C.to(m) > C.from(m) ? '短入堡（國王往右兩格）' : '長入堡（國王往左兩格）') : `${P(C.b[C.from(m)])} ${at(C.from(m))} 走到 ${at(C.to(m))}`;
  function hanging(side) { // side 方有哪些棋子會被白吃或虧著吃
    const r = []; for (let s = 0; s < 120; s++) if (!(s & 0x88) && C.b[s] && (C.b[s] & 8) === side && (C.b[s] & 7) < 6) { const g = C.exchange(s, side ^ 8); if (g >= 90) r.push({ s, g }); } return r.sort((a, b) => b.g - a.g);
  }
  function why(m, score) { // 輪到走的一方，這步的用意
    const f = C.from(m), t = C.to(m), fl = C.flag(m), p = C.b[f], me8 = p & 8, k = p & 7, r = [], early = C.full <= 12;
    const was = k < 6 && C.exchange(f, me8 ^ 8) >= 90, cap = fl & C.CAP ? (fl & C.EP ? 1 : C.b[t] & 7) : 0, checked = C.inCheck();
    C.make(m); const st = C.status(), ck = C.inCheck(), loss = k < 6 ? C.exchange(t, me8 ^ 8) : 0, gain = (cap ? C.VAL[cap] : 0) - loss;
    const aim = []; for (let s = 0; s < 120; s++) if (!(s & 0x88) && C.b[s] && (C.b[s] & 8) !== me8) { const q = C.b[s] & 7; if (C.attackersOf(s, me8).includes(t) && (q === 6 || C.VAL[q] > C.VAL[k] || C.exchange(s, me8) >= 90)) aim.push(s); }
    const aimN = aim.map(s => P(C.b[s])), th = loss < 90 ? C.threat() : 0, thT = th && `威脅下一步用${P(C.b[C.from(th)])}走到 ${at(C.to(th))} 將死對方。`; C.undo();
    if (st === 'mate') return ['將死對方，直接獲勝。'];
    if (score > C.MATE - 200) r.push(`再走 ${Math.ceil((C.MATE - score) / 2)} 步就能將死對方。`);
    if (C.promo(m)) r.push(`士兵走到底線，升變成${N[C.promo(m)]}。`);
    if (cap) { if (gain >= 90) r.push(loss > 0 ? `吃掉${N[cap]}，就算被吃回來還是賺。` : `吃掉${N[cap]}，對方吃不回來。`); else if (gain > -60) r.push(`用${N[k]}換掉對方的${N[cap]}，價值差不多。`); else r.push(`放棄${N[k]}吃${N[cap]}，換取後面的攻勢。`); }
    if (thT) r.push(thT);
    else if (aim.length > 1 && loss < 90) r.push(`同時攻擊${aimN.slice(0, 3).join('和')}，對方很難兩邊都救。`);
    else if (ck) r.push('將軍，對方必須先處理國王。');
    else if (aim.length === 1 && loss < 90) r.push(`攻擊對方的${aimN[0]}。`);
    if (checked) r.push('解除對方的將軍。'); else if (was && loss < 90 && !cap) r.push(`原本的${N[k]}會被吃掉，這樣就安全了。`);
    if (fl & C.CASTLE) r.push('國王躲到角落比較安全，城堡也跟著出來。');
    else if (early && !cap) {
      if ((k === 2 || k === 3) && f >> 4 === (me8 ? 7 : 0)) r.push(`把${N[k]}帶出來參戰，也離入堡更近。`);
      else if (k === 1 && (t & 7) > 2 && (t & 7) < 5) r.push('占住中央，也幫後面的棋子開路。');
      else if (k === 1 && (t & 7) > 1 && (t & 7) < 6) r.push('從旁邊支援中央。');
    } else if (k === 1 && !cap && !C.promo(m) && (me8 ? t >> 4 <= 3 : t >> 4 >= 4)) r.push('士兵離底線更近，走到底就能升變。');
    else if (k === 4 && !cap && (t & 7) !== (f & 7)) { let open = true; for (let i = 0; i < 8; i++) if (C.b[i * 16 + (t & 7)] === (1 | me8)) open = false; if (open) r.push('城堡放在沒有自己士兵擋住的直線上，力量最大。'); }
    else if (k === 6 && early === false && !checked) r.push('棋子變少後，國王也要出來幫忙。');
    if (!r.length) r.push(`讓${N[k]}站到更有用的位置，而且沒有留下漏洞。`);
    return r.slice(0, 2);
  }
  const bal = v => { const a = Math.abs(v), w = v > 0 ? '你' : '對方'; return a > C.MATE - 200 ? `${w}已經有將死的走法` : a < 60 ? '雙方差不多' : a < 180 ? `${w}稍微占優` : a < 450 ? `${w}明顯占優` : `${w}大幅領先`; };
  const find = u => C.parse(u);

  /* ---------- 畫面 ---------- */
  function shell() {
    root.innerHTML = `<div class="bar"><button class="ic" data-a="home">返回</button><h2></h2><div class="seg"><button data-mode="1">指導</button><button data-mode="0">正常</button></div><button class="ic" data-a="menu">選單</button></div>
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
      h += `<button class="${c}" data-s="${s}" aria-label="${at(s)} ${p ? SIDE[p >> 3] + P(p) : '空格'}">${y === 7 ? `<span class="co f">${'abcdefgh'[f]}</span>` : ''}${x === 0 ? `<span class="co r">${r + 1}</span>` : ''}</button>`;
    }
    const fo = document.activeElement, fs = fo && fo.dataset && fo.dataset.s; $('.cells').innerHTML = h; if (fs) { const e = $(`.cell[data-s="${fs}"]`); e && e.focus({ preventScroll: true }); }
    let a = ''; if (mark) { const [x1, y1] = xy(mark[0]), [x2, y2] = xy(mark[1]), X1 = x1 * 10 + 5, Y1 = y1 * 10 + 5, X2 = x2 * 10 + 5, Y2 = y2 * 10 + 5, g = Math.atan2(Y2 - Y1, X2 - X1), q = (l, o) => `${X2 - Math.cos(g + o) * l},${Y2 - Math.sin(g + o) * l}`; a = `<line x1="${X1}" y1="${Y1}" x2="${X2 - Math.cos(g) * 4}" y2="${Y2 - Math.sin(g) * 4}" stroke="${mark[2]}" stroke-width="1.8" stroke-linecap="round" opacity=".9"/><polygon points="${X2 + Math.cos(g)},${Y2 + Math.sin(g)} ${q(5, .5)} ${q(5, -.5)}" fill="${mark[2]}"/>`; }
    $('.arrow').innerHTML = a;
  }
  const lastMove = () => { const u = moves[moves.length - 1]; return [C.sq(u), C.sq(u.slice(2))]; };
  function drawPieces() { els = {}; const box = $('.pcs'); box.innerHTML = ''; for (let s = 0; s < 120; s++) if (!(s & 0x88) && C.b[s]) addPiece(s, C.b[s]); }
  function addPiece(s, p) { const d = document.createElement('div'); d.className = 'pc'; d.innerHTML = PIECE_ART(p, cfg.skin); d.style.transform = tr(s); $('.pcs').append(d); els[s] = d; return d; }
  function drawInfo() {
    root.classList.toggle('wizard', cfg.skin === 'wizard'); $('.bar h2').textContent = cfg.skin === 'wizard' ? '巫師棋' : '西洋棋';
    root.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(!!+b.dataset.mode === cfg.guide)));
    const have = [[0, 8, 2, 2, 2, 1], [0, 8, 2, 2, 2, 1]], pt = [0, 0], PV = [0, 1, 3, 3, 5, 9, 0];
    for (let s = 0; s < 120; s++) if (!(s & 0x88) && C.b[s]) { const p = C.b[s]; pt[p >> 3] += PV[p & 7]; if ((p & 7) < 6) have[p >> 3][p & 7]--; }
    for (const pos of ['t', 'b']) {
      const c = (pos === 'b') === flip ? 1 : 0, e = $(`[data-who=${pos}]`), foe = c ^ 1; let l = ''; for (let k = 5; k > 0; k--) for (let i = 0; i < have[foe][k]; i++) l += PIECE_ART(k | foe << 3, cfg.skin);
      const nm = cfg.foe === 'two' ? SIDE[c] : c === me ? `你（${SIDE[c]}）` : `電腦 ${LV[cfg.level]}（${SIDE[c]}）`, df = pt[c] - pt[foe];
      e.className = 'who' + (!over && C.stm >> 3 === c ? ' on' : ''); e.innerHTML = `<i class="turn"></i>${nm}<span class="lost">${l}${df > 0 ? `<span>多 ${df} 分</span>` : ''}</span>`;
    }
    const g = cfg.guide; $('.acts').innerHTML = over ? `<button data-a="new">再下一盤</button>${g ? '<button data-a="undo">悔棋</button>' : ''}` : g ? `<button data-a="hint" ${busy || !human() || guard ? 'disabled' : ''}>提示</button><button data-a="undo" ${moves.length && (cfg.foe === 'two' || moves.length > me) ? '' : 'disabled'}>悔棋</button><button data-a="rule">規則</button>` : `<button data-a="resign">認輸</button><button data-a="new">重新開始</button>`;
  }
  function drawSay() {
    let h = say; const e = $('.say'); e.classList.toggle('warn', !!guard);
    if (!h) {
      if (over) h = over; else if (busy) h = '<p class="hd">電腦思考中…</p>';
      else {
        const who = cfg.foe === 'two' ? `輪到${SIDE[C.stm >> 3]}` : '輪到你', ck = C.inCheck(); h = `<p class="hd">${who}${ck ? '，國王被將軍了' : ''}</p>`;
        if (cfg.guide) h += ck ? '<p>三種解法：移開國王、擋住中間，或吃掉將軍的棋子。</p>' : risks.length ? `<p>小心，${risks.slice(0, 2).map(s => P(C.b[s]) + '（' + at(s) + '）').join('和')}可能會被吃掉。</p>` : moves.length < 2 ? '<p>點一個棋子看看它能走到哪。開局先占中央，再把騎士和主教帶出來。</p>' : '<p>走之前先看一眼：對方上一步想做什麼？</p>';
      }
    } e.innerHTML = h;
  }
  function drawLog() { const c = ChessCore(), l = []; for (const u of moves) { const m = c.parse(u); l.push(c.san(m)); c.make(m); } let h = ''; for (let i = 0; i < l.length; i += 2) h += `<li><span>${l[i]}</span> <span>${l[i + 1] || ''}</span></li>`; $('.log ol').innerHTML = h; }
  function refresh() { risks = cfg.guide && !over && !busy && human() ? hanging(C.stm).map(x => x.s) : []; drawCells(); drawInfo(); drawSay(); }
  function endText() {
    const s = C.status(); if (s === 'play' || s === 'check') return null;
    const win = C.stm >> 3 ^ 1; if (s === 'mate') return `<p class="hd">將死，${cfg.foe === 'two' ? SIDE[win] + '獲勝' : win === me ? '你贏了！' : '電腦獲勝'}</p><p>${cfg.foe !== 'two' && win !== me ? '可以悔棋回去，找找哪一步開始出問題。' : '國王被攻擊，而且沒有任何地方可以逃。'}</p>`;
    return '<p class="hd">和局</p><p>' + { stalemate: '逼和：輪到走的一方沒有棋可走，但國王沒有被將軍。', material: '雙方剩下的棋子都不夠將死對方。', fifty: '連續五十回合沒有吃子，也沒有動士兵。', repeat: '同樣的局面出現了三次。' }[s] + '</p>';
  }

  /* ---------- 動畫和聲音 ---------- */
  function snd(type) {
    if (!cfg.sound) return; try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)(); const t = audio.currentTime, g = audio.createGain(); g.connect(audio.destination);
      if (type === 'smash') { const n = audio.sampleRate * .5, bf = audio.createBuffer(1, n, audio.sampleRate), d = bf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); const s = audio.createBufferSource(), f = audio.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1100; s.buffer = bf; s.connect(f); f.connect(g); g.gain.value = .5; s.start(); }
      else { const o = audio.createOscillator(); o.type = type === 'bolt' ? 'sawtooth' : 'sine'; o.frequency.setValueAtTime(type === 'bolt' ? 900 : type === 'step' ? 95 : 260, t); o.frequency.exponentialRampToValueAtTime(type === 'bolt' ? 160 : type === 'step' ? 50 : 120, t + .12); g.gain.setValueAtTime(type === 'bolt' ? .08 : .22, t); g.gain.exponentialRampToValueAtTime(.001, t + .16); o.connect(g); o.start(); o.stop(t + .17); }
    } catch { }
  }
  const run = (e, k, o) => e.animate(k, Object.assign({ fill: 'forwards', easing: 'ease-in-out' }, o)).finished.catch(() => { });
  const SH = ['0 0,55% 0,42% 38%,0 30%', '55% 0,100% 0,100% 42%,62% 48%,42% 38%', '0 30%,42% 38%,38% 68%,0 62%', '42% 38%,62% 48%,100% 42%,100% 70%,38% 68%', '0 62%,38% 68%,50% 100%,0 100%', '38% 68%,100% 70%,100% 100%,50% 100%'];
  function shatter(s, p) {
    const fx = $('.fx'), [x, y] = xy(s);
    SH.forEach((poly, i) => { const d = document.createElement('div'); d.className = 'shard'; d.innerHTML = PIECE_ART(p, cfg.skin); d.style.cssText = `left:${x * 12.5}%;top:${y * 12.5}%;clip-path:polygon(${poly})`; fx.append(d); const a = (i % 2 ? 1 : -1) * (25 + Math.random() * 60), b = -20 - Math.random() * 45; run(d, [{ transform: 'none', opacity: 1 }, { transform: `translate(${a * .6}%,${b}%) rotate(${a}deg)`, opacity: 1, offset: .4 }, { transform: `translate(${a}%,${60 + i * 8}%) rotate(${a * 3}deg)`, opacity: 0 }], { duration: 620, easing: 'ease-out' }).then(() => d.remove()); });
    for (let i = 0; i < 7; i++) { const d = document.createElement('div'); d.className = 'dust'; d.style.cssText = `left:${x * 12.5 + 4}%;top:${y * 12.5 + 7}%`; fx.append(d); const a = i / 7 * 6.3; run(d, [{ transform: 'scale(.4)', opacity: .8 }, { transform: `translate(${Math.cos(a) * 170}%,${Math.sin(a) * 110}%) scale(1.7)`, opacity: 0 }], { duration: 560, easing: 'ease-out' }).then(() => d.remove()); }
  }
  async function animate(m, p, cs, cp) { // 棋盤資料已更新，這裡只處理畫面
    const f = C.from(m), t = C.to(m), e = els[f], v = cs >= 0 ? els[cs] : null; delete els[f]; if (cs >= 0) delete els[cs]; els[t] = e; e.classList.add('up');
    const A = tr(f), B = tr(t), [x1, y1] = xy(f), [x2, y2] = xy(t), dx = x2 - x1, dy = y2 - y1, len = Math.max(Math.abs(dx), Math.abs(dy)), k = p & 7, T = (x, y, s = '') => `translate(${x * 100}%,${y * 100}%) ${s}`;
    if (calm() || document.hidden) { v && v.remove(); }
    else if (cfg.skin === 'classic') { await run(e, [{ transform: A }, { transform: B }], { duration: 170 + len * 25 }); v && v.remove(); snd(v ? 'smash' : 'put'); }
    else {
      const ranged = v && (k === 3 || k === 5), nx = v ? x2 - dx / len * .72 : x2, ny = v ? y2 - dy / len * .72 : y2;
      const walk = async (fx, fy, tx, ty) => {
        if (k === 2) { snd('step'); await run(e, [{ transform: T(fx, fy) }, { transform: T((fx + tx) / 2, (fy + ty) / 2 - .7, 'scale(1.25) rotate(-6deg)') }, { transform: T(tx, ty) }], { duration: 480 }); }
        else { const n = Math.max(2, Math.round(Math.hypot(tx - fx, ty - fy) * 2)), fr = []; for (let i = 0; i <= n; i++) fr.push({ transform: T(fx + (tx - fx) * i / n, fy + (ty - fy) * i / n - (i % 2 ? .07 : 0), `rotate(${i === 0 || i === n ? 0 : i % 2 ? 6 : -6}deg)`) }); const d = 300 + n * 55; for (let i = 0; i < Math.min(n, 5); i++) setTimeout(() => snd('step'), d / n * i); await run(e, fr, { duration: d, easing: 'linear' }); }
      };
      if (ranged) {
        await run(e, [{ transform: A }, { transform: A + ' scale(1.16)' }], { duration: 220 }); snd('bolt');
        const b = document.createElement('div'), col = p & 8 ? '#FF7A2E' : '#3FC1F0'; b.className = 'bolt'; b.style.cssText = `left:${x1 * 12.5 + 3.75}%;top:${y1 * 12.5 + 3}%;box-shadow:0 0 12px 6px ${col}`; $('.fx').append(b);
        await run(b, [{ transform: 'translate(0,0) scale(.5)' }, { transform: `translate(${dx * 250}%,${dy * 250}%) scale(1.3)` }], { duration: 140 + len * 45, easing: 'ease-in' }); b.remove(); v.remove(); shatter(cs, cp); snd('smash'); await wait(260); await walk(x1, y1, x2, y2);
      } else {
        await walk(x1, y1, nx, ny);
        if (v) { // 後退蓄力，再往前一擊
          const bx = nx - dx / len * .22, by = ny - dy / len * .22, sw = dx < 0 ? -1 : 1;
          await run(e, [{ transform: T(nx, ny) }, { transform: T(bx, by, `rotate(${-18 * sw}deg) scale(1.12)`) }], { duration: 200 });
          await run(e, [{ transform: T(bx, by, `rotate(${-18 * sw}deg) scale(1.12)`) }, { transform: T(x2 - dx / len * .3, y2 - dy / len * .3, `rotate(${20 * sw}deg) scale(1.12)`) }], { duration: 90, easing: 'ease-in' });
          v.remove(); shatter(cs, cp); snd('smash'); run($('.board'), [{ transform: 'none' }, { transform: 'translate(3px,-2px)' }, { transform: 'translate(-3px,2px)' }, { transform: 'none' }], { duration: 170, fill: 'none' });
          await run(e, [{ transform: T(x2 - dx / len * .3, y2 - dy / len * .3, `rotate(${20 * sw}deg) scale(1.12)`) }, { transform: B }], { duration: 260 });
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
    if (C.promo(m)) els[t].innerHTML = PIECE_ART(C.promo(m) | p & 8, cfg.skin);
    over = endText(); busy = false; drawLog(); store(); return true;
  }
  async function playHuman(m) {
    const checkIt = cfg.guide; if (!await doMove(m)) return; if (over) return refresh();
    if (checkIt && cfg.guide) {
      const g = gen; busy = true; say = '<p class="hd">看看這步有沒有漏洞…</p>'; refresh(); const r = await ask({ type: 'review', ms: 600 }); if (g !== gen) return; busy = false; say = null;
      const was = Math.min(r.score, 1500), now = Math.min(r.played, 1500), drop = was - now;
      if (cfg.guide && drop >= 130 && !(now > 700) && !(was < -900)) {
        const last = C.undo(), bd = desc(r.best), bw = why(r.best, r.score)[0]; C.make(last);
        let bad; const x = r.reply;
        if (r.played < -C.MATE + 200) bad = '這樣走，對方接下來有機會將死你。';
        else if (x && C.flag(x) & C.CAP && C.exchange(C.to(x), C.stm) >= 90) { bad = `對方可以用${P(C.b[C.from(x)])}吃掉你在 ${at(C.to(x))} 的${P(C.b[C.to(x)])}。`; mark = [C.from(x), C.to(x), '#C8321F']; }
        else if (x) { bad = `對方有一步厲害的回應：${desc(x)}。${why(x, 0)[0]}`; mark = [C.from(x), C.to(x), '#C8321F']; }
        else bad = '這步會讓你落後。';
        guard = { best: `<p class="hd">可以考慮：${bd}</p><p>${bw}</p>`, arrow: [C.from(r.best), C.to(r.best), '#F4BC3B'] };
        say = `<p class="hd">${drop > 350 ? '等等，這步很危險' : '這步可能會吃虧'}</p><p>${bad}</p><div class="row"><button data-a="back">收回重走</button><button class="q" data-a="keep">照樣走</button></div>`; busy = true; refresh(); return;
      }
    } next();
  }
  async function next() {
    guard = null; mark = null; if (over || human()) { busy = false; say = null; return refresh(); }
    const g = gen; busy = true; say = null; refresh(); const t0 = Date.now(), m = await ask({ type: 'move', level: cfg.level }); if (g !== gen) return; await wait(Math.max(0, 450 - (Date.now() - t0))); if (g !== gen) return;
    let txt = null; if (cfg.guide) txt = `<p class="hd">電腦：${desc(m)}</p><p>${why(m, 0).join('')}</p>`;
    if (!await doMove(m)) return; if (cfg.guide && !over) { say = txt; risks = hanging(C.stm).map(x => x.s); if (C.inCheck()) say += '<p>你的國王被將軍了，要先處理。</p>'; else if (risks.length) say += `<p>小心你的${P(C.b[risks[0]])}（${at(risks[0])}）。</p>`; } refresh();
  }
  async function hint() {
    const g = gen; busy = true; sel = -1; mark = null; say = '<p class="hd">正在找好棋…</p>'; refresh(); const r = await ask({ type: 'hint', ms: 900 }); if (g !== gen) return; busy = false;
    const m = r.move; mark = [C.from(m), C.to(m), '#F4BC3B']; say = `<p class="hd">可以走：${desc(m)}</p><p>${why(m, r.score).join('')}</p><p>目前局勢：${cfg.foe === 'two' ? bal(r.score).replace('你', '這一方') : bal(r.score)}。</p>`; refresh();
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
      say = cfg.guide ? `<p class="hd">${P(p)}（${at(s)}）</p><p>${MOVES[p & 7]}</p>${n ? '' : `<p>${C.inCheck() ? '國王被將軍，動這個棋子沒有幫助，要換一個。' : '它現在沒有地方可以走。'}</p>`}` : null;
    } else { if (sel >= 0 && s !== sel) say = `<p class="hd">${P(C.b[sel])}不能走到 ${at(s)}</p><p>${C.inCheck() ? '國王正被將軍，要先解除。' : cfg.guide ? MOVES[C.b[sel] & 7] : '換一個位置試試。'}</p>`; else say = null; sel = -1; }
    refresh();
  }
  function promote(L) { const d = $('#dProm'); d.innerHTML = `<h3>士兵升變</h3><p>選一個棋子，通常選皇后最強。</p><div class="prom">${L.map((m, i) => `<button data-p="${i}" aria-label="${N[C.promo(m)]}">${PIECE_ART(C.promo(m) | C.stm, cfg.skin)}${N[C.promo(m)]}</button>`).join('')}</div>`; d.onclick = e => { const b = e.target.closest('[data-p]'); if (b) { d.close(); playHuman(L[+b.dataset.p]); } }; d.showModal(); }

  /* ---------- 選單 ---------- */
  const opts = (n, t, l) => `<fieldset><legend>${t}</legend><div class="opts">${l.map(([v, x]) => `<label><input type="radio" name="${n}" value="${v}" ${String(cfg[n]) === String(v) ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div></fieldset>`;
  const lvl = LV.slice(1).map((x, i) => [i + 1, x]), skins = [['classic', '西洋棋'], ['wizard', '巫師棋']];
  function ask4new() {
    const d = $('#dNew'); d.innerHTML = `<h3>新的一盤</h3><form>${opts('skin', '棋子', skins)}${opts('foe', '對手', [['ai', '電腦'], ['two', '旁邊的人']])}<div class="ai">${opts('level', '電腦難度', lvl)}<p class="hint"></p>${opts('color', '你拿', [['w', '白棋（先走）'], ['b', '黑棋'], ['r', '隨機']])}</div>${opts('guide', '模式', [['true', '指導'], ['false', '正常']])}<p class="hint gd"></p><button class="big">開始</button><button type="button" class="plain" data-x>取消</button></form>`;
    const F = d.querySelector('form'), up = () => { d.querySelector('.ai').hidden = F.foe.value === 'two'; d.querySelector('.hint').textContent = LVT[+F.level.value]; d.querySelector('.gd').textContent = F.guide.value === 'true' ? '顯示走法、給提示、走錯會提醒，也能悔棋。' : '沒有提示，也不能悔棋。'; };
    F.onchange = up; up(); d.querySelector('[data-x]').onclick = () => { d.close(); if (!started) location.hash = ''; };
    F.onsubmit = e => { e.preventDefault(); Object.assign(cfg, { skin: F.skin.value, foe: F.foe.value, level: +F.level.value, color: F.color.value, guide: F.guide.value === 'true' }); me = cfg.color === 'r' ? Math.random() < .5 ? 0 : 1 : cfg.color === 'b' ? 1 : 0; if (cfg.foe === 'two') me = 0; flip = me === 1; d.close(); cancel(); moves = []; started = true; rebuild(); next(); };
    d.showModal();
  }
  function menu() {
    const d = $('#dMenu'); d.innerHTML = `<h3>選單</h3><form>${opts('skin', '棋子', skins)}${cfg.foe === 'ai' ? opts('level', '電腦難度', lvl) : ''}${opts('sound', '聲音', [['true', '開'], ['false', '關']])}</form><button class="big" data-m="close">回到棋盤</button><button class="plain" data-m="flip">翻轉棋盤</button><button class="plain" data-m="rule">規則說明</button><button class="plain" data-m="new">開新的一盤</button>`;
    d.querySelector('form').onchange = e => { const { name: n, value: v } = e.target; cfg[n] = n === 'level' ? +v : n === 'sound' ? v === 'true' : v; if (n === 'skin' && !document.querySelector('.pc.up')) drawPieces(); store(); drawInfo(); };
    d.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; d.close(); const a = b.dataset.m; if (a === 'flip') { flip = !flip; for (const s in els) els[s].style.transform = tr(+s); store(); drawCells(); drawInfo(); } if (a === 'rule') rules(); if (a === 'new') ask4new(); };
    d.showModal();
  }
  function rules() {
    const V = ['', '1 分', '3 分', '3 分', '5 分', '9 分', '不能被吃'], d = $('#dRule');
    d.innerHTML = `<h3>規則</h3><p>目標是將死對方的國王：國王被攻擊，而且逃不掉、擋不住，也吃不掉攻擊它的棋子。</p><h4>棋子走法</h4><div class="know">${[6, 5, 4, 3, 2, 1].map(k => PIECE_ART(k, cfg.skin) + `<p><b>${N[k]}</b>（${V[k]}）${MOVES[k]}</p>`).join('')}</div>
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
    else if (a === 'back') { const g = guard; cancel(); moves.pop(); rebuild(); say = '<p class="hd">再想想看</p><p>想不到可以看建議，或自己找找別的走法。</p><div class="row"><button data-a="best">看建議</button></div>'; best = g; refresh(); }
    else if (a === 'best') { say = best.best; mark = best.arrow; refresh(); }
    else if (a === 'resign') { if (over) return; cancel(); over = `<p class="hd">${cfg.foe === 'two' ? SIDE[C.stm >> 3] + '認輸' : '你認輸了'}</p><p>可以切到指導模式再練一盤。</p>`; say = null; sel = -1; store(); refresh(); }
  }
  let best = null;
  function open(el) {
    root = el; shown = true; if (!root.firstChild) shell();
    const s = load(); if (s) { Object.assign(cfg, s.cfg); }
    if (s && s.live) { moves = s.moves; me = s.me; flip = s.flip; started = true; cancel(); rebuild(); next(); }
    else { moves = []; started = false; over = null; cancel(); rebuild(); refresh(); ask4new(); }
  }
  function close() { if (!shown) return; shown = false; store(); cancel(); root.querySelectorAll('dialog[open]').forEach(d => d.close()); }
  return { open, close, saved };
})();
