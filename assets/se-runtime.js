/* ==========================================================================
   SE 3421 — shared runtime for the Software Engineering mid-solutions guide.
   ========================================================================== */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const store = {get(k, d) {try {const v = localStorage.getItem(APP.key + k); return v == null ? d : JSON.parse(v)} catch (e) {return d}},
  set(k, v) {try {localStorage.setItem(APP.key + k, JSON.stringify(v))} catch (e) {}}};
const ico = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-${n}"/></svg>`;
window.ICO = ico; window.ESC = esc;

/* ---------- pages, tabs, rail ---------- */
const pages = $$('article.page');
const routes = pages.map(p => p.dataset.route);
const tabs = $('.tabs');
tabs.innerHTML = pages.map(p => `<a href="#${p.dataset.route}" data-r="${p.dataset.route}">${esc(p.dataset.tab)}</a>`).join('');
const topBar = $('.top');
const chapters = pages.filter(p => p.dataset.ch);

/* ---------- sections: heading into a button, body into .sb ---------- */
$$('section.sec').forEach((s, i) => {
  const h = s.querySelector(':scope>h2'); if (!h) return;
  const sb = document.createElement('div'); sb.className = 'sb';
  while (h.nextSibling) sb.appendChild(h.nextSibling);
  const b = document.createElement('button'); b.className = 'sh'; b.type = 'button'; b.setAttribute('aria-expanded', 'true');
  b.innerHTML = `<h2>${h.innerHTML}</h2>${s.dataset.src ? `<span class="src">${esc(s.dataset.src)}</span>` : ''}${ico('chev')}`;
  h.replaceWith(b); s.appendChild(sb);
  if (!s.id) s.id = 's-' + (s.closest('article').dataset.route) + '-' + i;
  b.addEventListener('click', () => {s.classList.toggle('closed'); b.setAttribute('aria-expanded', !s.classList.contains('closed'))});
});

/* ---------- notes get icons ---------- */
const nIco = {tip: 'bulb', trap: 'alert', ex: 'pencil', view: 'quote', ok: 'check'};
$$('.note').forEach(n => {const k = Object.keys(nIco).find(c => n.classList.contains(c)) || 'tip'; n.innerHTML = ico(nIco[k]) + `<div>${n.innerHTML}</div>`});

/* ---------- model-answer headings + reveal buttons ---------- */
$$('.ans').forEach(a => {if (!a.querySelector(':scope>h3.h4')) a.insertAdjacentHTML('afterbegin', `<h3 class="h4">${ico('pencil')}Model answer</h3>`)});
$$('.q').forEach(q => {
  const b = document.createElement('button'); b.className = 'btn btn-line reveal'; b.type = 'button'; b.innerHTML = ico('eye') + 'Show answer';
  b.addEventListener('click', () => {q.classList.toggle('open'); b.lastChild.textContent = q.classList.contains('open') ? 'Hide answer' : 'Show answer'});
  const a = q.querySelector('.ans'); if (a) a.before(b);
});

