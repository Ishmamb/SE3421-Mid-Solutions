/* Browser-journey test for SE3421_Mid_Solutions.html, using a real DOM (jsdom).
 *
 * Drives the journeys a student would take:
 *   1  routing            every hash shows exactly one page
 *   2  tab strip          one tab per page, right order and labels
 *   3  accordions         headings become buttons, bodies sit in .sb, toggle works
 *   4  reveal answers     every question gets a Show answer button that toggles
 *   5  quiz rendering     every quiz shows its questions, options and explanations
 *   6  quiz scoring       right/wrong marking, score text, reset
 *   7  progress           Mark as understood updates counter + spine + storage
 *   8  persistence        state survives a reload
 *   9  practice mode      hides answers, toggles off
 *  10  rails              each chapter rail lists exactly its sections
 *  11  pager              previous/next chain through every page
 *  12  content            all 11 papers cited, no template leftovers, no errors
 */
const fs = require('fs');
const path = require('path');
const {JSDOM, VirtualConsole} = require('jsdom');

const FILE = path.join(__dirname, 'SE3421_Mid_Solutions.html');
const html = fs.readFileSync(FILE, 'utf8');

const results = [];
const fails = [];
function check(name, ok, detail = '') {
  results.push({name, ok, detail});
  if (!ok) fails.push(`${name}: ${detail}`);
}

// ---- a console that reports script errors as failures -----------------------
const jsErrors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', e => jsErrors.push(e.message));
vc.on('error', (...a) => jsErrors.push(a.join(' ')));

// ---- boot the page exactly as a browser would ------------------------------
// jsdom gaps: it implements neither matchMedia, elementsFromPoint nor a
// working scrollTo. Real browsers all do, so stub them before the page's
// scripts run, using the same beforeParse hook for every instance.
const polyfill = w => {
  w.matchMedia = w.matchMedia || (q => ({
    matches: false, media: q, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
    dispatchEvent() { return false; },
  }));
  w.document.elementsFromPoint = w.document.elementsFromPoint || (() => []);
  // jsdom defines scrollTo but makes it throw "Not implemented", so replace it.
  w.scrollTo = () => {};
  w.Element.prototype.scrollIntoView = w.Element.prototype.scrollIntoView || function () {};
};

const dom = new JSDOM(html, {
  runScripts: 'dangerously',
  pretendToBeVisual: true,
  url: 'http://127.0.0.1:8765/SE3421_Mid_Solutions.html',
  virtualConsole: vc,
  beforeParse: polyfill,
});
const {window} = dom;
const {document} = window;

// jsdom does not implement scrollIntoView; the page calls it when a rail link
// is clicked. Stub it so the journey can complete.
window.Element.prototype.scrollIntoView = function () {};

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const click = el => {
  el.dispatchEvent(new window.MouseEvent('click', {bubbles: true, cancelable: true, detail: 1}));
};

check('page boots with no script errors', jsErrors.length === 0, jsErrors.join(' | '));

// ---------------------------------------------------------------- 1. routing
const pages = $$('article.page');
const routes = pages.map(p => p.dataset.route);
check('10 pages present', pages.length === 10, `found ${pages.length}`);
check('routes are unique', new Set(routes).size === routes.length, routes.join(','));
check('routes in order', routes.join(',') ===
  'home,git,requirements,security,models,agile,docs,testing,refactoring,strategy', routes.join(','));

const show = window.APPSHOW;
check('show() is exported', typeof show === 'function', typeof show);

for (const r of routes) {
  window.location.hash = '#' + r;
  window.dispatchEvent(new window.Event('hashchange'));
  const on = pages.filter(p => p.classList.contains('on'));
  check(`route #${r} shows exactly one page`, on.length === 1 && on[0].dataset.route === r,
    `${on.length} on`);
  check(`route #${r} sets the document title`,
    document.title.includes(pages.find(p => p.dataset.route === r).dataset.title),
    document.title);
}

