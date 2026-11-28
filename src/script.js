// mark JS as active — CSS only hides .reveal elements when this class is present
document.documentElement.classList.add('js-enabled');

// small UI-string dictionary for the handful of strings script.js generates/injects itself
// (page content is already localized server-side by Eleventy — this only covers JS-authored text)
const LANG = document.documentElement.lang === 'en' ? 'en' : 'sk';
const STR = {
  sk: { close: 'Zavrieť', zoomIn: 'Zväčšiť obrázok', zoomOut: 'Zmenšiť obrázok', prevImg: 'Predchádzajúci obrázok', nextImg: 'Nasledujúci obrázok', viewer: 'Prehliadač obrázkov' },
  en: { close: 'Close', zoomIn: 'Zoom in', zoomOut: 'Zoom out', prevImg: 'Previous image', nextImg: 'Next image', viewer: 'Image viewer' },
}[LANG];

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Shared dialog behaviour: a class (.is-open) drives the enter/leave transition; Esc and a click
// on the backdrop close it; focus goes back to whatever opened it.
function openDialog(d, opener){
  if(d.open) return;
  d._opener = opener || document.activeElement;
  d.showModal();
  requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('is-open')));
}
function closeDialog(d){
  if(!d.open) return;
  d.classList.remove('is-open');
  const fin = () => { if(d.open) d.close(); if(d._opener && d._opener.focus) d._opener.focus({preventScroll:true}); };
  REDUCED ? fin() : setTimeout(fin, 270);
}
document.querySelectorAll('dialog').forEach(d => {
  d.addEventListener('cancel', (e) => { e.preventDefault(); closeDialog(d); });
  d.addEventListener('click', (e) => {
    if(e.target === d || e.target.closest('[data-close-dialog]')) closeDialog(d);
  });
});

