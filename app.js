/* 首頁和頁面切換 */
(() => {
  const home = document.getElementById('home'), chess = document.getElementById('chess'), table = document.getElementById('table');
  const card = (n, s, r) => `<span class="card${r ? ' r' : ''}">${n}<i>${s}</i></span>`;
  const rest = [
    ['大盤象棋', '<span class="disc">帥</span>'],
    ['拱豬', card('Q', '♠') + card('J', '♦', 1)],
    ['撿紅點', card('A', '♥', 1) + card('9', '♦', 1)],
    ['橋牌', card('A', '♠') + card('K', '♥', 1) + card('Q', '♣')],
    ['麻將', '<span class="mj">中</span>'],
    ['圍棋', '<span class="gob"><i style="left:54px;top:54px"></i><i class="w" style="left:26px;top:54px"></i><i style="left:54px;top:82px"></i><i class="w" style="left:82px;top:26px"></i></span>']
  ];
  function draw() {
    const on = ChessGame.saved();
    table.innerHTML = `<button class="game main" id="goChess"><span class="obj">${PIECE_ART(2, 'classic')}${PIECE_ART(10, 'wizard')}</span><span><b>西洋棋和巫師棋</b><small>同一盤棋，一般棋子和石像棋子隨時切換</small><span class="go">${on ? '繼續上一盤' : '開始下棋'}</span></span></button>` +
      rest.map(([n, o]) => `<div class="game wait"><span class="obj">${o}</span><b>${n}</b><small>還在做</small></div>`).join('');
    document.getElementById('goChess').onclick = () => { location.hash = 'chess'; };
  }
  function route() {
    const c = location.hash === '#chess'; home.hidden = c; chess.hidden = !c; scrollTo(0, 0);
    if (c) ChessGame.open(chess); else { ChessGame.close(); draw(); }
  }
  addEventListener('hashchange', route); route();
})();