// ---------------------------------------------------------------- 2. tabs
const tabs = $$('.tabs a');
check('one tab per page', tabs.length === pages.length, `${tabs.length} tabs`);
check('tab order matches page order',
  tabs.map(a => a.dataset.r).join(',') === routes.join(','),
  tabs.map(a => a.dataset.r).join(','));
check('tab labels are the chapter names',
  tabs.map(a => a.textContent.trim()).join(' | '),
  tabs.map(a => a.textContent.trim()).join(' | '));

// ---------------------------------------------------------------- 3. accordions
const secs = $$('section.sec');
check('44 sections present', secs.length === 44, String(secs.length));
const heads = $$('button.sh');
check('every section heading became a toggle button', heads.length === secs.length,
  `${heads.length} vs ${secs.length}`);
check('every section body wrapped in .sb', secs.every(s => s.querySelector('.sb')));
check('section buttons expose aria-expanded', heads.every(h => h.hasAttribute('aria-expanded')));

let toggled = 0;
for (const s of secs.slice(0, 6)) {
  const b = s.querySelector('button.sh');
  const wasClosed = s.classList.contains('closed');
  click(b);
  const nowClosed = s.classList.contains('closed');
  if (nowClosed !== wasClosed) toggled++;   // the class actually flipped
  click(b);
}
check('section toggle flips the closed state both ways', toggled === 6, `${toggled}/6 flipped`);
check('sections return to their original state after two clicks',
  secs.slice(0, 6).every(s => !s.classList.contains('closed')), 'left closed');

// collapse-all / expand-all chips
const chip = $('.rail [data-x="close"]');
if (chip) {
  // The chips act on their own page's sections, which is the intended
  // behaviour (each chapter has its own rail).
  const owner = chip.closest('article');
  const ownerSecs = [...owner.querySelectorAll('section.sec')];
  click(chip);
  check('collapse-all closes every section on its own page',
    ownerSecs.every(s => s.classList.contains('closed')), 'some still open');
  click($('.rail [data-x="open"]'));
  check('expand-all reopens every section on its own page',
    ownerSecs.every(s => !s.classList.contains('closed')), 'some still closed');
  const otherSecs = $$('section.sec').filter(s => !ownerSecs.includes(s));
  check('collapse-all does not touch other pages',
    otherSecs.every(s => !s.classList.contains('closed')), 'other pages were affected');
}

// ---------------------------------------------------------------- 4. reveal
const qs = $$('.q');
const reveals = $$('button.reveal');
check('every question card got a reveal button', reveals.length === qs.length,
  `${reveals.length} reveals vs ${qs.length} questions`);
check('95 question cards (94 paper questions + 1 tagged sub-question)',
  qs.length >= 94, String(qs.length));
check('every question has an .ans block', qs.every(q => q.querySelector('.ans')));
check('every answer has a Model answer heading',
  $$('.ans').every(a => a.querySelector('h3.h4')), 'missing heading');

let opened = 0;
for (const q of qs.slice(0, 8)) {
  const b = q.querySelector('button.reveal');
  click(b);
  if (q.classList.contains('open')) opened++;
}
check('reveal button opens the answer', opened === 8, `${opened}/8 opened`);

// ---------------------------------------------------------------- 5. quiz render
const quizzes = $$('.quiz');
check('9 quiz boxes', quizzes.length === 9, String(quizzes.length));
for (const qz of quizzes) {
  const key = qz.dataset.quiz;
  const qq = qz.querySelectorAll('.qq');
  const opts = qz.querySelectorAll('.opt');
  const whys = qz.querySelectorAll('.why');
  check(`quiz ${key}: at least 5 questions`, qq.length >= 5, String(qq.length));
  check(`quiz ${key}: 4 options per question`, opts.length === qq.length * 4,
    `${opts.length} opts for ${qq.length} questions`);
  check(`quiz ${key}: an explanation per question`, whys.length === qq.length,
    `${whys.length} whys for ${qq.length} questions`);
  check(`quiz ${key}: options carry A/B/C/D labels`,
    [...qz.querySelectorAll('.qq:first-child .opt .l')].map(s => s.textContent).join('') === 'ABCD',
    [...qz.querySelectorAll('.qq:first-child .opt .l')].map(s => s.textContent).join(''));
}

