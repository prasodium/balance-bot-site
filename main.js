import * as THREE from 'three';
import { RoomEnvironment } from './assets/vendor/RoomEnvironment.js';
import { STEPS } from './build-steps.js';
import { FILAMENT, PRINTED, SHOP, colorExtra, loadColors, money, saveColors } from './shop.js';

const $ = q => document.querySelector(q), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const still = matchMedia('(prefers-reduced-motion: reduce)');
const sfx = name => dispatchEvent(new CustomEvent('sfx', { detail: name })); // played by sound.js

// ---------- What happens while you scroll ----------
// Each part moves [right, forward, up] in mm, during step n of the scroll
const MOVES = {
  bow: [0, 0, 90, 1], band_screws: [0, 0, 77, 1], clamp: [0, 0, 62, 1], strap: [0, 0, 49, 1], band_nuts: [0, 0, 50, 1],
  cell: [0, 0, 38, 2], holder: [0, 0, 25, 2], fuse_main: [0, 0, 15, 2], fuse_middle: [0, 0, 15, 2], switch: [0, -32, 0, 2], protection: [0, -36, 0, 2],
  clip_screws: [0, 125, 0, 3], goggles: [0, 110, 0, 3], face_screws: [0, 103, 0, 3], button: [0, 95, 0, 3], mask: [0, 90, 0, 3], sensor: [0, 71, 0, 3], oled: [0, 71, 0, 3], light: [0, 71, 0, 3], clip: [0, 64, 0, 3], clip_left: [0, 64, 0, 3], clip_nuts: [0, 55, 0, 3], face_nuts: [0, 53, 0, 3],
  esp32: [0, 50, 34, 4], capacitor: [0, 50, 10, 4], driver: [0, 50, 10, 4], converter: [0, 50, 10, 4], imu: [0, 50, 10, 4], motor_fuses: [0, 50, 10, 4], pcb: [0, 50, -3, 4],
  bumper_nuts: [0, 0, -36, 5], bumpers: [0, 0, -64, 5], bumper_screws: [0, 0, -76, 5], caster_screws: [0, 0, -52, 5], caster: [0, 0, -82, 5],
  wheel: [45, 0, 0, 6], motor: [24, 0, -18, 6], motor_nuts: [0, 0, -3, 6], keel: [0, 0, -34, 6], motor_screws: [0, 0, -42, 6],
};
// yaw and pitch of the camera for each step. The distance is worked out from the screen, so that she fills it
const VIEWS = [[30, 12], [36, 16], [128, 22], [54, 14], [40, 32], [28, 8], [34, 8], [48, 16], [-28, 12]];
const LABELS = [[],
  [['bow', 'Bow'], ['clamp', 'Headband with ears'], ['strap', 'Battery strap'], ['band_screws[0]', 'M3 x 8 mm bolt']],
  [['cell[0]', 'Two 18650 cells'], ['holder', 'Battery holder'], ['fuse_main', '3 A fuse'], ['switch', 'Power switch'], ['protection', 'Protection board']],
  [['goggles', 'Glasses'], ['sensor', 'Distance sensor'], ['oled', '1.3 inch display'], ['mask', 'Face plate'], ['button', 'Button'], ['clip', 'Board clip']],
  [['esp32', 'ESP32-S3'], ['imu', 'Motion sensor'], ['driver', 'Motor driver'], ['converter', '5 V converter'], ['motor_fuses[0]', 'Motor fuses'], ['pcb', '5 x 7 cm board']],
  [['bumpers', 'Training paws'], ['caster[0]', 'Ball caster'], ['bumper_screws[0]', 'Two bolts']],
  [['wheel[0]', '44 mm wheel'], ['motor[0]', 'N20 motor, encoder'], ['keel', 'Motor cradle'], ['motor_screws[1]', 'Four bolts']],
  [['bow', 'Bow'], ['clamp', 'Headband'], ['cell[0]', 'Cells'], ['holder', 'Holder'], ['body', 'Frame'], ['esp32', 'ESP32-S3'], ['pcb', 'Circuit board'], ['mask', 'Face plate'], ['goggles', 'Glasses'], ['oled', 'Display'], ['wheel[0]', 'Wheel'], ['motor[0]', 'Motor'], ['keel', 'Motor cradle'], ['bumpers', 'Paws'], ['caster[0]', 'Casters']], []];
const FEW = [0, 0, 0, ['sensor', 'oled'], ['esp32', 'imu', 'driver'], 0, 0, ['bow', 'cell[0]', 'mask', 'esp32', 'wheel[0]', 'motor[0]', 'body', 'bumpers']]; // on a phone
const KEY = new Set(['bow', 'clamp', 'cell[0]', 'mask', 'esp32', 'oled', 'sensor', 'goggles', 'body', 'wheel[0]', 'motor[0]', 'motor[1]', 'keel', 'bumpers', 'caster[0]', 'holder', 'imu', 'driver', 'switch', 'strap', 'pcb']);

