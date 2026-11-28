// mark JS as active — CSS only hides .reveal elements when this class is present
document.documentElement.classList.add('js-enabled');

// small UI-string dictionary for the handful of strings script.js generates/injects itself
// (page content is already localized server-side by Eleventy — this only covers JS-authored text)
const LANG = document.documentElement.lang === 'en' ? 'en' : 'sk';
const STR = {
  sk: { record1: ' záznam', record24: ' záznamy', record5: ' záznamov', close: 'Zavrieť', prevImg: 'Predchádzajúci obrázok', nextImg: 'Nasledujúci obrázok', viewer: 'Prehliadač obrázkov' },
  en: { record1: ' entry', record24: ' entries', record5: ' entries', close: 'Close', prevImg: 'Previous image', nextImg: 'Next image', viewer: 'Image viewer' },
}[LANG];

// measure the real header/footer height instead of guessing it in CSS — keeps the scroll
// track (and its start/end thumb) flush with zero gap against both, at any viewport size
const headerEl = document.querySelector('header');
const footerEl = document.querySelector('footer');
function updateChromeHeights(){
  if(headerEl) document.documentElement.style.setProperty('--header-h', headerEl.getBoundingClientRect().height + 'px');
  if(footerEl) document.documentElement.style.setProperty('--footer-h', footerEl.getBoundingClientRect().height + 'px');
}
updateChromeHeights();
window.addEventListener('resize', updateChromeHeights);
if(document.fonts && document.fonts.ready) document.fonts.ready.then(updateChromeHeights);

// on touch devices a hover-only reveal needs a hold — one tap should be enough, so mirror
// the :hover state as a class toggled by tap (CSS only applies it under @media(hover:none))
const landingEl = document.querySelector('.landing');
if(landingEl){
  function setLandingTap(side){
    landingEl.classList.remove('tap-a', 'tap-b');
    if(side) landingEl.classList.add('tap-' + side);
  }
  landingEl.querySelectorAll('.half-a, .cap-a').forEach(el => el.addEventListener('click', () => {
    setLandingTap(landingEl.classList.contains('tap-a') ? null : 'a');
  }));
  landingEl.querySelectorAll('.half-b, .cap-b').forEach(el => el.addEventListener('click', () => {
    setLandingTap(landingEl.classList.contains('tap-b') ? null : 'b');
  }));
}

// scroll progress indicator — injected so it appears on every page automatically
const scrollTrack = document.createElement('div');
scrollTrack.className = 'scroll-indicator';
scrollTrack.innerHTML = '<div class="scroll-indicator-fill" id="scrollFill"><span class="scroll-thumb"></span></div>';
document.body.appendChild(scrollTrack);
const scrollFill = document.getElementById('scrollFill');
function updateScrollIndicator(){
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  const pct = scrollable > 0 ? Math.min(100, (window.scrollY / scrollable) * 100) : 0;
  scrollFill.style.height = pct + '%';
}
updateScrollIndicator();
window.addEventListener('scroll', updateScrollIndicator, {passive:true});
window.addEventListener('resize', updateScrollIndicator);

// homepage only: "práce" only lights up in the nav once you've actually scrolled to that
// section — not while still looking at the hero
const praceMarker = document.getElementById('prace');
const navPrace = document.getElementById('navPrace');
if(praceMarker && navPrace){
  function updatePraceActive(){
    const headerH = headerEl ? headerEl.getBoundingClientRect().height : 0;
    navPrace.classList.toggle('active', praceMarker.getBoundingClientRect().top <= headerH + 1);
  }
  updatePraceActive();
  window.addEventListener('scroll', updatePraceActive, {passive:true});
  window.addEventListener('resize', updatePraceActive);
}

// reveal on scroll
const revealEls = document.querySelectorAll('.reveal');
const io = new IntersectionObserver((entries) => {
  entries.forEach(e => { if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } });
}, {threshold:0.15});
revealEls.forEach(el => io.observe(el));

// skill bars — fill to their data-pct width once scrolled into view
const skillFills = document.querySelectorAll('.skill-fill');
if(skillFills.length){
  const skillIo = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if(e.isIntersecting){
        e.target.style.width = e.target.dataset.pct + '%';
        skillIo.unobserve(e.target);
      }
    });
  }, {threshold:0.3});
  skillFills.forEach(el => skillIo.observe(el));
}

// filtering — works for any element with data-cat (the homepage project cards)
const buttons = document.querySelectorAll('#filters button');
const rows = document.querySelectorAll('[data-cat]');
const rowcount = document.getElementById('rowcount');
const emptyState = document.getElementById('emptyState');
let activeFilter = 'all';