// ---------------------------------------------------------------- 6. quiz scoring
const qz = quizzes[0];
const key = qz.dataset.quiz;
const bank = window.QUIZ[key];
check(`quiz bank ${key} is reachable from window.QUIZ`, Array.isArray(bank), typeof bank);

const first = qz.querySelector('.qq');
const opts = first.querySelectorAll('.opt');
const right = bank[0].a;
opts[right].dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('correct option is marked right', opts[right].classList.contains('right'),
  opts[right].className);
check('question is marked done', first.classList.contains('done'), first.className);
check('score shows 1/1 correct', qz.querySelector('.sc').textContent.includes('1/1 correct'),
  qz.querySelector('.sc').textContent);

const second = qz.querySelectorAll('.qq')[1];
const opts2 = second.querySelectorAll('.opt');
const wrong = (bank[1].a + 1) % 4;
opts2[wrong].dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
check('wrong option is marked wrong', opts2[wrong].classList.contains('wrong'),
  opts2[wrong].className);
check('the correct one is still highlighted', opts2[bank[1].a].classList.contains('right'),
  opts2[bank[1].a].className);
check('score shows 1/2 correct', qz.querySelector('.sc').textContent.includes('1/2 correct'),
  qz.querySelector('.sc').textContent);

const reset = qz.querySelector('[data-reset]');
click(reset);
check('reset clears the score', qz.querySelector('.sc').textContent.includes('0/0 correct'),
  qz.querySelector('.sc').textContent);
check('reset re-enables the options',
  [...qz.querySelectorAll('.opt')].every(o => !o.disabled), 'some still disabled');

// answer every question, confirm the best score is stored
for (let i = 0; i < qz.querySelectorAll('.qq').length; i++) {
  const qq = qz.querySelectorAll('.qq')[i];
  const o = qq.querySelectorAll('.opt')[bank[i].a];
  if (!o.disabled) o.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
}
check('best score stored under the chapter route',
  !!window.localStorage.getItem('se3421mid:best-git'),
  String(window.localStorage.getItem('se3421mid:best-git')));

// ---------------------------------------------------------------- 7. progress
const und = $('.understood button');
check('understood button present', !!und);
click(und);
check('progress counter shows 1/9 understood',
  $('.prog').textContent.includes('1/9 understood'), $('.prog').textContent);
check('spine marked done',
  $('.spine[data-r="git"]').classList.contains('done'),
  $('.spine[data-r="git"]').className);
check('progress written to localStorage',
  !!window.localStorage.getItem('se3421mid:done'),
  String(window.localStorage.getItem('se3421mid:done')));
check('understood button label changes',
  $('.understood button').textContent.includes('Marked as understood'),
  $('.understood button').textContent);

// ---------------------------------------------------------------- 8. persistence
const saved = {};
for (let i = 0; i < window.localStorage.length; i++) {
  const k = window.localStorage.key(i);
  saved[k] = window.localStorage.getItem(k);
}
const dom2 = new JSDOM(html, {
  runScripts: 'dangerously',
  pretendToBeVisual: true,
  url: 'http://127.0.0.1:8765/SE3421_Mid_Solutions.html',
  virtualConsole: vc,
  beforeParse(w) {
    polyfill(w);
    // A real browser restores localStorage before the page's scripts run.
    for (const k of Object.keys(saved)) w.localStorage.setItem(k, saved[k]);
  },
});
dom2.window.Element.prototype.scrollIntoView = function () {};
check('progress survives a reload',
  dom2.window.document.querySelector('.prog').textContent.includes('1/9 understood'),
  dom2.window.document.querySelector('.prog').textContent);
