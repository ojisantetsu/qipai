/* 橋牌三位電腦的臉：傳統人頭牌的線條畫（原創重畫），K、Q、J 各 9 種表情 */
const CARD_FACE = (() => {
  const N = '#1D2A78', R = '#E2362B', Y = '#F7D417', B = '#22349A', C = '#FFF9EE', W = '#FFFFFF', G = '#2E8B3E', BL = '#3D9BE0', sw = 'stroke="' + N + '" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"';
  const flower = (x, y, r = 2.6, c = Y, d = R) => `<g ${sw.replace('1.8', '.9')}>${[0, 72, 144, 216, 288].map(a => `<circle cx="${(x + Math.sin(a * Math.PI / 180) * r * .8).toFixed(1)}" cy="${(y - Math.cos(a * Math.PI / 180) * r * .8).toFixed(1)}" r="${(r * .55).toFixed(1)}" fill="${c}"/>`).join('')}<circle cx="${x}" cy="${y}" r="${(r * .45).toFixed(1)}" fill="${d}"/></g>`;
  function robe(k) {
    const dots = k === 2 ? [[25, 92], [75, 92], [16, 97], [84, 97]].map(([x, y]) => `<rect x="${x - 2.6}" y="${y - 2.6}" width="5.2" height="5.2" fill="${Y}" ${sw.replace('1.8', '.9')} transform="rotate(45 ${x} ${y})"/>`).join('') : [[24, 91], [76, 91], [14, 97], [86, 97], [34, 98], [66, 98]].map(([x, y]) => flower(x, y, 3)).join('');
    return `<path d="M3 100 C5 88 12 82 26 79 L38 76 H62 L74 79 C88 82 95 88 97 100Z" fill="${R}" ${sw}/><path d="M26 79 L40 100 M74 79 L60 100" stroke="${B}" stroke-width="5"/><path d="M26 79 L40 100 M74 79 L60 100" fill="none" ${sw.replace('1.8', '1')}/><path d="M7 92 Q13 86 22 84" fill="none" stroke="${G}" stroke-width="3.4"/><path d="M93 92 Q87 86 78 84" fill="none" stroke="${G}" stroke-width="3.4"/>${dots}<rect x="42" y="76" width="16" height="24" fill="${Y}" ${sw}/>${[83, 91].map(y => k === 2 ? `<rect x="46.5" y="${y - 3.5}" width="7" height="7" fill="${R}" ${sw.replace('1.8', '.9')} transform="rotate(45 50 ${y})"/>` : flower(50, y, 3.2, R, Y)).join('')}<path d="M36 76 Q50 84 64 76" fill="${k === 1 ? B : Y}" ${sw}/>`;
  }
  const head = 'M32 44 C32 28 40 22 50 22 C60 22 68 28 68 44 C68 60 62 71 50 72 C38 71 32 60 32 44Z';
  function base(k) {
    if (k === 0) return `${robe(0)}<path d="M26 34 C22 52 24 70 30 76 C38 80 62 80 70 76 C76 70 78 52 74 34Z" fill="${W}" ${sw}/>${[30, 34, 66, 70].map(x => `<path d="M${x} 38 Q${x + (x < 50 ? -2 : 2)} 56 ${x} 72" fill="none" ${sw.replace('1.8', '1')}/>`).join('')}<path d="M20 64 a7 7 0 1 1 9 6 a4 4 0 1 1 -4 -5" fill="${W}" ${sw}/><path d="M80 64 a7 7 0 1 0 -9 6 a4 4 0 1 0 4 -5" fill="${W}" ${sw}/><path d="${head}" fill="${C}" ${sw}/><path d="M36 60 C38 74 44 80 50 81 C56 80 62 74 64 60 C58 64 42 64 36 60Z" fill="${W}" ${sw}/>${[40, 45, 50, 55, 60].map(x => `<path d="M${x} 65 Q${x + .5} 72 ${x} 78" fill="none" ${sw.replace('1.8', '.9')}/>`).join('')}`;
    if (k === 1) return `${robe(1)}<path d="M50 14 C30 14 22 30 18 50 C14 66 10 76 8 86 L30 80 C30 66 32 50 36 40 L64 40 C68 50 70 66 70 80 L92 86 C90 76 86 66 82 50 C78 30 70 14 50 14Z" fill="${R}" ${sw}/>${[[20, 56], [16, 70], [24, 44], [80, 56], [84, 70], [76, 44], [13, 82], [87, 82]].map(([x, y]) => flower(x, y, 2.8)).join('')}<path d="M34 34 C28 48 29 66 32 78 L40 74 M66 34 C72 48 71 66 68 78 L60 74" fill="${W}" ${sw}/>${[33, 36, 64, 67].map(x => `<path d="M${x} 42 Q${x + (x < 50 ? -1.5 : 1.5)} 58 ${x} 74" fill="none" ${sw.replace('1.8', '.9')}/>`).join('')}<path d="${head}" fill="${C}" ${sw}/>`;
    return `${robe(2)}<path d="M28 34 C26 48 27 60 28 70 L38 70 L36 34Z M72 34 C74 48 73 60 72 70 L62 70 L64 34Z" fill="${Y}" ${sw}/>${[30, 33, 70, 67].map(x => `<path d="M${x} 38 V68" ${sw.replace('1.8', '.9')}/>`).join('')}<path d="M22 70 a7 7 0 1 1 9 4 a3.5 3.5 0 1 1 -3 -4" fill="${Y}" ${sw}/><path d="M78 70 a7 7 0 1 0 -9 4 a3.5 3.5 0 1 0 3 -4" fill="${Y}" ${sw}/><path d="${head}" fill="${C}" ${sw}/>`;
  }
  function crown(k) {
    if (k === 0) return `<path d="M29 30 L27 10 L34 15 L39 8 L45 14 L50 6 L55 14 L61 8 L66 15 L73 10 L71 30Z" fill="${Y}" ${sw}/><path d="M28 21 H72 V31 H28Z" fill="${R}" ${sw}/>${[33, 41.5, 50, 58.5, 67].map(x => `<rect x="${x - 2}" y="24" width="4" height="4" fill="${Y}" ${sw.replace('1.8', '.8')}/>`).join('')}<path d="M28 31 H72" stroke="${B}" stroke-width="2.6"/>`;
    if (k === 1) return `<path d="M27 30 C30 22 36 21 38 16 C42 20 46 18 50 12 C54 18 58 20 62 16 C64 21 70 22 73 30Z" fill="${Y}" ${sw}/>${[[27, 25], [38, 13], [50, 9], [62, 13], [73, 25]].map(([x, y]) => flower(x, y, 3.2)).join('')}<path d="M27 29 Q50 25 73 29 L72 34 Q50 30 28 34Z" fill="${R}" ${sw}/>`;
    return `<path d="M30 30 L29 14 H36 V19 H43 V12 H57 V19 H64 V14 H71 L70 30Z" fill="${Y}" ${sw}/><path d="M29 24 H71 V33 H29Z" fill="${R}" ${sw}/><path d="M30 14 H71" stroke="${B}" stroke-width="2.2"/>`;
  }
  // 五官：眉、眼、嘴（K 的嘴在鬍子上方，八字鬍蓋在上面）
  const eye = (x, y, m, s) => {
    const L = `<path d="M${x - 5} ${y} Q${x} ${y - 4} ${x + 5} ${y} Q${x} ${y + 3.4} ${x - 5} ${y}Z" fill="${W}" ${sw.replace('1.8', '1.4')}/>`, P = (dx = 0, r = 1.9) => `<circle cx="${x + dx}" cy="${y - .3}" r="${r}" fill="${N}"/>`;
    if (m === 'laugh') return `<path d="M${x - 5} ${y + 1} Q${x} ${y - 5} ${x + 5} ${y + 1}" fill="none" ${sw.replace('1.8', '2.2')}/>`;
    if (m === 'sleepy') return `<path d="M${x - 5} ${y} Q${x} ${y + 3} ${x + 5} ${y}" fill="none" ${sw.replace('1.8', '2')}/><path d="M${x - 5} ${y - .6} H${x + 5}" ${sw.replace('1.8', '1.3')}/>`;
    if (m === 'wow') return `<circle cx="${x}" cy="${y - .5}" r="4.4" fill="${W}" ${sw.replace('1.8', '1.4')}/>${P(0, 1.9)}`;
    if (m === 'excited') return `<circle cx="${x}" cy="${y - .5}" r="4.4" fill="${W}" ${sw.replace('1.8', '1.4')}/><path d="M${x} ${y - 3.6} L${x + 1} ${y - 1.5} L${x + 3.2} ${y - .5} L${x + 1} ${y + .5} L${x} ${y + 2.6} L${x - 1} ${y + .5} L${x - 3.2} ${y - .5} L${x - 1} ${y - 1.5}Z" fill="${N}"/>`;
    if (m === 'scorn') return `${L}${P(s * 2.6, 1.8)}<path d="M${x - 5.4} ${y - .8} Q${x} ${y - 2.6} ${x + 5.4} ${y - .8}" fill="${C}" ${sw.replace('1.8', '1.4')}/>`;
    if (m === 'sad') return `${L}${P(0, 1.8)}<path d="M${x - 5} ${y - 1} Q${x} ${y - 2.2} ${x + 5} ${y - 1}" fill="none" ${sw.replace('1.8', '1')}/>`;
    return L + P();
  };
  const brow = (x, y, m, s) => { const d = { calm: [0, 0], happy: [-1, 0], laugh: [-1.2, 0], wow: [-4, 0], excited: [-3.5, 0], sleepy: [.5, 0], angry: [1.5, 3.6], sad: [-1, -3.4], scorn: [s > 0 ? -2.6 : .8, s > 0 ? -1 : 1.4] }[m]; const ix = x - s * 6, ox = x + s * 6, iy = y + d[0] + d[1], oy = y + d[0] - (m === 'angry' ? 1.4 : m === 'sad' ? -1.6 : 0); return `<path d="M${ix} ${iy} Q${x} ${Math.min(iy, oy) - 1.6} ${ox} ${oy}" fill="none" ${sw.replace('1.8', '2.2')}/>`; };
  function mouth(m, k) {
    const y = k === 0 ? 61 : 60;
    switch (m) {
      case 'happy': return `<path d="M43 ${y} Q50 ${y + 6} 57 ${y}" fill="none" ${sw}/>`;
      case 'laugh': return `<path d="M41 ${y - 1} Q50 ${y - 2} 59 ${y - 1} Q57 ${y + 9} 50 ${y + 9} Q43 ${y + 9} 41 ${y - 1}Z" fill="${R}" ${sw}/><path d="M42.5 ${y} Q50 ${y - .6} 57.5 ${y} L57 ${y + 2} Q50 ${y + 1.6} 43 ${y + 2}Z" fill="${W}"/>`;
      case 'excited': return `<path d="M40 ${y - 2} Q50 ${y - 3} 60 ${y - 2} Q58 ${y + 10} 50 ${y + 10} Q42 ${y + 10} 40 ${y - 2}Z" fill="${R}" ${sw}/><path d="M41.5 ${y - 1} Q50 ${y - 1.6} 58.5 ${y - 1} L58 ${y + 1.4} Q50 ${y + 1} 42 ${y + 1.4}Z" fill="${W}"/>`;
      case 'angry': return `<rect x="42" y="${y - 2}" width="16" height="6" rx="1.5" fill="${W}" ${sw}/><path d="M42 ${y + 1} H58 M46 ${y - 2} V${y + 4} M50 ${y - 2} V${y + 4} M54 ${y - 2} V${y + 4}" ${sw.replace('1.8', '.9')}/>`;
      case 'sad': return `<path d="M44 ${y + 3} Q50 ${y - 2} 56 ${y + 3}" fill="none" ${sw}/>`;
      case 'wow': return `<ellipse cx="50" cy="${y + 2}" rx="3.6" ry="4.8" fill="${R}" ${sw}/>`;
      case 'sleepy': return `<ellipse cx="50" cy="${y + 2}" rx="3.2" ry="5.2" fill="${R}" ${sw}/>`;
      case 'scorn': return `<path d="M44 ${y + 1} Q50 ${y + 2} 55 ${y - 1.5} Q57 ${y - 2} 58 ${y - 3}" fill="none" ${sw}/>`;
      default: return `<path d="M45 ${y + 1} Q50 ${y + 2} 55 ${y + 1}" fill="none" ${sw}/>`;
    }
  }
  const stache = m => { const up = m === 'happy' || m === 'laugh' || m === 'excited' ? -2 : m === 'sad' || m === 'angry' ? 1.6 : 0; return `<path d="M50 56.5 C46 54 40 55 37 ${58 + up} C35 ${60 + up} 34 ${56 + up} 36 ${55 + up} M50 56.5 C54 54 60 55 63 ${58 + up} C65 ${60 + up} 66 ${56 + up} 64 ${55 + up}" fill="none" ${sw.replace('1.8', '2')}/>`; };
  function extra(m) { // 新手局才有的誇張效果
    if (m === 'sad') return `<path d="M39 50 Q37 55 39 57 Q41 55 39 50Z M61 50 Q59 55 61 57 Q63 55 61 50Z" fill="${BL}" ${sw.replace('1.8', '.8')}/>`;
    if (m === 'sleepy') return `<g fill="${B}" font-family="sans-serif" font-weight="900"><text x="72" y="26" font-size="12">Z</text><text x="82" y="16" font-size="9">z</text></g>`;
    if (m === 'excited') return `<g fill="${Y}" ${sw.replace('1.8', '1')}><path d="M14 18 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z"/><path d="M86 16 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6z"/></g>`;
    if (m === 'angry') return `<path d="M73 22 l3 3 M79 22 l-3 3 M73 31 l3 -3 M79 31 l-3 -3" stroke="${R}" stroke-width="2.4" stroke-linecap="round"/>`;
    if (m === 'wow') return `<path d="M20 20 l4 5 M16 30 h6 M80 20 l-4 5 M84 30 h-6" stroke="${N}" stroke-width="2" stroke-linecap="round"/>`;
    return '';
  }
  return (k, m = 'calm', big = false) => {
    const blush = m === 'happy' || m === 'laugh' || m === 'excited' ? `<ellipse cx="38" cy="54" rx="3.6" ry="2" fill="#F4A08F"/><ellipse cx="62" cy="54" rx="3.6" ry="2" fill="#F4A08F"/>` : '';
    return `<svg viewBox="0 0 100 100" aria-hidden="true">${base(k)}${blush}${brow(41, 40, m, -1)}${brow(59, 40, m, 1)}${eye(41, 46, m, -1)}${eye(59, 46, m, 1)}<path d="M50 46 Q48 52 47 54 Q50 55.5 52 54" fill="none" ${sw.replace('1.8', '1.3')}/>${mouth(m, k)}${k === 0 ? stache(m) : ''}${crown(k)}${big ? extra(m) : ''}</svg>`;
  };
})();