// small confirmation message at the bottom of the screen
let toastTimer;
function showToast(msg){
  const el = document.getElementById('toast');
  if(!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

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
// scroll handlers run at most once per frame (reads first, writes after), so scrolling never waits on them
const scrollTasks = [];
let scrollQueued = false;
function onScrollFrame(fn){
  scrollTasks.push(fn);
}
window.addEventListener('scroll', () => {
  if(scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(() => { scrollQueued = false; scrollTasks.forEach(fn => fn()); });
}, {passive:true});
const scrollFill = document.getElementById('scrollFill');
function updateScrollIndicator(){
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  const pct = scrollable > 0 ? Math.min(100, (window.scrollY / scrollable) * 100) : 0;
  scrollFill.style.height = pct + '%';
}
updateScrollIndicator();
onScrollFrame(updateScrollIndicator);
window.addEventListener('resize', updateScrollIndicator);

// homepage only: "služby" only lights up in the nav once you've actually scrolled to that
// section — not while still looking at the hero
const sluzbyMarker = document.getElementById('sluzby');
const navSluzby = document.getElementById('navSluzby');
if(sluzbyMarker && navSluzby){
  function updateSluzbyActive(){
    const headerH = headerEl ? headerEl.getBoundingClientRect().height : 0;
    // the services section is the last block on the page, so it can never reach the very top —
    // light the link once the section has moved into the upper half of the screen
    navSluzby.classList.toggle('active', sluzbyMarker.getBoundingClientRect().top <= Math.max(headerH + 1, window.innerHeight * 0.5));
  }
  updateSluzbyActive();
  onScrollFrame(updateSluzbyActive);
  window.addEventListener('resize', updateSluzbyActive);
}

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
    '<div class="lb-stage"><img class="lb-img" alt=""></div>' +
    '<button class="lb-close" aria-label="' + STR.close + '">✕</button>' +
    '<button class="lb-zoom" aria-label="' + STR.zoomIn + '">+</button>' +
    '<button class="lb-prev" aria-label="' + STR.prevImg + '">←</button>' +
    '<button class="lb-next" aria-label="' + STR.nextImg + '">→</button>' +
    '<div class="lb-caption" aria-live="polite"></div>';
  document.body.appendChild(lbOverlay);

  const lbImg = lbOverlay.querySelector('.lb-img');
  const lbCaption = lbOverlay.querySelector('.lb-caption');
  const lbCloseBtn = lbOverlay.querySelector('.lb-close');
  const lbStage = lbOverlay.querySelector('.lb-stage');
  const lbZoomBtn = lbOverlay.querySelector('.lb-zoom');

  // zoom: toggles between "fit to screen" and the image's own pixel size.
  // Zooming with a click keeps the clicked point under the cursor; the button/keyboard zoom centres.
  // When zoomed the picture can be panned (drag with the mouse, scroll/trackpad, or a finger).
  function lbSetZoom(on, px, py){
    const was = lbOverlay.classList.contains('zoomed');
    let fx = 0.5, fy = 0.5, sx = lbStage.clientWidth / 2, sy = lbStage.clientHeight / 2;
    if(on && !was && px !== undefined){
      const r = lbImg.getBoundingClientRect();
      const sr = lbStage.getBoundingClientRect();
      fx = (px - r.left) / r.width; fy = (py - r.top) / r.height;
      sx = px - sr.left; sy = py - sr.top;
    }
    lbOverlay.classList.toggle('zoomed', on);
    lbZoomBtn.textContent = on ? '−' : '+';
    lbZoomBtn.setAttribute('aria-label', on ? STR.zoomOut : STR.zoomIn);
    if(on && !was){
      lbStage.scrollLeft = fx * lbImg.offsetWidth - sx;
      lbStage.scrollTop = fy * lbImg.offsetHeight - sy;
    }
  }

  function lbPreload(i){
    const link = lbLinks[(i + lbLinks.length) % lbLinks.length];
    const img = new Image();
    img.src = link.getAttribute('href');
  }
  function lbShow(i){
    lbSetZoom(false);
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
    lbSetZoom(false);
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
  lbZoomBtn.addEventListener('click', () => lbSetZoom(!lbOverlay.classList.contains('zoomed')));

  // drag-to-pan with the mouse while zoomed (touch uses the browser's native scrolling)
  let lbDrag = null, lbSuppressClick = false;
  lbImg.draggable = false;
  lbStage.addEventListener('pointerdown', (e) => {
    if(e.pointerType !== 'mouse' || e.button !== 0 || !lbOverlay.classList.contains('zoomed')) return;
    lbDrag = { x: e.clientX, y: e.clientY, sl: lbStage.scrollLeft, st: lbStage.scrollTop, moved: false };
    lbStage.setPointerCapture(e.pointerId);
    lbOverlay.classList.add('dragging');
  });
  lbStage.addEventListener('pointermove', (e) => {
    if(!lbDrag) return;
    const dx = e.clientX - lbDrag.x, dy = e.clientY - lbDrag.y;
    if(Math.abs(dx) + Math.abs(dy) > 4) lbDrag.moved = true;
    lbStage.scrollLeft = lbDrag.sl - dx;
    lbStage.scrollTop = lbDrag.st - dy;
  });
  const lbEndDrag = () => {
    if(!lbDrag) return;
    // a drag must not count as a click (which would zoom back out)
    if(lbDrag.moved){ lbSuppressClick = true; setTimeout(() => { lbSuppressClick = false; }, 0); }
    lbDrag = null;
    lbOverlay.classList.remove('dragging');
  };
  lbStage.addEventListener('pointerup', lbEndDrag);
  lbStage.addEventListener('pointercancel', lbEndDrag);

  // a click on the picture zooms; a click on the empty area closes (or zooms back out)
  lbImg.addEventListener('click', (e) => {
    if(lbSuppressClick) return;
    lbSetZoom(!lbOverlay.classList.contains('zoomed'), e.clientX, e.clientY);
  });
  lbOverlay.addEventListener('click', (e) => {
    if(lbSuppressClick) return;
    if(e.target === lbOverlay || e.target === lbStage){
      if(lbOverlay.classList.contains('zoomed')) lbSetZoom(false); else lbClose();
    }
  });

  document.addEventListener('keydown', (e) => {
    if(!lbOverlay.classList.contains('open')) return;
    if(e.key === 'Escape') lbClose();
    if(e.key === 'ArrowLeft') lbShow(lbIndex - 1);
    if(e.key === 'ArrowRight') lbShow(lbIndex + 1);
    if(e.key === '+' || e.key === '=') lbSetZoom(true);
    if(e.key === '-') lbSetZoom(false);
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
    if(lbOverlay.classList.contains('zoomed')){ lbTouchX = null; return; } // panning, not swiping
    const dx = e.changedTouches[0].clientX - lbTouchX;
    const dy = e.changedTouches[0].clientY - lbTouchY;
    lbTouchX = null;
    if(Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) lbShow(lbIndex + (dx < 0 ? 1 : -1));
  }, {passive:true});
}


// NAV — a pill glides under the link you point at and rests under the current page. Across pages the
// same pill morphs (CSS View Transitions, where supported), so moving around feels continuous.
const navLinksEl = document.querySelector('.navlinks');
if(navLinksEl){
  const pill = document.createElement('span');
  pill.className = 'navpill';
  pill.setAttribute('aria-hidden', 'true');
  navLinksEl.prepend(pill);
  const navAs = Array.from(navLinksEl.querySelectorAll('a'));
  let pointed = null;
  function placePill(){
    const a = pointed || navLinksEl.querySelector('a.active');
    if(!a){ pill.style.opacity = '0'; return; }
    const hidden = pill.style.opacity === '0' || pill.style.opacity === '';
    if(hidden){ pill.style.transition = 'none'; }
    pill.style.width = a.offsetWidth + 'px';
    pill.style.height = a.offsetHeight + 'px';
    pill.style.transform = 'translate(' + a.offsetLeft + 'px,' + a.offsetTop + 'px)';
    pill.style.opacity = '1';
    if(hidden){ void pill.offsetWidth; pill.style.transition = ''; }
  }
  navAs.forEach(a => {
    a.addEventListener('mouseenter', () => { pointed = a; placePill(); });
    a.addEventListener('focus', () => { pointed = a; placePill(); });
    a.addEventListener('blur', () => { pointed = null; placePill(); });
  });
  navLinksEl.addEventListener('mouseleave', () => { pointed = null; placePill(); });
  // the services link lights up while scrolling on the home page
  new MutationObserver(placePill).observe(navLinksEl, { attributes: true, attributeFilter: ['class'], subtree: true });
  placePill();
  window.addEventListener('resize', placePill);
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(placePill);
  document.documentElement.classList.add('nav-pill');
}

// IMAGES — lazy images fade in once they have loaded, instead of popping in
document.querySelectorAll('img[loading="lazy"]').forEach(img => {
  if(img.complete) return;
  img.classList.add('img-wait');
  const show = () => { if(!img.classList.contains('img-wait')) return; img.classList.remove('img-wait'); img.classList.add('img-in'); };
  img.addEventListener('load', show, {once:true});
  img.addEventListener('error', show, {once:true});
  setTimeout(show, 5000); // never leave a picture hidden
});

// CONTACT PAGE — copy the e-mail address with one click
document.querySelectorAll('[data-copy]').forEach(btn => btn.addEventListener('click', () => {
  const text = btn.dataset.copy;
  const fail = () => showToast(btn.dataset.fail + ' ' + text);
  try { navigator.clipboard.writeText(text).then(() => showToast(btn.dataset.done), fail); } catch(e){ fail(); }
}));

// CALL-TO-ACTION BAR (project pages, profile) — slides up after half of the page has been read,
// can be dismissed for the rest of the visit, and steps aside near the footer and under pop-ups
const ctaBar = document.getElementById('ctaBar');
if(ctaBar){
  let gone = false, nearFooter = false;
  try { gone = sessionStorage.getItem('ordum-cta-dismissed') === '1'; } catch(e){}
  const update = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const read = max > 0 && window.scrollY / max > 0.5;
    ctaBar.classList.toggle('show', read && !gone && !nearFooter && !document.querySelector('dialog[open]'));
  };
  onScrollFrame(update);
  window.addEventListener('resize', update);
  if(footerEl && 'IntersectionObserver' in window){
    new IntersectionObserver((es) => { nearFooter = es[0].isIntersecting; update(); }).observe(footerEl);
  }
  document.getElementById('ctaBarClose').addEventListener('click', () => {
    gone = true;
    try { sessionStorage.setItem('ordum-cta-dismissed', '1'); } catch(e){}
    update();
  });
  document.querySelectorAll('dialog').forEach(d => { d.addEventListener('close', update); d.addEventListener('toggle', update); });
  update();
}

// SERVICES (home) — rows animate in when they come into view, open a side panel with details
// (what you get, how it works) and lead on to the contact pop-up with the type pre-selected.
// The panel text lives in the page (<template>), so it is also readable without JavaScript.
const serviceList = document.getElementById('serviceList');
const servicePanel = document.getElementById('servicePanel');
if(serviceList){
  // entry animation: hold the rows back only when the list starts below the fold, then play once
  if('IntersectionObserver' in window && !REDUCED && serviceList.getBoundingClientRect().top > window.innerHeight * 0.85){
    serviceList.classList.add('will-play');
    const io = new IntersectionObserver((entries) => {
      if(!entries[0].isIntersecting) return;
      io.disconnect();
      serviceList.classList.remove('will-play');
      serviceList.classList.add('play');
      setTimeout(() => serviceList.classList.remove('play'), 2200); // entry animation is over; leave no animation state behind
    }, {threshold: 0.2});
    io.observe(serviceList);
    setTimeout(() => serviceList.classList.remove('will-play'), 8000); // never leave rows hidden
  }

  const notifyForm = document.getElementById('notifyForm');
  const notifyBtn = document.getElementById('notifyBtn');
  function toggleNotify(open){
    if(!notifyForm) return;
    const on = open === undefined ? notifyForm.hidden : open;
    notifyForm.hidden = !on;
    notifyBtn.setAttribute('aria-expanded', String(on));
    if(on) setTimeout(() => document.getElementById('n-email').focus({preventScroll:true}), 60);
  }

  let panelRow = null;
  function openPanel(row, opener){
    panelRow = row;
    const type = row.dataset.type;
    const tpl = document.getElementById('svc-' + type);
    if(!tpl) return;
    const soon = !!row.querySelector('.sstatus');
    const badge = document.getElementById('spBadge');
    badge.textContent = soon ? row.querySelector('.sstatus').textContent : row.querySelector('.snum').textContent;
    badge.classList.toggle('is-status', soon);
    document.getElementById('spTitle').textContent = Array.from(row.querySelector('h3').childNodes).filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
    document.getElementById('spText').textContent = row.querySelector('.sbody p').textContent;
    const body = document.getElementById('spBody');
    body.replaceChildren(tpl.content.cloneNode(true));
    body.querySelectorAll('.sp-h, li').forEach((el, k) => el.style.setProperty('--k', k));
    const link = row.querySelector('.sbody .sactions a');
    const linkBox = document.getElementById('spLink');
    linkBox.hidden = !link;
    linkBox.replaceChildren();
    if(link){ const a = link.cloneNode(true); linkBox.appendChild(a); }
    document.getElementById('spGo').textContent = soon ? servicePanel.dataset.ctaSoon : servicePanel.dataset.cta;
    openDialog(servicePanel, opener);
  }
  serviceList.querySelectorAll('.service').forEach(row => {
    // the whole row is a mouse target; keyboard and screen-reader users use the visible button
    row.addEventListener('click', (e) => {
      if(e.target.closest('a, button, form, input, label')) return;
      if(row.querySelector('[data-panel]')) openPanel(row, row.querySelector('[data-panel]'));
    });
  });
  serviceList.querySelectorAll('[data-panel]').forEach(btn => btn.addEventListener('click', () => openPanel(btn.closest('.service'), btn)));

  document.getElementById('spGo').addEventListener('click', () => {
    const type = panelRow.dataset.type;
    const soon = !!panelRow.querySelector('.sstatus');
    closeDialog(servicePanel);
    setTimeout(() => {
      if(soon && notifyBtn){ notifyBtn.scrollIntoView({block:'center', behavior: REDUCED ? 'auto' : 'smooth'}); toggleNotify(true); }
      else if(window.openContact) window.openContact(panelRow.querySelector('[data-panel]'), type);
    }, REDUCED ? 0 : 290);
  });

  // a link such as /?sluzba=foto-video opens that service's panel straight away
  const wanted = new URLSearchParams(location.search).get('sluzba');
  if(wanted){
    const row = document.getElementById('sluzba-' + wanted);
    if(row){ row.scrollIntoView({block:'center'}); openPanel(row, row.querySelector('[data-panel]')); }
  }

  // "pripravujeme" notification: e-mail + consent, sent to Netlify Forms and Web3Forms like the contact form
  if(notifyForm){
    notifyBtn.addEventListener('click', () => toggleNotify());
    document.addEventListener('keydown', (e) => { if(e.key === 'Escape' && !notifyForm.hidden){ toggleNotify(false); notifyBtn.focus(); } });
    document.addEventListener('click', (e) => { if(!notifyForm.hidden && !e.target.closest('#notifyForm, #notifyBtn, #servicePanel')) toggleNotify(false); });
    const nd = notifyForm.dataset;
    const nStatus = document.getElementById('n-status');
    const nBtn = document.getElementById('n-submit');
    const setErr = (id, msg) => {
      const el = document.getElementById(id), err = document.getElementById(id + '-err');
      if(msg){ el.setAttribute('aria-invalid', 'true'); err.textContent = msg; err.hidden = false; }
      else { el.removeAttribute('aria-invalid'); err.textContent = ''; err.hidden = true; }
    };
    ['n-email', 'n-consent'].forEach(id => document.getElementById(id).addEventListener(id === 'n-email' ? 'input' : 'change', () => setErr(id, '')));
    notifyForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      nStatus.textContent = ''; nStatus.classList.remove('err');
      const mail = document.getElementById('n-email').value.trim();
      const okMail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail);
      const okConsent = document.getElementById('n-consent').checked;
      setErr('n-email', okMail ? '' : nd.errEmail);
      setErr('n-consent', okConsent ? '' : nd.errConsent);
      if(!okMail){ document.getElementById('n-email').focus(); return; }
      if(!okConsent){ document.getElementById('n-consent').focus(); return; }
      nBtn.disabled = true;
      const label = nBtn.textContent; nBtn.textContent = nd.sending;
      try {
        if(notifyForm.elements['bot-field'].value) throw 'bot';
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 15000);
        const data = new FormData(notifyForm);
        const viaNetlify = fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(data).toString(), signal: ctrl.signal }).then(r => r.ok);
        const viaMail = nd.w3k
          ? fetch('https://api.web3forms.com/submit', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
              body: JSON.stringify({ access_key: nd.w3k, subject: nd.subject, from_name: 'ordum.sk', email: mail, message: nd.subject + ': ' + mail, lang: data.get('lang') }), signal: ctrl.signal })
              .then(r => r.ok ? r.json().then(j => j.success === true) : false)
          : Promise.resolve(false);
        const results = await Promise.allSettled([viaNetlify, viaMail]);
        clearTimeout(timer);
        if(!results.some(r => r.status === 'fulfilled' && r.value === true)) throw new Error('send failed');
      } catch(err){
        if(err !== 'bot'){
          nStatus.classList.add('err'); nStatus.textContent = nd.errSend + ' ' + nd.mail + '.';
          nBtn.disabled = false; nBtn.textContent = label;
          return;
        }
      }
      notifyForm.reset(); nBtn.disabled = false; nBtn.textContent = label;
      toggleNotify(false);
      showToast(nd.ok);
    });
  }
}