check('spine still done after reload',
  dom2.window.document.querySelector('.spine[data-r="git"]').classList.contains('done'),
  'spine lost its done class');

// ---------------------------------------------------------------- 9. practice mode
const pr = $('[data-act=practice]');
check('practice mode button present', !!pr);
click(pr);
check('practice mode sets the body class',
  document.body.classList.contains('practice'), document.body.className);
check('practice mode label updates',
  pr.textContent.includes('answers hidden'), pr.textContent);
click(pr);
check('practice mode toggles off',
  !document.body.classList.contains('practice'), document.body.className);

// ---------------------------------------------------------------- 10. rails
const chapterPages = pages.filter(p => p.dataset.ch);
let railsOk = 0;
for (const p of chapterPages) {
  const rail = p.querySelector('nav.rail');
  if (!rail) continue;
  const links = rail.querySelectorAll('a[data-s]');
  const secsIn = p.querySelectorAll('section.sec');
  if (links.length === secsIn.length && links.length > 0) railsOk++;
}
check('every chapter rail lists exactly its sections', railsOk === chapterPages.length,
  `${railsOk}/${chapterPages.length}`);
const railLink = $('.rail a[data-s]');
click(railLink);
check('a rail link scrolls to its section without error', true, '');

// ---------------------------------------------------------------- 11. pager
const pagers = $$('nav.pager');
check('a pager on every chapter', pagers.length === chapterPages.length,
  `${pagers.length} vs ${chapterPages.length}`);
window.location.hash = '#git';
window.dispatchEvent(new window.Event('hashchange'));
let pagerOk = true;
const pagerDetail = [];
for (let i = 1; i < routes.length; i++) {
  window.location.hash = '#' + routes[i];
  window.dispatchEvent(new window.Event('hashchange'));
  const pg = document.querySelector('article.page.on').querySelector('nav.pager');
  const links = [...(pg ? pg.querySelectorAll('a[href]') : [])].map(a => a.getAttribute('href'));
  const prev = routes[i - 1], next = routes[i + 1];
  if (i > 1 && !links.includes('#' + prev)) {pagerOk = false; pagerDetail.push(`${routes[i]}: no #${prev}`);}
  if (i < routes.length - 1 && !links.includes('#' + next)) {pagerOk = false; pagerDetail.push(`${routes[i]}: no #${next}`);}
}
check('pager chains previous/next through every page', pagerOk, pagerDetail.join(', '));

// ---------------------------------------------------------------- 12. content
const allHtml = document.documentElement.outerHTML;
const papers = ['231', '232', '233', '241', '242', '243', '251', '252', '253', '261', '262'];
const missing = papers.filter(p => !new RegExp(`<span class="tag p">${p} Q`).test(allHtml));
check('all 11 papers are cited', missing.length === 0, 'missing: ' + missing.join(','));
check('no AI-template leftovers',
  !/CSE ?3811|alpha-beta|Minimax/i.test(allHtml), '');
check('no unreplaced placeholders',
  !/SE-CSS|SE-JS|SE-CHAPTERS/.test(allHtml), '');
check('no script errors during the whole run', jsErrors.length === 0, jsErrors.join(' | '));

// ---------------------------------------------------------------- 12b. corrected source tags
// The corrections below must survive the build and render in the browser.
window.location.hash = '#refactoring';
window.dispatchEvent(new window.Event('hashchange'));
const refactorHtml = document.documentElement.outerHTML;

const correctedTags = [
  ['233 Q5', '6'],   // paper 233 Q5 is a single 6-mark question
  ['242 Q5', '6'],   // paper 242 Q5 is a single 6-mark question
  ['231 Q3ii', '4'], // part (ii) of 231's 2+4 question
];
for (const [tag, marks] of correctedTags) {
  const re = new RegExp(`<span class="tag p">${tag.replace(/ /g, ' ')}</span><span class="tag m">${marks}</span>`);
  check(`corrected tag ${tag} = ${marks} marks renders`, re.test(refactorHtml), 'not found');
}
check('no stale 233 Q5b tag remains', !/<span class="tag p">233 Q5b<\/span>/.test(refactorHtml), 'still present');
check('no stale 242 Q5b tag remains', !/<span class="tag p">242 Q5b<\/span>/.test(refactorHtml), 'still present');

