// Movement for both pages. Nothing here runs for people who ask for less motion, and without it everything is simply visible.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
  const sfx = name => dispatchEvent(new CustomEvent('sfx', { detail: name })), all = q => [...document.querySelectorAll(q)], root = document.documentElement; root.classList.add('moves');

  // The headline arrives word by word
  const h = document.querySelector('h1'); h.replaceChildren(...h.textContent.split(' ').flatMap((w, i) => { const s = document.createElement('span'); s.className = 'word'; s.style.setProperty('--i', i); s.textContent = w; return i ? [' ', s] : [s]; }));

  // Things rise in when they scroll into view, one after the other within a group
  const groups = '.figures>div,.cols>div,.cuts>li,.files>li,.order>li,.bars>div', single = '.band>h2,.band>h3,.band>p,.warn,.net,article>div,.pane,.shop form,.sheet';
  const count = el => { // numbers count up to their value
    const spots = [...el.querySelectorAll('dd,b')].flatMap(e => [...e.childNodes]).filter(n => n.nodeType === 3 && /\d/.test(n.data)).map(n => [n, n.data]), t0 = performance.now();
    const go = t => { const k = Math.min((t - t0) / 900, 1), e = 1 - (1 - k) ** 3; for (const [n, s] of spots) n.data = k < 1 ? s.replace(/\d+/g, d => Math.round(d * e)) : s; if (k < 1) requestAnimationFrame(go); }; if (spots.length) requestAnimationFrame(go);
  };
  const seen = new IntersectionObserver(list => { for (const { isIntersecting, target } of list) if (isIntersecting) { seen.unobserve(target); target.classList.add('in'); if (target.matches('.figures>div,.bars>div')) { count(target); sfx(target.matches('.bars>div') ? 'grow' : 'count'); } else if (!target.matches('article>div')) sfx('rise'); } }, { rootMargin: '0px 0px -6% 0px' });
  const watch = () => { all(groups).forEach(e => { e.style.setProperty('--i', [...e.parentNode.children].indexOf(e) % 6); }); all(`${groups},${single}`).forEach(e => { if (!e.classList.contains('rise')) { e.classList.add('rise'); seen.observe(e); } }); };
  watch(); addEventListener('load', watch); // the bars are drawn by main.js

  // How far down the page you are, and which section the menu should mark
  const bar = document.createElement('i'); bar.id = 'far'; bar.setAttribute('aria-hidden', 'true'); document.body.append(bar);
  const links = all('nav a[href^="#"]').map(a => [a, document.querySelector(a.hash)]).filter(x => x[1]); let due = false;
  const scrolled = () => { due = false; const end = scrollY + innerHeight > root.scrollHeight - 60; for (const e of all('.rise:not(.in)')) if (end || e.getBoundingClientRect().bottom < 0) { seen.unobserve(e); e.classList.add('in'); } /* jumped past it, or at the very end */ bar.style.transform = `scaleX(${scrollY / Math.max(1, root.scrollHeight - innerHeight)})`; let on = null; for (const [a, s] of links) if (s.getBoundingClientRect().top < innerHeight * .5) on = a; for (const [a] of links) a.classList.toggle('here', a === on); };
  addEventListener('scroll', () => { if (!due) { due = true; requestAnimationFrame(scrolled); } }, { passive: true }); scrolled();
}

// The menu button on phones. Without this script the two main links simply stay in the bar
{
  const head = document.querySelector('header'), nav = head.querySelector('nav');
  if (nav.children.length > 3) {
    const buy = nav.querySelector('.buy').cloneNode(true), b = document.createElement('button'), set = open => { head.classList.toggle('shown', open); b.setAttribute('aria-expanded', open); b.textContent = open ? 'Close' : 'Menu'; };
    nav.id = 'nav'; buy.classList.add('quick'); b.type = 'button'; b.id = 'menu'; b.setAttribute('aria-controls', 'nav'); head.classList.add('menu'); nav.before(buy, b); set(false);
    b.onclick = () => set(!head.classList.contains('shown')); nav.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
    addEventListener('pointerdown', e => { if (!head.contains(e.target)) set(false); }); addEventListener('keydown', e => { if (e.key === 'Escape' && head.classList.contains('shown')) { set(false); b.focus(); } });
  }
}
