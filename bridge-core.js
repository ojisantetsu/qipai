/* 迷你橋牌（不叫牌）：規則、計分與電腦。牌 = 花色*13+點數；花色 0黑桃 1紅心 2方塊 3梅花；點數 0=2 … 12=A
   座位 0你 1左家 2夥伴 3右家，順時針出牌。王牌 0-3 為花色，4 為無王 */
function BridgeCore() {
  'use strict';
  const suit = c => (c / 13) | 0, rank = c => c % 13, HCP = [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4], side = p => p & 1;
  const hcp = h => h.reduce((a, c) => a + HCP[rank(c)], 0), GAME = [10, 10, 11, 11, 9];
  function deal(rnd = Math.random) { for (;;) { const d = Array.from({ length: 52 }, (_, i) => i); for (let i = 51; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [d[i], d[j]] = [d[j], d[i]]; } const h = [0, 1, 2, 3].map(p => d.slice(p * 13, p * 13 + 13)), pt = h.map(hcp); if (pt[0] + pt[2] !== 20) return { h, pt }; } } // 兩隊各 20 點時重發
  function start(h, pt, decl, trump, goal) { const dm = (decl + 2) & 3; return { h: h.map(x => x.slice()), org: h.map(x => x.slice()), pt, decl, dummy: dm, trump, goal, turn: (decl + 1) & 3, lead: (decl + 1) & 3, tr: [], won: [0, 0], n: 0, out: new Array(52).fill(false), nov: [0, 1, 2, 3].map(() => [false, false, false, false]), open: true, past: [] }; }
  // 合約分數（無身價）：t 為莊家方實際墩數
  function value(trump, goal, t) {
    if (t < goal) return -50 * (goal - t); const per = trump === 4 || trump < 2 ? 30 : 20, f = trump === 4 ? 10 : 0, bid = (goal - 6) * per + f; return bid + (t - goal) * per + (bid >= 100 ? 300 : 50) + (goal === 12 ? 500 : goal === 13 ? 1000 : 0);
  }
  const legal = (s, p = s.turn) => { const h = s.h[p]; if (s.tr.length) { const u = suit(s.tr[0].c), f = h.filter(c => suit(c) === u); if (f.length) return f; } return h.slice(); };
  const pow = (c, led, t) => suit(c) === t ? 100 + rank(c) : suit(c) === led ? rank(c) : -1;
  const best = (tr, t) => { const u = suit(tr[0].c); return tr.reduce((a, b) => pow(b.c, u, t) > pow(a.c, u, t) ? b : a); };
  function play(s, c) { const p = s.turn, h = s.h[p]; h.splice(h.indexOf(c), 1); if (s.tr.length && suit(c) !== suit(s.tr[0].c)) s.nov[p][suit(s.tr[0].c)] = true; s.tr.push({ p, c }); s.out[c] = true; s.open = true; if (s.tr.length < 4) { s.turn = (p + 1) & 3; return null; } const w = best(s.tr, s.trump).p, r = { p: w, tr: s.tr }; s.past.push({ w, tr: s.tr }); s.won[side(w)]++; s.tr = []; s.turn = s.lead = w; s.n++; return r; }

  /* ---------- 快速模擬：每人每花色用 13 位元表示 ---------- */
  const top = m => 31 - Math.clz32(m), low = m => 31 - Math.clz32(m & -m);
  let T = 4; // 目前模擬的王牌
  const P = (u, r, led) => u === T ? 100 + r : u === led ? r : -1;
  function pol(H, p, tp, tu, tr, k) { // 知道四家牌時的合理出法（只用在「猜出來」的牌上），回傳 u*13+r
    const me = p * 4, pa = ((p + 2) & 3) * 4, L = ((p + 1) & 3) * 4, R = ((p + 3) & 3) * 4;
    if (!k) {
      let b = -1, bv = -99; const oT = T < 4 ? H[L + T] | H[R + T] : 0, mT = T < 4 ? H[me + T] | H[pa + T] : 0;
      for (let u = 0; u < 4; u++) {
        const m = H[me + u]; if (!m) continue; const a = H[L + u] | H[R + u], q = H[pa + u], t = top(m), all = m | a | q, hi = top(all), ruff = u !== T && T < 4 && (!H[L + u] && H[L + T] || !H[R + u] && H[R + T]); let v, r;
        if (u === T) { if (oT && t > top(oT)) { v = mT > oT ? 30 : 12; r = t; } else if (oT && q && top(q) > top(oT)) { v = 26; r = low(m); } else { v = oT ? 2 : 4; r = oT ? low(m) : t; } }
        else if (ruff) { v = !H[pa + u] && H[pa + T] ? 10 : -6; r = low(m); } else if (t === hi) { v = 22 + (oT ? 0 : 4) + (q && top(q) > t ? -4 : 0); r = t; } else if (q && top(q) === hi) { v = 21; r = low(m); }
        else if (T < 4 && !q && H[pa + T]) { v = 18; r = low(m); } else { const n = bits(m) + bits(q); v = n * .8 - (a ? 2 : 0); r = q && a && top(q) > top(m) ? low(m) : t >= 8 && m & (1 << (t - 1)) ? t : low(m); if (t === 11 && !q) v -= 4; }
        if (v > bv) { bv = v; b = u * 13 + r; }
      } return b;
    }
    const led = tu[0]; let w = 0; for (let i = 1; i < k; i++) if (P(tu[i], tr[i], led) > P(tu[w], tr[w], led)) w = i; const cp = P(tu[w], tr[w], led), mine = ((tp[w] ^ p) & 1) === 0, f = H[me + led];
    const maxOf = q => { const m = H[q * 4 + led]; if (m) return led === T ? 100 + top(m) : top(m); return T < 4 && H[q * 4 + T] ? 100 + top(H[q * 4 + T]) : -1; }; let ot = -1, pt = -1; for (let i = k + 1; i < 4; i++) { const q = (tp[0] + i) & 3, v = maxOf(q); if ((q ^ p) & 1) ot = Math.max(ot, v); else pt = v; }
    const win = mine && cp > ot || pt > cp && pt > ot; // 我方本來就會贏
    if (f) { const lo = low(f); if (win) return led * 13 + lo; const need = Math.max(cp, ot) - (led === T ? 100 : 0); if (need < 13) { const c = need < 0 ? f : f & ~((2 << need) - 1); if (c) return led * 13 + low(c); } if (!mine && ot >= 0 && k < 3) { const n2 = cp - (led === T ? 100 : 0); if (k === 2 && n2 < 13) { const c = n2 < 0 ? f : f & ~((2 << n2) - 1); if (c && low(c) >= 8) return led * 13 + low(c); } } return led * 13 + lo; }
    if (!win && T < 4 && H[me + T]) { const need = Math.max(cp, ot) - 100, m = H[me + T], c = need < 0 ? m : m & ~((2 << need) - 1); if (c) return T * 13 + low(c); }
    let b = -1, bv = 99; for (let u = 0; u < 4; u++) { const m = H[me + u]; if (!m) continue; const a = H[L + u] | H[R + u], r = low(m), n = bits(m); let v = r - n * 1.2; if (u === T) v += 30; if (top(m) > top(a | 0 || 1) && n < 3) v += 4; if (a && n === 2 && top(m) === 11) v += 5; if (v < bv) { bv = v; b = u * 13 + r; } } return b;
  }
  const bits = m => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
  /* 剩下不多時，直接算出雙方最佳打法 */
  const Z1 = new Int32Array(208).map(() => (Math.random() * 4294967296) | 0), Z2 = new Int32Array(208).map(() => (Math.random() * 4294967296) | 0); let tt = new Map(), nd = 0;
  function solve(H, ld, n, a, b) { // 回傳 0、2 這隊能拿幾墩，ld 先出，剩 n 墩
    if (n === 1) { const tu = [], tr = [], tp = []; for (let i = 0; i < 4; i++) { const p = (ld + i) & 3; for (let u = 0; u < 4; u++) if (H[p * 4 + u]) { tu.push(u); tr.push(top(H[p * 4 + u])); tp.push(p); } } let w = 0; for (let i = 1; i < 4; i++) if (P(tu[i], tr[i], tu[0]) > P(tu[w], tr[w], tu[0])) w = i; return tp[w] & 1 ? 0 : 1; }
    let k1 = ld, k2 = n; for (let i = 0; i < 16; i++) { let m = H[i]; while (m) { const r = low(m); m &= m - 1; const z = i * 13 + r; k1 ^= Z1[z]; k2 ^= Z2[z]; } } const key = (k1 >>> 0) * 2097152 + (k2 >>> 11), e = tt.get(key); if (e) { if (e[0] >= b) return e[0]; if (e[1] <= a) return e[1]; if (e[0] === e[1]) return e[0]; a = Math.max(a, e[0]); b = Math.min(b, e[1]); }
    const v = step(H, ld, n, a, b, [], [], 0); const q = e || [0, n]; if (v <= a) q[1] = Math.min(q[1], v); else if (v >= b) q[0] = Math.max(q[0], v); else q[0] = q[1] = v; if (!e) tt.set(key, q); return v;
  }
  function step(H, ld, n, a, b, tu, tr, k) {
    if (k === 4) { let w = 0; for (let i = 1; i < 4; i++) if (P(tu[i], tr[i], tu[0]) > P(tu[w], tr[w], tu[0])) w = i; const p = (ld + w) & 3, g = p & 1 ? 0 : 1; return g + (n === 1 ? 0 : solve(H, p, n - 1, a - g, b - g)); }
    nd++; const p = (ld + k) & 3, mx = !(p & 1), L = [], tp = [0, 1, 2, 3].map(i => (ld + i) & 3), first = pol(H, p, tp, tu, tr, k); L.push(first);
    for (let u = 0; u < 4; u++) { if (k && H[p * 4 + tu[0]] && u !== tu[0]) continue; const m = H[p * 4 + u]; let all = H[u] | H[4 + u] | H[8 + u] | H[12 + u]; for (let i = 0; i < k; i++) if (tu[i] === u) all |= 1 << tr[i]; let pr = false; for (let r = 12; r >= 0; r--) { if (!(all & (1 << r))) continue; if (m & (1 << r)) { if (!pr && u * 13 + r !== first) L.push(u * 13 + r); pr = true; } else pr = false; } }
    let bv = mx ? -1 : 99; for (const c of L) { const u = (c / 13) | 0, r = c % 13; H[p * 4 + u] &= ~(1 << r); tu[k] = u; tr[k] = r; const v = step(H, ld, n, a, b, tu, tr, k + 1); H[p * 4 + u] |= 1 << r; tu.length = tr.length = k; if (mx) { if (v > bv) bv = v; if (bv > a) a = bv; } else { if (v < bv) bv = v; if (bv < b) b = bv; } if (a >= b) break; } return bv;
  }
  function roll(H, tp, tu, tr, turn, n, dd) { // 從目前狀態打到底，回傳 0、2 這隊再拿幾墩。n：剩餘墩數（含進行中的）
    let g = 0, k = tu.length, ld = k ? tp[0] : turn; while (n > 0) { if (!k && n <= dd) { if (tt.size > 60000) tt.clear(); return g + solve(H, ld, n, -1, n + 1); } while (k < 4) { const p = (ld + k) & 3; tp[k] = p; const c = pol(H, p, tp, tu, tr, k), u = (c / 13) | 0; H[p * 4 + u] &= ~(1 << c % 13); tu[k] = u; tr[k] = c % 13; k++; } let w = 0; for (let i = 1; i < 4; i++) if (P(tu[i], tr[i], tu[0]) > P(tu[w], tr[w], tu[0])) w = i; ld = tp[w]; if (!(ld & 1)) g++; tp.length = tu.length = tr.length = k = 0; n--; } return g;
  }
  const mask = h => { const H = new Int32Array(16); h.forEach((x, p) => { for (const c of x) H[p * 4 + suit(c)] |= 1 << rank(c); }); return H; };
  function guess(s, me, rnd) { // 依照報過的牌點和缺門，猜看不到的牌。莊家看得到自己和明牌
    const see = [me]; if (s.open) see.push(s.dummy); if (me === s.dummy) see.push(s.decl); const hid = [0, 1, 2, 3].filter(p => !see.includes(p)), pool = []; for (const p of hid) pool.push(...s.h[p]); const need = hid.map(p => s.h[p].length), left = hid.map(p => s.pt[p] - hcp(s.org[p].filter(c => s.out[c])));
    let b = null, bd = 1e9; for (let t = 0; t < 40 && bd > 0; t++) {
      const g = hid.map(() => []), q = pool.slice(); for (let i = q.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [q[i], q[j]] = [q[j], q[i]]; } const lim = c => hid.filter(p => !s.nov[p][suit(c)]).length; q.sort((x, y) => lim(x) - lim(y) || HCP[rank(y)] - HCP[rank(x)]); const pl = left.slice(); let bad = 0;
      for (const c of q) { let o = hid.map((_, i) => i).filter(i => g[i].length < need[i] && !s.nov[hid[i]][suit(c)]); if (!o.length) { bad += 50; o = hid.map((_, i) => i).filter(i => g[i].length < need[i]); } const v = HCP[rank(c)]; if (v) { const z = o.filter(i => pl[i] >= v); if (z.length) o = z; } let w = 0; for (const i of o) w += need[i] - g[i].length; let x = rnd() * w, pk = o[0]; for (const i of o) { x -= need[i] - g[i].length; pk = i; if (x <= 0) break; } g[pk].push(c); pl[pk] -= v; }
      const d = bad + pl.reduce((a, x) => a + Math.abs(x), 0); if (d < bd) { bd = d; b = g; }
    } const h = s.h.map(x => x); hid.forEach((p, i) => { h[p] = b[i]; }); return h;
  }
  function fit(s, h, me) { // 這副猜的牌，跟看不到的人出過的牌合不合理（越大越可能）
    const M = mask(h), all = s.tr.length ? s.past.concat({ tr: s.tr }) : s.past; let w = 1; for (let i = all.length - 1; i >= 0; i--) { const tr = all[i].tr; for (let k = tr.length - 1; k >= 0; k--) { const { p, c } = tr[k]; M[p * 4 + suit(c)] |= 1 << rank(c); if (p === me || ctl(s, p) === me || p === s.dummy) continue; const a = pol(M, p, tr.slice(0, k).map(t => t.p), tr.slice(0, k).map(t => suit(t.c)), tr.slice(0, k).map(t => rank(t.c)), k); if (suit(a) !== suit(c)) w *= .6; else if (Math.abs(a - c) > 2) w *= .5; } } return w;
  }
  function likely(s, me, N, rnd) { const C = []; let t = 0; for (let i = 0; i < N * 4; i++) { const h = guess(s, me, rnd), w = fit(s, h, me); C.push([h, t += w]); } const r = []; for (let i = 0, j = 0; i < N; i++) { const x = (i + rnd()) * t / N; while (j < C.length - 1 && C[j][1] < x) j++; r.push(C[j][0]); } return r; }
  const ctl = (s, p) => p === s.dummy ? s.decl : p; // 明牌由莊家出
  function analyze(s, N, dd = 5, rnd = Math.random, deep = false) { // 每張可出的牌：平均再拿幾墩、完成合約機會、平均分數（從出牌方看）
    const p = s.turn, me = ctl(s, p), L = legal(s), my = side(p), dc = side(s.decl), R = L.map(c => ({ c, t: 0, ok: 0, v: 0 })); if (L.length === 1 && N < 50) return R; T = s.trump; tt.clear();
    const HS = deep && (s.n || s.tr.length) ? likely(s, me, N, rnd) : null, same = {}; const gone = c => s.out[c]; for (const c of L) { let x = c; while (rank(x) < 12 && (s.h[p].includes(x + 1) || gone(x + 1) && !s.tr.some(t => t.c === x + 1))) { x++; } while (x > c && !s.h[p].includes(x)) x--; same[c] = x; } // 相連的牌效果一樣，只算一次
    for (let k = 0; k < N; k++) { const h = HS ? HS[k] : guess(s, me, rnd), M = mask(h), memo = {}; for (const r of R) { const id = same[r.c]; let g = memo[id]; if (g === undefined) { const H = M.slice(), tp = s.tr.map(t => t.p), tu = s.tr.map(t => suit(t.c)), tr = s.tr.map(t => rank(t.c)); if (!tu.length) tp.length = 0; H[p * 4 + suit(r.c)] &= ~(1 << rank(r.c)); tp.push(p); tu.push(suit(r.c)); tr.push(rank(r.c)); g = roll(H, tp, tu, tr, p, 13 - s.n, dd); memo[id] = g; } const ns = s.won[0] + g, mine = my ? 13 - ns : ns, dt = dc ? 13 - ns : ns, v = s.nd ? (dt >= s.goal ? 300 : -300) : value(s.trump, s.goal, dt); r.t += mine; r.ok += dt >= s.goal ? 1 : 0; r.v += my === dc ? v : -v; } }
    for (const r of R) { r.t /= N; r.ok /= N; r.v /= N; } return R.sort((a, b) => b.v + b.t * 4 - a.v - a.t * 4 || rank(a.c) - rank(b.c));
  }
  function contracts(h, pt, decl, N, dd = 4, rnd = Math.random) { // 看到自己和夥伴的牌，評估五種王牌
    const D = [0, 1, 2, 3, 4].map(() => new Array(14).fill(0)), s0 = start(h, pt, decl, 4, 7); s0.open = true; for (let k = 0; k < N; k++) { const g = guess(s0, decl, rnd), M = mask(g); for (let t = 0; t < 5; t++) { T = t; tt.clear(); const ns = roll(M.slice(), [], [], [], (decl + 1) & 3, 13, dd); D[t][side(decl) ? 13 - ns : ns]++; } }
    const out = []; for (let t = 0; t < 5; t++) { const avg = D[t].reduce((a, n, i) => a + n * i, 0) / N; for (const goal of [7, GAME[t], 12, 13]) out.push({ trump: t, goal, avg, ok: D[t].reduce((a, n, i) => a + (i >= goal ? n : 0), 0) / N, v: D[t].reduce((a, n, i) => a + n * value(t, goal, i), 0) / N }); } return out.sort((a, b) => b.v - a.v);
  }
  function choose(h, pt, decl, lv, rnd = Math.random) { return contracts(h, pt, decl, lv > 3 ? 60 : lv > 1 ? 16 : 5, 0, rnd)[0]; }
  function pick(s, lv, rnd = Math.random) { const L = legal(s); if (L.length === 1) return L[0]; if (lv === 1) return rnd() < .4 ? L[(rnd() * L.length) | 0] : analyze(s, 1, 0, rnd)[0].c; if (lv === 2) return rnd() < .1 ? L[(rnd() * L.length) | 0] : analyze(s, 3, 0, rnd)[0].c; if (lv === 3) return analyze(s, 8, 0, rnd)[0].c; return lv === 4 ? analyze(s, 20, 3, rnd)[0].c : analyze(s, 80, s.n > 6 ? 6 : 5, rnd, true)[0].c; }
  function sure(s) { // 莊家方的穩贏墩：兩手合起來從最大的牌連續往下數
    let n = 0; const a = s.h[s.decl], b = s.dummy >= 0 ? s.h[s.dummy] : []; for (let u = 0; u < 4; u++) { const x = a.filter(c => suit(c) === u), y = b.filter(c => suit(c) === u), all = x.concat(y).map(rank); let k = 0; for (let r = 12; r >= 0; r--) { if (s.out[u * 13 + r]) continue; if (all.includes(r)) k++; else break; } n += Math.min(k, Math.max(x.length, y.length)); } return Math.min(n, 13 - s.n);
  }
  const task = q => q.type === 'con' ? contracts(q.h, q.pt, q.decl, q.N) : q.type === 'choose' ? choose(q.h, q.pt, q.decl, q.level) : q.type === 'move' ? pick(q.s, q.level) : analyze(q.s, q.N, q.dd || 5);
  return { suit, rank, HCP, hcp, side, GAME, deal, start, value, legal, best, play, analyze, contracts, choose, pick, sure, ctl, task, _dd: (h, t, ld) => { T = t; tt.clear(); nd = 0; const r = solve(mask(h), ld, h[0].length, -1, 14); return [r, nd]; }, _roll: (h, t, ld, dd) => { T = t; tt.clear(); return roll(mask(h), [], [], [], ld, h[0].length, dd); } };
}
if (typeof module !== 'undefined') module.exports = BridgeCore;
