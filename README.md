# 起手有回

想一想，再出手；走錯了，再想一次。和家人一起學下棋、打牌。

單機的棋牌遊戲網站，每款遊戲都有指導模式和正常模式。純網頁，不用安裝或編譯。

## 進度

- [x] 西洋棋（水彩繪本棋子）
- [x] 大盤象棋（木頭動物棋子）
- [x] 拱豬（像素塔羅牌面，含豬羊變色，亮牌為選項）
- [x] 撿紅點（二人、三人、四人）
- [x] 橋牌（迷你橋牌、校園橋牌、正式叫牌）
- [x] 十三支（附機率小教室）
- [x] 麻將（台北台、南部台、台東台，開局時選）
- [x] 圍棋（9 路、13 路，附入門課；19 路可雙人）

## 台東台

| 牌型 | 大字 | 萬筒索 |
|---|---|---|
| 刻子 | 1 | 0 |
| 明槓 | 2 | 1 |
| 暗槓 | 3 | 2 |

花牌每張 1 台。莊家、自摸、連莊拉莊和其他牌型都不算台。

## 檔案

- `index.html`、`app.js`、`style.css`：首頁和樣式
- `chess-core.js`：西洋棋規則和電腦對手
- `chess.js`：棋盤畫面、指導模式、動畫
- `xiangqi-core.js`、`xiangqi.js`、`xiangqi.webp`：象棋的規則與電腦對手、畫面、棋子圖（原創）
- `gongzhu-core.js`、`gongzhu.js`、`gongzhu.png`、`paper.png`：拱豬的規則與電腦對手、牌桌、角色圖（原創）、牌面紙紋
- `hongdian-core.js`、`hongdian.js`、`hongdian.png`：撿紅點的規則與電腦對手、牌桌、角色圖（原創）
- `bridge-core.js`、`bridge-bid.js`、`bridge-school.js`、`bridge.js`：橋牌的規則與電腦、正式叫牌、校園橋牌叫牌、牌桌
- `shisan-core.js`、`shisan.js`：十三支的牌型、比牌、電腦排牌、牌桌和機率小教室
- `i18n.js`、`i18n/en.js`、`i18n/ja.js`：中文、英文、日文切換。程式裡的中文寫成 TX`…`，其他語言查字典（預設英文）
- `music.js`、`music/`：背景音樂（每個遊戲一首，前段播一次、循環段無縫接續，AAC 格式）
- `sky-faces.js`：撲克牌遊戲共用的「天空小夥伴」角色、表情和白天／夜空背景
- `mahjong-core.js`、`mahjong.js`：麻將的規則、算台與電腦、牌面與牌桌
- `go-core.js`、`go.js`、`go-lessons.js`、`go-*.webp`：圍棋的規則與電腦、畫面、入門課、圖
- `pieces.js`、`chess.webp`、`chess-board.webp`、`chess-sky.webp`：西洋棋的棋子、棋盤和背景（原創水彩）

- `title.woff2`：標題字體 Kaisei Decol，缺的字用 Noto Serif TC 補（都是 SIL Open Font License 1.1），只收錄用到的字

## 放上 GitHub Pages

Settings → Pages → Branch 選 `main`、資料夾選 `/ (root)` → Save。
