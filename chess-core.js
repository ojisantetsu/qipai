/* 西洋棋規則與電腦對手。整個包在一個函式裡，方便同時在網頁和 Web Worker 使用。 */
function ChessCore() {
  'use strict';
  // 棋子：1兵 2騎士 3主教 4城堡 5皇后 6國王；黑方加 8
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const VAL = [0, 100, 320, 330, 500, 950, 20000];
  const MATE = 30000;
  const N_D = [33, 31, 18, 14, -33, -31, -18, -14], B_D = [17, 15, -17, -15], R_D = [16, 1, -16, -1], K_D = B_D.concat(R_D);
  const CAP = 1, EP = 2, CASTLE = 4, DBL = 8;
  // 位置分數，從白方看，第一列是第 8 排
  const T = {
    1: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,22,22,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-22,-22,10,10,5, 0,0,0,0,0,0,0,0],
    2: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    3: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    4: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    5: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    6: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
    7: [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50]
  };
  const pst = (t, s, black) => { const r = s >> 4, f = s & 7; return T[t][(black ? r : 7 - r) * 8 + f]; };
  // Zobrist
  let seed = 20261216;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
  const Z1 = new Int32Array(16 * 128), Z2 = new Int32Array(16 * 128), ZC1 = new Int32Array(16), ZC2 = new Int32Array(16), ZE1 = new Int32Array(128), ZE2 = new Int32Array(128);
  for (const a of [Z1, Z2, ZC1, ZC2, ZE1, ZE2]) for (let i = 0; i < a.length; i++) a[i] = rnd();
  const ZS1 = rnd(), ZS2 = rnd();
  const castleMask = new Uint8Array(128).fill(15);
  castleMask[4] = 12; castleMask[0] = 13; castleMask[7] = 14; castleMask[116] = 3; castleMask[112] = 7; castleMask[119] = 11;

  const b = new Uint8Array(128);
  let stm = 0, cr = 0, ep = -1, half = 0, full = 1, h1 = 0, h2 = 0, king = [0, 0], stack = [];

  function load(fen) {
    b.fill(0); stack = []; const p = (fen || START).split(' '); let r = 7, f = 0;
    for (const c of p[0]) {
      if (c === '/') { r--; f = 0; } else if (c > '0' && c < '9') f += +c;
      else { const t = ' pnbrqk'.indexOf(c.toLowerCase()), blk = c === c.toLowerCase() ? 8 : 0; b[r * 16 + f] = t | blk; if (t === 6) king[blk >> 3] = r * 16 + f; f++; }
    }
    stm = p[1] === 'b' ? 8 : 0; cr = 0;
    for (const c of p[2] || '-') cr |= { K: 1, Q: 2, k: 4, q: 8 }[c] || 0;
    ep = p[3] && p[3] !== '-' ? sq(p[3]) : -1; half = +(p[4] || 0); full = +(p[5] || 1);
    h1 = h2 = 0;
    for (let s = 0; s < 128; s++) if (!(s & 0x88) && b[s]) { h1 ^= Z1[b[s] * 128 + s]; h2 ^= Z2[b[s] * 128 + s]; }
    h1 ^= ZC1[cr]; h2 ^= ZC2[cr]; if (ep >= 0) { h1 ^= ZE1[ep]; h2 ^= ZE2[ep]; } if (stm) { h1 ^= ZS1; h2 ^= ZS2; }
  }
  const name = s => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
  const sq = n => (n.charCodeAt(1) - 49) * 16 + n.charCodeAt(0) - 97;
  const from = m => m & 127, to = m => (m >> 7) & 127, promo = m => (m >> 14) & 7, flag = m => m >> 17;
  const mk = (f, t, p, fl) => f | (t << 7) | (p << 14) | (fl << 17);

  function attacked(s, side) { // side 方是否攻擊 s
    const d = side ? 16 : -16; let x = s + d;
    for (const o of [d + 1, d - 1]) { x = s + o; if (!(x & 0x88) && b[x] === (1 | side)) return true; }
    for (let i = 0; i < 8; i++) { x = s + N_D[i]; if (!(x & 0x88) && b[x] === (2 | side)) return true; x = s + K_D[i]; if (!(x & 0x88) && b[x] === (6 | side)) return true; }
    for (let i = 0; i < 8; i++) {
      const dd = K_D[i], sl = i < 4 ? 3 : 4; x = s + dd;
      while (!(x & 0x88)) { const p = b[x]; if (p) { if (p === (sl | side) || p === (5 | side)) return true; break; } x += dd; }
    }
    return false;
  }
  const inCheck = () => attacked(king[stm >> 3], stm ^ 8);

  function gen(capsOnly) {
    const L = [], opp = stm ^ 8;
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s]; if (!p || (p & 8) !== stm) continue; const t = p & 7;
      if (t === 1) {
        const d = stm ? -16 : 16, last = stm ? 0 : 7, n = s + d;
        if (!b[n]) {
          if (n >> 4 === last) { for (let q = 5; q > 1; q--) L.push(mk(s, n, q, 0)); }
          else if (!capsOnly) { L.push(mk(s, n, 0, 0)); if (s >> 4 === (stm ? 6 : 1) && !b[n + d]) L.push(mk(s, n + d, 0, DBL)); }
        }
        for (const o of [1, -1]) {
          const x = n + o; if (x & 0x88) continue;
          if (b[x] && (b[x] & 8) === opp) { if (x >> 4 === last) for (let q = 5; q > 1; q--) L.push(mk(s, x, q, CAP)); else L.push(mk(s, x, 0, CAP)); }
          else if (x === ep) L.push(mk(s, x, 0, CAP | EP));
        }
      } else if (t === 2 || t === 6) {
        const D = t === 2 ? N_D : K_D;
        for (let i = 0; i < 8; i++) { const x = s + D[i]; if (x & 0x88) continue; if (!b[x]) { if (!capsOnly) L.push(mk(s, x, 0, 0)); } else if ((b[x] & 8) === opp) L.push(mk(s, x, 0, CAP)); }
        if (t === 6 && !capsOnly) {
          const k = stm ? 4 : 1, q = stm ? 8 : 2;
          if ((cr & k) && !b[s + 1] && !b[s + 2] && !attacked(s, opp) && !attacked(s + 1, opp)) L.push(mk(s, s + 2, 0, CASTLE));
          if ((cr & q) && !b[s - 1] && !b[s - 2] && !b[s - 3] && !attacked(s, opp) && !attacked(s - 1, opp)) L.push(mk(s, s - 2, 0, CASTLE));
        }
      } else {
        const i0 = t === 4 ? 4 : 0, i1 = t === 3 ? 4 : 8;
        for (let i = i0; i < i1; i++) { let x = s + K_D[i]; while (!(x & 0x88)) { if (!b[x]) { if (!capsOnly) L.push(mk(s, x, 0, 0)); } else { if ((b[x] & 8) === opp) L.push(mk(s, x, 0, CAP)); break; } x += K_D[i]; } }
      }
    }
    return L;
  }
  function put(s, p) { b[s] = p; h1 ^= Z1[p * 128 + s]; h2 ^= Z2[p * 128 + s]; }
  function del(s) { const p = b[s]; h1 ^= Z1[p * 128 + s]; h2 ^= Z2[p * 128 + s]; b[s] = 0; }
  function make(m) {
    const f = from(m), t = to(m), fl = flag(m), p = b[f], cs = fl & EP ? t + (stm ? 16 : -16) : t, cap = fl & CAP ? b[cs] : 0;
    stack.push({ m, cap, cr, ep, half, h1, h2 });
    if (cap) del(cs);
    del(f); put(t, promo(m) ? promo(m) | stm : p);
    if ((p & 7) === 6) { king[stm >> 3] = t; if (fl & CASTLE) { const rf = t > f ? t + 1 : t - 2, rt = t > f ? t - 1 : t + 1, r = b[rf]; del(rf); put(rt, r); } }
    h1 ^= ZC1[cr]; h2 ^= ZC2[cr]; cr &= castleMask[f] & castleMask[t]; h1 ^= ZC1[cr]; h2 ^= ZC2[cr];
    if (ep >= 0) { h1 ^= ZE1[ep]; h2 ^= ZE2[ep]; } ep = -1;
    if (fl & DBL) { // 只有真的有兵能吃過路兵時才記錄，重複局面的判斷才會正確
      for (const o of [1, -1]) if (!((t + o) & 0x88) && b[t + o] === (1 | (stm ^ 8))) ep = (f + t) >> 1;
      if (ep >= 0) { h1 ^= ZE1[ep]; h2 ^= ZE2[ep]; }
    }
    half = cap || (p & 7) === 1 ? 0 : half + 1; if (stm) full++;
    stm ^= 8; h1 ^= ZS1; h2 ^= ZS2;
    return !attacked(king[(stm ^ 8) >> 3], stm);
  }
  function undo() {
    const u = stack.pop(), m = u.m; stm ^= 8; if (stm) full--;
    const f = from(m), t = to(m), fl = flag(m);
    b[f] = promo(m) ? 1 | stm : b[t]; b[t] = 0;
    if (fl & CAP) b[fl & EP ? t + (stm ? 16 : -16) : t] = u.cap;
    if ((b[f] & 7) === 6) { king[stm >> 3] = f; if (fl & CASTLE) { const rf = t > f ? t + 1 : t - 2, rt = t > f ? t - 1 : t + 1; b[rf] = b[rt]; b[rt] = 0; } }
    cr = u.cr; ep = u.ep; half = u.half; h1 = u.h1; h2 = u.h2; return m;
  }
  function legal() { const r = []; for (const m of gen(false)) { if (make(m)) r.push(m); undo(); } return r; }
  function repeats() { let n = 1; for (let i = stack.length - 2, k = half; i >= 0 && k > 1; i -= 2, k -= 2) if (stack[i].h1 === h1 && stack[i].h2 === h2) n++; return n; }
  function insufficient() {
    let minor = 0, bc = [0, 0], kn = 0;
    for (let s = 0; s < 128; s++) { if (s & 0x88 || !b[s]) continue; const t = b[s] & 7; if (t === 1 || t > 3 && t < 6) return false; if (t === 2) { kn++; minor++; } if (t === 3) { bc[((s >> 4) + s) & 1]++; minor++; } }
    return minor < 2 || (kn === 0 && (bc[0] === 0 || bc[1] === 0));
  }
  function status() {
    const L = legal(), ck = inCheck();
    if (!L.length) return ck ? 'mate' : 'stalemate';
    if (insufficient()) return 'material'; if (half >= 100) return 'fifty'; if (repeats() >= 3) return 'repeat';
    return ck ? 'check' : 'play';
  }
  function san(m) {
    const f = from(m), t = to(m), p = b[f] & 7, fl = flag(m); let s;
    if (fl & CASTLE) s = t > f ? 'O-O' : 'O-O-O';
    else if (p === 1) s = (fl & CAP ? name(f)[0] + 'x' : '') + name(t) + (promo(m) ? '=' + ' PNBRQK'[promo(m)] : '');
    else {
      const o = legal().filter(x => to(x) === t && from(x) !== f && (b[from(x)] & 7) === p); let d = '';
      if (o.length) { if (!o.some(x => (from(x) & 7) === (f & 7))) d = name(f)[0]; else if (!o.some(x => from(x) >> 4 === f >> 4)) d = name(f)[1]; else d = name(f); }
      s = ' PNBRQK'[p] + d + (fl & CAP ? 'x' : '') + name(t);
    }
    make(m); const c = inCheck(); if (c) s += legal().length ? '+' : '#'; undo(); return s;
  }
  const uci = m => name(from(m)) + name(to(m)) + (promo(m) ? ' pnbrqk'[promo(m)] : '');
  const parse = u => legal().find(m => uci(m) === u);

  // 在 s 這格連續互吃，side 先吃，最後能賺多少
  function exchange(s, side) {
    const a = leastAttacker(s, side); if (a < 0) return 0;
    const victim = b[s], p = b[a]; b[s] = p; b[a] = 0;
    const g = Math.max(0, VAL[victim & 7] - exchange(s, side ^ 8)); b[s] = victim; b[a] = p; return g;
  }
  function attackersOf(s, side) {
    const r = [], d = side ? 16 : -16; let x;
    for (const o of [d + 1, d - 1]) { x = s + o; if (!(x & 0x88) && b[x] === (1 | side)) r.push(x); }
    for (const o of N_D) { x = s + o; if (!(x & 0x88) && b[x] === (2 | side)) r.push(x); }
    for (let i = 0; i < 8; i++) { x = s + K_D[i]; let one = true; while (!(x & 0x88)) { const p = b[x]; if (p) { if ((p & 8) === side) { const t = p & 7; if (t === 5 || t === (i < 4 ? 3 : 4) || (t === 6 && one)) r.push(x); } break; } one = false; x += K_D[i]; } }
    return r;
  }
  function leastAttacker(s, side) { let best = -1; for (const a of attackersOf(s, side)) if (best < 0 || VAL[b[a] & 7] < VAL[b[best] & 7]) best = a; return best; }

  function evaluate() {
    let mg = 0, eg = 0, ph = 0; const bis = [0, 0], pf = [new Uint8Array(10), new Uint8Array(10)], pawns = [];
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; } const p = b[s]; if (!p) continue;
      const t = p & 7, c = p & 8, sg = c ? -1 : 1;
      if (t === 6) { mg += sg * pst(6, s, c); eg += sg * pst(7, s, c); continue; }
      const v = VAL[t] + pst(t, s, c); mg += sg * v; eg += sg * v;
      if (t === 1) { pf[c >> 3][(s & 7) + 1]++; pawns.push(s); } else { ph += t === 5 ? 4 : t === 4 ? 2 : 1; if (t === 3) bis[c >> 3]++; if (t === 4) { let o = true; for (let r = 0; r < 8; r++) if ((b[r * 16 + (s & 7)] & 7) === 1) { o = false; break; } if (o) mg += sg * 18; } }
    }
    if (bis[0] > 1) { mg += 28; eg += 40; } if (bis[1] > 1) { mg -= 28; eg -= 40; }
    for (const s of pawns) {
      const c = b[s] & 8, i = c >> 3, f = (s & 7) + 1, sg = c ? -1 : 1, d = c ? -16 : 16; let v = 0, e = 0;
      if (pf[i][f] > 1) v -= 8; if (!pf[i][f - 1] && !pf[i][f + 1]) v -= 12;
      let pass = true; for (let x = s + d; !(x & 0x88) && pass; x += d) for (const o of [-1, 0, 1]) if (!((x + o) & 0x88) && b[x + o] === (1 | (c ^ 8))) pass = false;
      if (pass) { const r = c ? 7 - (s >> 4) : s >> 4; v += r * r; e += r * r * 3; }
      mg += sg * v; eg += sg * (v + e);
    }
    // 殘局優勢方要把對方國王逼到邊上
    ph = Math.min(24, ph); if (ph < 8 && Math.abs(eg) > 300) { const w = eg > 0 ? 1 : 0, k = king[w], o = king[w ^ 1]; const cd = Math.max(3 - (k & 7), (k & 7) - 4) + Math.max(3 - (k >> 4), (k >> 4) - 4), kd = Math.abs((k & 7) - (o & 7)) + Math.abs((k >> 4) - (o >> 4)); eg += (w ? 1 : -1) * (cd * 10 + (14 - kd) * 5); }
    const r = Math.round((mg * ph + eg * (24 - ph)) / 24); return (stm ? -r : r) + 8;
  }

  const TTN = 1 << 18, tk = new Int32Array(TTN), tk1 = new Int32Array(TTN), tm = new Int32Array(TTN), tv = new Int16Array(TTN), td = new Int8Array(TTN), tf = new Uint8Array(TTN);
  let nodes = 0, stopAt = 0, stopped = false; const killers = [], hist = new Int32Array(16 * 128);
  const now = () => Date.now();
  function order(L, tt, ply) {
    const k = killers[ply] || [0, 0];
    const sc = L.map(m => m === tt ? 1e9 : flag(m) & CAP ? 1e7 + (VAL[b[to(m)] & 7] || 100) * 16 - (b[from(m)] & 7) : promo(m) ? 9e6 + promo(m) : m === k[0] ? 8e6 : m === k[1] ? 7e6 : hist[b[from(m)] * 128 + to(m)]);
    return L.map((m, i) => [m, sc[i]]).sort((x, y) => y[1] - x[1]).map(x => x[0]);
  }
  function quiesce(al, be, ply) {
    if ((++nodes & 1023) === 0 && now() > stopAt) stopped = true; if (stopped) return 0;
    const ck = ply < 40 && inCheck(); let best = -MATE + ply;
    if (!ck) { best = evaluate(); if (best >= be) return best; if (best > al) al = best; if (ply > 60) return best; }
    for (const m of order(gen(!ck), 0, 63)) {
      if (!ck && !promo(m) && best + VAL[b[to(m)] & 7 || 1] + 200 < al) continue;
      if (!make(m)) { undo(); continue; } const v = -quiesce(-be, -al, ply + 1); undo(); if (stopped) return 0;
      if (v > best) { best = v; if (v > al) al = v; if (v >= be) break; }
    }
    return best;
  }
  function search(d, al, be, ply, nul) {
    if (ply && (half >= 100 || repeats() > 1 || insufficient())) return 0;
    const ck = inCheck(); if (ck) d++; if (d <= 0) return quiesce(al, be, ply);
    if ((++nodes & 1023) === 0 && now() > stopAt) stopped = true; if (stopped) return 0;
    const i = h1 & (TTN - 1); let tt = 0;
    if (tk[i] === h2 && tk1[i] === h1) { tt = tm[i]; if (ply && td[i] >= d) { let v = tv[i]; if (v > MATE - 200) v -= ply; else if (v < -MATE + 200) v += ply; if (tf[i] === 0 || (tf[i] === 1 && v >= be) || (tf[i] === 2 && v <= al)) return v; } }
    const pv = be - al > 1;
    if (!pv && !ck && nul && d >= 3 && evaluate() >= be) {
      let big = false; for (let s = 0; s < 120 && !big; s++) { if (s & 0x88) { s += 7; continue; } if ((b[s] & 8) === stm && (b[s] & 7) > 1 && (b[s] & 7) < 6) big = true; }
      if (big) {
        const e = ep, a1 = h1, a2 = h2, hf = half; if (ep >= 0) { h1 ^= ZE1[ep]; h2 ^= ZE2[ep]; } ep = -1; half = 0; stm ^= 8; h1 ^= ZS1; h2 ^= ZS2;
        const v = -search(d - 3, -be, -be + 1, ply + 1, false); stm ^= 8; ep = e; h1 = a1; h2 = a2; half = hf; if (stopped) return 0; if (v >= be) return be;
      }
    }
    let best = -MATE * 2, bm = 0, n = 0; const a0 = al;
    for (const m of order(gen(false), tt, ply)) {
      if (!make(m)) { undo(); continue; } n++; let v; const quiet = !(flag(m) & CAP) && !promo(m);
      if (n === 1) v = -search(d - 1, -be, -al, ply + 1, true);
      else { const r = quiet && !ck && d > 2 && n > 4 ? 1 + (n > 12 ? 1 : 0) : 0; v = -search(d - 1 - r, -al - 1, -al, ply + 1, true); if (v > al && (r || v < be)) v = -search(d - 1, -be, -al, ply + 1, true); }
      undo(); if (stopped) return 0;
      if (v > best) { best = v; bm = m; if (v > al) al = v; if (v >= be) { if (quiet) { const k = killers[ply] || (killers[ply] = [0, 0]); if (k[0] !== m) { k[1] = k[0]; k[0] = m; } hist[b[from(m)] * 128 + to(m)] += d * d; } break; } }
    }
    if (!n) return ck ? -MATE + ply : 0;
    let sv = best; if (sv > MATE - 200) sv += ply; else if (sv < -MATE + 200) sv -= ply;
    tk[i] = h2; tk1[i] = h1; tm[i] = bm; tv[i] = sv; td[i] = d; tf[i] = best >= be ? 1 : best <= a0 ? 2 : 0;
    return best;
  }
  // 搜尋最佳步：回傳 { move, score, depth, pv }
  function think(ms, maxD) {
    hist.fill(0); killers.length = 0; stopAt = now() + ms; stopped = false; nodes = 0;
    const L = legal(); if (!L.length) return null; let res = { move: L[0], score: 0, depth: 0, pv: [L[0]] };
    for (let d = 1; d <= (maxD || 30); d++) {
      const v = search(d, -MATE * 2, MATE * 2, 0, false); if (stopped) break;
      const i = h1 & (TTN - 1); res = { move: tm[i], score: v, depth: d, pv: line(d) };
      if (Math.abs(v) > MATE - 200 && d > MATE - Math.abs(v)) break;
    }
    return res;
  }
  function line(n) { const r = []; let c = 0; while (c < Math.min(n, 8)) { const i = h1 & (TTN - 1); if (tk[i] !== h2 || tk1[i] !== h1 || !tm[i] || !gen(false).includes(tm[i])) break; const m = tm[i]; if (!make(m)) { undo(); break; } r.push(m); c++; } while (c--) undo(); return r; }
  const LEVELS = [null, { d: 1, noise: 260, wild: .3 }, { d: 2, noise: 120, wild: .1 }, { d: 3, noise: 40, wild: 0 }, { ms: 900 }, { ms: 3000 }];
  function pick(level) {
    const c = LEVELS[level], L = legal(); if (!L.length) return null;
    if (c.ms) return think(c.ms).move;
    if (Math.random() < c.wild) return L[Math.floor(Math.random() * L.length)];
    let best = null, bv = -1e9; stopAt = now() + 4000; stopped = false; hist.fill(0);
    for (const m of L) { make(m); const v = -search(c.d - 1, -MATE * 2, MATE * 2, 1, false) + (Math.random() - .5) * c.noise; undo(); if (v > bv) { bv = v; best = m; } }
    return best;
  }
  // 檢查剛下的最後一步：和最佳步差多少
  function review(ms) {
    const m = undo(); const best = think(ms); make(m);
    if (best.move === m) return { best: best.move, score: best.score, played: best.score, reply: best.pv[1] || 0 };
    const st = status(); if (st === 'mate') return { best: m, score: MATE - 1, played: MATE - 1, reply: 0 };
    if (st !== 'play' && st !== 'check') return { best: best.move, score: best.score, played: 0, reply: 0 };
    const r = think(ms, Math.max(1, best.depth - 1)); return { best: best.move, score: best.score, played: -r.score, reply: r.move };
  }
  // 假設輪到的一方先不動，另一方能不能一步將死（用來說明「威脅將死」）
  function threat() {
    if (inCheck()) return 0; const e = ep, a = h1, c = h2; ep = -1; stm ^= 8; let r = 0;
    for (const m of legal()) { make(m); if (inCheck() && !legal().length) r = m; undo(); if (r) break; }
    stm ^= 8; ep = e; h1 = a; h2 = c; return r;
  }
  function perft(d) { if (!d) return 1; let n = 0; for (const m of gen(false)) { if (make(m)) n += perft(d - 1); undo(); } return n; }
  function task(q) { load(q.fen); for (const u of q.moves) make(parse(u)); if (q.type === 'move') return pick(q.level); if (q.type === 'hint') return think(q.ms); return review(q.ms); }
  load();
  return { START, VAL, MATE, CAP, EP, CASTLE, b, load, legal, make, undo, status, inCheck, attacked, attackersOf, exchange, san, uci, parse, from, to, promo, flag, name, sq, think, pick, review, threat, perft, task, evaluate, get stm() { return stm; }, get king() { return king; }, get ply() { return stack.length; }, get full() { return full; } };
}
if (typeof module !== 'undefined') module.exports = ChessCore;