// ---------- The parts list ----------
const PARTS = [
  ['Frame', ['body'], 'Printed, white', 'One thin shell with two floors: the circuit board slides into the lower one, and the battery sits on the upper one.'],
  ['Face plate', ['mask'], 'Printed, white', 'Holds the display and the distance sensor. It hooks onto the frame, then two bolts hold it.'],
  ['Motor cradle', ['keel'], 'Printed, white', 'Each gearbox drops into its own sleeve, so a motor can\'t slide or twist.'],
  ['Bow', ['bow'], 'Printed, white', 'Clips onto either ear. Its only job is to look good.'],
  ['Headband with ears', ['clamp'], 'Printed, black', 'Presses the cells into their holder.'],
  ['Training paws', ['bumpers'], 'Printed, black', 'Catch her at 12 degrees while she learns. They have pockets for the casters.'],
  ['Glasses', ['goggles'], 'Printed, black', 'Frames her two eyes, and shares its bolts with the board clips.'],
  ['Board clips', ['clip', 'clip_left'], 'Printed, black, 2 pieces', 'Hold the display and the sensor against the back of the face.'],
  ['ESP32-S3', ['esp32'], 'Bought', 'Her computer. It reads the sensors, decides 200 times a second, and runs the phone page.'],
  ['MPU6050 motion sensor', ['imu'], 'Bought', 'Feels the lean and how fast it changes. It sits exactly between the wheels.'],
  ['Motor driver', ['driver'], 'Bought, TB6612', 'Turns the ESP32\'s small signals into power for the motors.'],
  ['N20 motors', ['motor[0]', 'motor[1]'], 'Bought, 2 pieces', '6 V, about 500 turns a minute. The encoder at the back counts how far each wheel has turned.'],
  ['Wheels', ['wheel[0]', 'wheel[1]'], 'Bought, 2 pieces', '44 mm across and 18 mm wide. They push onto the motor\'s D-shaped shaft.'],
  ['Distance sensor', ['sensor'], 'Bought, HC-SR04', 'Her eyes. It measures distance with sound you can\'t hear.'],
  ['Display', ['oled'], 'Bought, 1.3 inch OLED', 'Shows what she\'s doing, her tilt, the battery and the mode. It needs four wires.'],
  ['Circuit board', ['pcb'], 'Bought, 5 x 7 cm perfboard', 'One whole single-sided board. Nothing is cut.'],
  ['5 V converter', ['converter'], 'Bought, MP1584EN', 'Makes a steady 5 V from the battery.'],
  ['Capacitor', ['capacitor'], 'Bought, 470 uF', 'Fills in when both motors pull at once.'],
  ['Motor fuses', ['motor_fuses[0]', 'motor_fuses[1]'], 'Bought, 2 pieces', 'Resettable. A backup if a motor stays blocked.'],
  ['18650 cells', ['cell[0]', 'cell[1]'], 'Bought, 2 pieces', 'About 8.4 V together when full. Charge them outside the robot.'],
  ['Battery holder', ['holder'], 'Bought', 'Takes both cells side by side. It drops between low ribs on the upper floor.'],
  ['Battery fuses', ['fuse_main', 'fuse_middle'], 'Bought, 3 A and 0.5 A', 'Sit right at the holder and protect the wires after them.'],
  ['Protection board', ['protection'], 'Bought, for 2 cells', 'Meant to cut off if the cells are drained too far or shorted.'],
  ['Battery strap', ['strap'], 'Bought', 'A second hold on the cells.'],
  ['Switch', ['switch'], 'Bought', 'Clicks in at the back.'],
  ['Button', ['button'], 'Bought', 'Starts and stops her. Hold it for 3 seconds to set the balance point.'],
  ['Light', ['light'], 'Bought', 'Shows her state in color.'],
  ['Ball casters', ['caster[0]', 'caster[1]', 'caster_screws[0]', 'caster_screws[1]', 'caster_screws[2]', 'caster_screws[3]'], 'Bought, 2 pieces', 'Only for car mode. They sit 0.3 mm above the lowest point of the wheels.'],
  ['Bolts and nuts', [], 'Bought, 12 of each', 'All the same: M3 x 8 mm. One tool builds the whole body.'],
];

