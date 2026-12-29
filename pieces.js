/* 西洋棋的棋子：穿布偶裝的小孩，圖在 chess.webp（上排晨光、下排夜雨；兵、騎士、主教、城堡、后、王） */
const PIECE_ART = (() => {
  const star = (x, y, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .5 : r; d += (i ? 'L' : 'M') + (x + q * Math.cos(a)).toFixed(1) + ' ' + (y + q * Math.sin(a)).toFixed(1); } return `<path d="${d}z" fill="#F2D27C"/>`; };
  const draw = p => `<i class="art dl" aria-hidden="true" style="background-position:${((p & 7) - 1) * 20}% ${p & 8 ? 100 : 0}%"></i>`;
  // 被吃時飄走的花瓣和星星
  const bit = w => `<svg viewBox="0 0 20 20">${w ? `<path d="M10 1C17 6 17 14 10 19C5 14 4 6 10 1z" fill="${['#E58F74', '#F2B79B', '#F7D9BE'][Math.floor(Math.random() * 3)]}"/>` : star(10, 10, 9)}</svg>`;
  return Object.assign(draw, { bit });
})();

/* 選單的「不存檔，回首頁」：按兩次才會生效，免得誤按 */
const QUIT = b => { if (b.dataset.m !== 'quit' || b.dataset.sure) return true; b.dataset.sure = 1; b.textContent = TX('確定嗎？進度會消失，再按一次'); return false; };
QUIT.btn = TX('<button class="plain" data-m="quit">不存檔，回首頁</button>');
