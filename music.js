/* 背景音樂：每個遊戲一首。前段只在進來時播一次，之後在循環段裡一直接下去（接點已經做好淡入淡出）。
   用 Web Audio 播放才不會在循環接點出現空隙；手機要先點一下畫面才能出聲。 */
const BGM = (() => {
  'use strict';
  const LOOP = {"home": {"start": 27.03, "end": 83.2163}, "chess": {"start": 27.31, "end": 84.9441}, "xiangqi": {"start": 32.72, "end": 89.4413}, "go": {"start": 24.15, "end": 100.4818}, "gongzhu": {"start": 32.32, "end": 104.5356}, "hongdian": {"start": 24.66, "end": 95.1471}, "bridge": {"start": 21.97, "end": 112.8825}, "shisan": {"start": 22.73, "end": 85.0596}, "mahjong": {"start": 11.05, "end": 95.3666}}, KEY = 'qipai-bgm';
  let P = { on: false, vol: 0.6 }; try { Object.assign(P, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { }
  let ctx = null, master = null, want = null, cur = null, src = null, g = null, buf = {}, token = 0, unlocked = false;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch { } };
  const level = () => P.vol * P.vol; // 音量滑桿用平方，聽起來比較平均
  function ensure() { if (ctx) return true; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false; ctx = new AC(); master = ctx.createGain(); master.gain.value = level(); master.connect(ctx.destination); return true; }
  async function load(id) { if (buf[id]) return buf[id]; let r = await fetch('music/' + id + '.m4a'); if (!r.ok) r = await fetch('music/' + id + '.mp3'); if (!r.ok) throw new Error('no music'); const a = await r.arrayBuffer(); const b = await new Promise((ok, no) => { const p = ctx.decodeAudioData(a, ok, no); if (p && p.catch) p.catch(no); }); for (const k in buf) if (k !== id) delete buf[k]; buf[id] = b; return b; }
  function fadeOut() { if (!src) return; const s = src, gg = g, t = ctx.currentTime; gg.gain.cancelScheduledValues(t); gg.gain.setValueAtTime(gg.gain.value, t); gg.gain.linearRampToValueAtTime(0, t + 0.8); setTimeout(() => { try { s.stop(); } catch { } s.disconnect(); gg.disconnect(); }, 900); src = g = null; cur = null; }
  async function start() {
    const id = want; if (!P.on || !id || !LOOP[id] || !unlocked || !ensure()) return; if (cur === id && src) return;
    const my = ++token; fadeOut(); let b; try { b = await load(id); } catch { return; } if (my !== token || want !== id || !P.on) return;
    const s = ctx.createBufferSource(), gg = ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = LOOP[id].start; s.loopEnd = Math.min(LOOP[id].end, b.duration);
    gg.gain.setValueAtTime(0, ctx.currentTime); gg.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.2); s.connect(gg); gg.connect(master); s.start(); src = s; g = gg; cur = id;
  }
  function play(id) { want = id; start(); }
  let fresh = false; // 第一次點擊只用來解鎖聲音，不算按了音樂開關
  function unlock() { if (unlocked) return; if (!ensure()) return; unlocked = true; fresh = true; setTimeout(() => { fresh = false; }, 400); if (ctx.state === 'suspended') ctx.resume(); start(); }
  ['pointerdown', 'keydown', 'touchend'].forEach(e => addEventListener(e, unlock, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (P.on) ctx.resume(); });
  function set(on) { P.on = on; save(); if (on) { unlock(); start(); } else { token++; if (ctx) fadeOut(); } sync(); }
  function vol(v) { P.vol = +v; save(); if (master) master.gain.setTargetAtTime(level(), ctx.currentTime, 0.05); }
  function sync() { document.querySelectorAll('[data-bgm-home]').forEach(b => { b.setAttribute('aria-pressed', String(P.on)); b.textContent = P.on ? TX('♪ 音樂 開') : TX('♪ 音樂 關'); }); }
  const menu = () => TX`<fieldset><legend>背景音樂</legend><div class="opts"><label><input type="radio" name="bgm" value="true" ${P.on ? 'checked' : ''}><span>開</span></label><label><input type="radio" name="bgm" value="false" ${P.on ? '' : 'checked'}><span>關</span></label></div><label class="bgv">音量<input type="range" name="bgmvol" min="0" max="1" step="0.05" value="${P.vol}" oninput="BGM.vol(this.value)"></label></fieldset>`;
  function change(e) { const n = e.target.name; if (n === 'bgm') { set(e.target.value === 'true'); return true; } if (n === 'bgmvol') { vol(e.target.value); return true; } return false; }
  setTimeout(sync);
  return { play, set, vol, menu, change, sync, toggle: () => { if (fresh && P.on) { fresh = false; return; } set(!P.on); }, state: () => ({ cur, want, unlocked, ctx: ctx && ctx.state, P }) };
})();
