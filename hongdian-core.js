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
    for (;;) { const d = Array.from({ length: 52 }, (_, i) => i); for (let i = 51; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [d[i], d[j]] = [d[j], d[i]]; } const tb = d.slice(0, 4); if (self(tb[0]) && tb.every(c => rank(c) === rank(tb[0]))) continue; // 桌面四張同點就重發
      const k = DEAL[N]; return { N, ba, h: Array.from({ length: N }, (_, p) => d.slice(4 + p * k, 4 + p * k + k)), tb, st: d.slice(28), got: Array.from({ length: N }, () => []), five: new Array(N).fill(0), turn: first, n: 0, up: -1 }; }
  }
  const clone = s => Object.assign({}, s, { h: s.h.map(x => x.slice()), tb: s.tb.slice(), st: s.st.slice(), got: s.got.map(x => x.slice()), five: s.five.slice() });
  function opts(s, c) { return s.tb.filter(t => fits(c, t)); }
  const trio = (s, o) => o.length === 3 && rank(o[0]) === rank(o[1]) && rank(o[1]) === rank(o[2]) && self(o[0]); // 三張同點時，第四張全收
  function put(s, c, t) { // 打出或翻出一張，吃掉 t（沒有就留在桌上），回傳收走的牌
    const p = s.turn, o = opts(s, c); if (!o.length) { s.tb.push(c); return []; } const take = trio(s, o) ? o : [o.includes(t) ? t : o[0]]; s.tb = s.tb.filter(x => !take.includes(x)); s.got[p].push(c, ...take); if (s.N === 4 && take.length === 1 && red(c) && red(take[0]) && num(c) === 5) s.five[p]++; return take.concat(c);
  }
  const play = (s, c, t) => { const h = s.h[s.turn]; h.splice(h.indexOf(c), 1); return put(s, c, t); };
  const flip = s => s.up = s.st.pop(), settle = (s, t) => { const r = put(s, s.up, t); s.up = -1; s.n++; s.turn = (s.turn + 1) % s.N; return r; }, done = s => s.n >= 24;
  const raw = (s, p) => s.got[p].reduce((a, c) => a + val(s, c), 0), score = s => { const f = s.five.reduce((a, b) => a + b, 0); return s.got.map((_, p) => raw(s, p) + s.five[p] * 20 * s.N - f * 20); };
  const bestT = (s, c, o = opts(s, c)) => o.reduce((b, t) => { const v = x => val(s, x) + (s.N === 4 && num(c) === 5 && red(c) && red(x) ? 80 : 0); return b < 0 || v(t) > v(b) ? t : b; }, -1);
  const seen = s => { const z = new Uint8Array(52); for (const c of s.tb) z[c] = 1; for (const g of s.got) for (const c of g) z[c] = 1; if (s.up >= 0) z[s.up] = 1; for (const c of s.h[s.turn]) z[c] = 1; return z; };
  function moves(s) { const L = []; for (const c of s.h[s.turn]) { const o = opts(s, c); if (!o.length || trio(s, o)) L.push({ c, t: o.length ? o[0] : -1 }); else for (const t of o) L.push({ c, t }); } return L; }
  function policy(s, rnd = Math.random, z = null) {
    let b = null, bv = -1e9; z = z || seen(s); for (const c of s.h[s.turn]) {
      const o = opts(s, c); let v = rnd() * .8, t = -1; if (o.length) { if (trio(s, o)) { t = o[0]; for (const x of o) v += val(s, x); } else { t = bestT(s, c, o); v += val(s, t) + (s.N === 4 && num(c) === 5 && red(c) && red(t) ? 80 : 0); } v += val(s, c) * .8 + 2.5; }
      else { let u = 0; for (let x = 0; x < 52; x++) if (!z[x] && fits(c, x)) u++; v -= val(s, c) * .55 + u * .6 + 1; } if (v > bv) { bv = v; b = { c, t }; }
    } return b;
  }
  function finish(s, rnd) { while (!done(s)) { if (s.up < 0) { const m = policy(s, rnd); play(s, m.c, m.t); flip(s); } settle(s, bestT(s, s.up)); } return score(s); }
  function analyze(s, N, rnd = Math.random) { // 猜別人的牌和牌堆，模擬打完，比較每種打法
    const me = s.turn, M = moves(s), R = M.map(m => ({ c: m.c, t: m.t, u: 0 })), z = seen(s), rest = []; for (let c = 0; c < 52; c++) if (!z[c]) rest.push(c); if (M.length === 1) return R;
    for (let k = 0; k < N; k++) { for (let i = rest.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [rest[i], rest[j]] = [rest[j], rest[i]]; } const g = clone(s); let q = 0; for (let p = 0; p < s.N; p++) if (p !== me) { g.h[p] = rest.slice(q, q + s.h[p].length); q += s.h[p].length; } g.st = rest.slice(q);
      for (const r of R) { const t = clone(g); play(t, r.c, r.t); flip(t); settle(t, bestT(t, t.up)); r.u += finish(t, rnd)[me]; } }
    for (const r of R) r.u /= N; return R.sort((a, b) => b.u - a.u);
  }
  function pick(s, lv, rnd = Math.random) { const M = moves(s), any = () => M[(rnd() * M.length) | 0]; if (M.length === 1) return M[0]; if (lv === 1) return rnd() < .5 ? any() : policy(s, rnd); if (lv === 2) return rnd() < .18 ? any() : policy(s, rnd); if (lv === 3) return policy(s, rnd); return analyze(s, lv === 4 ? 30 : 140, rnd)[0]; }
  return { SA, CA, DEAL, suit, rank, red, num, self, fits, val, total, base, deal, clone, opts, trio, play, flip, settle, done, raw, score, bestT, moves, policy, analyze, pick };
}
if (typeof module !== 'undefined') module.exports = HongdianCore;
