// Full-screen pages. From "And back together" on, a page that is SHOW of the way in glides in by itself and fills the screen. Stop before that, and the page you were on slides back.
// Taking her apart scrolls freely. People who ask for less motion get plain scrolling.
const SHOW = .3, GLIDE = 650, BACK = 380;
const root = document.documentElement;
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let glide = null, goal = null, cur = 0, soft = 12, wrote = -1, home = 0, raf = 0, idle = 0, hold = 0, lastT = 0, lastD = 0, steady = false, touching = false, source = '', wide = innerWidth, then = 0;

  // Where each page rests: from a (its top fills the screen) to b (its bottom does). Only pages longer than the screen have room between the two
  const rests = () => { const H = innerHeight, y = scrollY, end = root.scrollHeight, l = [...document.querySelectorAll('#apart,.page')].map(e => e.getBoundingClientRect().top + y);
    return l.map((t, i) => { const b = Math.max(i + 1 < l.length ? l[i + 1] - H : end - H, i + 1 < l.length ? t : 0); return { a: i ? Math.min(t, b) : -1, b }; }); };
  // Page i, and how much of the page after it is showing
  const locate = (y, R) => { for (let i = 0; i < R.length; i++) if (y <= R[i].b + 1) return !i || y >= R[i].a - 1 ? { i, f: 0 } : { i: i - 1, f: (y - R[i - 1].b) / (R[i].a - R[i - 1].b) }; return { i: R.length - 1, f: 0 }; };

  const write = y => { scrollTo({ top: y, behavior: 'instant' }); wrote = scrollY; };
  const lock = on => { root.style.overflow = on ? 'hidden' : ''; }; // stops a flick that is still rolling on a touch screen
  const stop = () => { if (glide?.lock) lock(false); glide = null; goal = null; };
  const go = (to, ms) => { clearTimeout(idle); goal = null; if (Math.abs(to - scrollY) < 1) return; if (source === 'touch') lock(true); glide = { from: scrollY, to, ms, t: 0, lock: source === 'touch' }; run(); };
  const run = () => { if (!raf) { then = performance.now(); raf = requestAnimationFrame(frame); } };
  function frame(now) {
    raf = 0; const dt = Math.min(Math.max(now - then, 0), 120); then = now;
    if (glide) {
      glide.t += dt; const k = Math.min(glide.t / glide.ms, 1), e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; write(glide.from + (glide.to - glide.from) * e);
      if (k === 1) { stop(); hold = now; check(); }
    } else if (goal != null) {
      cur += (goal - cur) * (1 - Math.exp(-dt / 1000 * soft)); if (Math.abs(goal - cur) < .6) { cur = goal; goal = null; } write(cur); if (!check() && goal == null) rest(Math.max(120, 460 - (now - lastT)));
    }
    if (glide || goal != null) run();
  }
  // The rule itself. Returns false while between two pages and not far enough yet
  function check() {
    const R = rests(), { i, f } = locate(scrollY, R); if (!f) { home = i; return true; }
    if (home <= i) { if (f >= SHOW) { go(R[i + 1].a, GLIDE); return true; } } else if (1 - f >= SHOW) { go(R[i].b, GLIDE); return true; }
    return false;
  }
  const settle = most => { if (glide || touching || goal != null) return; const R = rests(), { i, f } = locate(scrollY, R); if (!f) { home = i; return; } if (most) go(f < .5 ? R[i].b : R[i + 1].a, BACK); else if (!check()) go(home <= i ? R[i].b : R[i + 1].a, BACK); };
  const rest = ms => { clearTimeout(idle); idle = setTimeout(() => settle(), ms); };

  // Mouse wheel and trackpad. A list or menu under the pointer scrolls first
  const inner = e => { for (let n = e.target; n instanceof Element && n !== document.body; n = n.parentElement) if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY) && (e.deltaY > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 1 : n.scrollTop > 0)) return true; return false; };
  addEventListener('wheel', e => {
    if (e.ctrlKey || e.defaultPrevented || !e.cancelable || Math.abs(e.deltaX) >= Math.abs(e.deltaY) || root.classList.contains('greet') || inner(e)) return;
    e.preventDefault(); source = 'wheel'; const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1), now = performance.now(), gap = now - lastT, size = Math.abs(d), was = lastD; lastT = now; lastD = d; steady = size >= 40 && d === was;
    if (glide) return;
    // A trackpad keeps rolling after you let go. The rest of that same swipe must not push on to another page
    if (hold) { if (gap < 130 && d * was > 0 && size <= Math.abs(was) * 1.2 + 1 && (now - hold < (steady ? 260 : 1500) || size < 5)) return; hold = 0; }
    if (goal == null) cur = scrollY; goal = Math.min(Math.max((goal ?? cur) + d, 0), root.scrollHeight - innerHeight); soft = size >= 80 || e.deltaMode ? 13 : 45; run(); rest(460);
  }, { passive: false });

  // Fingers. The page follows the finger, and the rule counts from the moment it lets go
  addEventListener('touchstart', () => { stop(); clearTimeout(idle); touching = true; source = 'touch'; }, { passive: true });
  for (const n of ['touchend', 'touchcancel']) addEventListener(n, e => { if (e.touches.length) return; touching = false; if (!check()) rest(170); }, { passive: true });

  // Everything the browser scrolls itself: touch, some keys, links and the scroll bar
  let loose = 0; addEventListener('scroll', () => {
    if (glide || goal != null || Math.abs(scrollY - wrote) < 2) return; wrote = -1;
    if (source === 'touch') { if (!touching && !check()) rest(170); } else { const { i, f } = locate(scrollY, rests()); if (!f) home = i; loose = f ? performance.now() : 0; }
  }, { passive: true });
  addEventListener('pointermove', e => { if (loose && !e.buttons && e.pointerType === 'mouse' && performance.now() - loose > 250) { loose = 0; settle(true); } }, { passive: true });
  addEventListener('click', e => { if (e.target.closest?.('a[href^="#"]')) { stop(); source = 'link'; } }, true);

  // Keys go a page at a time, and step through a page that is longer than the screen
  addEventListener('keydown', e => {
    const k = e.key, on = e.target instanceof Element ? e.target : document.body; if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || root.classList.contains('greet') || on.closest('input,select,textarea,header')) return;
    if (k === 'Home' || k === 'End') { stop(); source = 'key'; return; } if (k === ' ' && on.closest('button,a')) return;
    const d = k === 'PageDown' || k === 'ArrowDown' || (k === ' ' && !e.shiftKey) ? 1 : k === 'PageUp' || k === 'ArrowUp' || k === ' ' ? -1 : 0; if (!d) return; source = 'key';
    const R = rests(), y = scrollY, { i, f } = locate(y, R); if (glide) { e.preventDefault(); return; } const big = k.startsWith('Arrow') ? 90 : innerHeight * .85, p = R[i];
    if (!f && !i && (d < 0 || y < p.b - 1)) { if (d > 0 && y + big > p.b) { e.preventDefault(); go(p.b, 250); } return; } // taking her apart: the browser scrolls
    e.preventDefault(); if (f) go(d > 0 ? R[i + 1].a : p.b, GLIDE); else if (d > 0 && y < p.b - 1) go(Math.min(y + big, p.b), 250); else if (d < 0 && y > p.a + 1) go(Math.max(y - big, p.a), 250); else if (R[i + d]) go(d > 0 ? R[i + 1].a : R[i - 1].b, GLIDE);
  });
  // Tab to a button on another page brings that whole page
  addEventListener('keyup', e => { if (e.key !== 'Tab') return; const p = document.activeElement?.closest('.page'); if (!p) return; const i = [...document.querySelectorAll('#apart,.page')].indexOf(p), q = rests()[i]; source = 'key'; if (scrollY < q.a - 1) go(q.a, BACK); else if (scrollY > q.b + 1) go(q.b, BACK); });

  // A new window size keeps the page you were on
  addEventListener('resize', () => { if (innerWidth === wide && matchMedia('(pointer:coarse)').matches) return; wide = innerWidth; if (!home) return; const q = rests()[home]; if (q) { stop(); write(Math.min(Math.max(scrollY, q.a), q.b)); } });
  home = locate(scrollY, rests()).i;
}
