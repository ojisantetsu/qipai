/* 撿紅點規則、計分與電腦對手。牌 = 花色*13+點數；花色 0黑桃 1紅心 2方塊 3梅花；點數 0=2 … 12=A */
function HongdianCore() {
  'use strict';
  const suit = c => (c / 13) | 0, rank = c => c % 13, red = c => suit(c) === 1 || suit(c) === 2, num = c => rank(c) === 12 ? 1 : rank(c) + 2; // num：A=1 … K=13
  const SA = 12, CA = 51, DEAL = { 2: 12, 3: 8, 4: 6 };
  const self = c => num(c) === 5 || num(c) > 9, fits = (a, b) => num(a) > 9 || num(b) > 9 ? rank(a) === rank(b) : num(a) + num(b) === 10;
  // 黑 A 的算法：四人 黑桃30、梅花40；三人可選各 30；其餘黑牌 0 分
  const val = (s, c) => red(c) ? num(c) === 1 ? 20 : num(c) < 9 ? num(c) : 10 : c === SA ? s.N === 4 || s.N === 3 && s.ba ? 30 : 0 : c === CA ? s.N === 4 ? 40 : s.N === 3 && s.ba ? 30 : 0 : 0;
  const total = s => 210 + (s.N === 4 ? 70 : s.N === 3 && s.ba ? 60 : 0), base = s => total(s) / s.N;
  function deal(N, first, ba = false, rnd = Math.random) {
    const d = Array.from({ length: 52 }, (_, i) => i); for (let i = 51; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [d[i], d[j]] = [d[j], d[i]]; } const k = DEAL[N];
    return { N, ba, h: Array.from({ length: N }, (_, p) => d.slice(4 + p * k, 4 + p * k + k)), tb: d.slice(0, 4), st: d.slice(28), got: Array.from({ length: N }, () => []), turn: first, tail: (first + N - 1) % N, n: 0, up: -1, dr: null, bl: -1 };
  }
  const five = (c, r) => num(c) === 5 && red(c) === r, bottom = s => s.st[0]; // 底牌：牌堆最後一張，只有尾家看過
  // 一定要重新發牌的情況，回傳原因
  function must(s) {
    const cnt = {}; for (const c of s.tb) cnt[rank(c)] = (cnt[rank(c)] || 0) + 1; for (const r in cnt) if (cnt[r] === 4 || cnt[r] === 3 && self(+r)) return { k: 'same', n: cnt[r], c: +r };
    const r5 = s.tb.filter(c => five(c, true)).length, b5 = s.tb.filter(c => five(c, false)).length; if (r5 === 2) return { k: 'r5' }; if (b5 === 2) return { k: 'b5' }; if (r5 === 1 && five(bottom(s), true)) return { k: 'bot' }; return null;
  }
  // 玩家可以要求重新發牌的情況
  function may(s, p) {
    if (s.h[p].every(c => !val(s, c))) return { k: 'none' }; const cnt = {}, all = s.h[p].concat(s.tb, p === s.tail ? [bottom(s)] : []); for (const c of all) cnt[rank(c)] = (cnt[rank(c)] || 0) + 1; for (const r in cnt) if (cnt[r] === 4) return { k: 'four', c: +r, five: num(+r) === 5 }; return null;
  }
  // 搗牌決定頭家：點數相同的人繼續，沒有重複的人裡點數最大的當頭家
  function cut(N, rnd = Math.random) { const d = Array.from({ length: 52 }, (_, i) => i), rounds = []; let P = Array.from({ length: N }, (_, p) => p); for (;;) { const r = P.map(p => ({ p, c: d.splice((rnd() * d.length) | 0, 1)[0] })); rounds.push(r); const solo = r.filter(x => r.every(y => y === x || num(y.c) !== num(x.c))); if (solo.length) return { rounds, head: solo.reduce((a, b) => num(b.c) > num(a.c) ? b : a).p }; if (d.length < N) return { rounds, head: P[0] }; } }
  const clone = s => Object.assign({}, s, { h: s.h.map(x => x.slice()), tb: s.tb.slice(), st: s.st.slice(), got: s.got.map(x => x.slice()) });
  function opts(s, c) { return s.tb.filter(t => fits(c, t)); }
  const trio = (s, o) => o.length === 3 && rank(o[0]) === rank(o[1]) && rank(o[1]) === rank(o[2]) && self(o[0]); // 三張同點時，第四張全收
  function put(s, c, t) { // 打出或翻出一張，吃掉 t（沒有就留在桌上），回傳收走的牌
    const p = s.turn, o = opts(s, c); if (!o.length) { s.tb.push(c); return []; } const take = trio(s, o) ? o : [o.includes(t) ? t : o[0]]; s.tb = s.tb.filter(x => !take.includes(x)); s.got[p].push(c, ...take); if (s.N === 4 && take.length === 1 && five(c, true) && five(take[0], true)) s.dr = { p, by: s.bl === p ? -1 : s.bl }; return take.concat(c);
  }
  // 四人局的包賠：這樣出牌，之後別人吃到雙紅五時要自己付 60 分
  function risky(s, c, t) {
    if (s.N !== 4 || s.dr) return 0; const h = s.h[s.turn], rest = h.filter(x => x !== c), free = !rest.length || rest.every(x => num(x) === 1 || num(x) === 9), o = opts(s, c), eat = o.length ? o.includes(t) ? t : o[0] : -1;
    if (five(c, true) && eat < 0 && !free && !rest.some(x => five(x, true))) return 1; // 把紅 5 丟到桌上
    if (five(c, false) && eat >= 0 && five(eat, false) && !free && !rest.some(x => five(x, true))) return 2; // 吃掉兩張黑 5
    if (s.tb.some(x => five(x, true)) && h.some(x => five(x, false)) && !(num(c) === 5 && eat >= 0 && five(eat, true))) { const a = [c, eat]; if (!(eat >= 0 && a.some(x => num(x) === 1 && !red(x)) && a.some(x => num(x) === 9 && red(x))) && !rest.some(x => five(x, true))) return 3; } // 有黑 5 卻不吃桌上的紅 5
    return 0;
  }
  const play = (s, c, t) => { if (risky(s, c, t)) s.bl = s.turn; const h = s.h[s.turn]; h.splice(h.indexOf(c), 1); return put(s, c, t); };
  const flip = s => s.up = s.st.pop(), settle = (s, t) => { const r = put(s, s.up, t); s.up = -1; s.n++; s.turn = (s.turn + 1) % s.N; return r; }, done = s => s.n >= 24;
  const raw = (s, p) => s.got[p].reduce((a, c) => a + val(s, c), 0);
  const live = s => s.got.map((_, p) => raw(s, p) + (!s.dr ? 0 : p === s.dr.p ? 60 : s.dr.by < 0 ? -20 : p === s.dr.by ? -60 : 0));
  function score(s) { // 加上雙紅五之後的得分；不夠付的部分照規則補足
    const z = s.got.map((_, p) => raw(s, p)), d = s.dr; if (!d) return z; z[d.p] += 60; if (d.by >= 0) { z[d.by] -= 60; return z; }
    let lack = 0; for (let p = 0; p < s.N; p++) if (p !== d.p) { const x = Math.min(20, z[p]); z[p] -= x; lack += 20 - x; } if (!lack) return z;
    let x = Math.min(lack, Math.max(0, z[d.p] - 70)); z[d.p] -= x; lack -= x; for (let p = 0; p < s.N && lack; p++) if (p !== d.p && z[p] > 130) { x = Math.min(lack, z[p] - 130); z[p] -= x; lack -= x; }
    while (lack) { const P = z.map((_, p) => p).filter(p => p !== d.p && z[p] > 0).sort((a, b) => z[b] - z[a]); if (!P.length) { z[d.p] -= lack; break; } const e = Math.floor(lack / P.length); if (!e) { for (const p of P) if (lack) { z[p]--; lack--; } } else for (const p of P) { x = Math.min(e, z[p]); z[p] -= x; lack -= x; } } return z;
  }
  function points(s) { // 得點。四人局另有總贏、拚零分、達 60 點加倍，發生時整場結束
    const z = score(s), b = base(s), pt = z.map(x => x - b); if (s.N !== 4) return { z, pt, end: null }; const r = z.map((_, p) => raw(s, p)), sp = (p, k) => ({ z, pt: z.map((_, q) => q === p ? 420 : -140), end: k, who: p });
    let w = r.findIndex(x => x >= 250); if (w >= 0) return sp(w, 'all'); w = r.indexOf(0); if (w >= 0) return sp(w, 'zero'); const m = Math.max(...pt); return m >= 60 ? { z, pt: pt.map(x => x * 2), end: 'big', who: pt.indexOf(m) } : { z, pt, end: null };
  }
  const bestT = (s, c, o = opts(s, c)) => o.reduce((b, t) => { const v = x => val(s, x) + (s.N === 4 && num(c) === 5 && red(c) && red(x) ? 80 : 0); return b < 0 || v(t) > v(b) ? t : b; }, -1);
  const seen = s => { const z = new Uint8Array(52); for (const c of s.tb) z[c] = 1; for (const g of s.got) for (const c of g) z[c] = 1; if (s.up >= 0) z[s.up] = 1; for (const c of s.h[s.turn]) z[c] = 1; if (s.turn === s.tail && s.st.length) z[s.st[0]] = 1; return z; };
  function moves(s) { const L = []; for (const c of s.h[s.turn]) { const o = opts(s, c); if (!o.length || trio(s, o)) L.push({ c, t: o.length ? o[0] : -1 }); else for (const t of o) L.push({ c, t }); } return L; }
  function policy(s, rnd = Math.random, z = null) {
    let b = null, bv = -1e9; z = z || seen(s); for (const c of s.h[s.turn]) {
      const o = opts(s, c); let v = rnd() * .8, t = -1; if (o.length) { if (trio(s, o)) { t = o[0]; for (const x of o) v += val(s, x); } else { t = bestT(s, c, o); v += val(s, t) + (s.N === 4 && num(c) === 5 && red(c) && red(t) ? 80 : 0); } v += val(s, c) * .8 + 2.5; }
      else { let u = 0; for (let x = 0; x < 52; x++) if (!z[x] && fits(c, x)) u++; v -= val(s, c) * .55 + u * .6 + 1; } if (s.N === 4 && !s.dr) { const k = risky(s, c, t); if (k) v -= k === 3 ? 14 : 22; } if (v > bv) { bv = v; b = { c, t }; }
    } return b;
  }
  function finish(s, rnd) { while (!done(s)) { if (s.up < 0) { const m = policy(s, rnd); play(s, m.c, m.t); flip(s); } settle(s, bestT(s, s.up)); } const z = points(s); return s.N === 4 ? z.pt : z.z; }
  function analyze(s, N, rnd = Math.random) { // 猜別人的牌和牌堆，模擬打完，比較每種打法
    const me = s.turn, M = moves(s), R = M.map(m => ({ c: m.c, t: m.t, u: 0 })), z = seen(s), rest = []; for (let c = 0; c < 52; c++) if (!z[c]) rest.push(c); if (M.length === 1) return R;
    for (let k = 0; k < N; k++) { for (let i = rest.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [rest[i], rest[j]] = [rest[j], rest[i]]; } const g = clone(s); let q = 0; for (let p = 0; p < s.N; p++) if (p !== me) { g.h[p] = rest.slice(q, q + s.h[p].length); q += s.h[p].length; } g.st = rest.slice(q); if (me === s.tail && s.st.length) g.st.unshift(s.st[0]);
      for (const r of R) { const t = clone(g); play(t, r.c, r.t); flip(t); settle(t, bestT(t, t.up)); r.u += finish(t, rnd)[me]; } }
    for (const r of R) r.u /= N; return R.sort((a, b) => b.u - a.u);
  }
  function pick(s, lv, rnd = Math.random) { const M = moves(s), any = () => M[(rnd() * M.length) | 0]; if (M.length === 1) return M[0]; if (lv === 1) return rnd() < .5 ? any() : policy(s, rnd); if (lv === 2) return rnd() < .18 ? any() : policy(s, rnd); if (lv === 3) return policy(s, rnd); return analyze(s, lv === 4 ? 30 : 140, rnd)[0]; }
  return { SA, CA, DEAL, suit, rank, red, num, self, fits, val, total, base, deal, clone, opts, trio, five, bottom, must, may, cut, risky, live, points, play, flip, settle, done, raw, score, bestT, moves, policy, analyze, pick };
}
if (typeof module !== 'undefined') module.exports = HongdianCore;