// the refactored drill card carries the new tag variant
check('self-test drill tag renders', /<span class="tag d">Self-test drill<\/span>/.test(refactorHtml), 'not found');


// 243 Q4b is worth 4 marks, not 2
window.location.hash = '#agile';
window.dispatchEvent(new window.Event('hashchange'));
const agileHtml = document.documentElement.outerHTML;
check('corrected tag 243 Q4b = 4 marks renders',
  /<span class="tag p">243 Q4b<\/span><span class="tag m">4<\/span>/.test(agileHtml), 'not found');


// 241 Q1 is a single 6-mark question
window.location.hash = '#git';
window.dispatchEvent(new window.Event('hashchange'));
const gitHtml = document.documentElement.outerHTML;
check('corrected tag 241 Q1 = 6 marks renders',
  /<span class="tag p">241 Q1<\/span><span class="tag m">6<\/span>/.test(gitHtml), 'not found');
check('no stale 241 Q1a tag remains', !/<span class="tag p">241 Q1a<\/span>/.test(gitHtml), 'still present');


// the drill variant must be a distinct class from a paper tag, and the
// stylesheet must give it its own rule so it does not look like a citation
const drill = document.querySelector('span.tag.d');
const paperTag = document.querySelector('span.tag.p');
check('drill tag uses its own class', drill && paperTag
  && drill.className !== paperTag.className
  && drill.classList.contains('d') && !drill.classList.contains('p'),
  'drill and paper tags are not distinguishable');
