(() => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
$('#yr').textContent = new Date().getFullYear();

// mobile menu
const nav = $('#nav'), menu = $('#menu');
const setMenu = open => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); $('.bar').classList.toggle('menu-open', open); };
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', e => { if (e.target.closest('a,button')) setMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

// scroll: progress bar, glass header, back to top
const links = $$('#nav a'), bar = $('.bar');
let cur = '';
const atEnd = () => document.documentElement.scrollHeight - innerHeight - scrollY < 4;
const mark = () => links.forEach(a => a.classList.toggle('active', a.hash === '#' + (atEnd() ? 'contact' : cur)));
const onScroll = () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  $('#progress').style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  bar.classList.toggle('scrolled', scrollY > 10);
  $('#top').classList.toggle('show', scrollY > 600);
  mark();
};
// scroll-spy: whichever section crosses a line 35% down the screen is current
const spy = new IntersectionObserver(es => {
  es.forEach(e => { if (e.isIntersecting) cur = e.target.id; });
  mark();
}, { rootMargin: '-35% 0px -64% 0px' });
$$('main > section').forEach(s => spy.observe(s));
addEventListener('scroll', onScroll, { passive: true }); onScroll();

// reveal and count-up
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in'); io.unobserve(e.target);
    const n = e.target.dataset.count;
    if (n && !still) {
      const dec = n.includes('.') ? 1 : 0, t0 = performance.now();
      const step = t => { const p = Math.min(1, Math.max(0, (t - t0) / 1200));
        e.target.textContent = (n * (1 - (1 - p) ** 3)).toFixed(dec) + (e.target.dataset.suffix || '');
        if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
  }), { rootMargin: '0px 0px -40px 0px' });
  $$('.reveal,[data-count]').forEach(el => io.observe(el));
} else $$('.reveal').forEach(el => el.classList.add('in'));

// tabs (experience roles and disruption trace), with arrow-key support
$$('[data-tabs]').forEach(list => {
  const tabs = $$('[role=tab]', list);
  const pick = tab => tabs.forEach(t => {
    const on = t === tab;
    t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).classList.toggle('on', on);
  });
  tabs.forEach((t, i) => {
    t.tabIndex = t.getAttribute('aria-selected') === 'true' ? 0 : -1;
    t.addEventListener('click', () => pick(t));
    t.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault(); const next = tabs[(i + d + tabs.length) % tabs.length]; pick(next); next.focus();
    });
  });
});

// hero tilt
const tilt = $('#tilt');
if (!still && matchMedia('(pointer: fine)').matches) {
  tilt.addEventListener('pointermove', e => { tilt.style.transitionDuration = '.15s'; const r = tilt.getBoundingClientRect();
    tilt.style.transform = `perspective(900px) rotateY(${((e.clientX - r.left) / r.width - .5) * 14}deg) rotateX(${(.5 - (e.clientY - r.top) / r.height) * 14}deg)`; });
  tilt.addEventListener('pointerleave', () => { tilt.style.transitionDuration = ''; tilt.style.transform = ''; });
}

// "not implemented" notice
let timer;
const toast = msg => { const el = $('#toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(timer); timer = setTimeout(() => el.classList.remove('show'), 3500); };
$$('[data-soon]').forEach(b => b.addEventListener('click', () => toast(`${b.dataset.soon} is not yet implemented.`)));

// PDF preview
const viewer = $('#viewer'), body = $('#vbody');
let lib, job = 0;
async function preview(url, title) {
  if (!viewer.showModal) { location.href = url; return; }
  const me = ++job;
  $('#vtitle').textContent = title;
  $('#vopen').href = $('#vdown').href = url;
  $('#vdown').setAttribute('download', url === 'Resume.pdf' ? 'Tej-Panchal-Resume.pdf' : decodeURIComponent(url));
  body.textContent = 'Loading preview…';
  viewer.showModal(); document.body.style.overflow = 'hidden';
  try {
    if (!lib) {
      lib = await import('./pdfjs/pdf.min.mjs');
      lib.GlobalWorkerOptions.workerSrc = new URL('site/pdfjs/pdf.worker.min.mjs', document.baseURI).href;
    }
    const pdf = await lib.getDocument({ url, standardFontDataUrl: new URL('site/pdfjs/standard_fonts/', document.baseURI).href }).promise;
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      if (me !== job) return;
      const width = Math.min(body.clientWidth - 32, page.getViewport({ scale: 1 }).width * 1.4);
      const scale = width / page.getViewport({ scale: 1 }).width;
      const vp = page.getViewport({ scale: scale * Math.min(devicePixelRatio || 1, 2) });
      const c = document.createElement('canvas');
      c.width = vp.width; c.height = vp.height; c.style.width = width + 'px';
      c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${title}, page ${n}`);
      await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      if (me !== job) return;
      if (n === 1) body.textContent = '';
      body.append(c);
    }
    body.dataset.ready = url;
  } catch (err) {
    console.warn(err);
    if (me !== job) return;
    // e.g. index.html opened straight from disk: use the browser's own PDF viewer
    const f = document.createElement('iframe'); f.src = url; f.title = title;
    body.textContent = ''; body.append(f);
  }
}
$$('[data-pdf]').forEach(a => a.addEventListener('click', e => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault(); preview(a.getAttribute('href'), a.dataset.title);
}));
$$('[data-open]').forEach(b => b.addEventListener('click', () => preview(b.dataset.open, 'Tej Panchal - Resume')));
$('#vclose').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });
viewer.addEventListener('close', () => { job++; body.textContent = ''; delete body.dataset.ready; document.body.style.overflow = ''; });
})();
