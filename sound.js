// Sound effects, made in the browser, so there are no audio files. Other scripts ask for one with
// dispatchEvent(new CustomEvent('sfx', { detail: 'hop' })). Browsers allow sound only after the first tap or key press.
// or { detail: 'land:2' } to pass a number along. A page may still play from the start if the visitor just came from another page here.
let ctx, out, on = true; try { on = localStorage.getItem('sound') !== 'off'; } catch { }
const start = () => {
  if (!on) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  if (!ctx) { ctx = new A(); out = ctx.createGain(); out.gain.value = .55; const soft = ctx.createDynamicsCompressor(); out.connect(soft); soft.connect(ctx.destination); }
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
  click: () => tone(620, 430, .06, .16, 0, 'triangle'),
  up: () => tone(480, 760, .09, .18, 0, 'triangle'),
  down: () => tone(480, 310, .09, .18, 0, 'triangle'),
hop: (c = 0) => { const k = [1, .84, 1.26, 1.12, 1.5][c] || 1; tone(230 * k, 560 * k, .2, .22); tone(150, 70, .12, .3, .34); air(900, 300, .06, .12, .34); }, // jump, then land. Each color has its own pitch
  fall: () => { tone(1100, 260, .48, .13); air(2600, 700, .45, .1); },
  land: (n = 1) => { const k = 1 / n; tone(170, 48, .26, .62 * k); air(700, 180, .12, .4 * k); tone(1900, 1500, .03, .05 * k, .01, 'square'); if (n > 2) tone(660, 990, .14, .12, .12, 'triangle'); }, // the last bounce ends with a happy chirp
  push: () => { air(300, 1500, .28, .4); tone(170, 90, .2, .22); },
  off: () => tone(420, 90, .5, .2, 0, 'triangle'),
  on: () => { tone(260, 520, .16, .18, 0, 'triangle'); tone(520, 780, .16, .16, .12, 'triangle'); },
part: (n = 1) => { const k = 1 + n * .07; tone(330 * k, 560 * k, .09, .17); air(2600, 1500, .05, .14); }, // a part comes off
  join: (n = 1) => { const k = 1 + n * .07; tone(560 * k, 330 * k, .08, .17); air(1500, 900, .05, .16, .05); },
  whole: () => { [0, .08, .16, .24].forEach((w, i) => { tone(300 + i * 90, 240 + i * 80, .06, .16, w, 'triangle'); air(1800, 900, .04, .16, w); }); tone(784, 784, .22, .13, .34, 'triangle'); }, // back together
  rise: () => { air(500, 1300, .16, .07); tone(300, 420, .1, .05); },
  count: () => { for (let i = 0; i < 10; i++) tone(700 + i * 45, 700 + i * 45, .03, .05, .9 * (1 - (1 - i / 10) ** .5), 'triangle'); },
  grow: () => tone(220, 660, .7, .08, .1, 'triangle'),
  whoosh: () => air(350, 1700, .35, .28),
  tick: () => tone(1500, 1300, .02, .035),
  type: () => { tone(900, 700, .025, .05, 0, 'triangle'); air(3000, 2200, .02, .05); },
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
const last = {}, REST = { rise: 160, count: 900, grow: 250, error: 400, tick: 60, type: 30, slide: 45, turn: 45 }; // ms before the same sound may come again
const play = what => {
  const [name, n] = String(what).split(':'), num = n === undefined ? undefined : +n; if (name === 'motor') return motor(num || 0);
  if (!allowed() || !Object.hasOwn(SOUNDS, name)) return; const now = performance.now(); if (now - (last[name] ?? -1e9) < (REST[name] || 70)) return; last[name] = now; SOUNDS[name](num); if (name === 'land' && ctx.state === 'running') dispatchEvent(new Event('landheard'));
};
addEventListener('sfx', e => play(e.detail));
start(); for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, start, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => { }); else start(); });

// What a press sounds like. An empty name means that the page's own script plays the sound
const PRESS = [['.step button:first-child', 'down'], ['.step button:last-child', 'up'], ['#pushF,#pushB', 'push'], ['#mix,#classic,#send,#sound,form>.btn', ''], ['button,.btn,.open,.files a,summary,nav a,.brand,.pick label', 'click']];
addEventListener('click', e => {
  const t = e.target; if (!t.closest || (t.closest('.pick label') && t.matches('input') === false)) return; // a label also clicks its input
  if (t.closest('#power')) return play(t.closest('#power').getAttribute('aria-pressed') === 'true' ? 'on' : 'off'); // the button has switched already
  if (t.closest('a[href^="#"]')) play('whoosh');
  const hit = PRESS.find(([q]) => t.closest(q)); if (hit?.[1]) play(hit[1]);
});

// Pointing at something you can press, typing, choosing, and a form that isn't complete
let over = null; addEventListener('pointerover', e => { if (e.pointerType !== 'mouse' || !e.target.closest) return; const t = e.target.closest('button,.btn,nav a,.brand,.open,.files a,#paint label,.pick label,summary'); if (t && t !== over) play('tick'); over = t; }, { passive: true });
addEventListener('input', e => { const t = e.target; if (t.matches('textarea,input:not([type=range],[type=radio],[type=checkbox])')) play('type'); });
addEventListener('change', e => { const t = e.target; if (t.matches('select')) play('up'); else if (t.type === 'checkbox') play(t.checked ? 'up' : 'down'); });
addEventListener('invalid', () => play('error'), true);

const b = document.createElement('button'); b.id = 'sound'; b.type = 'button';
b.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path class="waves" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/><path class="cross" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';
const mark = () => { b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', 'Sound'); b.title = on ? 'Sound is on' : 'Sound is off'; }; mark();
b.onclick = () => { on = !on; try { localStorage.setItem('sound', on ? 'on' : 'off'); } catch { } mark(); if (on) start(); if (out) out.gain.setTargetAtTime(on ? .55 : 0, ctx.currentTime, .01); if (on) play('on'); };
document.querySelector('header nav').before(b);
