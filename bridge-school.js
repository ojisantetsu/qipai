/* 校園橋牌：台灣學校和朋友間常玩的簡化橋牌。
   叫牌只比高低，不加倍；最後叫的人當莊家，王牌就是他叫的花色。
   沒有明手，四家各打各的。叫 n 線：莊家這隊先吃到 6+n 墩就贏，防守方先吃到 8−n 墩就贏。
   這裡用和 BridgeBid 一樣的介面，牌桌可以直接換用。 */
function SchoolBid(B) {
  'use strict';
  const { P, X, XX, SYM, NAME, id, lv, st, bn, trumpOf, feat, state, done } = B;
  const SN = [TX('黑桃'), TX('紅心'), TX('方塊'), TX('梅花')], R = s => 3 - s, S = r => 3 - r, side = p => p & 1;
  const legal = (A, p, b) => b === P || b >= 0 && b < 35 && b > state(A).last;
  function contract(A) { const s = state(A); if (s.by < 0) return null; return { l: lv(s.last), r: st(s.last), trump: trumpOf(s.last), goal: 6 + lv(s.last), decl: s.by, dbl: 0, b: s.last }; }
  // 從叫牌猜每一家：叫過的花色至少 4 張；第一個開叫的人大約 12 點以上
  function infer(A) {
    const I = [0, 1, 2, 3].map(() => ({ lo: 0, hi: 37, len: [0, 0, 0, 0], bal: false, said: [] }));
    A.forEach(({ p, b }, i) => { const z = I[p], pre = A.slice(0, i), any = pre.some(x => x.b >= 0), mine = pre.some(x => x.b >= 0 && x.p === p);
      if (b >= 0) { const r = st(b); if (r < 4) z.len[S(r)] = Math.max(z.len[S(r)], 4); else z.bal = true; if (!mine) z.lo = Math.max(z.lo, any ? 8 : 12); }
      else if (!any) z.hi = Math.min(z.hi, 11);
      z.said.push({ b, t: '' }); });
    return I;
  }
  function summary(z) { const a = []; if (z.hi < 37) a.push(TX`${z.lo ? z.lo + '–' : ''}${z.hi} 點${z.lo ? '' : TX('以下')}`); else if (z.lo) a.push(TX`${z.lo} 點以上`); z.len.forEach((n, s) => { if (n) a.push(TX`${SN[s]}有 ${n} 張以上`); }); if (z.bal) a.push(TX('牌型平均')); return a.join(TX('，')); }
  // 兩隊合起來的點數 → 最多敢叫幾線。叫越高，自己要吃的墩越多；不叫，就換對方要吃很多墩
  const maxL = T => T >= 37 ? 7 : T >= 33 ? 6 : T >= 30 ? 5 : T >= 27 ? 4 : T >= 24 ? 3 : T >= 21 ? 2 : T >= 18 ? 1 : 0;
  function choose(A, p, h, noise = 0) {
    const f = feat(h), pts = Math.max(0, f.p + (noise ? Math.round((Math.random() * 2 - 1) * noise) : 0)), I = infer(A), z = I[(p + 2) & 3], s = state(A);
    const pBid = z.said.some(x => x.b >= 0), pe = pBid ? Math.max(z.lo, 10) : Math.round((40 - pts) / 3) - (A.some(x => x.p === ((p + 2) & 3) && x.b === P && !A.slice(0, A.indexOf(x)).some(y => y.b >= 0)) ? 1 : 0);
    // 每一種王牌：兩手合起來的張數，有配合再加短門分
    const short = f.len.reduce((a, n) => a + (n === 0 ? 3 : n === 1 ? 2 : n === 2 ? 1 : 0), 0);
    const opt = [0, 1, 2, 3].map(u => ({ r: R(u), n: f.len[u] + z.len[u], mine: f.len[u], T: pts + pe + (f.len[u] + z.len[u] >= 8 ? short : 0) }));
    opt.push({ r: 4, n: 0, mine: 0, T: pts + pe, nt: true });
    const good = o => o.nt ? f.bal && !opt.slice(0, 4).some(q => q.n >= 8) && (pts >= 15 || pBid && z.bal) : o.mine >= 4 || o.n >= 8;
    const ok = opt.filter(good).sort((a, b) => (b.n >= 8) - (a.n >= 8) || b.n - a.n || b.mine - a.mine || b.r - a.r);
    const best = ok[0] || opt.slice(0, 4).sort((a, b) => b.mine - a.mine || b.r - a.r)[0], L = maxL(best.T), name = best.r === 4 ? TX('無王') : SN[S(best.r)];
    const why = best.r === 4 ? TX`你 ${pts} 點、牌型平均` : best.n >= 8 && z.len[S(best.r)] ? TX`你有 ${best.mine} 張${name}，夥伴叫過${name}，合起來大約 ${best.n} 張` : TX`你最長的是${name}（${best.mine} 張）`;
    const cheap = r => { let b = s.last < 0 ? id(1, r) : id(lv(s.last), r); if (b <= s.last) b += 5; return b; };
    if (s.by < 0) { // 還沒有人叫
      if (pts >= 12 || pts >= 10 && Math.max(...f.len) >= 6) { const b = id(1, best.r); return { b, t: TX`${bn(b)}：${pts} 點，可以開叫；${why}` }; }
      return { b: P, t: TX`不叫：只有 ${pts} 點，不到 12 點先不開叫` };
    }
    const our = side(s.by) === side(p), cur = st(s.last);
    if (our) { // 合約在自己這隊：再叫高只會讓自己要吃更多墩
      const fitCur = cur === 4 ? 7 : f.len[S(cur)] + z.len[S(cur)];
      if (s.by !== p && fitCur < 7 && best.r !== cur && best.mine >= 5) { const b = cheap(best.r); if (lv(b) <= L) return { b, t: TX`${bn(b)}：夥伴的${cur === 4 ? TX('無王') : SN[S(cur)]}你只有 ${cur === 4 ? 0 : f.len[S(cur)]} 張，改用自己的長門${name}` }; }
      return { b: P, t: TX`不叫：合約已經是我們這隊的，叫更高只會讓我們要吃更多墩` };
    }
    // 合約在對方：搶得到又做得到才叫，不然讓對方去吃那麼多墩
    const b = cheap(best.r);
    if (lv(b) <= L && (best.mine >= 4 || best.n >= 8 || best.r === 4)) return { b, t: TX`${bn(b)}：${why}，我們兩家大約有 ${best.T} 點，叫到 ${lv(b)} 線（要 ${6 + lv(b)} 墩）還做得到` };
    return { b: P, t: TX`不叫：對方叫 ${bn(s.last)}，要吃 ${6 + lv(s.last)} 墩；我們只要吃 ${8 - lv(s.last)} 墩就贏，比再叫高划算` };
  }
  function meaning(A, i) { const { b } = A[i]; if (b < 0) return ''; const l = lv(b); return TX`想用${NAME[st(b)]}${st(b) === 4 ? TX('（沒有王牌）') : TX('當王牌')}，這隊要先吃到 ${6 + l} 墩，對方只要 ${8 - l} 墩`; }
  const score = () => 0;
  return Object.assign({}, B, { legal, contract, infer, summary, choose, meaning, score, school: true });
}
