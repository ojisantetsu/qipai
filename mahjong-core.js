/* 台灣 16 張麻將：規則、三種算台（台北台 tp、南部台 so、台東台 tt）和電腦對手。網頁和 Node 都能用 */
function MahjongCore() {
  'use strict';
  const WT = .25;
  // 牌：0–8 萬、9–17 筒、18–26 索、27–30 東南西北、31–33 中發白、34–37 春夏秋冬、38–41 梅蘭菊竹
  const NUM = '一二三四五六七八九', HON = '東南西北中發白', FL = '春夏秋冬梅蘭菊竹', RULE = { tp: TX('台北台'), so: TX('南部台'), tt: TX('台東台') }, BASE = 30, TAI = 10, KEEP = 16;
  const zname = t => t < 27 ? NUM[t % 9] + '萬筒索'[(t / 9) | 0] : t < 34 ? (t === 31 ? '紅中' : t === 32 ? '青發' : t === 33 ? '白板' : HON[t - 27] + '風') : FL[t - 34], NAMES = Array.from({ length: 42 }, (_, t) => TX(zname(t))), name = t => NAMES[t], su = t => t < 27 ? (t / 9) | 0 : 3, nx = p => (p + 1) & 3;
  const cnt = h => { const c = new Int8Array(34); for (const t of h) c[t]++; return c; };

  /* ---------- 還差幾步聽牌 ---------- */
  const memo = [new Map(), new Map()];
  function grp(c, o, n, hon) { // 這一門能組出的 [有沒有眼][幾副] → 最多幾組搭子
    let k = 0; for (let i = 0; i < n; i++) k = k * 5 + c[o + i]; const M = memo[hon]; let r = M.get(k); if (r) return r; r = new Int8Array(12).fill(-1); const a = Array.from({ length: n }, (_, i) => c[o + i]);
    const go = (i, p, s, t) => {
      while (i < n && !a[i]) i++; if (i >= n) { if (s < 6 && t > r[p * 6 + s]) r[p * 6 + s] = t; return; }
      if (a[i] > 2) { a[i] -= 3; go(i, p, s + 1, t); a[i] += 3; } if (a[i] > 1) { a[i] -= 2; if (!p) go(i, 1, s, t); go(i, p, s, t + 1); a[i] += 2; }
      if (!hon) { if (i < n - 2 && a[i + 1] && a[i + 2]) { a[i]--; a[i + 1]--; a[i + 2]--; go(i, p, s + 1, t); a[i]++; a[i + 1]++; a[i + 2]++; } if (i < n - 1 && a[i + 1]) { a[i]--; a[i + 1]--; go(i, p, s, t + 1); a[i]++; a[i + 1]++; } if (i < n - 2 && a[i + 2]) { a[i]--; a[i + 2]--; go(i, p, s, t + 1); a[i]++; a[i + 2]++; } }
      const x = a[i]; a[i] = 0; go(i + 1, p, s, t); a[i] = x;
    }; go(0, 0, 0, 0); if (M.size > 60000) M.clear(); M.set(k, r); return r;
  }
  const G4 = c => [grp(c, 0, 9, 0), grp(c, 9, 9, 0), grp(c, 18, 9, 0), grp(c, 27, 7, 1)];
  function mix(A, B) { const r = new Int8Array(12).fill(-1); for (let i = 0; i < 12; i++) { if (A[i] < 0) continue; for (let j = 0; j < 12; j++) { if (B[j] < 0 || i > 5 && j > 5) continue; const s = i % 6 + j % 6; if (s > 5) continue; const k = (i > 5 || j > 5 ? 6 : 0) + s, t = A[i] + B[j]; if (t > r[k]) r[k] = t; } } return r; }
  function fin(A, B, N) { let b = 99; for (let i = 0; i < 12; i++) { if (A[i] < 0) continue; for (let j = 0; j < 12; j++) { if (B[j] < 0 || i > 5 && j > 5) continue; const s = i % 6 + j % 6; if (s > N) continue; const v = 2 * (N - s) - Math.min(A[i] + B[j], N - s) - (i > 5 || j > 5 ? 1 : 0); if (v < b) b = v; } } return b; }
  const steps = (c, N) => { const g = G4(c); return fin(mix(g[0], g[1]), mix(g[2], g[3]), N); }; // −1 胡牌、0 聽牌、1 差一步…
  function useful(c, N, see) { // 哪些牌摸進來會更接近胡牌。see：自己看得到的張數
    const g = G4(c), sh = fin(mix(g[0], g[1]), mix(g[2], g[3]), N), L = []; let n = 0; for (let u = 0; u < 4; u++) { const o = [0, 1, 2, 3].filter(x => x !== u), M = mix(mix(g[o[0]], g[o[1]]), g[o[2]]), b = u * 9, m = u < 3 ? 9 : 7; for (let i = 0; i < m; i++) { const t = b + i; if (c[t] > 3) continue; c[t]++; const v = fin(M, grp(c, b, m, u < 3 ? 0 : 1), N); c[t]--; if (v < sh) { const k = Math.max(0, 4 - see[t]); L.push([t, k]); n += k; } } } return { sh, L, n };
  }
  const waits = (c, N) => { const r = []; if (steps(c, N) !== 0) return r; for (let t = 0; t < 34; t++) if (c[t] < 4) { c[t]++; if (steps(c, N) < 0) r.push(t); c[t]--; } return r; };

  /* ---------- 牌局 ---------- */
  function start({ rule, dealer, run = 0, wind = 0, door = false }) {
    const w = []; for (let t = 0; t < 34; t++) w.push(t, t, t, t); if (rule !== 'so') for (let t = 34; t < 42; t++) w.push(t); for (let i = w.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0;[w[i], w[j]] = [w[j], w[i]]; }
    const dice = [0, 0, 0].map(() => 1 + (Math.random() * 6 | 0)), base = door ? (dealer + dice[0] + dice[1] + dice[2] - 1) & 3 : dealer, S = { rule, dealer, run, wind, base, dice, wall: w, h: [[], [], [], []], f: [[], [], [], []], m: [[], [], [], []], d: [[], [], [], []], log: [], turn: dealer, phase: 'draw', drawn: -1, last: null, kong: false, calls: 0, go: 0, end: null };
    for (let i = 0; i < 4; i++) { const p = (dealer + i) & 3; S.h[p] = w.splice(0, 16); } for (let i = 0; i < 4; i++) { const p = (dealer + i) & 3; let k; while ((k = S.h[p].findIndex(t => t > 33)) >= 0) { S.f[p].push(S.h[p].splice(k, 1)[0]); S.h[p].push(w.pop()); } S.h[p].sort((a, b) => a - b); } return S;
  }
  const left = S => Math.max(0, S.wall.length - KEEP), seat = (S, p) => (p - S.base + 4) & 3;
  function draw(S, tail = false) { // 摸牌，摸到花就補。回傳 { t, fl }，沒牌可摸回傳 null
    if (!left(S)) { S.end = { draw: true }; S.phase = 'end'; return null; } const p = S.turn, fl = []; let t = tail ? S.wall.pop() : S.wall.shift(); while (t > 33) { S.f[p].push(t); fl.push(t); if (S.rule === 'tp') { if (S.f[p].length === 8) return flowerWin(S, p, -1, fl); const q = [0, 1, 2, 3].find(x => x !== p && S.f[x].length === 7); if (q !== undefined && S.f[p].length === 1) return flowerWin(S, q, p, fl); } if (!S.wall.length) { S.end = { draw: true }; S.phase = 'end'; return null; } t = S.wall.pop(); }
    S.h[p].push(t); S.drawn = t; S.kong = tail; S.phase = 'act'; S.go++; return { t, fl };
  }
  const N = (S, p) => 5 - S.m[p].length;
  function own(S) { const p = S.turn, c = cnt(S.h[p]), r = { hu: S.drawn >= 0 && steps(c, N(S, p)) < 0, an: [], jia: [] }; if (S.drawn >= 0 && left(S)) { for (let t = 0; t < 34; t++) if (c[t] === 4) r.an.push(t); for (const m of S.m[p]) if (m.k === 'p' && c[m.t]) r.jia.push(m.t); } return r; }
  const take = (S, p, t, n = 1) => { while (n--) S.h[p].splice(S.h[p].indexOf(t), 1); };
  function discard(S, t) { const p = S.turn; take(S, p, t); S.h[p].sort((a, b) => a - b); S.d[p].push(t); S.log.push({ p, t }); S.last = { p, t }; S.drawn = -1; S.kong = false; S.phase = 'claim'; }
  function can(S, p) { // 別人打出（或加槓）的牌，p 能做什麼
    const { p: q, t, rob } = S.last, r = { hu: false, peng: false, gang: false, chi: [] }; if (p === q) return r; const c = cnt(S.h[p]); c[t]++; r.hu = steps(c, N(S, p)) < 0; c[t]--; if (rob || !left(S)) return r; r.peng = c[t] > 1; r.gang = c[t] > 2; if (p === nx(q) && t < 27) { const i = t % 9; for (const [a, b] of [[-2, -1], [-1, 1], [1, 2]]) if (i + a >= 0 && i + b < 9 && c[t + a] && c[t + b]) r.chi.push([t + a, t + b]); } return r;
  }
  function claim(S, p, k, arg) { const { p: q, t } = S.last; if (S.d[q].length) S.d[q].pop(); S.log[S.log.length - 1].got = p; S.calls++; S.turn = p; S.last = null; if (k === 'chi') { take(S, p, arg[0]); take(S, p, arg[1]); S.m[p].push({ k: 'c', t: Math.min(t, arg[0]), x: t, from: q }); } else { take(S, p, t, k === 'gang' ? 3 : 2); S.m[p].push({ k: k === 'gang' ? 'g' : 'p', t, x: t, from: q }); } S.drawn = -1; S.phase = 'act'; if (k === 'gang') return draw(S, true); return true; }
  function anGang(S, t) { take(S, S.turn, t, 4); S.m[S.turn].push({ k: 'a', t }); S.calls++; return draw(S, true); }
  function jiaGang(S, t) { const p = S.turn; take(S, p, t); const m = S.m[p].find(x => x.k === 'p' && x.t === t); m.k = 'j'; S.calls++; S.last = { p, t, rob: true }; S.phase = 'rob'; } // 先讓別人決定要不要搶槓，再 draw(S, true)
  function pass(S) { if (S.phase === 'rob') { S.last = null; return draw(S, true); } S.turn = nx(S.last.p); S.phase = 'draw'; return true; }

  /* ---------- 算台 ---------- */
  function split(c, n) { // 所有拆法：[[眼, [['k',t]|['s',t]…]]…]
    const R = [], cur = []; const go = (i, e) => { while (i < 34 && !c[i]) i++; if (i > 33) { if (e >= 0 && cur.length === n) R.push([e, cur.slice()]); return; } if (c[i] > 2) { c[i] -= 3; cur.push(['k', i]); go(i, e); cur.pop(); c[i] += 3; } if (e < 0 && c[i] > 1) { c[i] -= 2; go(i, i); c[i] += 2; } if (i < 27 && i % 9 < 7 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; cur.push(['s', i]); go(i, e); cur.pop(); c[i]++; c[i + 1]++; c[i + 2]++; } }; go(0, -1); return R;
  }
  const VAL = { // [台北台, 南部台]
    門清: [1, 1], 自摸: [1, 1], 門清自摸: [3, 3], 搶槓: [1, 1], 槓上開花: [1, 1], 海底撈月: [1, 1], 河底撈魚: [1, 1], 獨聽: [1, 0], 全求人: [2, 2], 半求人: [1, 0], 平胡: [2, 2], 三暗刻: [2, 2], 四暗刻: [5, 4], 五暗刻: [8, 4], 碰碰胡: [4, 2], 混一色: [4, 2], 清一色: [8, 4], 字一色: [16, 4], 小三元: [4, 2], 大三元: [8, 4], 小四喜: [8, 4], 大四喜: [16, 4], 天胡: [16, 4], 地胡: [16, 4], 門風: [1, 1], 圈風: [1, 1], 三元牌: [1, 1], 正花: [1, 0], 花槓: [2, 0], 八仙過海: [8, 0], 七搶一: [8, 0]
  };
  for (const k of Object.keys(VAL)) { const t = TX(k); if (t !== k) VAL[t] = VAL[k]; } // 翻譯後的名稱也能查到台數
  function honors(S, p, K) { const r = [], d = K.filter(t => t > 30).length, g = seat(S, p); for (const t of K) { if (t > 30) r.push([name(t), 1]); else if (t > 26) { if (t - 27 === g) r.push([TX`門風（${name(t)}）`, 1]); if (t - 27 === S.wind) r.push([TX`圈風（${name(t)}）`, 1]); } } return r; }
  function flowers(S, p) { const f = S.f[p], r = [], g = seat(S, p); if (S.rule === 'so') return r; if (S.rule === 'tt') { if (f.length) r.push([TX`花牌 ${f.length} 張`, f.length]); return r; } for (const b of [34, 38]) { const a = f.filter(t => t >= b && t < b + 4); if (a.length === 4) r.push([b === 34 ? TX('花槓（春夏秋冬）') : TX('花槓（梅蘭菊竹）'), 2]); else if (a.includes(b + g)) r.push([TX`正花（${name(b + g)}）`, 1]); } return r; }
  function tally(S, p, t, self, fl = {}) { // 胡 t 這張牌有哪些台。S.h[p] 不含 t
    const M = S.m[p], n = 5 - M.length, c = cnt(S.h[p]), so = S.rule === 'so' ? 1 : 0, W = waits(c, n); c[t]++; const sp = split(c, n); if (!sp.length) return null;
    const mk = M.filter(m => m.k !== 'c').map(m => m.t), open = M.some(m => m.k !== 'a'), tot = L => L.reduce((a, x) => a + x[1], 0); let best = null;
    for (const [e, st] of sp) {
      const L = [], K = mk.concat(st.filter(x => x[0] === 'k').map(x => x[1])), V = k => { const v = VAL[k][so]; return v; }, add = (k, nm) => { const v = V(k); if (v) L.push([nm || k, v]); };
      if (S.rule === 'tt') { for (const m of M) { const h = m.t > 26 ? 1 : 0, g = m.k === 'a' ? 2 : m.k === 'g' || m.k === 'j' ? 1 : 0; if (m.k !== 'c' && h + g) L.push([g === 2 ? TX`${name(m.t)}暗槓` : g ? TX`${name(m.t)}明槓` : TX`${name(m.t)}刻子`, h + g]); } for (const x of st) if (x[0] === 'k' && x[1] > 26) L.push([TX`${name(x[1])}刻子`, 1]); L.push(...flowers(S, p)); }
      else {
        const sky = fl.heaven || fl.earth; if (fl.heaven) add(TX('天胡')); else if (fl.earth) add(TX('地胡')); else if (!open && self) add(TX('門清自摸')); else { if (!open) add(TX('門清')); if (self) add(TX('自摸')); }
        if (fl.rob) add(TX('搶槓')); if (fl.kong && self) add(TX('槓上開花')); if (fl.last) add(self ? TX('海底撈月') : TX('河底撈魚'));
        const all5 = M.length === 5 && M.every(m => m.k !== 'a'); if (all5) add(self ? TX('半求人') : TX('全求人'));
        if (W.length === 1 && !sky && !(all5 && !self)) { const ch = st.find(x => x[0] === 's' && t >= x[1] && t <= x[1] + 2 && (t === x[1] + 1 || t === x[1] && t % 9 === 6 || t === x[1] + 2 && t % 9 === 2)); add(TX('獨聽'), e === t ? TX('單吊') : ch ? t === ch[1] + 1 ? TX('中洞') : TX('邊張') : TX('獨聽')); }
        const an = M.filter(m => m.k === 'a').length + st.filter(x => x[0] === 'k' && (self || x[1] !== t || st.some(y => y[0] === 's' && t >= y[1] && t <= y[1] + 2))).length; if (an > 2) add(an === 3 ? TX('三暗刻') : an === 4 ? TX('四暗刻') : TX('五暗刻'));
        if (K.length === 5) add(TX('碰碰胡')); const used = [e, ...K, ...M.filter(m => m.k === 'c').map(m => m.t), ...st.filter(x => x[0] === 's').map(x => x[1])], su3 = new Set(used.filter(x => x < 27).map(su)), hon = used.some(x => x > 26);
        if (!su3.size) add(TX('字一色')); else if (su3.size === 1) add(hon ? TX('混一色') : TX('清一色'));
        if (!K.length && !hon && !S.f[p].length && !self && W.length > 1 && st.some(x => x[0] === 's' && (t === x[1] && t % 9 < 6 || t === x[1] + 2 && t % 9 > 2))) add(TX('平胡'));
        const d = K.filter(x => x > 30).length, w = K.filter(x => x > 26 && x < 31).length; let KK = K; if (d === 3) { add(TX('大三元')); KK = KK.filter(x => x < 31); } else if (d === 2 && e > 30) { add(TX('小三元')); KK = KK.filter(x => x < 31); } if (w === 4) { add(TX('大四喜')); KK = KK.filter(x => x > 30); } else if (w === 3 && e > 26 && e < 31) { add(TX('小四喜')); KK = KK.filter(x => x > 30); } L.push(...honors(S, p, KK), ...flowers(S, p));
      }
      if (!best || tot(L) > tot(best)) best = L;
    } return { L: best, n: tot(best) };
  }
  const dealerTai = S => S.rule === 'tt' ? 0 : S.rule === 'so' ? 2 * S.run : 1 + 2 * S.run;
  function settle(S, p, from, T, cap) { // 算每一家的輸贏：牌型台＋莊家和連莊拉莊，超過滿台就以滿台計
    const dt = dealerTai(S), pay = [0, 0, 0, 0], lose = from >= 0 ? [from] : [0, 1, 2, 3].filter(x => x !== p), all = lose.map(q => { const raw = T.n + (p === S.dealer || q === S.dealer ? dt : 0), tai = cap && raw > cap ? cap : raw; return { q, raw, tai }; });
    for (const a of all) { const v = BASE + TAI * a.tai; pay[a.q] -= v; pay[p] += v; } return { p, from, L: T.L, n: Math.max(...all.map(a => a.tai)), raw: T.n, cap, full: all.some(a => a.tai < a.raw), dt, pay, all };
  }
  function win(S, p, cap = 8) { // 胡牌
    const self = S.phase === 'act', t = self ? S.drawn : S.last.t, fl = { kong: S.kong, rob: !self && S.last.rob, last: !left(S), heaven: self && p === S.dealer && S.go === 1 && !S.calls, earth: self && p !== S.dealer && S.go <= 4 && !S.calls && !S.d[p].length }; let from = -1; if (self) take(S, p, t); else { from = S.last.p; if (S.last.rob) { const m = S.m[from].find(x => x.k === 'j' && x.t === t); m.k = 'p'; } else { S.d[from].pop(); S.log[S.log.length - 1].got = p; } }
    const T = tally(S, p, t, self, fl); S.end = Object.assign(settle(S, p, from, T, cap), { t, self }); S.phase = 'end'; return S.end;
  }
  function flowerWin(S, p, from, fl) { const T = { L: [[from < 0 ? TX('八仙過海') : TX('七搶一'), 8]], n: 8 }; S.end = Object.assign(settle(S, p, from, T, 0), { t: fl[fl.length - 1], self: from < 0, flower: true }); S.phase = 'end'; return null; }

  /* ---------- 電腦 ---------- */
  function view(S, p) { const v = new Int8Array(42); for (const t of S.h[p]) v[t]++; for (let q = 0; q < 4; q++) { for (const t of S.d[q]) v[t]++; for (const m of S.m[q]) { if (m.k === 'c') { v[m.t]++; v[m.t + 1]++; v[m.t + 2]++; } else if (m.k === 'a' && q !== p) v[m.t] += 4; else v[m.t] += m.k === 'p' ? 3 : 4; } } return v; }
  const NEXT = [5.5, 14, 24, 34, 44, 54, 60, 66], FIT = [[-3.183, .903, .454, 1.118, -.099, -.091], [-5.519, .708, .613, 1.802, -.138, -.156], [-7.456, .39, 1.255, .952, -.169, -.187], [-13.508, .278, 3.179, -1.334, -.191, -.274], [-16.094, .283, 3.887, -2.353, -.251, -.255], [-16.6, .283, 3.887, -2.353, -.287, -.255]], logi = x => 1 / (1 + Math.exp(-x));
  function hope(S, p, sh, n, n0, L, my = S.m[p].length) { // 胡牌機率：用兩萬局自打的結果統計出來的
    if (sh < 0) return 1; if (!n) return .01 / (sh + 1); const k = left(S), f = FIT[Math.min(sh, 5)], ot = S.m.reduce((a, m, q) => a + (q === p ? 0 : m.length), 0); let x = f[0] + f[1] * Math.log(n) + f[2] * Math.log(k + 1) + f[3] * k / 64 + f[4] * ot + f[5] * my * .5; if (sh > 5) x -= .4 * (sh - 5); if (n0) x += WT * Math.log(n0 / 5.5); if (!sh && L) for (const [t, c] of L) { const i = t % 9; x += c / n * (t > 26 ? .33 : i === 0 || i === 8 ? .47 : i === 1 || i === 7 ? .2 : 0); } return logi(x);
  }
  function worth(S, p, c, M, sh = 1) { // 大概值幾台
    let v = 0; const see = view(S, p), open = M.some(m => m.k !== 'a'), g = seat(S, p); if (S.rule === 'tt') { v += S.f[p].length; for (const m of M) if (m.k !== 'c') v += (m.t > 26 ? 1 : 0) + (m.k === 'a' ? 2 : m.k === 'p' ? 0 : 1); for (let t = 27; t < 34; t++) v += c[t] > 2 ? 1 : c[t] === 2 && see[t] < 4 ? .4 : 0; return v; }
    v += flowers(S, p).reduce((a, x) => a + x[1], 0) + (open ? 0 : [1.3, .8, .45, .2][Math.min(sh, 3)]) + .4; const so = S.rule === 'so', vh = t => t > 30 ? 1 : (t - 27 === g ? 1 : 0) + (t - 27 === S.wind ? 1 : 0); for (const m of M) if (m.k !== 'c' && m.t > 26) v += vh(m.t); const k = [0, 0, 0, 0]; let pr = 0; for (let t = 0; t < 34; t++) { if (!c[t]) continue; k[su(t)] += c[t]; if (c[t] > 1) pr++; if (t > 26) v += c[t] > 2 ? vh(t) : c[t] === 2 && see[t] < 4 ? .4 * vh(t) : 0; } for (const m of M) k[su(m.t)] += 3; const a = k.slice(0, 3).sort((x, y) => y - x), off = a[1] + a[2]; v += (so ? 2 : 4) * (off === 0 ? 1 : off === 1 ? .5 : off === 2 ? .15 : 0); if (!M.some(m => m.k === 'c') && pr + M.length > 4) v += (so ? 2 : 4) * .15; return so ? Math.min(v, 4) : v;
  }
  function ready(S, q) { const n = S.d[q].length, m = S.m[q].length; return m === 5 ? 1 : logi(-5.993 + .808 * n - .031 * n * n + .56 * m + .0715 * m * m); } // 別人已經聽牌的機率
  function risk(S, p, t, see) { // 打出 t 放槍的機率和大概損失
    const u = Math.max(0, 4 - see[t]), i = t % 9; let sum = 0, pr = 0; for (let q = 0; q < 4; q++) { if (q === p) continue; let safe = false; for (let j = S.log.length - 1; j >= 0 && S.log[j].p !== q; j--) if (S.log[j].t === t) safe = true; if (safe) { pr += .0002; continue; }
      let x = -1.988 + (t > 26 ? -2.05 : [-.7, -.32, .17, .17, -.03][Math.min(i, 8 - i)]) + (u === 0 ? -1.1 : u === 1 ? -.8 : u === 2 ? -.37 : 0); if (t > 26 && u < 2) x -= 2.5; const D = S.d[q]; if (D.includes(t)) x -= 2.7; if (t < 27 && (i < 3 || D.includes(t - 3)) && (i > 5 || D.includes(t + 3)) && (i > 2 && D.includes(t - 3) || i < 6 && D.includes(t + 3))) x -= .7;
      const ms = S.m[q].filter(m => m.k !== 'a'); let col = 0; if (ms.length > 2 && S.rule !== 'tt') { const s = new Set(ms.filter(m => m.t < 27).map(m => su(m.t))); if (s.size < 2 && t < 27 && s.has(su(t))) col = 1.2; } const r = logi(x) * ready(S, q), hv = ms.filter(m => m.k !== 'c' && m.t > 26).length + (S.rule === 'tt' ? S.f[q].length : .6); pr += r; sum += r * (BASE + TAI * (1 + hv + col + (q === S.dealer || p === S.dealer ? dealerTai(S) : 0))); } return { pr, sum };
  }
  function options(S, p, deep = true, h = S.h[p], M = S.m[p]) { // 每一種打法的評估，好的在前
    const c = cnt(h), n = 5 - M.length, see = view(S, p), R = []; for (let t = 0; t < 34; t++) { if (!c[t]) continue; c[t]--; const u = useful(c, n, see), r = { t, sh: u.sh, n: u.n, L: u.L, v: worth(S, p, c, M, u.sh), k: risk(S, p, t, see) }; R.push(r); c[t]++; }
    const mn = Math.min(...R.map(r => r.sh)); for (const r of R) { let n0 = 0; if (deep && r.sh === 1 && mn === 1 && r.n) { c[r.t]--; let a = 0, w = 0; for (const [t, k] of r.L) { if (!k) continue; c[t]++; let b = 0; for (let x = 0; x < 34; x++) if (c[x]) { c[x]--; if (steps(c, n) === 0) { const W = useful(c, n, see); if (W.n > b) b = W.n; } c[x]++; } c[t]--; a += b * k; w += k; } c[r.t]++; n0 = w ? a / w : 0; } r.p = hope(S, p, r.sh, r.sh > mn ? Math.min(r.n, NEXT[r.sh] * .8) : r.n, n0, r.L, M.length); const pts = BASE + TAI * (r.v + (p === S.dealer ? dealerTai(S) : 0)); r.s = r.p * (pts * 1.44 + 12) - .8 * r.k.sum; }
    return R.sort((a, b) => b.s - a.s);
  }
  const lone = (c, t) => { const i = t % 9; if (t > 26) return c[t] > 1 ? 0 : 6; return c[t] > 1 ? 0 : 3 - (i && c[t - 1] ? 2 : 0) - (i < 8 && c[t + 1] ? 2 : 0) - (i > 1 && c[t - 2] ? 1 : 0) - (i < 7 && c[t + 2] ? 1 : 0) + Math.abs(i - 4) * .2; };
  function simple(S, p, lv, h = S.h[p], M = S.m[p]) { // 初級：只看自己的牌
    const c = cnt(h), n = 5 - M.length, see = view(S, p); let b = -1, bv = -1e9; for (let t = 0; t < 34; t++) { if (!c[t]) continue; const iso = lone(c, t); c[t]--; const sh = steps(c, n), u = lv > 2 ? useful(c, n, see).n : 0; c[t]++; const v = (lv === 1 ? -sh * 1.2 + Math.random() * 7 : -sh * 100) + u + iso * (lv > 2 ? .4 : 1) + Math.random() * .3; if (v > bv) { bv = v; b = t; } } return b;
  }
  function act(S, lv) { // 輪到電腦
    const p = S.turn, o = own(S); if (o.hu) return { k: 'hu' }; const c = cnt(S.h[p]), n = N(S, p), sh = steps(c, n); if (lv > 1) { for (const t of o.an) { c[t] = 0; const a = steps(c, n - 1); c[t] = 4; if (a <= sh) return { k: 'an', t }; } for (const t of o.jia) { c[t]--; const a = steps(c, n); c[t]++; if (a <= sh) return { k: 'jia', t }; } }
    return { k: 'dis', t: lv > 4 ? options(S, p)[0].t : simple(S, p, lv === 2 && Math.random() < .3 ? 1 : [0, 1, 2, 2, 3][lv]) };
  }
  function after(S, p, k, arg, t) { const h = S.h[p].slice(), rm = x => h.splice(h.indexOf(x), 1); if (k === 'chi') { rm(arg[0]); rm(arg[1]); return [h, S.m[p].concat({ k: 'c', t: Math.min(t, arg[0]) })]; } for (let i = 0; i < (k === 'gang' ? 3 : 2); i++) rm(t); return [h, S.m[p].concat({ k: k === 'gang' ? 'g' : 'p', t })]; }
  function weigh(S, p, o = can(S, p), deep = true) { // 要不要吃碰槓：每個選擇的評估，好的在前。k 空字串代表「過」
    const t = S.last.t, c = cnt(S.h[p]), see = view(S, p), u = useful(c, N(S, p), see), R = [{ k: '', sh: u.sh, n: u.n, s: hope(S, p, u.sh, u.n, 0, u.L) * ((BASE + TAI * (worth(S, p, c, S.m[p], u.sh) + (p === S.dealer ? dealerTai(S) : 0))) * 1.44 + 12) }]; const put = (k, arg) => { const [h, M] = after(S, p, k, arg, t); if (k === 'gang') { const cc = cnt(h), x = useful(cc, 5 - M.length, see); R.push({ k, arg, sh: x.sh, n: x.n, s: hope(S, p, x.sh, x.n, 0, x.L, M.length) * 1.06 * ((BASE + TAI * (worth(S, p, cc, M, x.sh) + (p === S.dealer ? dealerTai(S) : 0))) * 1.44 + 12) }); } else { const b = options(S, p, deep, h, M)[0]; R.push({ k, arg, sh: b.sh, n: b.n, s: b.s, then: b.t }); } };
    if (o.peng) put('peng'); if (o.gang) put('gang'); for (const a of o.chi) put('chi', a); return R.sort((a, b) => b.s - a.s);
  }
  function want(S, p, lv, o = can(S, p)) { // 電腦要不要別人打的牌
    if (o.hu) return { k: 'hu' }; if (!o.peng && !o.gang && !o.chi.length) return null; if (lv > 4) { const b = weigh(S, p, o)[0]; return b.k ? b : null; } const t = S.last.t, sh = steps(cnt(S.h[p]), N(S, p)); if (lv === 1 && Math.random() < .5) return null; let b = null, bs = lv === 1 ? sh + .5 : sh; const q = (k, arg) => { const [h, M] = after(S, p, k, arg, t), c = cnt(h); let s = 99; if (k === 'gang') s = steps(c, 5 - M.length); else for (let x = 0; x < 34; x++) if (c[x]) { c[x]--; s = Math.min(s, steps(c, 5 - M.length)); c[x]++; } if (s < bs || k === 'gang' && s <= sh && lv > 1) { bs = s; b = { k, arg }; } }; if (o.peng) q('peng'); for (const a of o.chi) q('chi', a); if (o.gang) q('gang'); return b;
  }
  function callers(S, get) { // 依照 胡 > 碰槓 > 吃 的順序決定誰拿走。get(p) 回傳 {k,arg} 或 null
    const q = S.last.p, A = [1, 2, 3].map(i => (q + i) & 3).map(p => ({ p, w: get(p) })).filter(x => x.w); return A.find(x => x.w.k === 'hu') || A.find(x => x.w.k === 'peng' || x.w.k === 'gang') || A.find(x => x.w.k === 'chi') || null;
  }
  function sim(o, lv, cap = 8) { // 四家電腦打完一局（測試用）
    const S = start(o); let g = 0; while (S.phase !== 'end' && g++ < 900) { if (S.phase === 'draw') draw(S); else if (S.phase === 'act') { const a = act(S, lv[S.turn]); if (a.k === 'hu') win(S, S.turn, cap); else if (a.k === 'an') anGang(S, a.t); else if (a.k === 'jia') jiaGang(S, a.t); else discard(S, a.t); } else { const w = callers(S, p => want(S, p, lv[p])); if (!w) pass(S); else if (w.w.k === 'hu') win(S, w.p, cap); else claim(S, w.p, w.w.k, w.w.arg); } } return S;
  }
  return { RULE, BASE, TAI, VAL, name, su, nx, cnt, steps, useful, waits, start, left, seat, draw, own, discard, can, claim, anGang, jiaGang, pass, split, tally, dealerTai, settle, win, view, hope, ready, risk, options, act, weigh, want, callers, sim };
}
if (typeof module !== 'undefined') module.exports = MahjongCore;
