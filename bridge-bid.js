/* 橋牌叫牌：簡化的自然制（五張高花、1NT 15–17）。電腦照這套叫，也拿來解釋每一個叫品 */
function BridgeBid() {
  'use strict';
  // 叫品：0–34 = (階數−1)×5 + 花色，花色 0♣ 1♦ 2♥ 3♠ 4 無王；−1 不叫、−2 加倍、−3 再加倍。手牌花色編號 s：0♠ 1♥ 2♦ 3♣
  const SYM = ['♣', '♦', '♥', '♠', 'NT'], NAME = [TX('梅花'), TX('方塊'), TX('紅心'), TX('黑桃'), TX('無王')], SN = [TX('黑桃'), TX('紅心'), TX('方塊'), TX('梅花')], P = -1, X = -2, XX = -3;
  const R = s => 3 - s, S = r => 3 - r, id = (l, r) => (l - 1) * 5 + r, lv = b => (b / 5 | 0) + 1, st = b => b % 5, side = p => p & 1;
  const bn = b => b === P ? TX('不叫') : b === X ? TX('加倍') : b === XX ? TX('再加倍') : lv(b) + SYM[st(b)], trumpOf = b => st(b) === 4 ? 4 : S(st(b));
  function feat(h) { const HCP = [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4], len = [0, 0, 0, 0]; let p = 0; for (const c of h) { len[c / 13 | 0]++; p += HCP[c % 13]; } const so = len.slice().sort((a, b) => b - a), bal = so[3] >= 2 && so[2] >= 3 || so[0] === 5 && so[3] === 2 && so[2] === 2 && false; return { p, len, bal: so[3] >= 2 && !(so[2] === 2), r20: p + so[0] + so[1] >= 20 }; }
  function state(A) { let last = -9, by = -1, dbl = 0; for (const { p, b } of A) { if (b >= 0) { last = b; by = p; dbl = 0; } else if (b === X) dbl = 1; else if (b === XX) dbl = 2; } return { last, by, dbl }; }
  function legal(A, p, b) { const s = state(A); if (b === P) return true; if (b >= 0) return b > s.last && b < 35; if (b === X) return s.by >= 0 && side(s.by) !== side(p) && s.dbl === 0; if (b === XX) return s.by >= 0 && side(s.by) === side(p) && s.dbl === 1; return false; }
  function done(A) { const n = A.length; if (n >= 4 && A.every(x => x.b === P)) return 'out'; if (n >= 4 && A.some(x => x.b >= 0) && A[n - 1].b === P && A[n - 2].b === P && A[n - 3].b === P) return 'end'; return ''; }
  function contract(A) { const s = state(A); if (s.by < 0) return null; const r = st(s.last), d = A.find(x => x.b >= 0 && side(x.p) === side(s.by) && st(x.b) === r).p; return { l: lv(s.last), r, trump: trumpOf(s.last), goal: 6 + lv(s.last), decl: d, dbl: s.dbl, b: s.last }; }
  function score(l, trump, dbl, t) { // 不在局的複式計分
    const goal = 6 + l, m = dbl ? 2 * dbl : 1; if (t < goal) { const u = goal - t; if (!dbl) return -50 * u; let v = 0; for (let i = 1; i <= u; i++) v += i === 1 ? 100 : i < 4 ? 200 : 300; return -v * dbl; }
    const per = trump === 4 || trump < 2 ? 30 : 20, bid = ((l * per) + (trump === 4 ? 10 : 0)) * m, over = t - goal; return bid + (bid >= 100 ? 300 : 50) + (l === 6 ? 500 : l === 7 ? 1000 : 0) + (dbl ? 50 * dbl : 0) + over * (dbl ? 100 * dbl : per);
  }
  /* ---------- 規則：依情況列出候選叫品，排在前面的優先 ---------- */
  const C = (b, lo, hi, len = {}, t = '', ex = null) => ({ b, lo, hi, len, t, ex }), lens = o => Object.entries(o).map(([s, n]) => TX`${SN[s]} ${n} 張以上`).join(TX('，')), pts = (lo, hi) => hi >= 37 ? TX`${lo} 點以上` : TX`${lo}–${hi} 點`, bal = f => f.bal;
  function view(A, p) { const pa = (p + 2) & 3, my = A.filter(x => x.p === p && x.b !== P), pb = A.filter(x => x.p === pa && x.b !== P), ob = A.filter(x => side(x.p) !== side(p) && x.b !== P), first = A.find(x => x.b >= 0); return { pa, my, pb, ob, first }; }
  function rules(A, p) {
    const V = view(A, p), L = [], add = (...a) => L.push(C(...a)), F = V.first;
    if (!F) { // 開叫
      add(id(2, 4), 20, 22, {}, TX('20–22 點，牌型平均'), bal); add(id(1, 4), 15, 17, {}, TX('15–17 點，牌型平均'), bal);
      add(id(1, 3), 12, 23, { 0: 5 }, TX('12 點以上，黑桃 5 張以上'), f => f.len[0] >= f.len[1]); add(id(1, 2), 12, 23, { 1: 5 }, TX('12 點以上，紅心 5 張以上')); add(id(1, 1), 12, 23, { 2: 4 }, TX('12 點以上，方塊 4 張以上'), f => f.len[2] >= f.len[3]); add(id(1, 0), 12, 23, { 3: 3 }, TX('12 點以上，梅花 3 張以上')); add(id(1, 1), 12, 23, { 2: 3 }, TX('12 點以上，方塊 3 張以上'));
      add(id(1, 3), 10, 11, { 0: 5 }, TX('點數接近 12，但有長花色（點數加兩門最長的張數到 20）'), f => f.r20 && f.len[0] >= f.len[1]); add(id(1, 2), 10, 11, { 1: 5 }, TX('點數接近 12，但有長花色'), f => f.r20); add(id(1, 1), 10, 11, { 2: 5 }, TX('點數接近 12，但有長花色'), f => f.r20 && f.len[2] >= f.len[3]); add(id(1, 0), 10, 11, { 3: 5 }, TX('點數接近 12，但有長花色'), f => f.r20);
      add(P, 0, 11, {}, TX('不到 12 點，先不開叫')); return { L, k: 'open' };
    }
    const fo = F.b, fr = st(fo);
    if (F.p === V.pa && V.pb.length === 1 && !V.my.length) { // 回應夥伴的開叫
      if (fo === id(1, 4)) { for (const s of [0, 1]) add(id(4, R(s)), 10, 15, { [s]: 6 }, TX`10–15 點，${SN[s]} 6 張以上，直接叫成局`); for (const s of [0, 1]) add(id(3, R(s)), 10, 15, { [s]: 5 }, TX`10 點以上，${SN[s]} 5 張，請夥伴選 4${SYM[R(s)]} 或 3NT`); for (const s of [0, 1]) add(id(2, R(s)), 0, 7, { [s]: 5 }, TX`0–7 點，${SN[s]} 5 張以上，改打這一門（夥伴會停叫）`); add(id(6, 4), 18, 19, {}, TX('18–19 點，兩手合起來夠打小滿貫')); add(id(3, 4), 10, 15, {}, TX('10–15 點，兩手合起來夠成局')); add(id(2, 4), 8, 9, {}, TX('8–9 點，邀請成局，夥伴點數多就叫 3NT')); add(P, 0, 7, {}, TX('0–7 點，打 1NT 就好')); return { L, k: 'resp' }; }
      if (fo === id(2, 4)) { for (const s of [0, 1]) add(id(4, R(s)), 4, 11, { [s]: 6 }, TX`${SN[s]} 6 張以上，夠成局`); add(id(6, 4), 12, 14, {}, TX('12–14 點，兩手合起來夠打小滿貫')); add(id(3, 4), 4, 11, {}, TX('4–11 點，兩手合起來夠成局')); add(P, 0, 3, {}, TX('0–3 點，打 2NT 就好')); return { L, k: 'resp' }; }
      if (lv(fo) === 1 && fr < 4) {
        const s = S(fr), M = s < 2; if (M) { add(id(4, fr), 13, 40, { [s]: 3 }, TX`13 點以上，${SN[s]}有 3 張以上支持，直接叫到成局`); add(id(3, fr), 10, 12, { [s]: 3 }, TX`10–12 點，${SN[s]} 3 張以上支持，邀請成局`); add(id(2, fr), 6, 9, { [s]: 3 }, TX`6–9 點，${SN[s]} 3 張以上支持`); }
        for (const t of [1, 0]) if (R(t) > fr) add(id(1, R(t)), 6, 40, { [t]: 4 }, TX`6 點以上，${SN[t]} 4 張以上（夥伴要再叫）`, f => t === 0 ? f.len[0] > f.len[1] || f.len[1] < 4 || fr === 2 : true); if (fr === 0) add(id(1, 1), 6, 40, { 2: 4 }, TX('6 點以上，方塊 4 張以上，沒有 4 張高花'), f => f.len[0] < 4 && f.len[1] < 4);
        add(id(3, 4), 13, 15, {}, TX('13–15 點，牌型平均，直接叫成局'), bal); add(id(2, 4), 11, 12, {}, TX('11–12 點，牌型平均，邀請成局'), bal);
        for (const t of [3, 2, 1, 0]) if (R(t) < fr) add(id(2, R(t)), 10, 40, { [t]: t === 1 ? 5 : 4 }, TX`10 點以上，${SN[t]} ${t === 1 ? 5 : 4} 張以上（夥伴要再叫）`, f => f.len[t] >= Math.max(...[3, 2, 1, 0].filter(u => R(u) < fr).map(u => f.len[u])));
        if (!M) { const n = s === 2 ? 4 : 5; add(id(3, fr), 10, 12, { [s]: n }, TX`10–12 點，${SN[s]} ${n} 張以上支持`); add(id(2, fr), 6, 9, { [s]: n }, TX`6–9 點，${SN[s]} ${n} 張以上支持`); }
        add(id(1, 4), 6, 9, {}, TX('6–9 點，沒有更合適的叫品')); add(P, 0, 5, {}, TX('不到 6 點')); return { L, k: 'resp' };
      }
    }
    if (F.p === p && V.my.length === 1 && V.pb.length === 1) { // 開叫者再叫
      const rb = V.pb[0].b; if (rb < 0) return { L, k: '' }; const rr = st(rb), rl = lv(rb), s = fr < 4 ? S(fr) : -1;
      if (fo === id(1, 4)) { if (rl === 3 && rr === 2 || rl === 3 && rr === 3) { add(id(4, rr), 0, 40, { [S(rr)]: 3 }, TX`有 3 張以上${SN[S(rr)]}，打 4${SYM[rr]}`); add(id(3, 4), 0, 40, {}, TX`${SN[S(rr)]}不到 3 張，改打 3NT`); } else if (rb === id(2, 4)) { add(id(3, 4), 16, 17, {}, TX('16–17 點，接受邀請')); add(P, 15, 15, {}, TX('15 點，不接受邀請')); } else add(P, 0, 40, {}, TX('夥伴已經決定合約')); return { L, k: 'rebid' }; }
      if (fo === id(2, 4)) { add(P, 0, 40, {}, TX('夥伴已經決定合約')); return { L, k: 'rebid' }; }
      if (s >= 0 && lv(fo) === 1) {
        if (rr === fr) { const g = s < 2 ? 4 : 5; if (rl === 2) { add(id(g, fr), 19, 40, {}, TX`19 點以上，直接叫成局`); add(id(3, fr), 16, 18, {}, TX('16–18 點，邀請成局')); add(P, 0, 15, {}, TX('12–15 點，打部分合約就好')); } else if (rl === 3) { add(id(g, fr), 14, 40, {}, TX('14 點以上，接受邀請叫成局')); add(P, 0, 13, {}, TX('低限，不接受邀請')); } else add(P, 0, 40, {}, TX('已經是成局，停叫')); return { L, k: 'rebid' }; }
        if (rb === id(1, 4)) { add(id(3, 4), 18, 19, {}, TX('18–19 點，兩手合起來夠成局'), bal); add(id(3, fr), 16, 18, { [s]: 6 }, TX`16–18 點，${SN[s]} 6 張以上`); add(id(2, fr), 12, 15, { [s]: 6 }, TX`12–15 點，${SN[s]} 6 張以上`); for (const t of [0, 1, 2, 3]) if (R(t) < fr) add(id(2, R(t)), 12, 18, { [t]: 4 }, TX`${SN[t]}也有 4 張以上`); add(P, 0, 17, {}, TX('低限，打 1NT 就好')); return { L, k: 'rebid' }; }
        if (rr < 4 && rl <= 2) {
          const u = S(rr), um = u < 2; add(id(um ? 4 : 3, rr), 19, 40, { [u]: 4 }, TX`19 點以上，${SN[u]} 4 張支持`, () => um || rl === 1); add(id(3, rr), 16, 18, { [u]: 4 }, TX`16–18 點，${SN[u]} 4 張支持`, () => rl === 1); add(id(rl === 1 ? 2 : 3, rr), 12, 15, { [u]: 4 }, TX`${SN[u]} 4 張支持`);
          for (const t of [1, 0]) if (rl === 1 && R(t) > rr && t !== s) add(id(1, R(t)), 12, 18, { [t]: 4 }, TX`${SN[t]}也有 4 張`); add(id(1, 4), 12, 14, {}, TX('12–14 點，牌型平均'), f => f.bal && rl === 1); add(id(2, 4), 18, 19, {}, TX('18–19 點，牌型平均'), f => f.bal && rl === 1); add(id(2, 4), 12, 14, {}, TX('12–14 點，牌型平均'), f => f.bal && rl === 2); add(id(3, 4), 15, 19, {}, TX('15 點以上，牌型平均'), f => f.bal && rl === 2);
          add(id(3, fr), 16, 18, { [s]: 6 }, TX`16–18 點，${SN[s]} 6 張以上`); add(id(2, fr), 12, 15, { [s]: 6 }, TX`${SN[s]} 6 張以上`); for (const t of [0, 1, 2, 3]) if (R(t) < fr && t !== u) add(id(2, R(t)), 12, 18, { [t]: 4 }, TX`${SN[t]}也有 4 張以上`); add(id(2, fr), 12, 18, { [s]: 5 }, TX`${SN[s]} 5 張，沒有其他好叫品`); add(id(1, 4), 12, 14, {}, TX('低限，沒有其他好叫品')); add(id(2, 4), 12, 18, {}, TX('沒有其他好叫品')); return { L, k: 'rebid' };
        }
        if (rb === id(2, 4)) { add(id(4, fr), 14, 40, { [s]: 6 }, TX`14 點以上，${SN[s]} 6 張`, () => s < 2); add(id(3, 4), 14, 40, {}, TX('14 點以上，接受邀請')); add(id(3, fr), 12, 13, { [s]: 6 }, TX`${SN[s]} 6 張，低限`); add(P, 0, 13, {}, TX('低限，不接受邀請')); return { L, k: 'rebid' }; }
        if (rb === id(3, 4) || rl >= 4) { add(P, 0, 40, {}, TX('夥伴已經決定合約')); return { L, k: 'rebid' }; }
      }
    }
    if (side(F.p) !== side(p) && !V.my.length && !V.pb.length) { // 對方先開叫：爭叫或加倍
      if (fo === id(1, 4)) { add(X, 15, 40, {}, TX('15 點以上，認為對方做不到（懲罰性加倍）')); for (const t of [0, 1, 2, 3]) add(id(2, R(t)), 8, 16, { [t]: 6 }, TX`8–16 點，${SN[t]} 6 張以上`); add(P, 0, 40, {}, TX('沒有適合的叫品')); return { L, k: 'over' }; }
      const os = fr < 4 ? S(fr) : -1, ob = new Set(V.ob.filter(x => x.b >= 0 && st(x.b) < 4).map(x => S(st(x.b)))), un = [0, 1, 2, 3].filter(t => !ob.has(t)), tk = {}; for (const t of un) tk[t] = 3;
      add(id(1, 4), 15, 18, {}, TX`15–18 點，牌型平均，${os >= 0 ? SN[os] : TX('對方的花色')}有擋張`, f => f.bal && (os < 0 || f.len[os] >= 3));
      add(X, 12, 40, tk, TX`技術性加倍：12 點以上，${[...ob].map(t => SN[t]).join(TX('、'))}很短，其他花色都有 3 張以上，請夥伴選一門`, f => [...ob].every(t => f.len[t] <= 2));
      for (const t of [0, 1, 2, 3]) add(id(1, R(t)), 8, 16, { [t]: 5 }, TX`8–16 點，${SN[t]} 5 張以上`, f => f.len[t] === Math.max(...f.len)); for (const t of [0, 1, 2, 3]) add(id(2, R(t)), 10, 16, { [t]: 5 }, TX`10–16 點，${SN[t]} 5 張以上`, f => f.len[t] === Math.max(...f.len));
      add(X, 17, 40, {}, TX('技術性加倍：17 點以上，牌很強，之後會再叫自己的花色')); add(P, 0, 40, {}, TX('沒有適合爭叫的牌')); return { L, k: 'over' };
    }
    if (V.pb.length === 1 && V.pb[0].b === X && !V.my.length && side(F.p) !== side(p)) { // 夥伴加倍後
      if (fo === id(1, 4)) { add(P, 0, 40, {}, TX('夥伴懲罰性加倍，讓對方去打，看他們做不做得到')); return { L, k: 'adv' }; }
      const ob = new Set(V.ob.filter(x => x.b >= 0 && st(x.b) < 4).map(x => S(st(x.b)))), un = [0, 1, 2, 3].filter(t => !ob.has(t)), free = A.length && A[A.length - 1].b !== P, best = f => un.slice().sort((a, b) => f.len[b] - f.len[a] || a - b)[0], s0 = state(A).last, cheap = r => s0 < 0 ? id(1, r) : lv(s0) * 5 + r - (r > st(s0) ? 5 : 0);
      for (const t of [0, 1]) if (un.includes(t)) add(id(4, R(t)), 12, 40, { [t]: 4 }, TX`12 點以上，${SN[t]} 4 張以上，直接叫成局`, f => best(f) === t);
      add(id(3, 4), 12, 40, {}, TX('12 點以上，對方的花色有擋張，直接叫 3NT'), f => [...ob].every(t => f.len[t] >= 3));
      for (const t of un) add(cheap(R(t)) + 5, 9, 11, { [t]: 4 }, TX`9–11 點，${SN[t]} 4 張以上（跳一階表示有點實力）`, f => best(f) === t);
      add(id(1, 4), 6, 10, {}, TX('6–10 點，對方的花色有擋張'), f => [...ob].every(t => f.len[t] >= 3) && !un.some(t => t < 2 && f.len[t] >= 4));
      if (free) add(P, 0, 5, {}, TX('不到 6 點，右家已經叫了，可以不叫'));
      for (const t of un) add(cheap(R(t)), free ? 6 : 0, 8, {}, free ? TX`6–8 點，${SN[t]}是我最長的花色` : TX`0–8 點，夥伴要我選一門，選最長的${SN[t]}（點數少也一定要叫）`, f => best(f) === t); if (free) add(P, 0, 40, {}, TX('右家已經叫了，不必勉強叫'));
      return { L, k: 'adv' };
    }
    if (V.pb.length === 1 && !V.my.length && side(F.p) !== side(p) && V.pb[0].b >= 0 && st(V.pb[0].b) < 4) { // 夥伴爭叫後
      const r = st(V.pb[0].b), u = S(r); add(id(4, r), 13, 40, { [u]: 3 }, TX`13 點以上，${SN[u]} 3 張以上，叫到成局`, () => u < 2); add(lv(V.pb[0].b) * 5 + 5 + r, 8, 12, { [u]: 3 }, TX`8 點以上，${SN[u]} 3 張以上支持`); return { L, k: 'adv' };
    }
    return { L, k: '' };
  }
  const fits = (f, c) => f.p >= c.lo && f.p <= c.hi && Object.entries(c.len).every(([s, n]) => f.len[s] >= n) && (!c.ex || c.ex(f));
  /* ---------- 推算每一家的牌 ---------- */
  function infer(A) {
    const I = [0, 1, 2, 3].map(() => ({ lo: 0, hi: 37, len: [0, 0, 0, 0], bal: false, said: [] })), and = (q, c) => { const z = I[q]; z.lo = Math.max(z.lo, c.lo); z.hi = Math.max(z.lo, Math.min(z.hi, c.hi)); for (const [s, n] of Object.entries(c.len)) z.len[s] = Math.max(z.len[s], n); if (c.ex === bal) z.bal = true; };
    for (let i = 0; i < A.length; i++) { const { p, b } = A[i], pre = A.slice(0, i), R0 = rules(pre, p), c = R0.L.find(x => x.b === b); if (c) { and(p, c); I[p].said.push({ b, t: c.t }); } else if (b === P) { if (R0.k === 'open') and(p, { lo: 0, hi: 11, len: {} }); I[p].said.push({ b, t: R0.k === 'resp' ? '' : '' }); } else { if (b >= 0 && st(b) < 4) { const s = S(st(b)), mine = pre.some(x => side(x.p) === side(p) && x.b >= 0 && st(x.b) === st(b)); if (!mine) and(p, { lo: 0, hi: 37, len: { [s]: 4 } }); } I[p].said.push({ b, t: '' }); } } return I;
  }
  function est(z) { return z.lo + Math.min(z.hi - z.lo, 20) * .35; }
  /* ---------- 規則用完以後：算兩手合計，決定要叫到哪裡 ---------- */
  function captain(A, p, f, I) {
    const pa = (p + 2) & 3, z = I[pa], s0 = state(A), our = s0.by >= 0 && side(s0.by) === side(p), fit = f.len.map((n, s) => n + z.len[s]), dist = s => f.len.reduce((a, n, u) => u === s ? a : a + (n === 0 ? 3 : n === 1 ? 2 : n === 2 ? 1 : 0), 0);
    let ms = [0, 1].filter(s => fit[s] >= 8).sort((a, b) => fit[b] - fit[a])[0], ns = [2, 3].filter(s => fit[s] >= 8).sort((a, b) => fit[b] - fit[a])[0]; const base = f.p + est(z), T = base + (ms !== undefined ? dist(ms) : ns !== undefined ? dist(ns) : 0), T0 = Math.round(T);
    let r, l, why; const lev = (g) => T >= 37 ? 7 : T >= 33 ? 6 : T >= g ? (g === 29 ? 5 : g === 25 ? 4 : 3) : T >= 22 ? 3 : 2;
    if (ms !== undefined) { r = R(ms); l = T >= 37 ? 7 : T >= 33 ? 6 : T >= 25 ? 4 : T >= 22 ? 3 : 2; why = TX`${SN[ms]}兩手合起來約 ${fit[ms]} 張`; }
    else if (base >= 25 || ns === undefined) { r = 4; l = base >= 37 ? 7 : base >= 33 ? 6 : base >= 25 ? 3 : base >= 23 ? 2 : 1; why = ns === undefined ? TX('沒有 8 張以上的配合') : TX('低花成局要 11 墩，打 3NT 比較容易'); if (base < 22 && f.p >= 8 && Math.max(...f.len) >= 6) { const s = f.len.indexOf(Math.max(...f.len)); r = R(s); l = 2; why = TX`自己${SN[s]}很長`; } }
    else { r = R(ns); l = T >= 37 ? 7 : T >= 33 ? 6 : T >= 29 ? 5 : T >= 22 ? 3 : 2; why = TX`${SN[ns]}兩手合起來約 ${fit[ns]} 張`; }
    const g = id(l, r), tot = TX`我方合計大約 ${T0} 點，${why}`;
    if (our) { const c = s0.last; if (st(c) === r && lv(c) >= l || lv(c) >= l && T < 33) return { b: P, t: TX`${tot}，現在的合約已經合適` }; }
    if (g > s0.last) return { b: g, t: TX`${tot}，叫到 ${bn(g)}` };
    if (!our && s0.by >= 0) { const fl = Math.max(...fit), fs = fit.indexOf(fl), cb = lv(s0.last) * 5 + R(fs) - (R(fs) > st(s0.last) ? 5 : 0), cl = lv(cb); if (fl >= 8 && cl <= fl - 6 && cl <= 3 && T >= 18 && cb > s0.last) return { b: cb, t: TX`兩手${SN[fs]}約 ${fl} 張，繼續競叫到 ${bn(cb)}` }; if (s0.dbl === 0 && lv(s0.last) >= 2 && base >= 23 && fit[S(st(s0.last)) ?? 0] !== undefined && f.len[st(s0.last) < 4 ? S(st(s0.last)) : 0] >= (st(s0.last) < 4 ? 3 : 0)) return { b: X, t: TX`我方合計約 ${T0} 點，對方應該做不到，加倍罰分` }; }
    return { b: P, t: T < 20 ? TX('點數不夠，再叫下去太危險') : TX`${tot}，不必再叫高` };
  }
  function choose(A, p, h, noise = 0) { // 回傳 { b, t }
    const f0 = feat(h), f = noise ? Object.assign({}, f0, { p: Math.max(0, f0.p + Math.round((Math.random() * 2 - 1) * noise)) }) : f0, I = infer(A), { L } = rules(A, p);
    for (const c of L) if (legal(A, p, c.b) && fits(f, c)) return { b: c.b, t: TX`${bn(c.b)}：${c.t}` };
    const c = captain(A, p, f, I); return { b: c.b, t: TX`${bn(c.b)}：${c.t}` };
  }
  function meaning(A, i) { const { p, b } = A[i], R0 = rules(A.slice(0, i), p), c = R0.L.find(x => x.b === b); if (c) return c.t; if (b === P) return R0.k === 'open' ? TX('不到 12 點') : ''; if (b === X) return TX('加倍，認為對方做不到'); if (b === XX) return TX('再加倍，認為一定做得到'); return ''; }
  function summary(z) { const a = [], s = z.len.map((n, u) => n >= 3 ? TX`${SN[u]} ${n} 張以上` : '').filter(Boolean); a.push(z.hi >= 37 ? (z.lo ? TX`${z.lo} 點以上` : '') : TX`${z.lo}–${z.hi} 點`); if (z.bal) a.push(TX('牌型平均')); return a.concat(s).filter(Boolean).join(TX('，')); }
  return { P, X, XX, SYM, NAME, id, lv, st, bn, trumpOf, feat, state, legal, done, contract, score, rules, infer, choose, meaning, summary };
}
if (typeof module !== 'undefined') module.exports = BridgeBid;
