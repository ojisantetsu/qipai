/* 象棋規則與電腦對手。整個包在一個函式裡，方便同時在網頁和 Web Worker 使用。 */
function XiangqiCore() {
  'use strict';
  // 棋子：1帥 2仕 3相 4傌 5俥 6炮 7兵；黑方加 8。紅方在下面（第 9 列）先走
  const START = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w';
  const VAL = [0, 20000, 120, 120, 280, 600, 290, 60], MATE = 30000, CAP = 1;
  const IN = new Uint8Array(256), PAL = new Uint8Array(256), SQ = [];
  const at = (r, c) => (r + 3) * 16 + c + 3, row = s => (s >> 4) - 3, col = s => (s & 15) - 3;
  for (let r = 0; r < 10; r++) for (let c = 0; c < 9; c++) { IN[at(r, c)] = 1; SQ.push(at(r, c)); if (c > 2 && c < 6 && (r < 3 || r > 6)) PAL[at(r, c)] = 1; }
  const D4 = [16, 1, -16, -1], X4 = [17, 15, -17, -15];
  const own = (s, side) => side ? row(s) < 5 : row(s) > 4; // 是否在自己這半邊
  // 位置加分，rr 是離自己底線的列數（0 = 底線），cc 是離中線的欄數
  const PS = (() => {
    const t = []; for (let k = 0; k < 8; k++) { t[k] = [new Int16Array(256), new Int16Array(256)]; }
    for (const s of SQ) for (const b of [0, 1]) {
      const rr = b ? row(s) : 9 - row(s), cc = Math.abs(col(s) - 4); let v;
      t[1][b][s] = rr === 0 ? (cc ? -6 : 8) : -12 * rr; t[2][b][s] = rr === 1 ? 4 : 0; t[3][b][s] = cc === 0 ? 6 : rr === 0 ? 2 : -2;
      v = [-14, 0, 6, 8, 12, 20, 24, 26, 16, 4][rr] + [4, 4, 5, 0, -10][cc]; t[4][b][s] = v + (rr === 1 && cc === 0 ? -20 : 0);
      t[5][b][s] = [-10, 4, 2, 6, 8, 10, 14, 10, 18, 8][rr] + [8, 6, 2, 1, 0][cc] + (rr === 0 && cc === 4 ? -6 : 0);
      t[6][b][s] = [0, 2, 4, 0, 0, 2, 2, 0, 4, 8][rr] + (cc === 0 ? 10 : cc === 4 ? -2 : 0);
      t[7][b][s] = rr < 5 ? (rr === 4 ? 12 : 0) : [26, 52, 66, 60, 8][rr - 5] + [16, 14, 8, 0, -10][cc];
    } return t;
  })();
  let seed = 1216; const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
  const Z1 = new Int32Array(16 * 256).map(rnd), Z2 = new Int32Array(16 * 256).map(rnd), S1 = rnd(), S2 = rnd();
  const b = new Uint8Array(256); let stm = 0, half = 0, h1 = 0, h2 = 0, king = [0, 0], stack = [], mat = 0;
  const from = m => m & 255, to = m => (m >> 8) & 255, flag = m => m >> 16, mk = (f, t) => f | t << 8 | (b[t] ? CAP : 0) << 16;
  const worth = (p, s) => VAL[p & 7] + PS[p & 7][p >> 3][s];
  function put(s, p) { b[s] = p; const i = p * 256 + s; h1 ^= Z1[i]; h2 ^= Z2[i]; if ((p & 7) > 1) mat += p & 8 ? -worth(p, s) : worth(p, s); else mat += p & 8 ? -PS[1][1][s] : PS[1][0][s]; }
  function del(s) { const p = b[s], i = p * 256 + s; b[s] = 0; h1 ^= Z1[i]; h2 ^= Z2[i]; if ((p & 7) > 1) mat -= p & 8 ? -worth(p, s) : worth(p, s); else mat -= p & 8 ? -PS[1][1][s] : PS[1][0][s]; }
  function load(fen) {
    b.fill(0); stack = []; h1 = h2 = mat = half = 0; const p = (fen || START).split(' ');
    p[0].split('/').forEach((l, r) => { let c = 0; for (const x of l) { if (x > '0' && x <= '9') c += +x; else { const t = ' kabnrcp'.indexOf(x.toLowerCase()), q = t | (x === x.toLowerCase() ? 8 : 0); put(at(r, c), q); if (t === 1) king[q >> 3] = at(r, c); c++; } } });
    stm = p[1] === 'b' ? 8 : 0; if (stm) { h1 ^= S1; h2 ^= S2; }
  }
  // 國王是否被 side 攻擊（包含王見王）
  function attacked(s, side) {
    for (const d of D4) {
      let x = s + d, n = 0;
      while (IN[x]) { const p = b[x]; if (p) { if (!n) { if (p === (5 | side) || p === (1 | side) && (d === 16 || d === -16)) return true; n = 1; } else { if (p === (6 | side)) return true; break; } } x += d; }
    }
    for (const a of [16, -16]) for (const e of [1, -1]) if (!b[s + a + e] && (b[s + 2 * a + e] === (4 | side) || b[s + a + 2 * e] === (4 | side))) return true;
    const P = 7 | side; return b[s + (side ? -16 : 16)] === P || b[s + 1] === P || b[s - 1] === P;
  }
  const inCheck = () => attacked(king[stm >> 3], stm ^ 8);
  function gen(caps) {
    const L = [], me = stm, opp = stm ^ 8, add = (s, x) => { const q = b[x]; if (q ? (q & 8) === opp : !caps) L.push(mk(s, x)); };
    for (let i = 0; i < 90; i++) {
      const s = SQ[i], p = b[s]; if (!p || (p & 8) !== me) continue;
      switch (p & 7) {
        case 1: for (const d of D4) if (PAL[s + d]) add(s, s + d); break;
        case 2: for (const d of X4) if (PAL[s + d]) add(s, s + d); break;
        case 3: for (const d of X4) { const x = s + 2 * d; if (IN[x] && !b[s + d] && own(x, me)) add(s, x); } break;
        case 4: for (const d of D4) if (!b[s + d]) { const e = d === 16 || d === -16 ? 1 : 16; for (const x of [s + 2 * d + e, s + 2 * d - e]) if (IN[x]) add(s, x); } break;
        case 5: for (const d of D4) { let x = s + d; while (IN[x]) { if (b[x]) { if ((b[x] & 8) === opp) L.push(mk(s, x)); break; } if (!caps) L.push(mk(s, x)); x += d; } } break;
        case 6: for (const d of D4) { let x = s + d; while (IN[x] && !b[x]) { if (!caps) L.push(mk(s, x)); x += d; } x += d; while (IN[x]) { if (b[x]) { if ((b[x] & 8) === opp) L.push(mk(s, x)); break; } x += d; } } break;
        case 7: { const f = s + (me ? 16 : -16); if (IN[f]) add(s, f); if (!own(s, me)) { if (IN[s + 1]) add(s, s + 1); if (IN[s - 1]) add(s, s - 1); } }
      }
    } return L;
  }
  function make(m) {
    const f = from(m), t = to(m), p = b[f], cap = b[t]; stack.push({ m, cap, half, h1, h2, mat, ck: false });
    if (cap) del(t); del(f); put(t, p); if ((p & 7) === 1) king[p >> 3] = t; half = cap ? 0 : half + 1; stm ^= 8; h1 ^= S1; h2 ^= S2;
    return !attacked(king[(stm ^ 8) >> 3], stm);
  }
  function undo() { const u = stack.pop(), f = from(u.m), t = to(u.m); stm ^= 8; b[f] = b[t]; b[t] = u.cap; if ((b[f] & 7) === 1) king[stm >> 3] = f; half = u.half; h1 = u.h1; h2 = u.h2; mat = u.mat; return u.m; }
  function legal() { const r = []; for (const m of gen(false)) { if (make(m)) r.push(m); undo(); } return r; }
  function repeats() { let n = 1; for (let i = stack.length - 2, k = half; i >= 0 && k > 1; i -= 2, k -= 2) if (stack[i].h1 === h1 && stack[i].h2 === h2) n++; return n; }
  // 重複三次時，找出是不是有一方每一步都在將軍（長將判負）
  function perpetual() {
    const ms = [], ck = [true, true]; const h = h1, g = h2; let n = 0, seen = 0;
    while (stack.length && half > 0 && seen < 2) { const by = (stm ^ 8) >> 3; if (!inCheck()) ck[by] = false; ms.push(undo()); n++; if (h1 === h && h2 === g) seen++; }
    while (ms.length) make(ms.pop()); if (ck[0] === ck[1]) return -1; return ck[0] ? 0 : 1;
  }
  function weak() { for (const s of SQ) if ((b[s] & 7) > 3) return false; return true; }
  function status() {
    const ck = inCheck(); if (!legal().length) return ck ? 'mate' : 'stuck'; if (weak()) return 'material'; if (half >= 120) return 'sixty';
    if (repeats() >= 3) { const p = perpetual(); return p < 0 ? 'repeat' : p ? 'perpB' : 'perpR'; } return ck ? 'check' : 'play';
  }
  const NM = [TX('帥仕相傌俥炮兵'), TX('將士象馬車包卒')], HZ = TX('一二三四五六七八九'), FW = TX('１２３４５６７８９');
  const pname = p => NM[p >> 3][(p & 7) - 1];
  const file = (s, side) => side ? FW[col(s)] : HZ[8 - col(s)];
  function text(m) { // 傳統棋譜，例如 炮二平五
    const f = from(m), t = to(m), p = b[f], k = p & 7, sd = p & 8, up = sd ? row(t) - row(f) : row(f) - row(t), num = n => (sd ? FW : HZ)[n - 1];
    const same = SQ.filter(s => b[s] === p && col(s) === col(f)); let h = pname(p) + file(f, sd);
    if (same.length > 1 && k > 3) { const o = sd ? same.slice().reverse() : same, i = o.indexOf(f); h = (o.length === 2 ? TX('前後') : o.length === 3 ? TX('前中後') : TX('前二三四五'))[i] + pname(p); }
    return h + (up === 0 ? TX('平') + file(t, sd) : (up > 0 ? TX('進') : TX('退')) + (k === 2 || k === 3 || k === 4 ? file(t, sd) : num(Math.abs(up))));
  }
  const name = s => 'abcdefghi'[col(s)] + (9 - row(s)), sq = n => at(9 - +n[1], n.charCodeAt(0) - 97), uci = m => name(from(m)) + name(to(m)), parse = u => legal().find(m => uci(m) === u);
  function attackersOf(s, side) {
    const r = [], q = b[s], a = (x, k) => { if (IN[x] && b[x] === (k | side)) r.push(x); };
    for (const d of D4) { let x = s + d, n = 0; while (IN[x]) { if (b[x]) { if (!n) { if (b[x] === (5 | side)) r.push(x); else if ((q & 7) === 1 && b[x] === (1 | side) && (d === 16 || d === -16)) r.push(x); n = 1; } else { if (b[x] === (6 | side)) r.push(x); break; } } x += d; } if (PAL[s] && PAL[s + d]) a(s + d, 1); }
    for (const i of [16, -16]) for (const e of [1, -1]) { if (IN[s + i + e] && !b[s + i + e]) { a(s + 2 * i + e, 4); a(s + i + 2 * e, 4); if (own(s, side) && IN[s + 2 * (i + e)] && own(s + 2 * (i + e), side)) a(s + 2 * (i + e), 3); } if (PAL[s] && PAL[s + i + e]) a(s + i + e, 2); }
    a(s + (side ? -16 : 16), 7); if (!own(s, side)) { a(s + 1, 7); a(s - 1, 7); } return [...new Set(r)];
  }
  const ev = (p, s) => (p & 7) === 7 ? (own(s, p & 8) ? 60 : 120) : VAL[p & 7];
  function exchange(s, side) { // 在 s 連續互吃，side 先吃，最後能賺多少（會檢查吃完自己的王是否安全）
    const L = attackersOf(s, side).sort((x, y) => ev(b[x], s) - ev(b[y], s)); const vic = b[s], kg = king[side >> 3];
    for (const a of L) { const p = b[a]; b[s] = p; b[a] = 0; const k = (p & 7) === 1 ? s : kg; if ((vic & 7) !== 1 && attacked(k, side ^ 8)) { b[s] = vic; b[a] = p; continue; } const ok = king[side >> 3]; king[side >> 3] = k; const g = Math.max(0, ev(vic, s) - exchange(s, side ^ 8)); king[side >> 3] = ok; b[s] = vic; b[a] = p; return g; } return 0;
  }
  function evaluate() {
    let v = mat, n = 0; const ad = [0, 0], cn = [0, 0], kn = [0, 0], at8 = [0, 0];
    for (let i = 0; i < 90; i++) {
      const s = SQ[i], p = b[s]; if (!p) continue; n++; const k = p & 7, c = p >> 3, g = c ? -1 : 1;
      if (k === 2 || k === 3) ad[c]++; else if (k === 6) { cn[c]++; at8[c]++; } else if (k === 4) { kn[c]++; at8[c]++; let o = 0; for (const d of D4) if (!b[s + d] && IN[s + d]) o++; v += g * (o * 5 - 12); }
      else if (k === 5) { at8[c] += 2; let o = 0; for (const d of D4) { let x = s + d; while (IN[x] && !b[x]) { o++; x += d; } } v += g * (o * 3 - 12); }
    }
    const e = Math.max(0, 22 - n); v += (kn[0] - kn[1]) * e * 2 - (cn[0] - cn[1]) * e * 2; // 殘局馬變強、炮變弱
    v -= (4 - ad[0]) * at8[1] * 5 - (4 - ad[1]) * at8[0] * 5; // 缺仕相時，對方攻子越多越危險
    return (stm ? -v : v) + 6;
  }
  const TTN = 1 << 18, tk = new Int32Array(TTN), tk1 = new Int32Array(TTN), tm = new Int32Array(TTN), tv = new Int16Array(TTN), td = new Int8Array(TTN), tf = new Uint8Array(TTN);
  let nodes = 0, stopAt = 0, stopped = false; const kil = [], hist = new Int32Array(16 * 256);
  const tick = () => { if ((++nodes & 1023) === 0 && Date.now() > stopAt) stopped = true; return stopped; };
  function order(L, tt, ply) { const k = kil[ply] || [0, 0], a = L.map(m => [m, m === tt ? 1e9 : flag(m) ? 1e7 + VAL[b[to(m)] & 7] * 16 - VAL[b[from(m)] & 7] : m === k[0] ? 8e6 : m === k[1] ? 7e6 : hist[b[from(m)] * 256 + to(m)]]); a.sort((x, y) => y[1] - x[1]); for (let i = 0; i < a.length; i++) a[i] = a[i][0]; return a; }
  function quiesce(al, be, ply, q) {
    if (tick()) return 0; const ck = q < 6 && inCheck(); let best = -MATE + ply;
    if (!ck) { best = evaluate(); if (best >= be || q > 24) return best; if (best > al) al = best; }
    for (const m of order(gen(!ck), 0, 99)) {
      if (!ck && best + VAL[b[to(m)] & 7] + 150 < al) continue; if (!make(m)) { undo(); continue; } const v = -quiesce(-be, -al, ply + 1, q + 1); undo(); if (stopped) return 0;
      if (v > best) { best = v; if (v > al) al = v; if (v >= be) break; }
    } return best;
  }
  function search(d, al, be, ply, nul) {
    const ck = inCheck();
    if (ply) { if (half >= 120) return 0; if (repeats() > 1) { const p = perpetual(); return p < 0 ? 0 : (p === stm >> 3 ? -1 : 1) * (MATE - 1000); } }
    if (ck && ply < 40) d++; if (d <= 0) return quiesce(al, be, ply, 0); if (tick()) return 0;
    const i = h1 & (TTN - 1); let tt = 0;
    if (tk[i] === h2 && tk1[i] === h1) { tt = tm[i]; if (ply && td[i] >= d) { let v = tv[i]; if (v > MATE - 200) v -= ply; else if (v < -MATE + 200) v += ply; if (tf[i] === 0 || tf[i] === 1 && v >= be || tf[i] === 2 && v <= al) return v; } }
    if (be - al === 1 && !ck && nul && d >= 3 && evaluate() >= be) {
      let big = false; for (const s of SQ) if (b[s] && (b[s] & 8) === stm && (b[s] & 7) > 3 && (b[s] & 7) < 7) { big = true; break; }
      if (big) { const hf = half, a = h1, c = h2; stm ^= 8; h1 ^= S1; h2 ^= S2; half = 0; const v = -search(d - 3, -be, -be + 1, ply + 1, false); stm ^= 8; h1 = a; h2 = c; half = hf; if (stopped) return 0; if (v >= be) return be; }
    }
    let best = -MATE * 2, bm = 0, n = 0; const a0 = al;
    for (const m of order(gen(false), tt, ply)) {
      if (!make(m)) { undo(); continue; } n++; let v; const quiet = !flag(m);
      if (n === 1) v = -search(d - 1, -be, -al, ply + 1, true);
      else { const r = quiet && !ck && d > 2 && n > 4 ? n > 14 ? 2 : 1 : 0; v = -search(d - 1 - r, -al - 1, -al, ply + 1, true); if (v > al && (r || v < be)) v = -search(d - 1, -be, -al, ply + 1, true); }
      undo(); if (stopped) return 0;
      if (v > best) { best = v; bm = m; if (v > al) al = v; if (v >= be) { if (quiet) { const k = kil[ply] || (kil[ply] = [0, 0]); if (k[0] !== m) { k[1] = k[0]; k[0] = m; } hist[b[from(m)] * 256 + to(m)] += d * d; } break; } }
    }
    if (!n) return -MATE + ply; // 將死和困斃都算輸
    let sv = best; if (sv > MATE - 200) sv += ply; else if (sv < -MATE + 200) sv -= ply;
    tk[i] = h2; tk1[i] = h1; tm[i] = bm; tv[i] = sv; td[i] = d; tf[i] = best >= be ? 1 : best <= a0 ? 2 : 0; return best;
  }
  function line(n) { const r = []; let c = 0; while (c < Math.min(n, 8)) { const i = h1 & (TTN - 1); if (tk[i] !== h2 || tk1[i] !== h1 || !tm[i] || !gen(false).includes(tm[i])) break; const m = tm[i]; if (!make(m)) { undo(); break; } r.push(m); c++; } while (c--) undo(); return r; }
  function think(ms, maxD) {
    hist.fill(0); kil.length = 0; stopAt = Date.now() + ms; stopped = false; nodes = 0; const L = legal(); if (!L.length) return null; let res = { move: L[0], score: 0, depth: 0, pv: [L[0]] };
    for (let d = 1; d <= (maxD || 30); d++) { const v = search(d, -MATE * 2, MATE * 2, 0, false); if (stopped) break; res = { move: tm[h1 & (TTN - 1)], score: v, depth: d, pv: line(d) }; if (Math.abs(v) > MATE - 200 && d > MATE - Math.abs(v)) break; }
    return res;
  }
  const LEVELS = [null, { d: 1, noise: 260, wild: .3 }, { d: 2, noise: 120, wild: .1 }, { d: 3, noise: 40, wild: 0 }, { ms: 900 }, { ms: 3000 }];
  function pick(level) {
    let c = LEVELS[level]; const L = legal(); if (!L.length) return null; if (c.ms && stack.length < 4) c = { d: 3, noise: 22, wild: 0 }; // 開局有點變化
    if (c.ms) return think(c.ms).move; if (Math.random() < c.wild) return L[Math.floor(Math.random() * L.length)];
    let best = L[0], bv = -1e9; stopAt = Date.now() + 4000; stopped = false; hist.fill(0);
    for (const m of L) { make(m); const v = -search(c.d - 1, -MATE * 2, MATE * 2, 1, false) + (Math.random() - .5) * c.noise; undo(); if (stopped) break; if (v > bv) { bv = v; best = m; } } return best;
  }
  function review(ms) {
    const m = undo(), best = think(ms); make(m); if (best.move === m) return { best: m, score: best.score, played: best.score, reply: best.pv[1] || 0 };
    const st = status(); if (st === 'mate' || st === 'stuck') return { best: m, score: MATE - 1, played: MATE - 1, reply: 0 }; if (st !== 'play' && st !== 'check') return { best: best.move, score: best.score, played: 0, reply: 0 };
    const r = think(ms, Math.max(1, best.depth - 1)); return { best: best.move, score: best.score, played: -r.score, reply: r.move };
  }
  function threat() { if (inCheck()) return 0; const a = h1, c = h2; stm ^= 8; let r = 0; for (const m of legal()) { make(m); if (inCheck() && !legal().length) r = m; undo(); if (r) break; } stm ^= 8; h1 = a; h2 = c; return r; }
  function perft(d) { if (!d) return 1; let n = 0; for (const m of gen(false)) { if (make(m)) n += perft(d - 1); undo(); } return n; }
  function task(q) { load(q.fen); for (const u of q.moves) make(parse(u)); return q.type === 'move' ? pick(q.level) : q.type === 'hint' ? think(q.ms) : review(q.ms); }
  load();
  return { START, VAL, MATE, CAP, SQ, b, at, row, col, own, ev, load, legal, make, undo, status, inCheck, attackersOf, exchange, text, pname, file, name, sq, uci, parse, from, to, flag, think, pick, review, threat, perft, task, evaluate, get stm() { return stm; }, get king() { return king; }, get ply() { return stack.length; } };
}
if (typeof module !== 'undefined') module.exports = XiangqiCore;
