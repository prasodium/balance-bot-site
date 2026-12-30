// Sound effects, made in the browser, so there are no audio files. Other scripts ask for one with
// dispatchEvent(new CustomEvent('sfx', { detail: 'hop' })). Browsers allow sound only after the first tap or key press.
// or { detail: 'land:2' } to pass a number along. A page may still play from the start if the visitor just came from another page here.
let ctx, out, on = true; try { on = localStorage.getItem('sound') !== 'off'; } catch { }
// Lets main.js know whether a sound would be heard now: on, blocked by the browser until the first tap, or off
const tell = () => { document.documentElement.dataset.sound = !on || !ctx ? 'off' : ctx.state === 'running' ? 'on' : 'blocked'; };
const start = () => {
  if (!on) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  if (!ctx) { ctx = new A(); out = ctx.createGain(); out.gain.value = .55; const soft = ctx.createDynamicsCompressor(); out.connect(soft); soft.connect(ctx.destination); ctx.addEventListener('statechange', tell); }
  if (ctx.state !== 'running') ctx.resume().catch(() => { });
};
// Nothing may be lined up while the browser still blocks sound, or it would all play at once later
const allowed = () => on && ctx && ctx.state !== 'closed' && (ctx.state === 'running' || (navigator.userActivation?.hasBeenActive ?? false)) && !document.hidden;
const shape = (vol, t, len) => { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); g.connect(out); return g; };
const tone = (from, to, len, vol = .2, wait = 0, type = 'sine') => { const t = ctx.currentTime + .02 + wait, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len); o.connect(shape(vol, t, len)); o.start(t); o.stop(t + len + .02); };
let hiss; const air = (from, to, len, vol = .2, wait = 0) => {
  if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ctx.currentTime + .02 + wait, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = hiss; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len); s.connect(f); f.connect(shape(vol, t, len)); s.start(t); s.stop(t + len);
};
const SOUNDS = {
  click: () => tone(2100, 1700, .028, .13), // one small tick. Only her landing may sound heavy
  up: () => tone(2300, 2600, .03, .13),
  down: () => tone(1900, 1600, .03, .13),
  hop: (c = 0) => { const k = [1, .84, 1.26, 1.12, 1.5][c] || 1; tone(620 * k, 1240 * k, .13, .14); tone(1900 * k, 1600 * k, .03, .1, .34); }, // a chirp up, then a tick. Each color has its own pitch
  fall: () => { tone(1100, 260, .48, .13); air(2600, 700, .45, .1); },
  land: (n = 1) => { const k = 1 / n; tone(170, 48, .26, .62 * k); air(700, 180, .12, .4 * k); tone(1900, 1500, .03, .05 * k, .01, 'square'); if (n > 2) tone(660, 990, .14, .12, .12, 'triangle'); }, // the last bounce ends with a happy chirp
  push: () => { air(600, 2000, .22, .2); tone(520, 880, .14, .12); },
  off: () => tone(880, 330, .3, .13, 0, 'triangle'),
  on: () => { tone(260, 520, .16, .18, 0, 'triangle'); tone(520, 780, .16, .16, .12, 'triangle'); },
  part: (n = 1) => { const k = 1 + n * .07; tone(330 * k, 560 * k, .09, .17); air(2600, 1500, .05, .14); }, // a part comes off
  join: (n = 1) => { const k = 1 + n * .07; tone(560 * k, 330 * k, .08, .17); air(1500, 900, .05, .16, .05); },
  screw: () => { for (let i = 0; i < 6; i++) tone(1250 + i * 90, 1150 + i * 90, .025, .09, i * .1); tone(2100, 2300, .05, .1, .66); }, // a bolt going in
  whole: () => { [0, .08, .16, .24].forEach((w, i) => { tone(300 + i * 90, 240 + i * 80, .06, .16, w, 'triangle'); air(1800, 900, .04, .16, w); }); tone(784, 784, .22, .13, .34, 'triangle'); }, // back together
  rise: () => { air(500, 1300, .16, .07); tone(300, 420, .1, .05); },
  count: () => { for (let i = 0; i < 10; i++) tone(700 + i * 45, 700 + i * 45, .03, .05, .9 * (1 - (1 - i / 10) ** .5), 'triangle'); },
  grow: () => tone(220, 660, .7, .08, .1, 'triangle'),
  tap: () => tone(1150, 850, .06, .15), // she tips onto a paw
  slide: (n = 0) => tone(260 + n * 6, 260 + n * 6, .04, .09, 0, 'triangle'),
  turn: () => air(1900, 1300, .025, .12),
  ready: () => { tone(523, 523, .16, .16, 0, 'triangle'); tone(784, 784, .24, .16, .1, 'triangle'); },
  sent: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .28, .16, i * .09, 'triangle')),
  error: () => { tone(300, 280, .16, .18, 0, 'triangle'); tone(220, 200, .24, .18, .15, 'triangle'); },
};
// Her motors: one steady hum that follows how fast the wheels turn
let hum; const motor = speed => {
  if (!allowed() || ctx.state !== 'running') return; const k = Math.min(1, speed / 100); if (!hum && k < .03) return;
  if (!hum) { const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0; o.connect(f); f.connect(g); g.connect(out); o.start(); hum = { o, g }; }
  const t = ctx.currentTime; hum.o.frequency.setTargetAtTime(90 + k * 330, t, .04); hum.g.gain.setTargetAtTime(k < .03 ? 0 : .03 + k * .09, t, .05);
};
let calm = 0; const last = {}, REST = { rise: 160, count: 900, grow: 250, error: 400, slide: 45, turn: 45 }; // ms before the same sound may come again
const play = what => {
  const [name, n] = String(what).split(':'), num = n === undefined ? undefined : +n; if (name === 'motor') return motor(num || 0);
  if (!allowed() || !Object.hasOwn(SOUNDS, name)) return; const now = performance.now(); if (now < calm && /^(part|join|whole|rise|count|grow)$/.test(name)) return; if (now - (last[name] ?? -1e9) < (REST[name] || 70)) return; last[name] = now; SOUNDS[name](num);
};
addEventListener('sfx', e => play(e.detail));
start(); tell(); for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, start, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => { }); else start(); });