function applyFilters(){
  let visible = 0;
  rows.forEach(row => {
    const match = activeFilter === 'all' || row.dataset.cat === activeFilter;
    row.classList.toggle('hidden', !match);
    if(match) visible++;
  });
  rowcount.textContent = visible + (visible === 1 ? STR.record1 : (visible < 5 ? STR.record24 : STR.record5));
  if(emptyState) emptyState.classList.toggle('show', visible === 0);
}

buttons.forEach(btn => {
  btn.addEventListener('click', () => {
    buttons.forEach(b => { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); });
    btn.classList.add('active');
    btn.setAttribute('aria-pressed', 'true');
    activeFilter = btn.dataset.filter;
    applyFilters();
  });
});

// LIGHTBOX — every image link in a gallery/drawings/sketch/photo-grid section becomes one
// browsable sequence per page, so a visitor can arrow through all of them without ever
// returning to the page to click the next thumbnail
const lbLinks = Array.from(document.querySelectorAll('.gallery a, .drawing-item a, .sketch-block a, .photo-grid a'));
if(lbLinks.length){
  const lbOverlay = document.createElement('div');
  lbOverlay.className = 'lightbox';
  lbOverlay.setAttribute('role', 'dialog');
  lbOverlay.setAttribute('aria-modal', 'true');
  lbOverlay.setAttribute('aria-label', STR.viewer);
  lbOverlay.innerHTML =
    '<button class="lb-close" aria-label="' + STR.close + '">✕</button>' +
    '<button class="lb-prev" aria-label="' + STR.prevImg + '">←</button>' +
    '<img class="lb-img" alt="">' +
    '<button class="lb-next" aria-label="' + STR.nextImg + '">→</button>' +
    '<div class="lb-caption" aria-live="polite"></div>';
  document.body.appendChild(lbOverlay);

  const lbImg = lbOverlay.querySelector('.lb-img');
  const lbCaption = lbOverlay.querySelector('.lb-caption');
  const lbCloseBtn = lbOverlay.querySelector('.lb-close');
  let lbIndex = 0;
  let lbOpener = null;

  function lbPreload(i){
    const link = lbLinks[(i + lbLinks.length) % lbLinks.length];
    const img = new Image();
    img.src = link.getAttribute('href');
  }
  function lbShow(i){
    lbIndex = (i + lbLinks.length) % lbLinks.length;
    const link = lbLinks[lbIndex];
    const alt = link.querySelector('img')?.alt || '';
    lbImg.src = link.getAttribute('href');
    lbImg.alt = alt;
    lbCaption.textContent = (lbIndex + 1) + ' / ' + lbLinks.length + (alt ? ' — ' + alt : '');
    lbPreload(lbIndex + 1);
    lbPreload(lbIndex - 1);
  }
  function lbOpen(i, opener){
    lbOpener = opener || null;
    lbShow(i);
    lbOverlay.classList.add('open');
    document.body.style.overflow = 'hidden';
    lbCloseBtn.focus();
  }
  function lbClose(){
    lbOverlay.classList.remove('open');
    document.body.style.overflow = '';
    if(lbOpener) lbOpener.focus();
  }

  lbLinks.forEach((link, i) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      lbOpen(i, link);
    });
  });

  lbCloseBtn.addEventListener('click', lbClose);
  lbOverlay.querySelector('.lb-prev').addEventListener('click', () => lbShow(lbIndex - 1));
  lbOverlay.querySelector('.lb-next').addEventListener('click', () => lbShow(lbIndex + 1));
  lbOverlay.addEventListener('click', (e) => { if(e.target === lbOverlay) lbClose(); });

  document.addEventListener('keydown', (e) => {
    if(!lbOverlay.classList.contains('open')) return;
    if(e.key === 'Escape') lbClose();
    if(e.key === 'ArrowLeft') lbShow(lbIndex - 1);
    if(e.key === 'ArrowRight') lbShow(lbIndex + 1);
    if(e.key === 'Tab'){
      // keep keyboard focus inside the viewer while it is open
      const f = Array.from(lbOverlay.querySelectorAll('button'));
      const first = f[0], last = f[f.length - 1];
      if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
      else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
    }
  });

  // swipe left/right to move through images on touch devices — no need to hit the arrows
  let lbTouchX = null, lbTouchY = null;
  lbOverlay.addEventListener('touchstart', (e) => {
    lbTouchX = e.touches[0].clientX;
    lbTouchY = e.touches[0].clientY;
  }, {passive:true});
  lbOverlay.addEventListener('touchend', (e) => {
    if(lbTouchX === null) return;
    const dx = e.changedTouches[0].clientX - lbTouchX;
    const dy = e.changedTouches[0].clientY - lbTouchY;
    lbTouchX = null;
    if(Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) lbShow(lbIndex + (dx < 0 ? 1 : -1));
  }, {passive:true});
}