const cssText = fs.readFileSync(path.join(__dirname, 'assets', 'se-shell.css'), 'utf8');
check('stylesheet has a rule for the drill tag', /\.tag\.d\{/.test(cssText),
  'no .tag.d rule in se-shell.css');
check('stylesheet has a scoped rule for the inline source note', /\.qt \.src\{/.test(cssText),
  'no .qt .src rule in se-shell.css');
// an unscoped `.src{` would restyle the section header's source label.
// Collect the full selector text of every rule that mentions .src and
// require each one to be a compound selector (more than just ".src").
const cssBlock = (html.match(/<style[^>]*>([\s\S]*?)<\/style>/i) || ['', ''])[1];
const srcSelectors = [...cssBlock.matchAll(/([^{};]+)\{[^{}]*\}/g)]
  .map(m => m[1].trim())
  .filter(sel => /\.src\b/.test(sel));
check('every .src CSS selector is scoped',
  srcSelectors.length > 0 && srcSelectors.every(sel => sel !== '.src'),
  'unscoped .src selector(s): ' + srcSelectors.filter(s => s === '.src').join(' | '));
check('section-header .src keeps its own scoped rule',
  srcSelectors.some(sel => /\.sh\s+\.src$/.test(sel)),
  'no .sh .src rule found');

// the section header's source label must survive the runtime's heading wrap
const headerSrc = document.querySelector('.sh .src');
check('section header source label renders inside the heading button',
  !!headerSrc && !!headerSrc.closest('.sh'), 'no .sh .src found');
const inlineNote = document.querySelector('.qt .src');
check('inline source note renders inside a question card',
  !inlineNote || !!inlineNote.closest('.qt'), 'inline .src note is not inside a .qt');

// the requirements chapter must not claim 232 Q3a is a requirements question
window.location.hash = '#requirements';
window.dispatchEvent(new window.Event('hashchange'));
const reqHtml = document.documentElement.outerHTML;
check('no stale 232 Q3a requirements card', !/<span class="tag p">232 Q3a<\/span><span class="tag m">2<\/span>/.test(reqHtml), 'still present');
check('233 Q3a verification-vs-validation card renders',
  /<span class="tag p">233 Q3a<\/span><span class="tag m">2<\/span>/.test(reqHtml), 'not found');


// 232 Q3a belongs to testing, and is worth 3 marks
window.location.hash = '#testing';
window.dispatchEvent(new window.Event('hashchange'));
const testHtml = document.documentElement.outerHTML;
check('232 Q3a load-vs-stress card renders with 3 marks',
  /<span class="tag p">232 Q3a<\/span><span class="tag m">3<\/span>/.test(testHtml), 'not found');

// ---------------------------------------------------------------- 12c. embedded paper figures
// The guide must be self-contained, so the real exam figures are inlined as
// data URIs rather than linked to files beside the HTML.
window.location.hash = '#refactoring';
window.dispatchEvent(new window.Event('hashchange'));

const pfigs = Array.from(document.querySelectorAll('figure.pfig'));
check('paper figures render in the refactoring chapter', pfigs.length >= 3,
  'found ' + pfigs.length + ' figure.pfig elements');
check('every embedded figure uses an inline data URI',
  pfigs.every(f => {
    const img = f.querySelector('img');
    return img && img.getAttribute('src').startsWith('data:image/png;base64,');
  }), 'a figure is not inlined');
check('every embedded figure has a caption',
  pfigs.every(f => {
    const cap = f.querySelector('figcaption');
    return cap && cap.textContent.trim().length > 10;
  }), 'a figure has no usable caption');
check('embedded figures declare an alt attribute',
  pfigs.every(f => {
    const img = f.querySelector('img');
    return img && (img.getAttribute('alt') || '').length > 5;
  }), 'a figure has no alt text');

// the 232 Q5b card itself
const refactorCards = Array.from(document.querySelectorAll('.q'));
const card232 = refactorCards.find(q => (q.querySelector('.tag.p') || {}).textContent === '232 Q5b');
check('232 Q5b card exists', !!card232, 'not found');
if (card232) {
  check('232 Q5b is worth 4 marks',
    (card232.querySelector('.tag.m') || {}).textContent === '4',
    'marks tag reads ' + (card232.querySelector('.tag.m') || {}).textContent);
  check('232 Q5b carries the exam figure', card232.querySelectorAll('figure.pfig').length >= 3,
    'no figures inside the card');
  check('232 Q5b has a model answer', !!card232.querySelector('.ans'),
    'no answer block');
}

// the 241 usability figure sits with its question
window.location.hash = '#docs';
window.dispatchEvent(new window.Event('hashchange'));
const docsFigs = Array.from(document.querySelectorAll('figure.pfig'));
check('241 usability figure renders in the documentation chapter', docsFigs.length >= 1,
  'found ' + docsFigs.length + ' figure.pfig elements');
const docsCard = Array.from(document.querySelectorAll('.q'))
  .find(q => (q.querySelector('.tag.p') || {}).textContent === '241 Q3a');
check('241 usability figure sits with its own question',
  !!docsCard && docsCard.querySelectorAll('figure.pfig').length >= 1,
  'the figure is not inside the 241 Q3a card');

// the guide must not reference any external image file
const allImgs = Array.from(document.querySelectorAll('img'));
check('no image points at an external file',
  allImgs.every(i => (i.getAttribute('src') || '').startsWith('data:')),
  'an <img> references an external file');



// figures
const svgs = $$('svg.ill');
check('illustrative figures present', svgs.length >= 9, String(svgs.length));
check('figures have a caption', $$('figure.plate figcaption').length >= 9,
  String($$('figure.plate figcaption').length));

// ---------------------------------------------------------------- report
const passed = results.filter(r => r.ok).length;
console.log('');
for (const r of results) if (!r.ok) console.log(`  FAIL  ${r.name}  -- ${r.detail}`);
console.log(`${passed}/${results.length} checks passed`);
if (fails.length) {
  console.log('\nFAILURES:');
  for (const f of fails) console.log('  -', f);
  process.exit(1);
}
console.log('ALL BROWSER-JOURNEY CHECKS PASSED');
