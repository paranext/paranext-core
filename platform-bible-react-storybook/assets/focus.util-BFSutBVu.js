import{i as d}from"./use-dismiss-on-window-blur.hook-BSfhihfv.js";const n=`
  a[href],
  area[href],
  input:not([disabled]),
  select:not([disabled]),
  textarea:not([disabled]),
  button:not([disabled]),
  iframe,
  object,
  embed,
  [contenteditable],
  tr:not([disabled])
`;function c(t){return!!(t.offsetWidth||t.offsetHeight||t.getClientRects().length)}function f(t,i){const s=i?`${n}, ${i}`:n;return Array.from(t.querySelectorAll(s)).filter(e=>!e.hasAttribute("disabled")&&!e.getAttribute("aria-hidden")&&c(e))}const l="tw:data-selected:ring-2 tw:data-selected:ring-ring/50 tw:data-selected:ring-inset tw:forced-colors:data-selected:outline-2 tw:forced-colors:data-selected:outline-[color:Highlight] tw:forced-colors:data-selected:-outline-offset-2";let o="keyboard",r=!1;function b(){r||typeof document>"u"||(r=!0,document.addEventListener("pointerdown",t=>{d(t)||(o="pointer")},!0),document.addEventListener("keydown",()=>{o="keyboard"},!0))}function w(){return o}const a="data-quiet-focus";function g(t){t&&(typeof window<"u"&&typeof window.matchMedia=="function"&&window.matchMedia("(forced-colors: active)").matches||(t.setAttribute(a,""),t.style.outline="none"))}function h(t){t&&(t.removeAttribute(a),t.style.removeProperty("outline"))}const y="tw:data-quiet-focus:focus-visible:border-transparent tw:data-quiet-focus:focus-visible:ring-0 tw:data-quiet-focus:focus-visible:outline-none";export{l as L,a as Q,w as a,y as b,f as g,g as h,h as s,b as t};
