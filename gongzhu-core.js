/* 拱豬規則、計分與電腦對手。牌 = 花色*13+點數；花色 0黑桃 1紅心 2方塊 3梅花；點數 0=2 … 12=A */
function GongzhuCore() {
  'use strict';
  const PIG = 10, HA = 25, GOAT = 35, DBL = 47, C2 = 39, KEY = [PIG, GOAT, DBL, HA];
  const suit = c => (c / 13) | 0, rank = c => c % 13;
  const heart = r => [2, 3, 10, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50][r]; // 紅心 4 算 10 分，合計 200
  function deal(rnd = Math.random) { const d = Array.from({ length: 52 }, (_, i) => i); for (let i = 51; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [d[i], d[j]] = [d[j], d[i]]; } return [0, 1, 2, 3].map(p => d.slice(p * 13, p * 13 + 13).sort((a, b) => a - b)); }
  const fresh = (h, lead) => ({ h, tr: [], lead, turn: lead, won: [[], [], [], []], out: new Array(52).fill(false), nov: [0, 1, 2, 3].map(() => [false, false, false, false]), led: [false, false, false, false], shown: {}, n: 0 });
  const first = h => h.findIndex(x => x.includes(C2));
  const clone = s => ({ h: s.h.map(x => x.slice()), tr: s.tr.slice(), lead: s.lead, turn: s.turn, won: s.won.map(x => x.slice()), out: s.out.slice(), nov: s.nov.map(x => x.slice()), led: s.led.slice(), shown: s.shown, n: s.n });
  function legal(s, p = s.turn) {
    const h = s.h[p]; let L = h; if (s.tr.length) { const f = h.filter(c => suit(c) === suit(s.tr[0].c)); if (f.length) L = f; }
    const ban = L.filter(c => !(c in s.shown && !s.led[suit(c)])); // 亮過的牌：該花色第一次出現時先不能打
    if (ban.length < L.length) { const ok = L.filter(c => ban.includes(c) || !h.some(d => d !== c && suit(d) === suit(c))); return ok.length ? ok : L; } return L;
  }
  function best(tr) { let b = tr[0]; for (const t of tr) if (suit(t.c) === suit(b.c) && t.c > b.c) b = t; return b; }
  function play(s, c) { // 回傳 null，或這墩結束時的 { p, cards }
    const p = s.turn, h = s.h[p]; h.splice(h.indexOf(c), 1); if (s.tr.length && suit(c) !== suit(s.tr[0].c)) s.nov[p][suit(s.tr[0].c)] = true; s.tr.push({ p, c }); s.out[c] = true;
    if (s.tr.length < 4) { s.turn = (p + 1) & 3; return null; }
    const w = best(s.tr).p, cards = s.tr.map(t => t.c); s.led[suit(s.tr[0].c)] = true; for (const x of cards) if (suit(x) === 1 || x === PIG || x === GOAT || x === DBL) s.won[w].push(x); s.tr = []; s.lead = s.turn = w; s.n++; return { p: w, cards };
  }
  const full = won => won.findIndex(w => w.filter(c => suit(c) === 1).length === 13);
  function detail(won, shown = {}) {
    const f = full(won), m = c => c in shown ? 2 : 1; return won.map((w, p) => {
      const hs = w.filter(c => suit(c) === 1); let h = f === p ? 200 * m(HA) : -hs.reduce((a, c) => a + heart(rank(c)), 0) * m(HA), pig = 0, goat = 0; const hp = w.includes(PIG), hg = w.includes(GOAT), hd = w.includes(DBL);
      if (hp) pig = (f >= 0 ? 100 : -100) * m(PIG); if (hg) goat = (f >= 0 ? -100 : 100) * m(GOAT); if (f === p && hp && hg) goat = 200 * m(GOAT); // 變色的人豬羊全收，合計 300
      const any = hs.length || hp || hg, k = hd ? any ? 2 * m(DBL) : 1 : 1; return { hearts: hs.length, h, pig, goat, dbl: hd, k, alone: hd && !any, total: hd && !any ? 50 * m(DBL) : (h + pig + goat) * k };
    });
  }
  const score = (won, shown) => detail(won, shown).map(d => d.total);

  /* ---------- 出牌直覺（只看自己的牌和公開資訊）---------- */
  function policy(s, rnd = Math.random) {
    const p = s.turn, L = legal(s, p); if (L.length === 1) return L[0]; const h = s.h[p], pigOut = !s.out[PIG], mine = h.includes(PIG), gOut = !s.out[GOAT], w = s.won[p];
    const solo = w.length > 4 && w.filter(c => suit(c) === 1).length >= 6 && s.won.every((x, i) => i === p || !x.some(c => suit(c) === 1)); // 有機會吃齊紅心
    const jit = () => rnd() * 1.5; let b = L[0], bv = -1e9;
    if (!s.tr.length) {
      const len = [0, 0, 0, 0]; for (const c of h) len[suit(c)]++;
      for (const c of L) {
        const u = suit(c), r = rank(c); let v = -r * .8 - len[u] * .3 + jit();
        if (u === 0) { if (c === PIG) v -= 40; else if (pigOut && !mine) v += r < 10 ? 9 - r * .2 : -30; else if (mine) v -= 6; } else if (u === 1) v += solo ? 20 + r * 2 : -2 - r * 1.2; else if (u === 2) { if (gOut && !h.includes(GOAT) && r > 9) v -= 3; if (c === GOAT) v -= 25; } else if (c === DBL) v -= 10;
        if (v > bv) { bv = v; b = c; }
      } return b;
    }
    const ld = suit(s.tr[0].c), cur = best(s.tr), last = s.tr.length === 3; let pts = 0; for (const t of s.tr) { const c = t.c; pts += suit(c) === 1 ? -heart(rank(c)) : c === PIG ? -100 : c === GOAT ? 100 : 0; if (c === DBL) pts += w.length ? 0 : 25; } if (solo && pts < 0 && pts > -90) pts = 30;
    if (suit(L[0]) === ld) {
      for (const c of L) {
        const r = rank(c), win = c > cur.c; let v = jit();
        if (!win) { v += 8 + r * .9; if (c === PIG) v += 80; if (c === GOAT) v -= 70; if (c === DBL) v -= 4; if (pts > 40) v -= 10; }
        else { const g = pts + (c === PIG ? -100 : c === GOAT ? 100 : ld === 1 ? -heart(r) : 0); v += last ? g * .5 + r * .6 : (g < 0 ? g * .4 : g * .25) - (ld === 1 ? 14 : 5) - r * .35; if (ld === 0 && pigOut && !last && r > 10 && !mine) v -= 30; if (c === GOAT && !last) v -= h.includes(GOAT + 3) || s.out[GOAT + 1] && s.out[GOAT + 2] && s.out[GOAT + 3] ? 0 : 60; if (solo && ld === 1) v += 40 + r; }
        if (v > bv) { bv = v; b = c; }
      } return b;
    }
    for (const c of L) { // 沒有這個花色，可以丟牌
      const u = suit(c), r = rank(c); let v = jit() + r * .5; if (c === PIG) v += 100; else if (c === GOAT) v -= 80; else if (u === 1) v += solo ? -40 : 12 + heart(r) * .8; else if (u === 0 && r > 10 && pigOut && !mine) v += 45 + r; else if (u === 2 && r > 9 && gOut) v -= 6; else if (c === DBL) v += w.length && pts < 0 ? -5 : 4; if (v > bv) { bv = v; b = c; }
    } return b;
  }
  /* ---------- 猜別人的牌，模擬打完 ---------- */
  function guess(s, me, rnd) {
    const rest = []; for (let c = 0; c < 52; c++) if (!s.out[c] && !s.h[me].includes(c)) rest.push(c); const need = s.h.map(x => x.length);
    for (let k = 0; k < 24; k++) {
      const g = s.h.map((x, p) => p === me ? x.slice() : []), pool = rest.slice(); for (let i = pool.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [pool[i], pool[j]] = [pool[j], pool[i]]; }
      const can = (p, c) => p !== me && g[p].length < need[p] && (k > 20 || !s.nov[p][suit(c)]) && (!(c in s.shown) || s.shown[c] === p);
      const nopt = c => c in s.shown ? 0 : [0, 1, 2, 3].filter(p => p !== me && !s.nov[p][suit(c)]).length; pool.sort((a, b) => nopt(a) - nopt(b)); let ok = true;
      for (const c of pool) { const o = [0, 1, 2, 3].filter(p => can(p, c)); if (!o.length) { ok = false; break; } let t = 0; for (const p of o) t += need[p] - g[p].length; let z = rnd() * t, q = o[0]; for (const p of o) { z -= need[p] - g[p].length; q = p; if (z <= 0) break; } g[q].push(c); }
      if (ok) return g;
    } return null;
  }
  function analyze(s, N, rnd = Math.random) { // 每張可出的牌：平均差距、平均得分、吃到豬／羊的機會
    const me = s.turn, L = legal(s), R = L.map(c => ({ c, u: 0, pts: 0, pig: 0, goat: 0, all: 0 })); let n = 0; if (L.length === 1 && N < 100) return [{ c: L[0], u: 0, pts: 0, pig: 0, goat: 0, all: 0 }];
    for (let k = 0; k < N; k++) { const g = guess(s, me, rnd); if (!g) continue; n++;
      for (const r of R) { const t = clone(s); t.h = g.map(x => x.slice()); play(t, r.c); while (t.n < 13) play(t, policy(t, rnd)); const z = score(t.won, t.shown); r.pts += z[me]; r.u += z[me] - (z[0] + z[1] + z[2] + z[3] - z[me]) / 3; if (t.won[me].includes(PIG)) r.pig++; if (t.won[me].includes(GOAT)) r.goat++; if (full(t.won) >= 0) r.all++; } }
    for (const r of R) for (const k of ['u', 'pts', 'pig', 'goat', 'all']) r[k] /= n || 1; return R.sort((a, b) => b.u - a.u);
  }
  function pick(s, level, rnd = Math.random) {
    const L = legal(s); if (L.length === 1) return L[0]; if (level === 1) return rnd() < .55 ? L[(rnd() * L.length) | 0] : policy(s, rnd); if (level === 2) return rnd() < .22 ? L[(rnd() * L.length) | 0] : policy(s, rnd); if (level === 3) return policy(s, rnd); return analyze(s, level === 4 ? 14 : 160, rnd)[0].c;
  }
  function wantShow(h) { const r = [], n = u => h.filter(c => suit(c) === u); if (h.includes(GOAT) && n(2).length >= 4 && n(2).some(c => rank(c) > 10)) r.push(GOAT); if (h.includes(PIG) && n(0).filter(c => c < PIG).length >= 5) r.push(PIG); return r; }
  return { PIG, HA, GOAT, DBL, C2, KEY, suit, rank, heart, deal, fresh, first, clone, legal, best, play, full, detail, score, policy, analyze, pick, wantShow };
}
if (typeof module !== 'undefined') module.exports = GongzhuCore;