/* ---------- rails ---------- */
pages.forEach(p => {
  const rail = p.querySelector('.rail'); if (!rail) return;
  const secs = $$('section.sec', p);
  if (secs.length < 2) {rail.remove(); p.querySelector('.bodyg')?.classList.add('single'); return}
  rail.innerHTML = `<h4>On this page</h4><ol>${secs.map(s => `<li><a href="#${p.dataset.route}" data-s="${s.id}">${esc(s.dataset.t || s.querySelector('h2').textContent)}</a></li>`).join('')}</ol>
   <div class="tg"><button class="chip" data-x="open">Expand all</button><button class="chip" data-x="close">Collapse all</button></div>`;
  rail.addEventListener('click', e => {
    const a = e.target.closest('a[data-s]'), x = e.target.closest('[data-x]');
    if (a) {e.preventDefault(); const s = document.getElementById(a.dataset.s); s.classList.remove('closed'); s.scrollIntoView({behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'}); if (e.detail > 0) a.blur()}
    if (x) secs.forEach(s => s.classList.toggle('closed', x.dataset.x === 'close'));
  });
});

/* ---------- understood + progress ---------- */
let done = store.get('done', {});
function paintProgress() {
  const n = chapters.filter(p => done[p.dataset.route]).length;
  $('.prog').textContent = `${n}/${chapters.length} understood`;
  $$('.spine').forEach(s => s.classList.toggle('done', !!done[s.dataset.r]));
  $$('[data-badge]').forEach(b => {const r = b.dataset.badge, best = store.get('best-' + r, null);
    b.innerHTML = (done[r] ? '<span class="tag p">Understood</span>' : '') + (best ? `<span class="tag">Best ${best}</span>` : '')});
  $$('.understood').forEach(u => {const r = u.closest('article').dataset.route, on = !!done[r];
    u.querySelector('button').textContent = on ? 'Marked as understood' : 'Mark as understood'; u.querySelector('button').className = 'btn ' + (on ? 'btn-ind' : 'btn-line')});
  $$('[data-act=und]').forEach(b => {const on = !!done[b.closest('article').dataset.route]; b.setAttribute('aria-pressed', on); b.lastChild.textContent = on ? 'Understood' : 'Mark as understood'});
}
document.addEventListener('click', e => {
  const u = e.target.closest('.understood button,[data-act=und]');
  if (u) {const r = u.closest('article').dataset.route; done[r] = !done[r]; store.set('done', done); paintProgress()}
  const qz = e.target.closest('[data-act=quiz]');
  if (qz) {const q = qz.closest('article').querySelector('.quiz'); q && q.scrollIntoView({behavior: 'smooth'})}
  const pr = e.target.closest('[data-act=practice]');
  if (pr) {document.body.classList.toggle('practice'); const on = document.body.classList.contains('practice'); store.set('practice', on);
    $$('[data-act=practice]').forEach(b => {b.setAttribute('aria-pressed', on); b.lastChild.textContent = on ? 'Practice mode: answers hidden' : 'Practice mode'})}
});
if (store.get('practice', false)) document.body.classList.add('practice');
$$('[data-act=practice]').forEach(b => {const on = document.body.classList.contains('practice'); b.setAttribute('aria-pressed', on); b.lastChild.textContent = on ? 'Practice mode: answers hidden' : 'Practice mode'});

/* ---------- quizzes ---------- */
$$('.quiz[data-quiz]').forEach(box => {
  const key = box.dataset.quiz, qs = (window.QUIZ || {})[key] || [];
  const route = box.closest('article').dataset.route;
  if (!qs.length) {box.remove(); return}
  box.innerHTML = `<div class="qz-h"><h3>${esc(box.dataset.title || 'Quick quiz')}</h3><span class="sc"></span></div><div class="qz-b">${qs.map((q, i) =>
    `<div class="qq" data-i="${i}"><p>${i + 1}. ${q.q}</p><div class="opts">${q.o.map((o, j) => `<button class="opt" type="button" data-j="${j}"><span class="l">${'ABCDE'[j]}</span><span>${o}</span></button>`).join('')}</div><div class="why">${q.w}</div></div>`).join('')}
    <div class="ctl"><button class="sbtn" data-reset>Reset quiz</button></div></div>`;
  let right = 0, answered = 0;
  const sc = box.querySelector('.sc');
  const paint = () => {sc.textContent = `${right}/${answered} correct · ${qs.length} questions` + (store.get('best-' + route, null) ? ` · best ${store.get('best-' + route)}` : '')};
  paint();
  box.addEventListener('click', e => {
    const o = e.target.closest('.opt'), r = e.target.closest('[data-reset]');
    if (r) {right = answered = 0; box.querySelectorAll('.qq').forEach(q => {q.classList.remove('done'); q.querySelectorAll('.opt').forEach(b => {b.disabled = false; b.classList.remove('right', 'wrong')})}); paint(); return}
    if (!o || o.disabled) return;
    const qq = o.closest('.qq'), q = qs[+qq.dataset.i], j = +o.dataset.j;
    qq.querySelectorAll('.opt').forEach(b => {b.disabled = true; if (+b.dataset.j === q.a) b.classList.add('right')});
    if (j !== q.a) o.classList.add('wrong'); else right++;
    answered++; qq.classList.add('done');
    if (answered === qs.length) {const prev = store.get('best-' + route, null), cur = `${right}/${qs.length}`;
      if (!prev || right > +prev.split('/')[0]) store.set('best-' + route, cur); paintProgress()}
    paint();
  });
});

/* ---------- figure renderers ---------- */
function edgesOf(spec) {
  return spec.split(',').map(s => s.trim()).filter(Boolean).map(s => {
    const m = s.match(/^(\w+)([>\-<])(\w+?)(-?[\d.]+)?(?:@(-?\d+))?$/);
    return {a: m[1], dir: m[2] === '>', b: m[3], w: m[4] ?? '', off: m[5] != null ? +m[5] : null};
  });
}
function graphSVG(f) {
  const r = f.r || 19, E = edgesOf(f.edges), hi = new Set();
  (f.hi || '').split(' ').filter(Boolean).forEach(p => {const ns = p.split('-'); for (let i = 0; i < ns.length - 1; i++) {hi.add(ns[i] + '|' + ns[i + 1]); if (!f.dirOnly) hi.add(ns[i + 1] + '|' + ns[i])}});
  let s = `<svg class="gx" viewBox="0 0 ${f.W} ${f.H}" width="${f.W}" role="img" aria-label="${esc(f.alt || 'graph')}"><defs><marker id="ah-${f.id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="ar" d="M0,0L10,5L0,10z"/></marker><marker id="ahh-${f.id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path class="ar hi" d="M0,0L10,5L0,10z"/></marker></defs>`;
  let labels = '';
  E.forEach(e => {
    const [x1, y1] = f.nodes[e.a], [x2, y2] = f.nodes[e.b], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    const sx = x1 + ux * r, sy = y1 + uy * r, ex = x2 - ux * (r + (e.dir ? 2 : 0)), ey = y2 - uy * (r + (e.dir ? 2 : 0));
    const h = hi.has(e.a + '|' + e.b);
    s += `<line class="ed${h ? ' hi' : ''}" x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}"${e.dir ? ` marker-end="url(#${h ? 'ahh' : 'ah'}-${f.id})"` : ''}/>`;
    if (e.w !== '') {const o = e.off ?? 12, mx = (x1 + x2) / 2 - uy * o, my = (y1 + y2) / 2 + ux * o, tw = String(e.w).length * 8 + 8;
      labels += `<rect class="wb" x="${mx - tw / 2}" y="${my - 9}" width="${tw}" height="18" rx="4"/><text class="w" x="${mx}" y="${my}">${esc(e.w)}</text>`}
  });
  s += labels;
  const onPath = new Set((f.hi || '').split(/[ -]/).filter(Boolean));
  Object.entries(f.nodes).forEach(([n, [x, y, h, hp]]) => {
    const on = onPath.has(n);
    s += `<circle class="nd${on ? ' hi' : ''}" cx="${x}" cy="${y}" r="${r}"/><text class="${on ? 'on' : ''}" x="${x}" y="${y}">${esc(n)}</text>`;
    if (h != null && h !== '') {const p = hp || 'b', hx = x + (p === 'r' ? r + 24 : p === 'l' ? -r - 24 : 0), hy = y + (p === 'b' ? r + 13 : p === 't' ? -r - 12 : 0);
      s += `<text class="h" x="${hx}" y="${hy}">${esc(h)}</text>`}
  });
  return s + '</svg>';
}
window.SEFIGS = {graphSVG};
$$('[data-fig]').forEach(el => {
  const f = (window.FIGS || {})[el.dataset.fig]; if (!f) {el.textContent = 'missing figure ' + el.dataset.fig; return}
  f.id = el.dataset.fig;
  if (f.type === 'graph') el.innerHTML = `<div class="figbox">${graphSVG(f)}</div>${f.cap ? `<p class="figcap">${f.cap}</p>` : ''}`;
});

/* ---------- router ---------- */
function prepInk(p) {$$('.ill .d', p).forEach(g => {[...g.querySelectorAll('*')].forEach((el, i) => {el.setAttribute('pathLength', '1'); el.style.setProperty('--i', i)})})}
pages.forEach(prepInk);
let lastY = 0, peek = false;
function show(r) {
  if (!routes.includes(r)) r = routes[0];
  pages.forEach(p => p.classList.toggle('on', p.dataset.route === r));
  const p = pages.find(p => p.dataset.route === r);
  document.title = p.dataset.title || APP.title;
  $$('.tabs a').forEach(a => {const on = a.dataset.r === r; a.classList.toggle('on', on); if (on) a.scrollIntoView({block: 'nearest', inline: 'center'})});
  window.scrollTo(0, 0); lastY = 0; setNav(false);
  $$('.ill', p).forEach(ill => {ill.classList.remove('inking'); void ill.getBoundingClientRect(); ill.classList.add('inking')});
  const i = routes.indexOf(r), pg = p.querySelector('.pager');
  if (pg) {const pv = pages[i - 1], nx = pages[i + 1];
    pg.innerHTML = (pv ? `<a href="#${pv.dataset.route}"><small>Previous</small><span>${esc(pv.dataset.tab)}</span></a>` : '<a class="empty"></a>') + (nx ? `<a class="nx" href="#${nx.dataset.route}"><small>Next</small><span>${esc(nx.dataset.tab)}</span></a>` : '<a class="empty"></a>')}
  adaptNav(); spy();
}
window.addEventListener('hashchange', () => show(location.hash.slice(1)));
tabs.addEventListener('click', e => {const a = e.target.closest('a'); if (a && e.detail > 0) setTimeout(() => a.blur(), 0)});

/* ---------- nav behaviour ---------- */
const DARK = '.phero, .home-hero, .qz-h, th, .term, .btn-ind, .chip.on, .flow span.g';
function adaptNav() {
  const r = topBar.getBoundingClientRect(), y = r.top + r.height / 2; let dark = 0, light = 0;
  for (let i = 0; i < 7; i++) {
    const x = r.left + 10 + (r.width - 20) * i / 6;
    const el = document.elementsFromPoint(x, y).find(e => !topBar.contains(e) && !e.classList.contains('nav-handle'));
    if (!el) continue;
    if (el.closest(DARK) && !el.closest('.plate')) dark++; else light++;
  }
  topBar.classList.toggle('light', light > 0 && dark === 0);
  topBar.classList.toggle('mixed', light > 0 && dark > 0);
  topBar.classList.toggle('scrolled', scrollY > 10);
}
function setNav(hide) {topBar.classList.toggle('hide', hide); document.body.classList.toggle('nav-off', hide)}
function autoHide() {
  const y = scrollY;
  if (y < 90) {setNav(false); peek = false; lastY = y; return}
  if (Math.abs(y - lastY) > 6) {
    if (y > lastY) {if (!topBar.matches(':hover') && !topBar.querySelector(':focus-visible')) {setNav(true); peek = false}}
    else {setNav(false); peek = false}
    lastY = y;
  }
}
function spy() {
  const p = pages.find(p => p.classList.contains('on')); if (!p) return;
  const links = $$('.rail a[data-s]', p); if (!links.length) return;
  let cur = links[0];
  links.forEach(a => {const s = document.getElementById(a.dataset.s); if (s && s.getBoundingClientRect().top < innerHeight * .35) cur = a});
  links.forEach(a => a.classList.toggle('on', a === cur));
  const ol = cur.closest('ol'); if (ol && getComputedStyle(ol).display === 'flex') {const L = cur.offsetLeft - ol.clientWidth / 2 + cur.clientWidth / 2; ol.scrollLeft = L}
}
window.addEventListener('scroll', () => {try {autoHide(); adaptNav(); spy()} catch (e) {console.error(e)}}, {passive: true});
window.addEventListener('resize', () => {try {adaptNav()} catch (e) {}});
document.addEventListener('focusin', e => {if (topBar.contains(e.target)) setNav(false)});
$('.nav-handle').addEventListener('click', () => {setNav(false); peek = true});
if (window.matchMedia('(hover:hover) and (pointer:fine)').matches) document.addEventListener('mousemove', e => {
  if (topBar.classList.contains('hide') && e.clientY <= 20) {setNav(false); peek = true}
  else if (peek && !topBar.classList.contains('hide') && e.clientY > topBar.getBoundingClientRect().bottom + 40 && scrollY >= 90) {setNav(true); peek = false}
});

paintProgress();
window.APPSHOW = show;
show(location.hash.slice(1));
