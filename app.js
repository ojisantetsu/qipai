/* 首頁和頁面切換 */
(() => {
  const home = document.getElementById('home'), rooms = { chess: ChessGame, xiangqi: XiangqiGame, gongzhu: GongzhuGame }, table = document.getElementById('table');
  const card = (n, s, r) => `<span class="card${r ? ' r' : ''}">${n}<i>${s}</i></span>`;
  const rest = [
    ['撿紅點', card('A', '♥', 1) + card('9', '♦', 1)],
    ['橋牌', card('A', '♠') + card('K', '♥', 1) + card('Q', '♣')],
    ['麻將', '<span class="mj">中</span>'],
    ['圍棋', '<span class="gob"><i style="left:54px;top:54px"></i><i class="w" style="left:26px;top:54px"></i><i style="left:54px;top:82px"></i><i class="w" style="left:82px;top:26px"></i></span>']
  ];
  const big = (id, obj, name, sub) => `<button class="game main" data-go="${id}"><span class="obj">${obj}</span><span><b>${name}</b><small>${sub}</small><span class="go">${rooms[id].saved() ? id === 'gongzhu' ? '繼續上一場' : '繼續上一盤' : id === 'gongzhu' ? '開始打牌' : '開始下棋'}</span></span></button>`;
  function draw() {
    table.innerHTML = big('chess', PIECE_ART(2, 'classic') + PIECE_ART(10, 'wizard'), '西洋棋和巫師棋', '同一盤棋，幾何棋子和繪本娃娃隨時切換') +
      big('xiangqi', XiangqiGame.art(1) + XiangqiGame.art(9), '大盤象棋', '木頭動物上場，快被吃掉時會露出嚇到的表情') +
      big('gongzhu', GongzhuGame.home(), '拱豬', '躲豬搶羊，吃齊紅心就豬羊變色') +
      rest.map(([n, o]) => `<div class="game wait"><span class="obj">${o}</span><b>${n}</b><small>還在做</small></div>`).join('');
    table.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => { location.hash = b.dataset.go; }; });
  }
  function route() {
    const id = location.hash.slice(1), on = Object.hasOwn(rooms, id); home.hidden = on; scrollTo(0, 0);
    for (const k in rooms) { document.getElementById(k).hidden = k !== id; if (k !== id) rooms[k].close(); }
    if (on) rooms[id].open(document.getElementById(id)); else draw();
  }
  addEventListener('hashchange', route); route();
})();
