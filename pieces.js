/* 棋子圖案，全部是自己畫的。一般棋子和巫師棋（石像）各一套。 */
const PIECE_ART = (() => {
  const foot = '<path d="M24 91h52v-7q0-6-6-7H30q-6 1-6 7z"/>';
  const classic = {
    1: foot + '<path d="M43 54c0 10-9 15-11 23h36c-2-8-11-13-11-23z"/><path d="M37 47h26l-4 7H41z"/><circle cx="50" cy="34" r="13.5"/>',
    4: foot + '<path d="M36 41h28l4 36H32z"/><path d="M28 18h11v7h6v-7h10v7h6v-7h11v17l-7 7H35l-7-7z"/>',
    3: foot + '<path d="M43 57c0 9-8 12-10 20h34c-2-8-10-11-10-20z"/><path d="M50 17C35 28 33 41 41 51h18c8-10 6-23-9-34z"/><path d="M37 51h26l-4 6H41z"/><circle cx="50" cy="13" r="5"/><path class="ln" d="M52 27l6 10"/>',
    5: foot + '<path d="M40 60c1 8-6 11-8 17h36c-2-6-9-9-8-17z"/><path d="M24 25l10 29h32l10-29-15 17-2-23-9 21-9-21-2 23z"/><path d="M35 54h30l-4 6H39z"/><circle cx="24" cy="23" r="4.5"/><circle cx="41" cy="16" r="4.5"/><circle cx="59" cy="16" r="4.5"/><circle cx="76" cy="23" r="4.5"/>',
    6: foot + '<path d="M40 61c1 7-6 10-8 16h36c-2-6-9-9-8-16z"/><path d="M50 29c-18-5-28 8-19 20l5 6h28l5-6c9-12-1-25-19-20z"/><path d="M35 55h30l-4 6H39z"/><path d="M46 6h8v6h7v7h-7v9h-8v-9h-7v-7h7z"/>',
    2: foot + '<path d="M33 77c0-15 13-20 14-31-6 4-12 8-18 10-6 1-9-4-6-10l14-18c1-6 3-10 6-14l6 8c18 2 26 22 22 55z"/><path class="ln" d="M57 29c9 11 10 27 6 41"/><circle class="dot" cx="42" cy="33" r="2.8"/>'
  };
  const plinth = '<path d="M19 92h62v-8l-5-5H24l-5 5z"/>';
  const wizard = {
    1: plinth + '<path d="M32 79l4-32h28l4 32z"/><path d="M35 47v-9a15 17 0 0 1 30 0v9z"/><path class="ln" d="M50 21v10M36 64h28"/><path d="M73 18l5 9-3 4v48h-4V31l-3-4z"/><circle cx="37" cy="62" r="13"/><circle class="ln" cx="37" cy="62" r="5"/><path class="eye" d="M40 37h8v4h-8zM53 37h8v4h-8z"/>',
    4: plinth + '<path d="M24 79V36l6-4V19h10v8h20v-8h10v13l6 4v43H62V66H38v13z"/><path class="ln" d="M30 52h14l4-5M70 58H58M24 64h8M64 45h12"/><path class="eye" d="M34 36h10l-2 6h-6zM56 36h10l-2 6h-6z"/>',
    3: plinth + '<path d="M50 10C33 21 31 38 34 47l-9 32h50l-9-32c3-9 1-26-16-37z"/><path class="cave" d="M50 23c-8 5-10 13-8 21 4 5 12 5 16 0 2-8 0-16-8-21z"/><path class="ln" d="M41 54l-5 25M59 54l5 25M50 52v27"/><path d="M77 25h4v54h-4z"/><circle class="eye" cx="79" cy="20" r="6"/><circle class="eye" cx="46.500" cy="37" r="2"/><circle class="eye" cx="53.500" cy="37" r="2"/>',
    5: plinth + '<path d="M50 43c-13 0-14 8-11 15L23 79h54L61 58c3-7 2-15-11-15z"/><path d="M39 28h22v9a11 11 0 0 1-22 0z"/><path d="M37 28L29 7l13 10 8-14 8 14L71 7l-8 21z"/><path class="ln" d="M50 58v21M42 61L34 79M58 61l8 18"/><path class="eye" d="M42 33l6 2-1 3-5-2zM58 33l-6 2 1 3 5-2z"/><circle class="eye" cx="50" cy="52" r="3"/>',
    6: plinth + '<path d="M27 79l5-32h36l5 32z"/><path d="M36 25h28v16L50 57 36 41z"/><path d="M33 25V8l9 7 8-10 8 10 9-7v17z"/><path class="ln" d="M42 44l3 7M58 44l-3 7"/><path d="M47 60h6v15l-3 4-3-4zM40 57h20v4H40z"/><path class="eye" d="M40 31h7v4h-7zM53 31h7v4h-7z"/>',
    2: plinth + '<path d="M31 79c0-15 15-22 16-33-6 5-13 9-20 10-6 0-8-5-5-10l15-19c1-5 3-9 6-13l6 8c20 2 28 24 23 57z"/><path d="M50 21C58 8 73 10 82 22c-8-2-11 1-11 6 8 3 11 11 9 20-5-8-10-9-14-7-2-9-8-16-16-20z"/><path class="ln" d="M47 46c6-1 12 2 15 8M44 60l19 4M36 70l28 4"/><path class="eye" d="M37 32l10-3-3 7z"/>'
  };
  return (p, skin) => `<svg viewBox="0 0 100 100" class="art ${skin} ${p & 8 ? 'b' : 'w'}" aria-hidden="true"><g${skin === 'wizard' ? ` fill="url(#st${p & 8 ? 'B' : 'W'})"` : ''}>${(skin === 'wizard' ? wizard : classic)[p & 7]}</g></svg>`;
})();
