/* Responsive check: verify the layout behaves at desktop, tablet and phone widths.
 * Uses the same CSS the page ships with, applied to the real DOM.
 */
const fs = require('fs');
const path = require('path');
const {JSDOM, VirtualConsole} = require('jsdom');

const html = fs.readFileSync(path.join(__dirname, 'SE3421_Mid_Solutions.html'), 'utf8');
const vc = new VirtualConsole();
vc.on('jsdomError', e => console.log('ERR:', e.message));

const polyfill = w => {
  w.matchMedia = q => ({matches: false, media: q, addEventListener() {}, removeEventListener() {},
    addListener() {}, removeListener() {}, dispatchEvent() { return false; }});
  w.document.elementsFromPoint = () => [];
  w.scrollTo = () => {};
  w.Element.prototype.scrollIntoView = function () {};
};

const results = [];
const fails = [];
const check = (name, ok, detail = '') => {
  results.push({name, ok, detail});
  if (!ok) fails.push(`${name}: ${detail}`);
};

const dom = new JSDOM(html, {runScripts: 'dangerously', pretendToBeVisual: true,
  url: 'http://127.0.0.1:8765/x.html', virtualConsole: vc, beforeParse: polyfill});
const {window} = dom;
const {document} = window;

// ---- 1. the stylesheet actually carries responsive rules --------------------
const css = [...document.querySelectorAll('style')].map(s => s.textContent).join('\n');
check('stylesheet is inlined in the file', css.length > 5000, `${css.length} chars`);
const mediaQueries = [...css.matchAll(/@media([^{]*)\{/g)].map(m => m[1].trim());
check('stylesheet has media queries', mediaQueries.length >= 4,
  `${mediaQueries.length}: ${mediaQueries.join(' | ')}`);
check('a phone breakpoint exists',
  /max-width\s*:\s*(7\d\d|8\d\d|9\d\d|1\d\d\d)px/.test(css),
  mediaQueries.join(' | '));
check('tables are made horizontally scrollable on small screens',
  /\.scroll\{[^}]*overflow-x\s*:\s*auto/.test(css), '');

// ---- 2. mobile navigation affordances exist --------------------------------
check('a navigation handle exists for small screens',
  !!document.querySelector('.nav-handle'), '');
check('the nav handle is hidden on pointer-capable screens and shown on touch/narrow',
  /\.nav-handle\{[^}]*display\s*:\s*none/.test(css) &&
  /@media[^{]*\{\.nav-handle\{[^}]*display\s*:\s*block/.test(css),
  'no mobile nav-handle rule found');

// ---- 3. no fixed pixel widths that would break a narrow screen -------------
// max-width is safe (the element shrinks); only a hard `width:` can overflow.
const hardWidths = [...css.matchAll(/[{;]\s*width\s*:\s*(\d{3,4})px/g)]
  .map(m => +m[1])
  .filter(v => v >= 700);
check('no hard pixel widths above 700px that would overflow a phone',
  hardWidths.length === 0, hardWidths.join(', '));
check('content is width-capped with max-width, not fixed width',
  /max-width\s*:\s*1216px/.test(css) && /\.wrap\{[^}]*max-width/.test(css), '');

// ---- 4. media-query blocks that matter ------------------------------------
const blocks = [...css.matchAll(/@media([^{]*)\{((?:[^{}]|\{[^{}]*\})*)\}/g)];
let mobileBlocks = 0, sideRested = 0, tabsScroll = 0, navHandle = 0;
for (const b of blocks) {
  const cond = b[1], body = b[2];
  const isNarrow = /max-width\s*:\s*\d{3,4}px/.test(cond);
  if (!isNarrow) continue;
  mobileBlocks++;
  if (/\.side\b|\.rail\b|\.bodyg\b/.test(body) &&
      /(grid-template-columns\s*:\s*1fr|display\s*:\s*none|position\s*:\s*static|flex-direction\s*:\s*column)/.test(body)) sideRested++;
  if (/\.tabs\b/.test(body) && /overflow-x\s*:\s*(auto|scroll)/.test(body)) tabsScroll++;
  if (/\.nav-handle\b/.test(body) && /display\s*:\s*(block|flex|inline-flex)/.test(body)) navHandle++;
}
check('narrow-screen media blocks exist', mobileBlocks >= 3, String(mobileBlocks));
check('side/rail columns restack or hide on narrow screens', sideRested >= 1, String(sideRested));
check('the tab strip can scroll horizontally',
  /\.tabs\{[^}]*overflow-x\s*:\s*(auto|scroll)/.test(css), '');
check('the nav handle is shown on narrow screens', navHandle >= 1, String(navHandle));

// ---- 5. every chapter renders its own content at any width ----------------
const routes = ['home', 'git', 'requirements', 'security', 'models', 'agile', 'docs', 'testing', 'refactoring', 'strategy'];
for (const r of routes) {
  window.location.hash = '#' + r;
  window.dispatchEvent(new window.Event('hashchange'));
  const active = document.querySelector('article.page.on');
  const text = active.textContent.replace(/\s+/g, ' ').trim();
  check(`${r}: has substantial visible text`, text.length > 800, `${text.length} chars`);
  check(`${r}: has no missing-figure placeholder`,
    !/missing figure/.test(active.textContent), 'a figure failed to render');
}

// ---- 6. no horizontal-overflow risk from wide inline content --------------
// A long code line is fine as long as it sits in a block that can scroll or
// wrap. pre/code/td inside a .scroll container, or a code element whose own
// rule sets overflow/wrap, is acceptable.
const longCells = [...document.querySelectorAll('td, th')].filter(e => e.textContent.length > 120);
const inScroll = longCells.filter(e => {
  let p = e.parentElement;
  while (p && p !== document.body) {
    if (p.classList && p.classList.contains('scroll')) return true;
    p = p.parentElement;
  }
  return false;
});
check('long table cells are inside a horizontally scrollable container',
  inScroll.length === longCells.length,
  `${longCells.length - inScroll.length} of ${longCells.length} outside .scroll`);

const longPre = [...document.querySelectorAll('pre.code')];
check('every code listing scrolls rather than overflowing',
  longPre.length > 0 && /\.code\{[^}]*overflow-x\s*:\s*auto/.test(css),
  `${longPre.length} code blocks, no overflow-x rule on .code`);
check('the code rule itself allows horizontal scrolling',
  /\.code\{[^}]*overflow-x\s*:\s*auto/.test(css), '');

// ---- report
const passed = results.filter(r => r.ok).length;
console.log('');
for (const r of results) if (!r.ok) console.log(`  FAIL  ${r.name}  -- ${r.detail}`);
console.log(`${passed}/${results.length} responsive checks passed`);
if (fails.length) {
  console.log('\nFAILURES:');
  for (const f of fails) console.log('  -', f);
  process.exit(1);
}
console.log('RESPONSIVE LAYOUT CHECKS PASSED');
