/* 天空小夥伴：太陽、月亮、星星、雲朵、雨滴、土星。扁平貼紙風，9 種表情，新手局更誇張 */
const SKY = (() => {
  const K = '#3A2B2E', P = '#F0857A', RED = '#E5533D', BLUE = '#5AB2EE';
  const C = {
    sun: { name: TX('太陽'), c: '#FFC23B', d: '#F59E1B', f: [50, 52, 1] },
    moon: { name: TX('月亮'), c: '#FFE27A', d: '#F2C94C', f: [44, 58, .92] },
    star: { name: TX('星星'), c: '#FFD447', d: '#F4B41A', f: [50, 57, .86] },
    cloud: { name: TX('雲朵'), c: '#FFFFFF', d: '#BFD9F2', f: [50, 60, .95] },
    drop: { name: TX('雨滴'), c: '#7CC6F5', d: '#4BA3E0', f: [50, 64, .86] },
    saturn: { name: TX('土星'), c: '#C9A4F2', d: '#A57EDB', f: [50, 52, .9] }
  };
  function body(k) {
    const o = C[k], s = `fill="${o.c}"`, e = `stroke="${o.d}" stroke-width="2.5" stroke-linejoin="round"`;
    if (k === 'sun') return [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M50 6 V16" stroke="${o.d}" stroke-width="6" stroke-linecap="round" transform="rotate(${a} 50 52)"/>`).join('') + `<circle cx="50" cy="52" r="30" ${s}/>`;
    if (k === 'moon') return `<path d="M60 10 C40 14 26 32 26 54 C26 78 46 94 68 92 C80 91 90 84 94 74 C86 78 74 78 64 72 C50 64 44 48 48 32 C51 22 56 15 60 10Z" ${s}/>`;
    if (k === 'star') return `<path d="M50 8 L62 36 L92 38 L69 58 L77 88 L50 72 L23 88 L31 58 L8 38 L38 36Z" ${s} stroke="${o.c}" stroke-width="7" stroke-linejoin="round"/>`;
    if (k === 'cloud') return `<path d="M24 82 C10 82 6 64 18 58 C14 44 30 36 40 42 C44 26 66 24 72 40 C88 36 98 52 90 64 C98 72 92 84 80 82Z" ${s} ${e}/>`;
    if (k === 'drop') return `<path d="M50 8 C58 26 80 44 80 66 C80 84 66 94 50 94 C34 94 20 84 20 66 C20 44 42 26 50 8Z" ${s}/>`;
    return `<ellipse cx="50" cy="52" rx="44" ry="11" fill="none" stroke="#7E5CC4" stroke-width="5" transform="rotate(-14 50 52)"/><circle cx="50" cy="52" r="28" ${s}/><path d="M7 62 Q50 40 93 42" fill="none" stroke="#7E5CC4" stroke-width="5" stroke-linecap="round" transform="rotate(-14 50 52)" opacity="0"/><path d="M22 56 A28 28 0 0 0 78 48" fill="none" stroke="#7E5CC4" stroke-width="5" transform="rotate(-14 50 52)"/>`;
  }
  // 表情：x,y 是臉的中心，s 縮放。big=新手局的誇張版
  function face(m, big, x, y, s) {
    const L = (d, w = 3) => `<path d="${d}" fill="none" stroke="${K}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, ex = 11, ey = -4, dot = (dx, r = 3.6) => `<circle cx="${dx}" cy="${ey}" r="${r}" fill="${K}"/>`;
    let h = '', blush = `<ellipse cx="-17" cy="5" rx="5" ry="3" fill="${P}"/><ellipse cx="17" cy="5" rx="5" ry="3" fill="${P}"/>`;
    switch (m) {
      case 'calm': h = dot(-ex) + dot(ex) + L('M-5 8 H5'); blush = ''; break;
      case 'shades': h = `<path d="M-22 -9 H22 V-6 Q20 4 12 4 Q5 4 3 -4 H-3 Q-5 4 -12 4 Q-20 4 -22 -6Z" fill="${K}"/><path d="M-17 -6 L-12 -6" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>` + L('M-5 10 H5'); blush = ''; break;
      case 'happy': h = dot(-ex) + dot(ex) + L('M-8 6 Q0 14 8 6'); break;
      case 'laugh': h = L(`M${-ex - 5} ${ey - 4} L${-ex + 3} ${ey} L${-ex - 5} ${ey + 4}`) + L(`M${ex + 5} ${ey - 4} L${ex - 3} ${ey} L${ex + 5} ${ey + 4}`) + (big ? `<path d="M-12 4 Q0 6 12 4 Q11 24 0 24 Q-11 24 -12 4Z" fill="${K}"/><path d="M-6 17 Q0 13 6 17 Q4 22 0 22 Q-4 22 -6 17Z" fill="${RED}"/><path d="M-27 -2 Q-30 8 -26 12 M27 -2 Q30 8 26 12" stroke="${BLUE}" stroke-width="3.5" stroke-linecap="round" fill="none"/>` : `<path d="M-8 4 Q0 5 8 4 Q7 16 0 16 Q-7 16 -8 4Z" fill="#fff" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>`); break;
      case 'angry': h = L(`M${-ex - 6} ${ey - 9} L${-ex + 5} ${ey - 4}`, 3.4) + L(`M${ex + 6} ${ey - 9} L${ex - 5} ${ey - 4}`, 3.4) + dot(-ex, 3.2) + dot(ex, 3.2) + (big ? `<path d="M-10 13 Q0 4 10 13" fill="none" stroke="${K}" stroke-width="3.4" stroke-linecap="round"/><path d="M-26 -30 l5 5 M-18 -32 l-1 7 M18 -32 l1 7 M26 -30 l-5 5" stroke="${RED}" stroke-width="3.5" stroke-linecap="round"/><circle cx="-21" cy="8" r="6" fill="${RED}" opacity=".45"/><circle cx="21" cy="8" r="6" fill="${RED}" opacity=".45"/>` : L('M-7 11 Q0 6 7 11')); blush = ''; break;
      case 'sad': h = L(`M${-ex - 5} ${ey - 9} L${-ex + 4} ${ey - 12}`) + L(`M${ex + 5} ${ey - 9} L${ex - 4} ${ey - 12}`) + dot(-ex, 3.2) + dot(ex, 3.2) + L('M-7 12 Q0 6 7 12') + (big ? `<path d="M${-ex} ${ey + 4} Q${-ex - 4} ${ey + 18} ${-ex - 2} ${ey + 34} M${ex} ${ey + 4} Q${ex + 4} ${ey + 18} ${ex + 2} ${ey + 34}" stroke="${BLUE}" stroke-width="5" stroke-linecap="round" fill="none"/>` : `<path d="M${ex + 1} ${ey + 4} q-3 6 0 8 q3 -2 0 -8z" fill="${BLUE}"/>`); blush = ''; break;
      case 'wow': h = (big ? `<circle cx="${-ex}" cy="${ey - 1}" r="8" fill="#fff" stroke="${K}" stroke-width="3"/><circle cx="${ex}" cy="${ey - 1}" r="8" fill="#fff" stroke="${K}" stroke-width="3"/>` + dot(-ex, 3) + dot(ex, 3) + `<ellipse cx="0" cy="15" rx="7" ry="9" fill="${K}"/><path d="M-28 -24 l6 6 M28 -24 l-6 6 M-32 -10 h7 M32 -10 h-7" stroke="${K}" stroke-width="3" stroke-linecap="round"/>` : dot(-ex, 4.4) + dot(ex, 4.4) + `<ellipse cx="0" cy="11" rx="4.4" ry="5.6" fill="${K}"/>`) + L(`M${-ex - 5} ${ey - 10} Q${-ex} ${ey - 14} ${-ex + 5} ${ey - 10}`, 2.6) + L(`M${ex - 5} ${ey - 10} Q${ex} ${ey - 14} ${ex + 5} ${ey - 10}`, 2.6); blush = ''; break;
      case 'sleepy': h = L(`M${-ex - 5} ${ey} Q${-ex} ${ey + 4} ${-ex + 5} ${ey}`) + L(`M${ex - 5} ${ey} Q${ex} ${ey + 4} ${ex + 5} ${ey}`) + `<ellipse cx="0" cy="12" rx="4" ry="${big ? 7 : 5}" fill="${K}"/>` + (big ? `<circle cx="14" cy="15" r="5" fill="#BFE6FF" stroke="${BLUE}" stroke-width="1.5"/><g fill="${K}" font-family="sans-serif" font-weight="900"><text x="20" y="-26" font-size="15">Z</text><text x="33" y="-38" font-size="11">z</text></g>` : `<text x="22" y="-24" font-size="11" font-family="sans-serif" font-weight="900" fill="${K}">z</text>`); blush = ''; break;
      case 'excited': { const st = (cx, r) => `<path d="M${cx} ${ey - r} L${cx + r * .3} ${ey - r * .3} L${cx + r} ${ey} L${cx + r * .3} ${ey + r * .3} L${cx} ${ey + r} L${cx - r * .3} ${ey + r * .3} L${cx - r} ${ey} L${cx - r * .3} ${ey - r * .3}Z" fill="${big ? '#FF6B4A' : K}"/>`; h = st(-ex, big ? 8 : 6) + st(ex, big ? 8 : 6) + `<path d="M-10 4 Q0 6 10 4 Q9 ${big ? 22 : 17} 0 ${big ? 22 : 17} Q-9 ${big ? 22 : 17} -10 4Z" fill="${K}"/><path d="M-5 ${big ? 15 : 12} Q0 ${big ? 11 : 9} 5 ${big ? 15 : 12} Q3 ${big ? 19 : 15} 0 ${big ? 19 : 15} Q-3 ${big ? 19 : 15} -5 ${big ? 15 : 12}Z" fill="${RED}"/>` + (big ? `<g fill="#FFE066" stroke="${K}" stroke-width="1.5"><path d="M-34 -24 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5z"/><path d="M34 -30 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z"/></g>` : ''); break; }
      case 'scorn': h = L(`M${-ex - 5} ${ey} H${-ex + 5}`) + L(`M${ex - 5} ${ey} H${ex + 5}`) + dot(-ex + 2.5, 2.6) + dot(ex + 2.5, 2.6) + L(`M${ex - 6} ${ey - 9} L${ex + 5} ${ey - 12}`, 2.6) + L('M-6 11 Q2 12 8 7') + (big ? TX`<text x="18" y="-22" font-size="14" font-family="sans-serif" font-weight="900" fill="${K}">哼</text>` : ''); blush = ''; break;
    }
    return `<g transform="translate(${x} ${y}) scale(${s})">${blush}${h}</g>`;
  }
  const svg = (k, m = 'calm', lv = 2) => { const f = C[k].f, mm = lv >= 5 ? 'shades' : lv === 4 ? 'calm' : m; return `<svg viewBox="0 0 100 100" aria-hidden="true">${body(k)}${face(mm, lv === 1, f[0], f[1], f[2] * (lv === 1 ? 1.08 : 1))}</svg>`; };
  // 表情的停留：新手、初級停久一點，中級只閃一下，高級以上一直是撲克臉
  function moods(lv, on) { const F = [0, 1, 2, 3, 4].map(() => ({ m: 'calm', x: '', t: 0 })); return {
    set(p, m, x) { const L = lv(); if (!p || L >= 4 || Math.random() > [0, 1, .7, .3][L]) return; const ms = [0, 7000, 4500, 1500][L]; clearTimeout(F[p].h); F[p] = { m, x: L === 1 ? x : '', t: Date.now() + ms, h: setTimeout(on, ms + 40) }; on(); },
    get(p) { return F[p].t > Date.now() ? F[p] : { m: 'calm', x: '' }; }, clear() { F.forEach(f => { clearTimeout(f.h); f.t = 0; }); } }; }
  const head = (k, f, lv, cls = '') => `<i class="sky ${cls}${f.m !== 'calm' && lv === 1 ? ' skp' : ''}" title="${C[k].name}">${svg(k, f.m, lv)}</i>${f.x ? `<span class="bub">${f.x}</span>` : ''}`;
  // 這一場的角色：cast[座位] = 角色，0 是玩家自己
  function cast(seats, keep) { const L = Object.keys(C).sort(() => Math.random() - .5), r = [null]; for (const p of seats) r[p] = keep && keep[p] && !r.includes(keep[p]) ? keep[p] : L.find(k => !r.includes(k) && !(keep || []).includes(k)) || L.find(k => !r.includes(k)); return r; }
  function picker(d, seats, names, get, put) { // 新的一場：點頭像換角色，或整組換
    const draw = () => { const c = get(); d.innerHTML = TX`<legend>這一場的玩家（點頭像可以換）</legend><div class="skc">${seats.map(p => `<button type="button" data-sk="${p}">${svg(c[p], 'happy', 2)}<b>${names[p]}</b><small>${C[c[p]].name}</small></button>`).join('')}<button type="button" class="skr" data-sk="r">隨機<br>換一組</button></div>`; };
    d.onclick = e => { const b = e.target.closest('[data-sk]'); if (!b) return; const c = get().slice(), v = b.dataset.sk; if (v === 'r') put(cast(seats)); else { const p = +v, K = Object.keys(C); let i = K.indexOf(c[p]); do i = (i + 1) % K.length; while (c.includes(K[i])); c[p] = K[i]; put(c); } draw(); }; draw();
  }
  // 白天黃昏粉彩、晚上夢幻夜空；選單可以固定
  const pref = () => { try { return localStorage.getItem('qipai-sky') || 'auto'; } catch { return 'auto'; } };
  function theme(el) { const p = pref(), h = new Date().getHours(), day = p === 'day' || p === 'auto' && h >= 6 && h < 18; el.classList.add('skyroom'); el.classList.toggle('day', day); el.classList.toggle('night', !day); }
  const menu = () => TX`<fieldset><legend>背景</legend><div class="opts">${[['auto', TX('看時間')], ['day', TX('黃昏粉彩')], ['night', TX('夢幻夜空')]].map(([v, x]) => `<label><input type="radio" name="sky" value="${v}" ${pref() === v ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div></fieldset>`;
  const setPref = (v, el) => { try { localStorage.setItem('qipai-sky', v); } catch { } theme(el); };
  return { C, KEYS: Object.keys(C), svg, moods, head, cast, picker, theme, menu, setPref };
})();
