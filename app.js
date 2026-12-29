/* 首頁和頁面切換 */
(() => {
  const home = document.getElementById('home'), rooms = { chess: ChessGame, xiangqi: XiangqiGame, gongzhu: GongzhuGame, hongdian: HongdianGame, bridge: BridgeGame, mahjong: MahjongGame, go: GoGame, shisan: ShisanGame }, table = document.getElementById('table');
  const cards = ['gongzhu', 'hongdian', 'bridge', 'mahjong', 'shisan'];
  const CATS = [['board', TX('棋盤'), ['chess', 'xiangqi', 'go']], ['card', TX('撲克牌'), ['gongzhu', 'hongdian', 'bridge', 'shisan']], ['mj', TX('麻將'), ['mahjong']]];
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, set = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
  let cat = get('qipai-cat') || (CATS.find(c => c[2].includes(get('qipai-last'))) || CATS[0])[0]; let fresh = false;
  function big(id, obj, name, sub) { // 有存檔時多一顆「重新開局」
    const on = rooms[id].saved(), c = cards.includes(id);
    return `<div class="game main"><button class="tap" data-go="${id}" tabindex="-1" aria-hidden="true"><span class="obj">${obj}</span></button><div><b>${name}</b><small>${sub}</small><div class="gos"><button class="go" data-go="${id}">${on ? c ? TX('繼續上一場') : TX('繼續上一盤') : c ? TX('開始打牌') : TX('開始下棋')}</button>${on ? TX`<button class="go alt" data-go="${id}" data-new="1">重新開局</button>` : ''}</div></div></div>`;
  }
  const ITEM = {
    chess: () => big('chess', PIECE_ART(6) + PIECE_ART(13), TX('西洋棋'), TX('穿布偶裝的小孩，晨光和夜雨對上了')),
    xiangqi: () => big('xiangqi', XiangqiGame.art(1) + XiangqiGame.art(9), TX('大盤象棋'), TX('木頭動物上場，快被吃掉時會露出嚇到的表情')),
    go: () => big('go', GoGame.home(), TX('圍棋'), TX('從 9 路開始，附十二題入門課')),
    gongzhu: () => big('gongzhu', GongzhuGame.home(), TX('拱豬'), TX('躲豬搶羊，吃齊紅心就豬羊變色')),
    hongdian: () => big('hongdian', HongdianGame.home(), TX('撿紅點'), TX('湊成 10 就能吃牌，二到四人都能玩')),
    bridge: () => big('bridge', BridgeGame.home(), TX('橋牌'), TX('迷你橋牌、校園橋牌、正式叫牌都能選')),
    shisan: () => big('shisan', ShisanGame.home(), TX('十三支'), TX('排出前墩、中墩、後墩，附機率小教室')),
    mahjong: () => big('mahjong', MahjongGame.home(), TX('麻將'), TX('台北台、南部台、台東台，開局時選'))
  };
  function draw() {
    let bar = document.querySelector('.cats'); if (!bar) { bar = document.createElement('nav'); bar.className = 'cats'; bar.setAttribute('aria-label', TX('遊戲分類')); table.before(bar); }
    bar.innerHTML = CATS.map(([k, n, L]) => `<button data-cat="${k}" aria-pressed="${k === cat}">${n}<small>${L.length}</small></button>`).join('');
    bar.querySelectorAll('[data-cat]').forEach(b => { b.onclick = () => { cat = b.dataset.cat; set('qipai-cat', cat); draw(); }; });
    table.innerHTML = CATS.find(c => c[0] === cat)[2].map(id => ITEM[id]()).join('');
    table.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => { fresh = !!b.dataset.new; location.hash = b.dataset.go; }; });
  }
  function route() {
    const id = location.hash.slice(1), on = Object.hasOwn(rooms, id); home.hidden = on; scrollTo(0, 0);
    for (const k in rooms) { document.getElementById(k).hidden = k !== id; if (k !== id) rooms[k].close(); }
    BGM.play(on ? id : 'home');
    if (on) { set('qipai-last', id); const c = CATS.find(x => x[2].includes(id)); if (c) { cat = c[0]; set('qipai-cat', cat); } rooms[id].open(document.getElementById(id)); if (fresh && rooms[id].saved()) rooms[id].again(); } else draw(); fresh = false;
  }
  // 首頁標題和語言按鈕
  document.querySelector('.title .sub').textContent = TX('想一想，再出手；走錯了，再想一次。'); document.querySelector('.title .sub2').textContent = TX('和家人一起學下棋、打牌'); table.setAttribute('aria-label', TX('遊戲'));
  const lg = document.querySelector('.lng'); lg.innerHTML = LANGS.map(([v, n]) => `<button data-lang="${v}" aria-pressed="${v === LANG}">${n}</button>`).join(''); lg.onclick = e => { const b = e.target.closest('[data-lang]'); if (b && b.dataset.lang !== LANG) I18N.setLang(b.dataset.lang); };
  addEventListener('hashchange', route); route();
})();