// PROJECT QUICK VIEW — a click on a project card opens a preview (image, facts, short text) with
// previous/next, so a visitor can look through the projects without leaving the list. The cards
// stay real links: middle-click / ctrl-click / no JS still go straight to the project page.
const qvDialog = document.getElementById('quickView');
const projCards = Array.from(document.querySelectorAll('.proj-card'));
if(qvDialog && projCards.length){
  const $ = (id) => document.getElementById(id);
  const qvOrder = () => projCards.filter(c => !c.classList.contains('hidden'));
  let qvCard = null;

  function qvFill(card, swap){
    qvCard = card;
    const list = qvOrder();
    const idx = list.indexOf(card);
    $('qvNum').textContent = card.querySelector('.thumb-info .num').textContent;
    $('qvTitle').textContent = card.querySelector('.ptitle').textContent;
    $('qvPlace').textContent = card.querySelector('.place').textContent;
    $('qvText').textContent = card.querySelector('.qv-desc')?.textContent || '';
    $('qvFacts').innerHTML = card.querySelector('.qv-meta')?.innerHTML || '';
    $('qvOpen').href = card.getAttribute('href');
    $('qvCount').textContent = String(idx + 1).padStart(2, '0') + ' / ' + String(list.length).padStart(2, '0');
    const pic = card.querySelector('picture');
    const holder = $('qvImg');
    if(pic){
      const clone = pic.cloneNode(true);
      clone.querySelectorAll('source, img').forEach(el => el.setAttribute('sizes', '(max-width:760px) 100vw, 60vw'));
      const img = clone.querySelector('img');
      if(img){ img.removeAttribute('loading'); img.removeAttribute('fetchpriority'); }
      holder.replaceChildren(clone);
      if(swap){ holder.classList.remove('swap'); void holder.offsetWidth; holder.classList.add('swap'); }
    }
  }
  function qvStep(dir){
    const list = qvOrder();
    qvFill(list[(list.indexOf(qvCard) + dir + list.length) % list.length], true);
  }

  projCards.forEach(card => card.addEventListener('click', (e) => {
    if(e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    qvFill(card, false);
    openDialog(qvDialog, card);
    if(!REDUCED && qvDialog.animate){
      // grow the preview out of the clicked card
      const from = (card.querySelector('.proj-thumb') || card).getBoundingClientRect();
      const to = qvDialog.getBoundingClientRect();
      const dx = from.left + from.width / 2 - (to.left + to.width / 2);
      const dy = from.top + from.height / 2 - (to.top + to.height / 2);
      const sx = Math.max(0.3, from.width / to.width), sy = Math.max(0.3, from.height / to.height);
      qvDialog.animate([{ transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  }));
  $('qvPrev').addEventListener('click', () => qvStep(-1));
  $('qvNext').addEventListener('click', () => qvStep(1));
  qvDialog.addEventListener('keydown', (e) => {
    if(e.key === 'ArrowLeft') qvStep(-1);
    if(e.key === 'ArrowRight') qvStep(1);
  });

  // pointer devices: a small label follows the cursor over the cards, so it is clear they open a preview
  if(window.matchMedia('(hover:hover) and (pointer:fine)').matches){
    const tip = document.createElement('div');
    tip.className = 'cursor-tip';
    tip.setAttribute('aria-hidden', 'true');
    tip.textContent = qvDialog.dataset.hint;
    document.body.appendChild(tip);
    document.addEventListener('mousemove', (e) => {
      tip.style.transform = 'translate(' + (e.clientX + 16) + 'px,' + (e.clientY + 16) + 'px)';
      tip.classList.toggle('on', !!e.target.closest('.proj-card') && !qvDialog.open);
    }, {passive:true});
    document.addEventListener('mouseleave', () => tip.classList.remove('on'));
  }
}


// CONTACT FORM — one pop-up on every page. Validates in the page (accessible inline errors), shows
// follow-up questions that fit the chosen enquiry type, keeps an unsent draft for the session, posts
// to Netlify Forms (copy in the dashboard) and Web3Forms (e-mail) and confirms without reloading.
const contactForm = document.getElementById('contactForm');
const contactDialog = document.getElementById('contactDialog');
if(contactForm && contactDialog){
  let sent = false;
  const d = contactForm.dataset;
  const statusEl = document.getElementById('f-status');
  const submitBtn = document.getElementById('f-submit');
  const submitLabel = submitBtn.textContent;
  const successEl = document.getElementById('formSuccess');
  const typeRadios = Array.from(contactForm.querySelectorAll('input[name="type"]'));
  const extrasEl = document.getElementById('extras');
  const extraSets = Array.from(extrasEl.querySelectorAll('.extras-set'));
  const DRAFT_KEY = 'ordum-contact-draft';

  const typeValue = () => (typeRadios.find(r => r.checked) || {}).value || '';
  const typeLabel = () => { const r = typeRadios.find(x => x.checked); return r ? r.nextElementSibling.textContent : ''; };

  // follow-up questions for the chosen type slide open; types without any collapse the area
  let collapseTimer;
  function syncExtras(){
    const active = extraSets.find(set => set.dataset.for === typeValue());
    extraSets.forEach(set => set.querySelectorAll('input').forEach(i => { i.disabled = set !== active; }));
    clearTimeout(collapseTimer);
    if(active){
      extraSets.forEach(set => { set.hidden = set !== active; });
      extrasEl.classList.add('open');
    } else {
      extrasEl.classList.remove('open');
      collapseTimer = setTimeout(() => extraSets.forEach(set => { set.hidden = true; }), REDUCED ? 0 : 450);
    }
  }
  typeRadios.forEach(r => r.addEventListener('change', () => { syncExtras(); saveDraft(); }));

  // unsent text is kept in this browser tab only (sessionStorage), never sent anywhere
  function saveDraft(){
    try {
      const data = { type: typeValue(), v: {} };
      contactForm.querySelectorAll('input[type=text], input[type=email], textarea').forEach(el => {
        if(el.name && el.name !== 'bot-field' && el.value) data.v[el.name] = el.value;
      });
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    } catch(e){}
  }
  function restoreDraft(){
    try {
      const data = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null');
      if(!data) return;
      Object.keys(data.v || {}).forEach(k => { const el = contactForm.elements[k]; if(el && 'value' in el) el.value = data.v[k]; });
      const r = typeRadios.find(x => x.value === data.type);
      if(r) r.checked = true;
    } catch(e){}
  }
  function clearDraft(){ try { sessionStorage.removeItem(DRAFT_KEY); } catch(e){} }
  contactForm.addEventListener('input', saveDraft);

  function openContact(opener, type){
    if(contactDialog.open) return;
    restoreDraft();
    if(type){ const r = typeRadios.find(x => x.value === type); if(r) r.checked = true; }
    syncExtras();
    openDialog(contactDialog, opener);
    // with a mouse and keyboard, start typing right away (on phones this would pop the keyboard up over the form)
    if(window.matchMedia('(pointer:fine)').matches) setTimeout(() => { const n = document.getElementById('f-name'); if(n && !n.value) n.focus({preventScroll:true}); }, 320);
  }
  window.openContact = openContact;
  document.querySelectorAll('[data-open-contact]').forEach(b => b.addEventListener('click', (e) => {
    e.preventDefault();
    openContact(b, b.dataset.type);
  }));
  // after a successful send, the next opening starts with a fresh form
  contactDialog.addEventListener('close', () => {
    if(!sent) return;
    sent = false;
    contactForm.reset();
    syncExtras();
    contactForm.hidden = false;
    successEl.hidden = true;
    submitBtn.disabled = false;
    submitBtn.textContent = submitLabel;
  });
  // /kontakt#sprava (e.g. the button in the home services section) opens the pop-up straight away
  if(location.hash === '#sprava') openContact(null);

  const fields = [
    { id: 'f-name',    check: () => document.getElementById('f-name').value.trim() !== '',   msg: d.errRequired, focus: 'f-name' },
    { id: 'f-email',   check: () => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(document.getElementById('f-email').value.trim()), msg: d.errEmail, focus: 'f-email' },
    { id: 'f-type',    check: () => typeValue() !== '',                                     msg: d.errType, focus: null },
    { id: 'f-message', check: () => document.getElementById('f-message').value.trim() !== '', msg: d.errRequired, focus: 'f-message' },
    { id: 'f-consent', check: () => document.getElementById('f-consent').checked,           msg: d.errConsent, focus: 'f-consent' },
  ];

  function setError(id, msg){
    const el = document.getElementById(id);
    const err = document.getElementById(id + '-err');
    if(msg){
      el.setAttribute('aria-invalid', 'true');
      err.textContent = msg; err.hidden = false;
    } else {
      el.removeAttribute('aria-invalid');
      err.textContent = ''; err.hidden = true;
    }
  }
  function validateField(f){
    const ok = f.check();
    setError(f.id, ok ? '' : f.msg);
    return ok;
  }
  function focusField(f){
    const el = f.focus ? document.getElementById(f.focus) : (typeRadios[0] || null);
    if(el) el.focus();
  }
  // re-check a field as soon as the visitor corrects it
  fields.forEach(f => {
    const el = document.getElementById(f.id);
    const ev = (el.type === 'checkbox' || el.tagName === 'FIELDSET') ? 'change' : 'input';
    el.addEventListener(ev, () => { if(el.getAttribute('aria-invalid') === 'true') validateField(f); });
    if(el.tagName !== 'FIELDSET') el.addEventListener('blur', () => { if(el.value || el.checked) validateField(f); });
  });

  // answers to the follow-up questions, as readable "label: value" lines for the e-mail
  function extraDetails(){
    return Array.from(extrasEl.querySelectorAll('input:not(:disabled)'))
      .filter(i => i.value.trim())
      .map(i => i.dataset.label + ': ' + i.value.trim()).join('\n');
  }
  function showSent(){
    sent = true;
    clearDraft();
    contactForm.hidden = true;
    successEl.hidden = false;
    successEl.focus();
  }

  contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    statusEl.textContent = ''; statusEl.classList.remove('err');
    const bad = fields.filter(f => !validateField(f));
    if(bad.length){ focusField(bad[0]); return; }

    submitBtn.disabled = true;
    const label = submitBtn.textContent;
    submitBtn.textContent = d.sending;
    try {
      // honeypot filled in = a bot; pretend success and send nothing
      if(contactForm.elements['bot-field'].value){ throw 'bot'; }
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      const data = new FormData(contactForm);
      // 1) Netlify Forms keeps a copy of every message in the Netlify dashboard
      const viaNetlify = fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(data).toString(), signal: ctrl.signal })
        .then(r => r.ok);
      // 2) Web3Forms (when a key is configured) delivers the message to the studio e-mail
      const details = extraDetails();
      const viaMail = d.w3k
        ? fetch('https://api.web3forms.com/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({
              access_key: d.w3k,
              subject: d.subject + ' — ' + typeLabel(),
              from_name: 'ordum.sk',
              name: data.get('name'),
              email: data.get('email'),
              type: typeLabel(),
              message: (details ? details + '\n\n' : '') + data.get('message'),
              lang: data.get('lang'),
            }),
            signal: ctrl.signal,
          }).then(r => r.ok ? r.json().then(j => j.success === true) : false)
        : Promise.resolve(false);
      const results = await Promise.allSettled([viaNetlify, viaMail]);
      clearTimeout(timer);
      if(!results.some(r => r.status === 'fulfilled' && r.value === true)) throw new Error('send failed');
      showSent();
    } catch(err){
      if(err === 'bot'){ showSent(); return; }
      statusEl.classList.add('err');
      statusEl.textContent = d.errSend + ' ' + d.mail + '.';
      submitBtn.disabled = false;
      submitBtn.textContent = label;
    }
  });
}
