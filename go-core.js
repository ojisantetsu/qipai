/* 圍棋：規則（提子、打劫、禁著點、數子法）和蒙地卡羅樹搜尋電腦。網頁、Worker、Node 都能用 */
function GoCore() {
  'use strict';
  // 棋盤外圍多一圈牆。col：0 空、1 黑、2 白、3 牆。點 p = (y+1)*w + x+1
  const rnd = Math.random;
  function make(n) {
    const w = n + 2, m = w * w, b = { n, w, m, col: new Uint8Array(m).fill(3), head: new Int16Array(m), nxt: new Int16Array(m), libs: new Int16Array(m), ls: new Int32Array(m), lq: new Int32Array(m), size: new Int16Array(m), emp: new Int16Array(n * n), ep: new Int16Array(m), ne: 0, ko: 0, caps: [0, 0, 0], last: 0, last2: 0 };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const p = (y + 1) * w + x + 1; b.col[p] = 0; b.ep[p] = b.ne; b.emp[b.ne++] = p; } return b;
  }
  function copy(a, b = make(a.n)) { b.col.set(a.col); b.head.set(a.head); b.nxt.set(a.nxt); b.libs.set(a.libs); b.ls.set(a.ls); b.lq.set(a.lq); b.size.set(a.size); b.emp.set(a.emp); b.ep.set(a.ep); b.ne = a.ne; b.ko = a.ko; b.caps[1] = a.caps[1]; b.caps[2] = a.caps[2]; b.last = a.last; b.last2 = a.last2; return b; }
  const atari = (b, h) => b.libs[h] * b.lq[h] === b.ls[h] * b.ls[h], lib1 = (b, h) => b.ls[h] / b.libs[h]; // 只剩一口氣？那口氣在哪
  function legal(b, p, c) {
    if (b.col[p] || p === b.ko) return false; const w = b.w, C = b.col; for (let i = 0; i < 4; i++) { const q = i === 0 ? p - 1 : i === 1 ? p + 1 : i === 2 ? p - w : p + w, v = C[q]; if (!v) return true; if (v === 3) continue; const a = atari(b, b.head[q]); if (v === c ? !a : a) return true; } return false;
  }
  function kill(b, h) { let s = h, n = 0; const w = b.w; do { const t = b.nxt[s]; b.col[s] = 0; b.ep[s] = b.ne; b.emp[b.ne++] = s; n++; s = t; } while (s !== h); s = h; do { const t = b.nxt[s]; for (let i = 0; i < 4; i++) { const q = i === 0 ? s - 1 : i === 1 ? s + 1 : i === 2 ? s - w : s + w, v = b.col[q]; if (v === 1 || v === 2) { const g = b.head[q]; b.libs[g]++; b.ls[g] += s; b.lq[g] += s * s; } } s = t; } while (s !== h); return n; }
  function put(b, p, c) { // 落子（先確認合法）。p=0 是停一手。回傳提子數
    b.last2 = b.last; b.last = p; b.ko = 0; if (!p) return 0; const w = b.w, o = 3 - c; let k = b.ep[p], t = b.emp[--b.ne]; b.emp[k] = t; b.ep[t] = k; b.col[p] = c; b.head[p] = p; b.nxt[p] = p; b.size[p] = 1; b.libs[p] = b.ls[p] = b.lq[p] = 0; let g = p, cap = 0, cp = 0, foe = 0;
    for (let i = 0; i < 4; i++) { const q = i === 0 ? p - 1 : i === 1 ? p + 1 : i === 2 ? p - w : p + w, v = b.col[q]; if (!v) { b.libs[g]++; b.ls[g] += q; b.lq[g] += q * q; } else if (v !== 3) { const h = b.head[q]; b.libs[h]--; b.ls[h] -= p; b.lq[h] -= p * p; if (v === o) foe++; } else foe++; }
    for (let i = 0; i < 4; i++) { const q = i === 0 ? p - 1 : i === 1 ? p + 1 : i === 2 ? p - w : p + w; if (b.col[q] !== c) continue; let h = b.head[q]; if (h === g) continue; let a = g; if (b.size[h] > b.size[a]) { a = h; h = g; } b.libs[a] += b.libs[h]; b.ls[a] += b.ls[h]; b.lq[a] += b.lq[h]; b.size[a] += b.size[h]; let s = h; do { b.head[s] = a; s = b.nxt[s]; } while (s !== h); t = b.nxt[a]; b.nxt[a] = b.nxt[h]; b.nxt[h] = t; g = a; }
    for (let i = 0; i < 4; i++) { const q = i === 0 ? p - 1 : i === 1 ? p + 1 : i === 2 ? p - w : p + w; if (b.col[q] === o && !b.libs[b.head[q]]) { const x = kill(b, b.head[q]); cap += x; if (x === 1) cp = q; } }
    b.caps[c] += cap; if (cap === 1 && foe === 4) b.ko = cp; return cap;
  }
  function eye(b, p, c) { const w = b.w, C = b.col, o = 3 - c; let v; if ((v = C[p - 1]) !== c && v !== 3 || (v = C[p + 1]) !== c && v !== 3 || (v = C[p - w]) !== c && v !== 3 || (v = C[p + w]) !== c && v !== 3) return false; const a = C[p - w - 1], d = C[p - w + 1], e = C[p + w - 1], f = C[p + w + 1]; return (a === o) + (d === o) + (e === o) + (f === o) + (a === 3 || d === 3 || e === 3 || f === 3 ? 1 : 0) < 2; }
  function group(b, p) { const r = [], h = b.head[p]; let s = h; do { r.push(s); s = b.nxt[s]; } while (s !== h); return r; }
  function libsOf(b, p) { const w = b.w, r = new Set(); for (const s of group(b, p)) for (const q of [s - 1, s + 1, s - w, s + w]) if (!b.col[q]) r.add(q); return [...r]; }
  function selfAtari(b, p, c) { // 下完自己只剩一口氣（沒有提子）
    const w = b.w; let l1 = 0; for (let i = 0; i < 4; i++) { const q = i === 0 ? p - 1 : i === 1 ? p + 1 : i === 2 ? p - w : p + w, v = b.col[q]; if (!v) { if (l1 && l1 !== q) return false; l1 = q; } else if (v === c) { const h = b.head[q]; if (atari(b, h)) continue; const n = b.libs[h]; let k = 0; for (const z of [p - 1, p + 1, p - w, p + w]) if (b.col[z] === c && b.head[z] === h) k++; const N = n - k, S = b.ls[h] - k * p, Q = b.lq[h] - k * p * p; if (N * Q !== S * S) return false; const z = S / N; if (l1 && l1 !== z) return false; l1 = z; } else if (v !== 3 && atari(b, b.head[q])) return false; } return true;
  }

  /* 3×3 棋形（扳、斷、邊上的擋等），左右上下翻轉都算 */
  const PAT = (() => {
    const T = new Uint8Array(65536), src = ['XOX...???', 'XO....?.?', 'XO?X..x.?', '.O.X.....', 'XO?O.o?o?', 'XO?O.X???', '?X?O.Oooo', 'OX?o.O???', 'X.?O.?   ', 'OX?X.O   ', '?X?x.O   ', '?XOx.x   ', '?OXX.O   '], S = { '.': [0], X: [1], O: [2], ' ': [3], '?': [0, 1, 2, 3], x: [0, 2, 3], o: [0, 1, 3] }, rot = s => [6, 3, 0, 7, 4, 1, 8, 5, 2].map(i => s[i]).join(''), fl = s => [2, 1, 0, 5, 4, 3, 8, 7, 6].map(i => s[i]).join('');
    for (let s of src) for (let r = 0; r < 8; r++) { const go = (i, k) => { if (i === 9) { T[k] = 1; let j = 0; for (let z = 0; z < 8; z++) { const v = k >> z * 2 & 3; j |= (v === 1 ? 2 : v === 2 ? 1 : v) << z * 2; } T[j] = 1; return; } if (i === 4) return go(5, k); for (const v of S[s[i]]) go(i + 1, k | v << (i > 4 ? i - 1 : i) * 2); }; go(0, 0); s = rot(s); if (r === 3) s = fl(s); } return T;
  })();
  const pat = (b, p) => { const w = b.w, C = b.col; return PAT[C[p - w - 1] | C[p - w] << 2 | C[p - w + 1] << 4 | C[p - 1] << 6 | C[p + 1] << 8 | C[p + w - 1] << 10 | C[p + w] << 12 | C[p + w + 1] << 14]; };
  const can2 = (b, z, c, h) => { const w = b.w; let e = 0; for (let i = 0; i < 4; i++) { const q = i === 0 ? z - 1 : i === 1 ? z + 1 : i === 2 ? z - w : z + w, v = b.col[q]; if (!v) e++; else if (v === c && b.head[q] !== h && !atari(b, b.head[q])) return true; else if (v === 3 - c && atari(b, b.head[q])) return true; } return e > 1; };
  function pick(b, c) { // 模擬時的下一手
    const w = b.w, C = b.col, lp = b.last, o = 3 - c; if (lp) {
      let m = 0; for (let i = 0; i < 4; i++) { const q = i === 0 ? lp - 1 : i === 1 ? lp + 1 : i === 2 ? lp - w : lp + w; if (C[q] === c && atari(b, b.head[q])) { const z = lib1(b, b.head[q]); if (rnd() < .9 && z !== b.ko && can2(b, z, c, b.head[q])) m = z; } } if (C[lp] === o && atari(b, b.head[lp]) && rnd() < .92) { const z = lib1(b, b.head[lp]); if (z !== b.ko) m = z; } if (m && legal(b, m, c)) return m;
      if (rnd() < .95) { let k = 0; for (let i = 0; i < 8; i++) { const q = lp + (i === 0 ? -w - 1 : i === 1 ? -w : i === 2 ? -w + 1 : i === 3 ? -1 : i === 4 ? 1 : i === 5 ? w - 1 : i === 6 ? w : w + 1); if (!C[q] && pat(b, q) && legal(b, q, c) && !selfAtari(b, q, c) && rnd() * ++k < 1) m = q; } if (m) return m; }
    }
    let n = b.ne, s = (rnd() * n) | 0; for (let i = 0; i < n; i++) { const p = b.emp[s]; if (++s >= n) s = 0; if (eye(b, p, c) || !legal(b, p, c)) continue; if (selfAtari(b, p, c) && rnd() < .85) { if (i < n - 1) continue; } return p; } return 0;
  }
  function count(b, own) { // 數子法：黑 − 白
    let s = 0; const w = b.w; for (let y = 1; y <= b.n; y++) for (let x = 1; x <= b.n; x++) { const p = y * w + x; let v = b.col[p]; if (!v) { let a = 0; for (let i = 0; i < 4; i++) { const q = b.col[i === 0 ? p - 1 : i === 1 ? p + 1 : i === 2 ? p - w : p + w]; if (q === 1 || q === 2) a |= q; } v = a === 3 ? 0 : a; } if (v === 1) { s++; if (own) own[p]++; } else if (v === 2) { s--; if (own) own[p]--; } } return s;
  }
  function run(b, c, first, goal, own) { // 隨機下到底
    let ps = 0, k = 0; const mx = b.n * b.n * 3; while (ps < 2 && k++ < mx) { const p = pick(b, c); if (p) { put(b, p, c); if (first && !first[p]) first[p] = c; ps = 0; if (goal && b.caps[c] >= goal) return c === 1 ? 999 : -999; } else { b.last2 = b.last; b.last = 0; b.ko = 0; ps++; } c = 3 - c; } return count(b, own);
  }

  /* ---------- 樹搜尋 ---------- */
  const node = (p, pn, pw) => ({ p, N: 0, W: 0, A: 0, AW: 0, pn, pw, ch: null });
  function expand(b, c, root) {
    const L = [], w = b.w, n = b.n, near = new Uint8Array(b.m); if (b.last) { const lx = b.last % w, ly = (b.last / w) | 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = lx + dx, y = ly + dy, d = Math.abs(dx) + Math.abs(dy); if (x > 0 && y > 0 && x <= n && y <= n) near[y * w + x] = d === 1 ? 24 : d === 2 ? 16 : 7; } }
    const hot = new Map(); for (let y = 1; y <= n; y++) for (let x = 1; x <= n; x++) { const p = y * w + x, v = b.col[p]; if ((v === 1 || v === 2) && b.head[p] === p && atari(b, p)) { const z = lib1(b, p), s = b.size[p]; if (v !== c) hot.set(z, (hot.get(z) || 0) + (s > 1 ? 34 : 18)); else if (can2(b, z, c, p)) hot.set(z, (hot.get(z) || 0) + (s > 1 ? 30 : 15)); } }
    for (let i = 0; i < b.ne; i++) { const p = b.emp[i]; if (eye(b, p, c) || !legal(b, p, c)) continue; let pn = 10, pw = 5; const h = hot.get(p); if (h) { pn += h; pw += h; } if (near[p]) { pn += near[p]; pw += near[p] * .72; } if (pat(b, p)) { pn += 10; pw += 9; } if (selfAtari(b, p, c)) { pn += 14; pw += 1; } const x = p % w, y = (p / w) | 0, e = Math.min(x, y, n + 1 - x, n + 1 - y); let emp = true; for (let dy = -2; dy <= 2 && emp; dy++) for (let dx = -2; dx <= 2; dx++) { const q = p + dy * w + dx, X = x + dx, Y = y + dy; if (X > 0 && Y > 0 && X <= n && Y <= n && b.col[q]) { emp = false; break; } } if (emp) { if (e < 3) { pn += 12; } else if (e < 5) { pn += 10; pw += 9; } } L.push(node(p, pn, pw)); }
    if (!L.length || b.ne < n * n * .35) L.push(node(0, 12, 4)); return L;
  }
  function search(S, opt) { // S = { b, c, komi, goal }；回傳每個選點的評估和地盤預測
    const { b: B0, c: C0, komi, goal } = S, N = opt.N || 1e9, end = Date.now() + (opt.ms || 1e9), own = new Int32Array(B0.m), T = make(B0.n), first = new Uint8Array(B0.m), root = node(-1, 0, 0); root.ch = expand(B0, C0, true); if (opt.ban) root.ch = root.ch.filter(x => !opt.ban.includes(x.p)); if (opt.only) root.ch = root.ch.filter(x => opt.only.includes(x.p)); let it = 0, sum = 0, win = 0;
    if (!root.ch.length) root.ch.push(node(0, 10, 5)); while (it < N && (it & 31 || Date.now() < end)) {
      it++; copy(B0, T); first.fill(0); let nd = root, c = C0, ps = 0, over = 0; const path = [root]; while (nd.ch) { let bs = -1, bn = null; const ch = nd.ch; for (let i = 0; i < ch.length; i++) { const x = ch[i], n = x.N + x.pn, v = (x.W + x.pw) / n; let s = v; if (x.A) { const be = x.A / (x.A + n + x.A * n / 2500); s = be * x.AW / x.A + (1 - be) * v; } s += rnd() * 1e-4; if (s > bs) { bs = s; bn = x; } } nd = bn; path.push(nd); if (nd.p) { put(T, nd.p, c); if (!first[nd.p]) first[nd.p] = c; ps = 0; if (goal && T.caps[c] >= goal) over = c === 1 ? 999 : -999; } else { T.last2 = T.last; T.last = 0; T.ko = 0; ps++; } c = 3 - c; if (over || ps > 1) break; if (!nd.ch && nd.N > 3) nd.ch = expand(T, c); else if (!nd.ch) break; }
      const sc = over || (ps > 1 ? count(T, own) : run(T, c, first, goal, own)), d = sc - komi, bw = d > 0 ? 1 : 0, soft = goal ? bw : bw * .88 + .12 / (1 + Math.exp(-d / (B0.n * .9))); if (!over && Math.abs(sc) < 900) sum += sc; win += bw; c = C0;
      for (let i = 0; i < path.length; i++) { const x = path[i]; x.N++; if (i) x.W += (i & 1 ? C0 : 3 - C0) === 1 ? soft : 1 - soft; if (x.ch) { const me = i & 1 ? 3 - C0 : C0, r = me === 1 ? soft : 1 - soft; for (const y of x.ch) if (y.p && first[y.p] === me) { y.A++; y.AW += r; } } }
    }
    const L = root.ch.map(x => ({ p: x.p, N: x.N, v: x.N ? x.W / x.N : 0 })).sort((a, b) => b.N - a.N), o = Array.from(own, v => Math.round(v / it * 100) / 100); return { L: L.slice(0, 12), N: it, win: C0 === 1 ? win / it : 1 - win / it, score: sum / it - komi, own: o, next: best2(root) };
  }
  function best2(r) { const s = []; while (r.ch && s.length < 5) { r = r.ch.reduce((a, b) => b.N > a.N ? b : a); if (r.N < 8) break; s.push(r.p); } return s; }

  /* ---------- 電腦 ---------- */
  function busy(S, p) { const { b, c } = S, w = b.w; for (const q of [p - 1, p + 1, p - w, p + w]) { const v = b.col[q]; if ((v === 1 || v === 2) && atari(b, b.head[q])) return true; if (v === 3 - c) { const h = b.head[q], k = libsOf(b, q).length; if (k === 2 && b.size[h]) return true; } } return false; }
  const big = n => n > 9 ? 1.6 : 1;
  function move(S, lv) { // 回傳 { p, r }；p=0 停一手
    const { b, c, goal } = S, sg = c === 1 ? 1 : -1, n = b.n; let r; if (lv === 1) { if (rnd() < .28) { const L = expand(b, c).filter(x => x.p && !selfAtari(b, x.p, c)); if (L.length > n) { L.sort((x, y) => y.pw / y.pn + rnd() - x.pw / x.pn - rnd()); return { p: L[0].p }; } } r = search(S, { N: 40 }); } else r = search(S, lv === 2 ? { N: 130 } : lv === 3 ? { N: 700 * big(n), ms: 2500 } : lv === 4 ? { N: 3500 * big(n), ms: 4000 } : { ms: n > 9 ? 5000 : 3500, N: 40000 });
    if (goal) { const x = r.L.find(x => x.p); return { p: x ? x.p : 0, r }; }
    return { p: settle(S, r), r };
  }
  function settle(S, r) { // 地盤都分清楚時就停手，不去填自己的地
    const { b, c } = S, sg = c === 1 ? 1 : -1, n = b.n; let o = r; if (r.N < 300) o = search(S, { N: 300 }); const dead = p => Math.abs(o.own[p]) > .88 && !busy(S, p); const open = []; for (let i = 0; i < b.ne; i++) { const p = b.emp[i]; if (Math.abs(o.own[p]) < .62 && !eye(b, p, c) && legal(b, p, c) && !selfAtari(b, p, c)) open.push(p); } const late = b.ne <= n * n * .62, more = () => open.length > 2 ? search(S, { N: 400, only: open }).L[0].p : 0; if (!b.last && open.length < 3 && late && o.score * sg > 1 && !r.L.slice(0, 3).some(x => x.p && !dead(x.p) && x.v > .5 && Math.abs(o.own[x.p]) < .5)) return 0;
    if (b.ne > n * n * .62) return r.L[0].p || (r.L[1] || { p: 0 }).p; const t = r.L[0].N; for (const x of r.L) { if (x.p && !dead(x.p) && x.N > t * .08) return x.p; if (!x.p && x.N > t * .5) break; } const y = r.L.find(x => x.p && !dead(x.p) && Math.abs(o.own[x.p]) < .7); return y ? y.p : more();
  }
  function deadStones(S, N = 400) { const b = S.b, own = new Int32Array(b.m), T = make(b.n); for (let i = 0; i < N; i++) { copy(b, T); T.last = T.last2 = 0; run(T, i & 1 ? 1 : 2, null, 0, own); } const r = []; for (let p = 0; p < b.m; p++) if ((b.col[p] === 1 || b.col[p] === 2) && b.head[p] === p) { const g = group(b, p), a = g.reduce((s, q) => s + own[q], 0) / g.length / N * (b.col[p] === 1 ? 1 : -1); if (a < -.2) r.push(...g); } return r; }
  function area(b, dead = []) { // 數子：拿掉死子後，各算棋子加圍住的空點
    const C = Uint8Array.from(b.col), w = b.w, t = new Uint8Array(b.m); for (const p of dead) C[p] = 0; const seen = new Uint8Array(b.m); let B = 0, W = 0, dame = 0; for (let p = 0; p < b.m; p++) { if (C[p] === 1) { B++; t[p] = 1; } else if (C[p] === 2) { W++; t[p] = 2; } else if (!C[p] && !seen[p]) { const q = [p]; seen[p] = 1; let a = 0; for (let i = 0; i < q.length; i++) for (const z of [q[i] - 1, q[i] + 1, q[i] - w, q[i] + w]) { if (C[z] === 1 || C[z] === 2) a |= C[z]; else if (!C[z] && !seen[z]) { seen[z] = 1; q.push(z); } } for (const z of q) t[z] = a === 1 ? 1 : a === 2 ? 2 : 0; if (a === 1) B += q.length; else if (a === 2) W += q.length; else dame += q.length; } } return { B, W, dame, t };
  }
  const key = b => String.fromCharCode(...b.col);
  function task(q) { const b = build(q.g), S = { b: b.b, c: b.c, komi: q.g.komi, goal: q.g.goal }; if (q.type === 'move') return move(S, q.lv); if (q.type === 'dead') return deadStones(S); const r = search(S, q); if (q.type === 'look' && !q.g.goal) r.best = settle(S, r); return r; }
  function build(g) { // 從棋譜重建盤面。g = { n, hc:[讓子點], moves:[點], komi, goal }
    const b = make(g.n), seen = new Set(); for (const p of g.hc || []) put(b, p, 1); b.last = b.last2 = 0; let c = (g.hc || []).length ? 2 : 1; seen.add(key(b)); for (const p of g.moves) { put(b, p, c); if (p) seen.add(key(b)); c = 3 - c; } return { b, c, seen };
  }
  function ok(G0, p) { const { b, c, seen } = G0; if (b.col[p]) return 'full'; if (p === b.ko) return 'ko'; if (!legal(b, p, c)) return 'suicide'; const t = copy(b); put(t, p, c); return seen.has(key(t)) ? 'ko' : ''; }
  return { make, copy, legal, put, atari, lib1, eye, group, libsOf, selfAtari, search, move, deadStones, area, build, ok, task, run, count, key, busy };
}
if (typeof module !== 'undefined') module.exports = GoCore;
