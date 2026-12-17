/* 首頁和頁面切換 */
(() => {
  const home = document.getElementById('home'), rooms = { chess: ChessGame, xiangqi: XiangqiGame, gongzhu: GongzhuGame, hongdian: HongdianGame, bridge: BridgeGame, mahjong: MahjongGame }, table = document.getElementById('table');
  const card = (n, s, r) => `<span class="card${r ? ' r' : ''}">${n}<i>${s}</i></span>`;
  const rest = [
    ['圍棋', '<span class="gob"><i style="left:54px;top:54px"></i><i class="w" style="left:26px;top:54px"></i><i style="left:54px;top:82px"></i><i class="w" style="left:82px;top:26px"></i></span>']
  ];
  const cards = ['gongzhu', 'hongdian', 'bridge', 'mahjong']; let fresh = false;
  function big(id, obj, name, sub) { // 有存檔時多一顆「重新開局」
    const on = rooms[id].saved(), c = cards.includes(id);
    return `<div class="game main"><button class="tap" data-go="${id}" tabindex="-1" aria-hidden="true"><span class="obj">${obj}</span></button><div><b>${name}</b><small>${sub}</small><div class="gos"><button class="go" data-go="${id}">${on ? c ? '繼續上一場' : '繼續上一盤' : c ? '開始打牌' : '開始下棋'}</button>${on ? `<button class="go alt" data-go="${id}" data-new="1">重新開局</button>` : ''}</div></div></div>`;
  }
  function draw() {
    table.innerHTML = big('chess', PIECE_ART(2, 'classic') + PIECE_ART(10, 'wizard'), '西洋棋和巫師棋', '同一盤棋，幾何棋子和繪本娃娃隨時切換') +
      big('xiangqi', XiangqiGame.art(1) + XiangqiGame.art(9), '大盤象棋', '木頭動物上場，快被吃掉時會露出嚇到的表情') +
      big('gongzhu', GongzhuGame.home(), '拱豬', '躲豬搶羊，吃齊紅心就豬羊變色') +
      big('hongdian', HongdianGame.home(), '撿紅點', '湊成 10 就能吃牌，二到四人都能玩') +
      big('bridge', BridgeGame.home(), '橋牌', '和夥伴一隊，不用叫牌，專心練打牌') +
      big('mahjong', MahjongGame.home(), '麻將', '台北台、南部台、台東台，開局時選') +
      rest.map(([n, o]) => `<div class="game wait"><span class="obj">${o}</span><b>${n}</b><small>還在做</small></div>`).join('');
    table.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => { fresh = !!b.dataset.new; location.hash = b.dataset.go; }; });
  }
  function route() {
    const id = location.hash.slice(1), on = Object.hasOwn(rooms, id); home.hidden = on; scrollTo(0, 0);
    for (const k in rooms) { document.getElementById(k).hidden = k !== id; if (k !== id) rooms[k].close(); }
    if (on) { rooms[id].open(document.getElementById(id)); if (fresh && rooms[id].saved()) rooms[id].again(); } else draw(); fresh = false;
  }
  addEventListener('hashchange', route); route();
})();
