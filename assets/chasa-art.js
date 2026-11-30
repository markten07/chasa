/* 돌아오지 못한 차사 — 그림 조각 (사또, 장소 그림, 작은 아이콘).
   사또는 직접 그린 SVG 이다. 그림 파일로 바꾸려면 assets/chasa-config.js 의 CHASA_SATO_PNG 에 경로를 적는다. */
window.ART = (() => {
  const K = '#2a1f18';
  /* 사또: 사모(검은 관모 · 양옆 날개)에 붉은 단령, 가슴에 흉배, 손에 부채. talk=true 면 입을 벌린다 */
  function satoSvg(talk) {
    return `<svg viewBox="0 0 200 236" role="img" aria-label="사또">
<g stroke="${K}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
 <path d="M34 236c0-52 22-84 66-84s66 32 66 84z" fill="#c2412e"/>
 <path d="M34 236c2-30 10-52 24-66l10 66zM166 236c-2-30-10-52-24-66l-10 66z" fill="#a53326"/>
 <path d="M78 156c8 12 36 12 44 0l-6-10H84z" fill="#fffaee"/>
 <rect x="76" y="176" width="48" height="44" rx="5" fill="#2c4a8a"/>
 <path d="M84 206c6-14 12-18 16-18s10 4 16 18M90 190c4-4 16-4 20 0" fill="none" stroke="#e2b23c" stroke-width="4"/>
 <circle cx="100" cy="200" r="5" fill="#fffaee" stroke-width="3"/>
 <path d="M38 222h124" stroke="#1d1611" stroke-width="12"/><rect x="92" y="215" width="16" height="14" rx="3" fill="#e2b23c" stroke-width="3"/>
 <path d="M150 186l34-40 10 8-30 44z" fill="#f5ead2"/><path d="M158 182l28-32M166 188l24-30" stroke-width="2.5"/>
 <circle cx="152" cy="190" r="13" fill="#f3c9a0"/>
 <ellipse cx="22" cy="78" rx="22" ry="11" fill="#1d1611" transform="rotate(-8 22 78)"/><ellipse cx="178" cy="78" rx="22" ry="11" fill="#1d1611" transform="rotate(8 178 78)"/>
 <path d="M48 104c-4-40 14-64 52-64s56 24 52 64c-2 30-22 50-52 50s-50-20-52-50z" fill="#f3c9a0"/>
 <path d="M44 84c0-30 20-48 56-48s56 18 56 48c-18-10-94-10-112 0z" fill="#1d1611"/>
 <path d="M62 44c0-24 14-36 38-36s38 12 38 36z" fill="#1d1611"/>
 <path d="M58 60h84" stroke="#4a3a30" stroke-width="3"/>
</g>
<g fill="${K}">
 <path d="M64 92c8-7 18-7 24-2l-2 6c-6-3-14-3-20 2zM136 92c-8-7-18-7-24-2l2 6c6-3 14-3 20 2z"/>
 <ellipse cx="78" cy="106" rx="6" ry="7.5"/><ellipse cx="122" cy="106" rx="6" ry="7.5"/>
 <circle cx="80" cy="103" r="2" fill="#fff"/><circle cx="124" cy="103" r="2" fill="#fff"/>
</g>
<ellipse cx="64" cy="120" rx="9" ry="5" fill="#eaa48c" opacity=".7"/><ellipse cx="136" cy="120" rx="9" ry="5" fill="#eaa48c" opacity=".7"/>
<g stroke="${K}" stroke-linecap="round" stroke-linejoin="round">
 <path d="M80 124c8 6 14 2 20-2 6 4 12 8 20 2" fill="none" stroke-width="6"/>
 ${talk ? `<ellipse cx="100" cy="134" rx="8" ry="6" fill="#7a2a22" stroke-width="3.5"/>` : `<path d="M92 132c5 4 11 4 16 0" fill="none" stroke-width="4"/>`}
 <path d="M92 142c2 14 6 20 8 20s6-6 8-20c-5 3-11 3-16 0z" fill="${K}" stroke-width="3"/>
</g></svg>`;
  }
  let png = null;      // host-sato.png 가 있으면 그것을 쓴다
  if (window.CHASA_SATO_PNG) { const im = new Image(); im.onload = () => { png = im.src; document.dispatchEvent(new Event('sato-png')); }; im.src = window.CHASA_SATO_PNG; }
  const sato = talk => png ? `<img src="${png}" alt="사또" style="width:100%;display:block">` : satoSvg(talk);

  /* 장소 그림 (78×58) */
  const roof = (c = '#3a3640') => `<path d="M6 26 18 10h42l12 16z" fill="${c}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>`;
  const ICON = {
    yard: `<svg viewBox="0 0 78 58">${roof()}<rect x="16" y="26" width="46" height="24" fill="#c99a62" stroke="${K}" stroke-width="3"/><rect x="33" y="34" width="12" height="16" fill="#6b4428" stroke="${K}" stroke-width="2.5"/><path d="M4 52h70" stroke="${K}" stroke-width="3"/><circle cx="66" cy="16" r="5" fill="#e2b23c" stroke="${K}" stroke-width="2.5"/></svg>`,
    archive: `<svg viewBox="0 0 78 58">${roof('#2f7d6b')}<rect x="14" y="26" width="50" height="24" fill="#e6d3ad" stroke="${K}" stroke-width="3"/><path d="M22 32h14v12H22zM42 32h14v12H42z" fill="#fffaee" stroke="${K}" stroke-width="2.5"/><path d="M25 36h8M25 40h8M45 36h8M45 40h8" stroke="${K}" stroke-width="1.6"/></svg>`,
    tower: `<svg viewBox="0 0 78 58">${roof()}<rect x="14" y="26" width="50" height="16" fill="#96643a" stroke="${K}" stroke-width="3"/><path d="M20 30h9v8h-9zM34.5 30h9v8h-9zM49 30h9v8h-9z" fill="#3a2c24" stroke="${K}" stroke-width="2"/><path d="M20 42v12M39 42v12M58 42v12" stroke="#68442a" stroke-width="5"/><path d="M2 54 14 42" stroke="${K}" stroke-width="3"/></svg>`,
    ferry: `<svg viewBox="0 0 78 58"><path d="M2 40c8-5 12 5 20 0s12 5 20 0 12 5 20 0 10 3 14 0v16H2z" fill="#4f8fb8" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M14 34h46l-8 12H22z" fill="#96643a" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M38 34V8" stroke="${K}" stroke-width="3"/><path d="M40 10l18 16H40z" fill="#fffaee" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
    shrine: `<svg viewBox="0 0 78 58">${roof('#8f2a20')}<rect x="16" y="26" width="46" height="24" fill="#d9b98a" stroke="${K}" stroke-width="3"/><circle cx="39" cy="38" r="8" fill="#e2b23c" stroke="${K}" stroke-width="2.5"/><path d="M34 46h10" stroke="${K}" stroke-width="3"/><path d="M39 2v8" stroke="${K}" stroke-width="3"/></svg>`,
    stable: `<svg viewBox="0 0 78 58"><path d="M6 24 39 8l33 16z" fill="#c9a04e" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M12 24v28M66 24v28M12 38h54" stroke="${K}" stroke-width="3"/><path d="M28 50c0-12 4-18 12-18 4-6 10-6 12-2l-4 4c2 4 2 10 0 16z" fill="#8a5c36" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
    kitchen: `<svg viewBox="0 0 78 58">${roof('#6b4428')}<rect x="14" y="26" width="50" height="24" fill="#e6d3ad" stroke="${K}" stroke-width="3"/><path d="M26 44c0-8 26-8 26 0z" fill="#3a3640" stroke="${K}" stroke-width="2.5"/><path d="M34 30c-3-4 3-6 0-10M44 30c-3-4 3-6 0-10" fill="none" stroke="${K}" stroke-width="2" stroke-linecap="round"/></svg>`,
  };
  /* 아래 탭 아이콘 */
  const TAB = {
    now: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V9l8-6 8 6v11z"/><path d="M10 20v-6h4v6"/></svg>`,
    sheet: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18H6z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>`,
    kit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h18v11H3z"/><path d="M3 9l3-5h12l3 5M10 13h4"/></svg>`,
    rules: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4c4-2 10 2 14 0v15c-4 2-10-2-14 0z"/><path d="M9 9h6M9 13h6"/></svg>`,
  };
  const face = k => `assets/faces/${k}.jpg`;
  /* 받침에 맞춰 조사를 붙인다: josa('막동','이','가') → 막동이, josa('봉이','을','를') → 봉이를 */
  const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c <= 11171 && c % 28 ? a : b); };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return { sato, satoSvg, ICON, TAB, face, esc, josa };
})();
