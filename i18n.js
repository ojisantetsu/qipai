/* 語言切換：正體中文（原文）、English、日本語。
   程式裡含中文的字串都寫成 TX`...` 或 TX('...')；中文模式原樣顯示，其他語言從 i18n/en.js、i18n/ja.js 查翻譯。
   ${...} 的位置在字典裡寫成 {0}、{1}，翻譯時可以調換順序。切換語言會重新載入頁面，進度都在存檔裡。 */
const LANGS = [['zh', '中文'], ['en', 'English'], ['ja', '日本語']];
const LANG = (() => { let l = null; try { l = localStorage.getItem('qipai-lang'); } catch { } if (!l) l = 'en'; /* 第一次打開預設英文，選過的語言會記住 */ return LANGS.some(x => x[0] === l) ? l : 'en'; })();
const I18N = { lang: LANG, dict: {} };
function TX(s, ...v) {
  let key; if (Array.isArray(s) && s.raw) { key = s[0]; for (let i = 1; i < s.length; i++) key += '{' + (i - 1) + '}' + s[i]; } else key = String(s);
  const d = LANG === 'zh' ? undefined : I18N.dict[key];
  let out = d === undefined ? key : d;
  if (v.length) out = out.replace(/\{(\d+)\}/g, (m, i) => i < v.length ? String(v[i]) : m);
  return out;
}
I18N.setLang = l => { try { localStorage.setItem('qipai-lang', l); } catch { } location.reload(); };
// 給 Web Worker 用：把 T 和字典一起帶進去
I18N.prelude = () => `const LANG=${JSON.stringify(LANG)};const I18N={dict:${JSON.stringify(I18N.dict)}};${TX.toString()};`;
I18N.menu = () => `<fieldset><legend>${TX('語言')}</legend><div class="opts">${LANGS.map(([v, n]) => `<label><input type="radio" name="lang" value="${v}" ${LANG === v ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></fieldset>`;
I18N.change = e => { if (e.target.name !== 'lang') return false; I18N.setLang(e.target.value); return true; };
document.documentElement.lang = LANG === 'zh' ? 'zh-Hant-TW' : LANG;
if (LANG !== 'zh') document.write(`<script src="i18n/${LANG}.js"><\/script>`);