// ---------- Pictures that need no 3D ----------
{
  const T = [['Stand still for 10 seconds', 300, 300], ['Get up from a paw', 300, 300], ['Recover from a 0.2 m/s knock', 295, 300], ['Recover from a 0.4 m/s knock', 149, 275], ['Drive at 0.25 m/s', 276, 295]];
  $('#bars').innerHTML = T.map(([n, p, c]) => `<div><h4>${n}</h4>${[['PID', p, '#fff'], ['CNN', c, '#ffb0cd']].map(([k, v, h]) => `<div class="bar"><span>${k}</span><div><i style="width:${v / 3}%;background:${h}"></i></div><b>${v}</b></div>`).join('')}</div>`).join('');
  let s = ''; const col = (x, n, r, gap, fill) => Array.from({ length: n }, (_, i) => { const y = 150 + (i - (n - 1) / 2) * gap; s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`; return y; });
  const link = (x1, a, x2, b) => { for (const p of a) for (const q of b) s += `<path d="M${x1} ${p}L${x2} ${q}" stroke="#fff" stroke-opacity=".16"/>`; };
  const sig = ['Tilt', 'Turning speed', 'Distance from spot', 'Speed error', 'Last command'], ys = sig.map((_, i) => 70 + i * 40);
  sig.forEach((n, r) => { s += `<text x="150" y="${ys[r] + 5}" text-anchor="end">${n}</text>`; for (let i = 0; i < 16; i++) s += `<rect x="${164 + i * 15}" y="${ys[r] - 6}" width="12" height="12" rx="3" fill="#ffb0cd" opacity="${(.25 + .75 * i / 15).toFixed(2)}"/>`; });
  const Y = (n, g) => Array.from({ length: n }, (_, i) => 150 + (i - (n - 1) / 2) * g);
  link(404, ys, 520, Y(8, 26)); link(520, Y(8, 26), 670, Y(8, 26)); link(670, Y(8, 26), 820, Y(16, 16)); link(820, Y(16, 16), 960, [150]);
  col(520, 8, 9, 26, '#fff'); col(670, 8, 9, 26, '#fff'); col(820, 16, 6, 16, '#fff'); col(960, 1, 17, 0, '#ffb0cd');
  [[284, 'Last 16 moments'], [520, '8 filters'], [670, '8 filters'], [820, '16 neurons'], [1010, 'Motor correction']].forEach(([x, t]) => s += `<text x="${x}" y="316" text-anchor="middle">${t}</text>`);
  const hop = (x1, a, x2, b, d) => { for (let i = 0; i < 6; i++) s += `<path class="spark" style="animation-delay:${(d + (i % 3) * .7).toFixed(2)}s" pathLength="100" d="M${x1} ${a[i * 5 % a.length]}L${x2} ${b[(i * 3 + 1) % b.length]}"/>`; };
  hop(404, ys, 520, Y(8, 26), 0); hop(520, Y(8, 26), 670, Y(8, 26), .35); hop(670, Y(8, 26), 820, Y(16, 16), .7); hop(820, Y(16, 16), 960, [150], 1.05);
  $('#net').innerHTML = `<g font-size="16" fill="#fff" font-family="Figtree,sans-serif">${s}</g>`;
}

// ---------- 3D ----------
const canvas = $('#stage'), svg = $('#lines'), tags = $('#labels'), load = $('#load');
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { }
if (!renderer) flat(); else start().catch(e => { console.error(e); flat(); });
function flat() { load.innerHTML = 'The 3D view can\'t run in this browser, so here is a picture. <img src="assets/robot.png" alt="The robot: white face, black glasses with blue eyes, bow, two black wheels" style="width:100%;border-radius:18px;margin-top:10px">'; canvas.remove(); svg.remove(); tags.remove(); $('#balance').remove(); $('#look').remove(); $('#colors').remove(); }

async function start() {
  const [info, bin] = await Promise.all([fetch('assets/model/robot.json').then(r => { if (!r.ok) throw r.status; return r.json(); }), fetch('assets/model/robot.bin').then(async r => {
    if (!r.ok) throw r.status; if (!r.body) return r.arrayBuffer();
    const rd = r.body.getReader(), a = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; a.push(value); n += value.length; load.textContent = `Loading the 3D model, ${Math.round(n / 1024)} of about 750 KB`; }
    return new Blob(a).arrayBuffer();
  })]);
  load.textContent = '';
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 20, 4000);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .55;
  const sun = new THREE.DirectionalLight('#fff', 2.3); sun.position.set(-160, 340, 260); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -260, right: 260, top: 260, bottom: -260, near: 50, far: 800 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .4; scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.ShadowMaterial({ opacity: .28, color: '#7a1f45' })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  // Stripes on the floor, so you can see her move when you push her
  const stripes = new THREE.Group(); for (let i = -60; i <= 60; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(260, i % 5 ? 1.5 : 4), new THREE.MeshBasicMaterial({ color: '#f389b3', toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.set(0, -.3, i * 20); stripes.add(m); } scene.add(stripes);

  // Design axes (right, back, up in mm) to screen axes. Everything but the wheels tips around the axle
  const root = new THREE.Group(); root.rotation.x = -Math.PI / 2; scene.add(root);
  const rig = new THREE.Group(); root.add(rig); const lean = new THREE.Group(); lean.position.z = 22; rig.add(lean); const inner = new THREE.Group(); inner.position.z = -22; lean.add(inner);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .52, metalness: .04, side: THREE.DoubleSide }), steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .75 });
  const ghost = new THREE.MeshStandardMaterial({ color: '#5b2a3d', transparent: true, opacity: .1, depthWrite: false, roughness: 1 });
  const geo = info.shapes.map(s => {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(s.n * 3), rgb = new Float32Array(s.n * 3), p = new Uint16Array(bin, s.p, s.n * 4), c = new Uint8Array(bin, s.c, s.n * 4), k = new THREE.Color(), seen = {};
    for (let i = 0; i < s.n; i++) { for (let j = 0; j < 3; j++) pos[i * 3 + j] = s.lo[j] + p[i * 4 + j] / 65535 * s.size; const h = c[i * 4] << 16 | c[i * 4 + 1] << 8 | c[i * 4 + 2]; (seen[h] ??= k.setHex(h).toArray()).forEach((v, j) => rgb[i * 3 + j] = v); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(bin, s.m, s.n * 4), 4), 3, 0, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, s.i, s.t), 1)); g.computeBoundingBox(); return g;
  });
  const parts = {};
  for (const b of info.bodies) {
    const key = b.id.replace(/\[\d\]/, ''), side = b.id.endsWith('[1]') ? -1 : 1, mesh = new THREE.Mesh(geo[b.s], /screw|nut/.test(b.id) ? steel : mat), g = new THREE.Group();
    mesh.applyMatrix4(new THREE.Matrix4().fromArray(b.m)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.id = b.id; g.add(mesh);
    const [x, y, z, step] = MOVES[key] || [0, 0, 0, 0]; (key === 'wheel' ? rig : inner).add(g);
    parts[b.id] = { g, mesh, base: mesh.material, caster: key.startsWith('caster'), wheel: key === 'wheel', move: new THREE.Vector3(x * side, -y, z), step, mid: geo[b.s].boundingBox.getCenter(new THREE.Vector3()) };
  }
  // The display shows what the robot's own program writes on it
  const pic = document.createElement('canvas'); pic.width = 512; pic.height = 256; const cx = pic.getContext('2d'), tex = new THREE.CanvasTexture(pic); tex.colorSpace = THREE.SRGBColorSpace; let shown = '';
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(29.4, 14.7), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); screen.rotation.x = Math.PI / 2; screen.position.set(0, -1.75, 2.05); parts.oled.mesh.add(screen);
  const show = (a, b, c) => { const s = a + b + c; if (s === shown) return; shown = s; cx.fillStyle = '#07121d'; cx.fillRect(0, 0, 512, 256); cx.fillStyle = '#bfe6ff'; cx.font = '700 66px Arial, sans-serif'; cx.fillText(a, 10, 66); cx.font = '54px Arial, sans-serif'; cx.fillText(b, 10, 150); cx.fillText(c, 10, 232); tex.needsUpdate = true; };

  // ---------- State ----------
  let cams = null, plans = {}, W = 0, H = 0, narrow = false, drawn = '';
  const size = () => { W = canvas.clientWidth; H = canvas.clientHeight; narrow = W <= 900 || W < H; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(W, H, false); drawn = ''; cams = null; plans = {}; };
  addEventListener('resize', size); size();
  const zones = [...document.querySelectorAll('.three')], apart = $('#apart'), cards = [...apart.children];
  const where = () => { let best = null, top = 0; for (const z of zones) { const r = z.getBoundingClientRect(), v = Math.min(r.bottom, H) - Math.max(r.top, 0); if (v > top) { top = v; best = z; } } return best; };
  const step = () => { // which card is in the middle, with fractions between two cards
    const c = cards.map(a => { const r = a.getBoundingClientRect(); return (r.top + r.bottom) / 2; }), m = H / 2; if (m <= c[0]) return 0; for (let i = 1; i < c.length; i++) if (m < c[i]) return i - 1 + (m - c[i - 1]) / (c[i] - c[i - 1]); return c.length - 1; };

  // A balancing robot in one line of physics: leaning speeds the fall up, driving under it slows the fall down
  const bot = { th: 0, w: 0, x: 0, v: 0, on: true, log: [] };
  const tick = dt => {
    const L = .06, lim = 12 * Math.PI / 180, down = Math.abs(bot.th) >= lim - 1e-4; let a = 0;
    if (bot.on) a = clamp(40 * bot.th + 4.2 * bot.w + 5 * bot.v + 5 * clamp(bot.x, -.12, .12), -7, 7); else a = clamp(-bot.v * 6, -7, 7);
    bot.w += (9.81 * Math.sin(bot.th) - a * Math.cos(bot.th)) / L * dt; bot.th += bot.w * dt; bot.v += a * dt; bot.x += bot.v * dt;
    if (Math.abs(bot.th) >= lim) { bot.th = Math.sign(bot.th) * lim; if (bot.w * bot.th > 0) bot.w *= -.15; if (!bot.on && down && Math.abs(bot.w) < .2) bot.w = 0; }
  };
  const push = d => { bot.w += d * (bot.on ? 2.8 : 2.5); };
  $('#pushF').onclick = () => push(1); $('#pushB').onclick = () => push(-1);
  $('#power').onclick = e => { bot.on = !bot.on; if (!bot.on && Math.abs(bot.th) < .02) bot.w += .25; e.target.textContent = bot.on ? 'Switch off' : 'Switch on'; e.target.setAttribute('aria-pressed', bot.on); };

  // Look closer
  const look = { yaw: 34, pitch: 14, open: 0, goal: 0, pick: null }, list = $('#list'), box = $('#info');
  const partOf = id => PARTS.findIndex(p => p[1].includes(id));
  const pick = i => {
    look.pick = i === look.pick ? null : i; const p = PARTS[look.pick]; box.textContent = '';
    if (p) { const b = document.createElement('b'); b.textContent = p[0]; box.append(b, p[2] + '. ' + p[3]); if (p[1].some(id => id.startsWith('caster'))) $('#cast').checked = true; } else box.textContent = 'Nothing picked. Pick a part and the others fade.';
    [...list.children].forEach((b, k) => b.setAttribute('aria-pressed', k === look.pick)); drawn = '';
  };
  PARTS.forEach((p, i) => { const b = document.createElement('button'), n = document.createElement('i'); n.textContent = p[2].split(',')[0]; b.append(p[0], n); b.onclick = () => pick(i); list.append(b); }); pick(null);
  $('#open').oninput = e => { look.goal = e.target.value / 100; sfx('slide:' + e.target.value); }; $('#cast').onchange = () => { drawn = ''; };
  // Colors: each printed part gets a material of its own
  const coat = loadColors(), skins = PRINTED.map(p => { const m = new THREE.MeshStandardMaterial({ roughness: .52, metalness: .04, side: THREE.DoubleSide }); p[1].forEach(id => parts[id].mesh.material = parts[id].base = m); return m; });
  const rows = PRINTED.map(([name], k) => {
    const f = document.createElement('fieldset'), l = document.createElement('legend'), d = document.createElement('div'); l.textContent = name; f.append(l, d);
    for (const n of Object.keys(FILAMENT)) {
      const w = document.createElement('label'), q = document.createElement('input'), i = document.createElement('i'); w.title = n; q.setAttribute('aria-label', `${name}: ${n}`);
      q.type = 'radio'; q.name = 'part' + k; q.value = n; i.style.background = FILAMENT[n]; q.onchange = () => paint(k, n);
      w.append(q, i); d.append(w);
    }
    $('#paint').append(f); return f;
  });
  function paint(k, c) { coat[k] = c; skins[k].color.set(FILAMENT[c]); if (ready) { hopNow(); sfx('hop:' + Object.keys(FILAMENT).indexOf(c)); } rows[k].querySelectorAll('[type=radio]').forEach(q => q.checked = q.value === c); drawn = ''; saveColors(coat); $('#tag').textContent = `Full package in these colors: ${money(SHOP.price + colorExtra(coat))}`; }
  let ready = false; coat.forEach((c, k) => paint(k, c)); ready = true;
  $('#mix').onclick = () => { const n = Object.keys(FILAMENT); coat.forEach((_, k) => paint(k, n[Math.floor(Math.random() * n.length)])); }; $('#classic').onclick = () => PRINTED.forEach((p, k) => paint(k, p[2]));

  const ray = new THREE.Raycaster(); let drag = null;
  for (const grab of document.querySelectorAll('.grab')) {
  grab.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, far: 0 }; grab.setPointerCapture(e.pointerId); };
  grab.onpointermove = e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; look.yaw -= dx * .45; if (e.pointerType === 'mouse') look.pitch = clamp(look.pitch + dy * .35, -30, 80); };
  grab.onpointercancel = () => drag = null;
  grab.onpointerup = e => {
    if (drag && drag.far < 8) { ray.setFromCamera(new THREE.Vector2(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2), cam); const hit = ray.intersectObjects(Object.values(parts).filter(p => p.g.visible).map(p => p.mesh), false)[0]; if (was === 'build') { /* only turning here */ } else if (grab.id !== 'grab') { const k = hit ? PRINTED.findIndex(p => p[1].includes(hit.object.userData.id)) : -1; if (k >= 0) { const n = Object.keys(FILAMENT); paint(k, n[(n.indexOf(coat[k]) + 1) % n.length]); } } else if (hit) { let i = partOf(hit.object.userData.id); if (i < 0) i = PARTS.length - 1; sfx('click'); if (i !== look.pick) pick(i); const b = list.children[i]; list.scrollTo({ top: b.offsetTop - list.offsetTop - 60, left: b.offsetLeft - list.offsetLeft - 20 }); } else if (look.pick != null) pick(look.pick); }
    drag = null;
  };
  grab.onkeydown = e => { const d = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[e.key]; if (d) { e.preventDefault(); look.yaw += d[0]; look.pitch = clamp(look.pitch + d[1], -30, 80); } };
  }

  // ---------- Draw ----------
  const v = new THREE.Vector3(), aim = (yaw, pitch, dist, x, y, z, cx, cy) => { // cx, cy: where on the screen the point she looks at should be
    const a = yaw * Math.PI / 180, p = pitch * Math.PI / 180; v.set(x, y, z);
    cam.position.set(x + Math.sin(a) * Math.cos(p) * dist, y + Math.sin(p) * dist, z + Math.cos(a) * Math.cos(p) * dist); cam.lookAt(v); cam.aspect = W / H; cam.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  };
  const place = (t, back = 0) => { // t: how far through the steps, back: how far reassembled
    const near = 1 - .38 * ease((t - 2.2) / .8); // the top pieces come closer again once they've been shown
    for (const p of Object.values(parts)) { const e = p.step ? ease((t - p.step + .85) / .7) * (1 - back) : 0; p.g.position.copy(p.move).multiplyScalar(p.step < 3 ? e * near : e); }
  };
  // The free part of the screen: beside the text, or above it on a phone
  const room = (box, side = 0) => {
    const edge = Math.max(W * .05, 16), top = narrow ? 64 : 78;
    if (narrow) { const y1 = box ? clamp(H - box.offsetHeight - 26, H * .3, H * .7) : H * .55; return [12 + side, top, W - 12 - side, y1]; }
    return [edge + (box ? box.offsetWidth : 430) + 30 + side, top, W - 28 - side, H - 26];
  };
  const rest = () => { for (const p of Object.values(parts)) p.g.quaternion.identity(); lean.rotation.x = 0; rig.position.set(0, 0, 0); for (const p of Object.values(parts)) if (p.wheel) p.g.rotation.x = 0; };
  const corners = (t, back, casters) => { place(t, back); root.updateMatrixWorld(true); const out = []; for (const p of Object.values(parts)) if (!p.caster || casters) { const b = p.mesh.geometry.boundingBox; for (let k = 0; k < 8; k++) out.push(new THREE.Vector3(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).applyMatrix4(p.mesh.matrixWorld)); } return out; };
  const fit = (pts, yaws, pitch, [x0, y0, x1, y1]) => { // the closest camera that still shows every point. With one yaw it also centers them
    const F = H / 2 / Math.tan(cam.fov * Math.PI / 360), at = new THREE.Box3().setFromPoints(pts).getCenter(new THREE.Vector3()), q = new THREE.Vector3(), P = pitch * Math.PI / 180; let d = 700;
    const axes = yaws.map(a => { a *= Math.PI / 180; const n = new THREE.Vector3(Math.sin(a) * Math.cos(P), Math.sin(P), Math.cos(a) * Math.cos(P)), r = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)); return [n, r, new THREE.Vector3().crossVectors(n, r)]; });
    for (let turn = 0; turn < 12; turn++) {
      let s = 0; for (const [n, r, u] of axes) {
        let l = 1e9, h = -1e9, b = 1e9, t = -1e9; for (const p of pts) { q.copy(p).sub(at); const k = F / Math.max(d - q.dot(n), 40), X = q.dot(r) * k, Y = q.dot(u) * k; l = Math.min(l, X); h = Math.max(h, X); b = Math.min(b, Y); t = Math.max(t, Y); }
        if (axes.length === 1) { at.addScaledVector(r, (l + h) / 2 * d / F).addScaledVector(u, (b + t) / 2 * d / F); s = Math.max((h - l) / (x1 - x0), (t - b) / (y1 - y0)); } else s = Math.max(s, 2 * Math.max(-l, h) / (x1 - x0), 2 * Math.max(-b, t) / (y1 - y0));
      }
      d *= s;
    }
    return [d, at.x, at.y, at.z, (x0 + x1) / 2, (y0 + y1) / 2];
  };
  const backAt = t => ease((t - 7.1) / .8), withCasters = t => t > 4.15 && backAt(t) < .6;
  const measure = () => {
    rest(); const pad = narrow ? 34 : clamp(W * .06, 40, 110), all = corners(7, 1, false), open = corners(7, 0, true), round = [0, 45, 90, 135], pane = id => $('#' + id + ' .pane');
    cams = { steps: VIEWS.map(([yaw, pitch], i) => [yaw, pitch, ...fit(corners(i, backAt(i), withCasters(i)), [yaw], pitch, room(i ? narrow ? cards[i].firstElementChild : null : $('.intro'), i && i < 8 ? pad : 8))]), balance: fit(all, [62], 10, room(pane('balance'), narrow ? 30 : 90)), look: fit(all, round, 14, room(pane('look'), 10)), open: fit(open, round, 14, room(pane('look'))), paint: fit(all, round, 14, room(pane('colors'), 10)) };
  };

  // ---------- Names with pointers ----------
  // For each step, draw every part once in a color of its own. That shows which pixels belong to it, so the pointer
  // ends on a spot you can really see, and the name goes in the nearest empty place
  const pins = []; document.fonts?.ready.then(() => { plans = {}; cams = null; drawn = ''; });
  const pin = i => { let q = pins[i]; if (!q) { const el = document.createElement('span'), ln = document.createElementNS('http://www.w3.org/2000/svg', 'path'), dt = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); ln.setAttribute('stroke', '#161616'); ln.setAttribute('fill', 'none'); ln.setAttribute('stroke-width', 2); dt.setAttribute('r', 4.5); dt.setAttribute('fill', '#161616'); dt.setAttribute('stroke', '#fff'); dt.setAttribute('stroke-width', 2); svg.append(ln, dt); tags.append(el); q = pins[i] = { el, ln, dt }; } return q; };
  const write = (q, text) => { if (q.el.textContent !== text) { q.el.textContent = text; q.w = q.el.offsetWidth; q.h = q.el.offsetHeight; } };
  const ids = Object.keys(parts), flatMat = ids.map((_, i) => new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB((i + 1) / 255, 0, 0, THREE.LinearSRGBColorSpace), side: THREE.DoubleSide, toneMapped: false })), caster = new THREE.Raycaster();
  const plan = (names, pose, view, box) => { // names: [part id, text]. pose: puts the parts where they are then
    const G = 3, gw = Math.ceil(W / G), gh = Math.ceil(H / G), target = new THREE.WebGLRenderTarget(gw, gh), px = new Uint8Array(gw * gh * 4), keep = [floor.visible, stripes.visible, screen.visible];
    pose(); ids.forEach((id, i) => { parts[id].mesh.material = flatMat[i]; }); floor.visible = stripes.visible = screen.visible = false; aim(...view); root.updateMatrixWorld(true);
    renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(target, 0, 0, gw, gh, px); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = true; target.dispose();
    ids.forEach(id => { parts[id].mesh.material = parts[id].base; }); [floor.visible, stripes.visible, screen.visible] = keep;
    const at = (x, y) => x < 0 || y < 0 || x >= gw || y >= gh ? 0 : px[((gh - 1 - y) * gw + x) * 4], sum = new Uint32Array((gw + 1) * (gh + 1)); // sum: how many covered pixels are above and left
    for (let y = 0; y < gh; y++) for (let x = 0, line = 0; x < gw; x++) { line += at(x, y) ? 1 : 0; sum[(y + 1) * (gw + 1) + x + 1] = sum[y * (gw + 1) + x + 1] + line; }
    const covered = (x0, y0, x1, y1) => { [x0, x1] = [x0, x1].map(a => clamp(Math.round(a / G), 0, gw)); [y0, y1] = [y0, y1].map(a => clamp(Math.round(a / G), 0, gh)); const w = gw + 1; return (sum[y1 * w + x1] - sum[y0 * w + x1] - sum[y1 * w + x0] + sum[y0 * w + x0]) / Math.max(1, (x1 - x0) * (y1 - y0)); };
    const out = [], R = room(box); let left = narrow ? 8 : R[0] - 14, right = W - 10, top = narrow ? 62 : 74, bottom = narrow ? R[3] + 8 : H - 14;
    for (const [id, text] of names) {
      const me = ids.indexOf(id) + 1, own = []; let mx = 0, my = 0;
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) if (at(x, y) === me) { own.push([x, y]); mx += x; my += y; } if (own.length < 3) continue; mx /= own.length; my /= own.length;
      let spot = null, low = 1e9; for (const [x, y] of own) { let edge = 0; for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (at(x + a, y + b) !== me) edge++; const c = Math.hypot(x - mx, y - my) + edge * 5; if (c < low) { low = c; spot = [x, y]; } }
      const X = (spot[0] + .5) * G, Y = (spot[1] + .5) * G; caster.setFromCamera(new THREE.Vector2(X / W * 2 - 1, 1 - Y / H * 2), cam); const hit = caster.intersectObject(parts[id].mesh, false)[0];
      out.push({ id, text, X, Y, local: hit ? parts[id].mesh.worldToLocal(hit.point.clone()) : parts[id].mid.clone() });
    }
    const cross = (a, b) => { const s = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return s(a[0], a[1], b[0]) !== s(a[0], a[1], b[1]) && s(b[0], b[1], a[0]) !== s(b[0], b[1], a[1]); };
    const done = []; out.forEach((r, i) => {
      const q = pin(i); write(q, r.text); let low = 1e9;
      for (let dy = -240; dy <= 240; dy += 12) for (let dx = -330; dx <= 330; dx += 11) {
        const x0 = r.X + dx - q.w / 2, y0 = r.Y + dy - q.h / 2, x1 = x0 + q.w, y1 = y0 + q.h; if (x0 < left || x1 > right || y0 < top || y1 > bottom) continue;
        const e = [clamp(r.X, x0, x1), clamp(r.Y, y0, y1)], far = Math.hypot(e[0] - r.X, e[1] - r.Y); if (far < 16 || far > low) continue;
        if (done.some(o => x0 < o.box[2] + 6 && x1 > o.box[0] - 6 && y0 < o.box[3] + 6 && y1 > o.box[1] - 6)) continue;
        const over = covered(x0 - 5, y0 - 5, x1 + 5, y1 + 5); let c = far + (over ? 260 + over * 500 : 0); if (c >= low) continue;
        const wire = [[r.X, r.Y], e]; for (const o of done) if (cross(wire, o.wire)) c += 180; for (const o of out) if (o !== r && (Math.hypot(o.X - (x0 + x1) / 2, (o.Y - (y0 + y1) / 2) * 2) < q.w / 2 + 10)) c += 200;
        for (const o of done) { const s = [[[o.box[0], o.box[1]], [o.box[2], o.box[3]]], [[o.box[0], o.box[3]], [o.box[2], o.box[1]]]]; if (s.some(k => cross(wire, k))) c += 260; const b = [[[x0, y0], [x1, y1]], [[x0, y1], [x1, y0]]]; if (b.some(k => cross(o.wire, k))) c += 260; }
        if (c < low) { low = c; r.dx = x0 - r.X; r.dy = y0 - r.Y; r.box = [x0, y0, x1, y1]; r.wire = wire; }
      }
      if (r.box) done.push(r);
    });
    return done;
  };
  const label = (rows, alpha) => {
    let i = 0;
    if (alpha > .02) for (const r of rows) {
      const q = pin(i++), p = parts[r.id]; write(q, r.text); v.copy(r.local); p.mesh.localToWorld(v).project(cam); const X = (v.x + 1) / 2 * W, Y = (1 - v.y) / 2 * H, x = X + r.dx, y = Y + r.dy, a = alpha * (r.fade ? r.fade() : 1);
      q.el.style.transform = `translate(${x}px,${y}px)`; q.el.style.opacity = q.ln.style.opacity = q.dt.style.opacity = a; q.el.style.visibility = 'visible';
      q.ln.setAttribute('d', `M${clamp(X, x + 6, x + q.w - 6)} ${clamp(Y, y + 6, y + q.h - 6)}L${X} ${Y}`); q.dt.setAttribute('cx', X); q.dt.setAttribute('cy', Y);
    }
    for (; i < pins.length; i++) { const q = pins[i]; q.el.style.visibility = 'hidden'; q.ln.style.opacity = q.dt.style.opacity = 0; }
  };

  // ---------- Building her step by step ----------
  const all = name => Array.isArray(name) ? name.flatMap(all) : ids.filter(id => id === name || id.startsWith(name + '[')), vec = a => new THREE.Vector3(...a), HOLD = 1.5, BEAT = 1.3; // seconds before the first part moves, and for each move
  const mids = Object.fromEntries(ids.map(id => { const m = parts[id].mesh; m.updateMatrix(); return [id, parts[id].mid.clone().applyMatrix4(m.matrix)]; }));
  const steps = STEPS.map(s => ({ ...s, have: all(s.have), aside: s.hold && { ids: all(s.hold[0]), off: vec(s.hold[1]) }, beats: s.add.map(b => b.map(([name, off, text, how]) => ({ ids: all(name), off: vec(off), text, turn: how === 'screw', slide: Array.isArray(how) ? vec(how) : null }))), end: HOLD + s.add.length * BEAT }));
  const strands = new THREE.Group(); inner.add(strands); let strung = -1;
  const string = n => { // the wires of one step, drawn simply: which part goes to which
    if (n === strung) return; strung = n; for (const w of [...strands.children]) { w.geometry.dispose(); w.material.dispose(); strands.remove(w); } const s = steps[n]; if (!s) return; let k = 0;
    const lay = (points, c, r) => strands.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, false, 'catmullrom', .2), 48, r, 6), new THREE.MeshStandardMaterial({ color: c, roughness: .6 }))), low = parts.pcb.mesh.geometry.boundingBox.clone().applyMatrix4(parts.pcb.mesh.matrix).min.z - 1;
    (s.under || []).forEach(([from, to, c], i) => { const a = mids[from], b = mids[to], o = (i - 3) * 2.6, z = low + .2; lay([new THREE.Vector3(a.x + o * .8, a.y, z), new THREE.Vector3(a.x + o * .8, a.y + (b.y - a.y) * .5 + o, z), new THREE.Vector3(b.x + o * .7, a.y + (b.y - a.y) * .5 + o, z), new THREE.Vector3(b.x + o * .7, b.y + (a.y === b.y ? 3 : 0), z)], c, n === 6 ? .8 : .5); });
    (s.tails || []).forEach(([x, c], i) => { const y = 21, z = low + 3; lay([new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + 5, z + 9), new THREE.Vector3(x, y + 15, z + 13 + i % 3 * 2), new THREE.Vector3(x * .95, y + 24, z + 7 + i % 3 * 3)], c, .7); });
    for (const [from, to, colors] of s.wires || []) colors.forEach((c, i) => {
      const a = mids[from].clone(), b = mids[to].clone(), side = (i - (colors.length - 1) / 2) * 2.6; if (from === 'pcb') a.set(b.x * .5 + side + (k > 3 ? 8 : -4), -21, a.z + 1.5); else a.set(a.x - 9 + i * 16, a.y + 2, a.z + 6); b.x += side; if (s.aside?.ids.includes(to)) b.add(s.aside.off).add(new THREE.Vector3(0, 3, 0)); else b.y -= 3;
      const up = 12 + (k++ % 4) * 2, far = a.distanceTo(b) * .35, line = new THREE.CatmullRomCurve3([a, a.clone().add(new THREE.Vector3(0, from === 'pcb' ? -far * .5 : far * .3, up * .7)), a.clone().lerp(b, .6).add(new THREE.Vector3(0, 0, up)), b]);
      strands.add(new THREE.Mesh(new THREE.TubeGeometry(line, 32, .7, 6), new THREE.MeshStandardMaterial({ color: c, roughness: .6 })));
    });
  };
  const pose = (n, time) => { // everything of step n, this many seconds into it
    rest(); place(0); for (const p of Object.values(parts)) p.g.visible = false; const s = steps[n]; for (const id of s.have) parts[id].g.visible = true;
    if (s.aside) for (const id of s.aside.ids) { parts[id].g.visible = true; parts[id].g.position.copy(s.aside.off); }
    s.beats.forEach((b, k) => { const u = clamp((time - HOLD - k * BEAT) / (BEAT - .12)); for (const m of b) for (const id of m.ids) {
      const g = parts[id].g, far = 1 - ease(m.slide ? u / .72 : u); g.visible = true; g.position.copy(m.off).multiplyScalar(far); if (m.slide) g.position.addScaledVector(m.slide, 1 - ease((u - .72) / .28));
      if (m.turn) { const c = mids[id], axis = m.off.clone().normalize(); g.quaternion.setFromAxisAngle(axis, far * -14); g.position.add(c).sub(c.clone().applyQuaternion(g.quaternion)); }
    } });
    if (s.title.includes('pin sockets') && time > s.end + .6) { const off = ease((time - s.end - .6) / .8); parts.esp32.g.position.z = 46 * off; } // the ESP32 comes off again
  };
  const make = { n: 0, t: 0, auto: false, cam: null, yaw: 0, pitch: 0 }, bpane = $('#assemble .pane'), last1 = steps.length - 1;
  const seenPoints = () => { root.updateMatrixWorld(true); const out = []; for (const p of Object.values(parts)) if (p.g.visible) { const b = p.mesh.geometry.boundingBox; for (let k = 0; k < 8; k++) out.push(new THREE.Vector3(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).applyMatrix4(p.mesh.matrixWorld)); } return out; };
  const viewOf = n => cams['build' + n] ??= (() => { const s = steps[n]; pose(n, 0); const pts = seenPoints(); pose(n, s.end); pts.push(...seenPoints()); const f = fit(pts, [s.view[0]], s.view[1], room(bpane, narrow ? 26 : clamp(W * .06, 40, 110))); f[0] = Math.max(f[0], 240); return [...s.view, ...f]; })();
  const namesOf = n => plans['build' + n] ??= (() => { const s = steps[n], own = new Map(), names = s.beats.flatMap((b, k) => b.filter(m => m.text).map(m => { const id = m.ids[0]; own.set(id, k); return [id, m.text]; })); if (!names.length) return []; const rows = plan(names, () => pose(n, still.matches ? 99 : 0), viewOf(n), bpane); for (const r of rows) r.fade = () => still.matches ? 1 : clamp((HOLD + (own.get(r.id) + .5) * BEAT - make.t) / .4); return rows; })();
  const go = (n, auto = false) => {
    make.n = clamp(n, 0, last1); make.t = still.matches ? 99 : 0; make.beat = 0; make.auto = auto; make.yaw = look.yaw; make.pitch = look.pitch; const s = steps[make.n];
    $('#bcount').textContent = `Step ${make.n + 1} of ${steps.length}: ${s.part.toLowerCase()}`; $('#btitle').textContent = s.title; $('#btext').textContent = s.text; $('#bcare').textContent = s.care || ''; $('#bcare').hidden = !s.care;
    $('#brange').value = make.n + 1; $('#bback').disabled = !make.n; $('#bnext').textContent = make.n === last1 ? 'Start again' : 'Next'; $('#bplay').textContent = auto ? 'Pause' : 'Play all'; $('#bplay').setAttribute('aria-pressed', auto);
    $('#bmore').href = 'https://github.com/prasodium/balance-bot/blob/main/docs/build.md#' + `${make.n + 1}. ${s.title}`.toLowerCase().replace(/[^\w\- ]/g, '').replace(/ /g, '-'); drawn = '';
  };
  $('#brange').max = steps.length; $('#brange').oninput = e => { go(e.target.value - 1); sfx('slide:' + e.target.value * 3); }; $('#bback').onclick = () => go(make.n - 1); $('#bnext').onclick = () => go(make.n === last1 ? 0 : make.n + 1);
  $('#bplay').onclick = () => { if (make.auto) { make.auto = false; $('#bplay').textContent = 'Play all'; $('#bplay').setAttribute('aria-pressed', false); } else go(make.n === last1 ? 0 : make.n, true); }; go(0);

  // She drops in and lands when the page opens, hops when she gets a new color, and turns a little towards the pointer
  let jump = null; const hopNow = () => { if (!still.matches) jump = { t: 0, drop: false }; }, eye = { x: 0, y: 0, gx: 0, gy: 0 };
  // She drops in by herself when the page opens. It starts once drawing runs smoothly: wait counts a few steady frames first
  const BEATS = [0, .5, .89, 1.08]; if (!still.matches && scrollY < innerHeight * .5) jump = { t: 0, drop: true, beat: 0, wait: 4 };
  addEventListener('click', e => { if (was !== 'hero' || (jump?.drop && jump.t < 1.1) || e.target.closest?.('a,button')) return; hopNow(); sfx('hop'); });
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { eye.gx = e.clientX / innerWidth * 2 - 1; eye.gy = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
  const height = () => { // mm above the floor
    if (!jump) return 0; const t = jump.t; if (!jump.drop) { if (t > .55) { jump = null; return 0; } return t < .36 ? 16 * Math.sin(Math.PI * t / .36) : 4 * Math.sin(Math.PI * (t - .36) / .19); }
    const arc = (from, long, high) => { const u = (t - from) / long; return 4 * high * u * (1 - u); }; // one gravity for the fall and both bounces, so it flows
    if (t < .5) return 170 * (1 - (t / .5) ** 2); if (t < .89) return arc(.5, .39, 26); if (t < 1.08) return arc(.89, .19, 6); if (t > 2) jump = null; return 0;
  };
  let last = performance.now(), left = 0, clock = 0, heard = null, lying = false, level = 0, turned = look.yaw, st = null, was = '';
  // On a phone the text is below her. It fades away as it starts to move up, so it never covers her
  const texts = [$('#top'), ...cards, ...document.querySelectorAll('.tall')].map(e => [e, e.querySelector('.intro,.pane') || e.firstElementChild, '']);
  const fade = () => { for (const q of texts) { const up = narrow ? H - 24 - q[1].getBoundingClientRect().bottom : 0, o = clamp(1 - up / 80).toFixed(2); if (o === q[2]) continue; q[2] = o; q[0].style.opacity = o === '1.00' ? '' : o; q[0].style.visibility = o === '0.00' ? 'hidden' : ''; } };
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min((now - last) / 1000, .05); last = now; fade(); const zone = where(); if (!zone) { if (was) { sfx('motor:0'); label([], 0); was = ''; } return; }
    const mode = zone.dataset.mode; clock += dt; let t = 0, back = 0, casters = false, tip = 0, roll = 0, floorA = 1, set = [], alpha = 0, view, screenT = 0;
    if (!cams) { measure(); drawn = ''; }
    if (jump?.wait > 0) jump.wait -= dt < .034 ? 1 : .34; else if (jump) jump.t += dt; if (jump?.drop && !(jump.wait > 0)) while (jump.beat < 4 && jump.t >= BEATS[jump.beat]) { sfx(jump.beat ? 'land:' + jump.beat : 'fall'); jump.beat++; }
    const up = height(), rock = jump ? (jump.drop ? (jump.t > .5 ? Math.exp(-(jump.t - .5) * 3) * Math.sin((jump.t - .5) * 13) * .1 : 0) : Math.sin(jump.t / .55 * Math.PI * 2) * .05) : 0;
    const g = still.matches ? 0 : 1 - Math.exp(-dt * 4); eye.x = Math.abs(eye.gx - eye.x) < .002 ? eye.gx : mix(eye.x, eye.gx, g); eye.y = Math.abs(eye.gy - eye.y) < .002 ? eye.gy : mix(eye.y, eye.gy, g);
    if (mode !== was) { sfx('motor:0'); was = mode; drawn = ''; if (mode === 'balance') { bot.log = []; } }
    if (mode === 'hero' || mode === 'apart') {
      const goal = mode === 'hero' ? 0 : step(); st = st == null || still.matches || Math.abs(goal - st) > 2 ? goal : mix(st, goal, 1 - Math.exp(-dt * 9)); if (Math.abs(st - goal) < .0005) st = goal; t = st;
      back = backAt(t); const sway = still.matches || t > .6 ? 0 : (1 - ease(t / .5)) * (mode === 'hero' ? 1 : .6); tip = sway * (Math.sin(clock * 1.7) * .028 + Math.sin(clock * 2.9 + 1) * .012); roll = sway * Math.sin(clock * 1.7 - .5) * 5; screenT = tip;
      const i = Math.min(Math.floor(t), VIEWS.length - 2), f = ease(t - i), A = cams.steps[i], B = cams.steps[i + 1], c = A.map((a, k) => mix(a, B[k], f)); const near0 = 1 - clamp(t * 2); c[0] -= eye.x * 12 * near0; c[1] += eye.y * 5 * near0; view = c;
      casters = withCasters(t); floorA = 1 - ease((t - 4.05) / .25) + back; const near = Math.round(t); if (near !== heard) { if (heard != null && (mode === 'apart' || near === 0)) sfx(near === 8 && heard < 8 ? 'whole' : (near > heard ? 'part:' : 'join:') + near); heard = near; } if (LABELS[near]?.length && mode === 'apart') set = plans[near] ??= plan(LABELS[near].filter(([id]) => !narrow || (FEW[near] ? FEW[near].includes(id) : KEY.has(id))), () => { rest(); place(near, backAt(near)); for (const p of Object.values(parts)) p.g.visible = !p.caster || withCasters(near); }, cams.steps[near], narrow ? cards[near].firstElementChild : null); alpha = clamp(1 - Math.abs(t - near) * 3.2 + .35);
      if (mode === 'hero') alpha = 0;
    } else if (mode === 'balance') {
      left += dt; while (left > 1 / 480) { tick(1 / 480); left -= 1 / 480; } tip = bot.th; roll = bot.x * 1000; { const b = cams.balance; view = [62, 10, b[0], b[1], b[2], b[3] + roll * .85, b[4], b[5]]; } screenT = tip;
      sfx('motor:' + Math.round(Math.abs(bot.v) * 160)); const flat = Math.abs(bot.th) > .2; if (flat && !lying) sfx('tap'); lying = flat; // she tips onto a paw
      bot.log.push([clock, bot.th]); while (bot.log[0][0] < clock - 6) bot.log.shift();
      $('#trace').innerHTML = `<path d="M0 55H400" stroke="#161616" stroke-opacity=".3" vector-effect="non-scaling-stroke"/><path d="M${bot.log.map(([a, b]) => `${(400 - (clock - a) / 6 * 400).toFixed(1)} ${(55 - b / .2094 * 48).toFixed(1)}`).join('L')}" fill="none" stroke="#2150a0" stroke-width="3" vector-effect="non-scaling-stroke"/>`;
      $('#tilt').textContent = (bot.th * 57.3).toFixed(1).replace('-0.0', '0.0'); $('#moved').textContent = Math.round(bot.x * 100) || 0;
    } else if (mode === 'build') {
      const s = steps[make.n]; make.t += dt; while (make.beat < s.beats.length && make.t >= HOLD + make.beat * BEAT + (s.beats[make.beat][0].turn ? .15 : BEAT - .3)) { sfx(s.beats[make.beat][0].turn ? 'screw' : 'join:' + (make.beat + 1)); make.beat++; }
      if (s.done && make.beat === 0 && make.t > .5) { make.beat = 1; sfx('whole'); }
      if (make.auto && make.t > s.end + 2.6 + s.text.length * .012) { if (make.n < last1) go(make.n + 1, true); else { make.auto = false; $('#bplay').textContent = 'Play all'; $('#bplay').setAttribute('aria-pressed', false); } }
      const goal = viewOf(make.n); make.cam = !make.cam || still.matches || make.cam.length !== goal.length ? [...goal] : make.cam.map((a, k) => { const b = mix(a, goal[k], 1 - Math.exp(-dt * 5)); return Math.abs(b - goal[k]) < .01 ? goal[k] : b; }); view = [...make.cam]; view[0] += look.yaw - make.yaw; view[1] = clamp(view[1] + look.pitch - make.pitch, -80, 80);
      if (Math.abs(look.yaw - turned) > 12) { turned = look.yaw; sfx('turn'); } set = namesOf(make.n); alpha = clamp((make.t - .15) / .3); floorA = steps[make.n].floor && view[1] > 0 ? 1 : 0;
    } else {
      if (mode === 'look') { const n = Math.round(look.open * 7); if (n !== level) { sfx(n ? (n > level ? 'part:' : 'join:') + n : 'whole'); level = n; } } // the slider takes her apart and puts her together
      if (Math.abs(look.yaw - turned) > 12) { turned = look.yaw; sfx('turn'); }
      look.open = still.matches ? look.goal : mix(look.open, look.goal, 1 - Math.exp(-dt * 8)); if (Math.abs(look.open - look.goal) < .001) look.open = look.goal; const o = mode === 'paint' ? 0 : look.open; t = 7; back = 1 - o; casters = mode === 'look' && $('#cast').checked; floorA = 1 - ease(o * 5);
      view = [look.yaw, look.pitch, ...(mode === 'paint' ? cams.paint : cams.look.map((a, k) => mix(a, cams.open[k], o)))];
    }
    if (mode !== 'balance') tip += rock;
 aim(...view);
    const sign = [mode, up, eye.x, eye.y, t, back, tip, roll, casters, look.pick, look.yaw, look.pitch, W, H, alpha, view.map(a => a.toFixed(2)), mode === 'build' ? make.n + ':' + Math.min(make.t, steps[make.n].end + 2) : ''].join(); if (sign === drawn) return; drawn = sign;
    strands.visible = mode === 'build'; if (mode !== 'build') for (const p of Object.values(parts)) p.g.quaternion.identity(); place(t, back); lean.rotation.x = tip; rig.position.y = -roll; rig.position.z = up; const spin = roll / 22; // forward is minus y in the design
    for (const [id, p] of Object.entries(parts)) {
      if (p.wheel) { p.g.rotation.x = spin; p.g.position.z = 22 - 22 * Math.cos(spin); p.g.position.y = 22 * Math.sin(spin); }
      p.g.visible = !p.caster || casters; const dim = mode === 'look' && look.pick != null && (look.pick === PARTS.length - 1 ? !/screw|nut/.test(id) || p.caster : !PARTS[look.pick][1].includes(id)); p.mesh.material = dim ? ghost : p.base; p.mesh.castShadow = !dim; if (id === 'oled') screen.visible = !dim;
    }
    if (mode === 'build') { pose(make.n, make.t); string(make.n); }
    floor.material.opacity = .28 * clamp(floorA); floor.visible = floorA > .01; stripes.visible = mode === 'balance';
    if (mode === 'build' && !steps[make.n].done) show('', '', ''); else show(mode === 'balance' && !bot.on ? 'Stopped' : 'Balancing', `Tilt ${(screenT * 57.3).toFixed(1).replace('-0.0', '0.0')}`, '7.9 V  PID');
    root.updateMatrixWorld(true); label(set, alpha); renderer.render(scene, cam);
  }
  requestAnimationFrame(frame);
}