// What a press sounds like. An empty name means that the page's own script plays the sound
const PRESS = [['.step button:first-child', 'down'], ['.step button:last-child', 'up'], ['#pushF,#pushB', 'push'], ['#mix,#classic,#send,#sound,form>.btn', ''], ['button,.btn,.open,.files a,summary,nav a,.brand,.pick label', 'click']];
addEventListener('click', e => {
  const t = e.target; if (!t.closest || (t.closest('.pick label') && t.matches('input') === false)) return; // a label also clicks its input
  if (t.closest('#power')) return play(t.closest('#power').getAttribute('aria-pressed') === 'true' ? 'on' : 'off'); // the button has switched already
  const hit = PRESS.find(([q]) => t.closest(q)); if (hit?.[1]) play(hit[1]);
  if (t.closest('a[href^="#"]')) calm = performance.now() + 1200; // a jump down the page is one tick, not a tick for everything it passes
});

// Choosing something, and a form that isn't complete
addEventListener('change', e => { const t = e.target; if (t.matches('select')) play('up'); else if (t.type === 'checkbox') play(t.checked ? 'up' : 'down'); });
addEventListener('invalid', () => play('error'), true);

const b = document.createElement('button'); b.id = 'sound'; b.type = 'button';
b.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path class="waves" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/><path class="cross" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';
const mark = () => { b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', 'Sound'); b.title = on ? 'Sound is on' : 'Sound is off'; }; mark();
b.onclick = () => { on = !on; try { localStorage.setItem('sound', on ? 'on' : 'off'); } catch { } mark(); if (on) start(); tell(); if (out) out.gain.setTargetAtTime(on ? .55 : 0, ctx.currentTime, .01); if (on) play('on'); };
document.querySelector('header .quick, header nav').before(b);
