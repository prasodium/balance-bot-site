// Sound effects, made in the browser, so there are no audio files. Other scripts ask for one with
// dispatchEvent(new CustomEvent('sfx', { detail: 'hop' })). Browsers allow sound only after the first tap or key press.
let ctx, out, on = true; try { on = localStorage.getItem('sound') !== 'off'; } catch { }
const start = () => {
  if (!on) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  if (!ctx) { ctx = new A(); out = ctx.createGain(); out.gain.value = .55; const soft = ctx.createDynamicsCompressor(); out.connect(soft); soft.connect(ctx.destination); }
  if (ctx.state === 'suspended') ctx.resume().catch(() => { });
};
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
  hop: () => { tone(230, 560, .2, .22); tone(150, 70, .12, .3, .34); air(900, 300, .06, .12, .34); }, // jump, then land
  push: () => { air(300, 1500, .28, .4); tone(170, 90, .2, .22); },
  off: () => tone(420, 90, .5, .2, 0, 'triangle'),
  on: () => { tone(260, 520, .16, .18, 0, 'triangle'); tone(520, 780, .16, .16, .12, 'triangle'); },
  part: () => { tone(330, 520, .07, .13); air(2400, 1500, .04, .08); }, // a part comes off
  ready: () => { tone(523, 523, .16, .16, 0, 'triangle'); tone(784, 784, .24, .16, .1, 'triangle'); },
  sent: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .28, .16, i * .09, 'triangle')),
  error: () => { tone(300, 280, .16, .18, 0, 'triangle'); tone(220, 200, .24, .18, .15, 'triangle'); },
};
const last = {};
const play = name => { if (!on || !ctx || ctx.state === 'closed' || !Object.hasOwn(SOUNDS, name)) return; const now = performance.now(); if (now - (last[name] ?? -1e9) < 70) return; last[name] = now; SOUNDS[name](); };
addEventListener('sfx', e => play(e.detail));
for (const type of ['pointerdown', 'click', 'keydown']) addEventListener(type, start, { capture: true, passive: true });

// What a press sounds like. An empty name means that the page's own script plays the sound
const PRESS = [['.step button:first-child', 'down'], ['.step button:last-child', 'up'], ['#pushF,#pushB', 'push'], ['#mix,#classic,#send,#sound,form>.btn', ''], ['button,.btn,summary,nav a,.brand,.pick label', 'click']];
addEventListener('click', e => {
  const t = e.target; if (!t.closest || (t.closest('.pick label') && t.matches('input') === false)) return; // a label also clicks its input
  if (t.closest('#power')) return play(t.closest('#power').getAttribute('aria-pressed') === 'true' ? 'on' : 'off'); // the button has switched already
  const hit = PRESS.find(([q]) => t.closest(q)); if (hit?.[1]) play(hit[1]);
});

const b = document.createElement('button'); b.id = 'sound'; b.type = 'button';
b.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path class="waves" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/><path class="cross" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';
const mark = () => { b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', 'Sound'); b.title = on ? 'Sound is on' : 'Sound is off'; }; mark();
b.onclick = () => { on = !on; try { localStorage.setItem('sound', on ? 'on' : 'off'); } catch { } mark(); if (on) { start(); play('on'); } };
document.querySelector('header nav').before(b);
