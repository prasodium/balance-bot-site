import * as THREE from 'three';
import { RoomEnvironment } from './assets/vendor/RoomEnvironment.js';
import { FILAMENT, PRINTED, SHOP, colorExtra, loadColors, money, saveColors } from './shop.js';

const $ = q => document.querySelector(q), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const still = matchMedia('(prefers-reduced-motion: reduce)');
const sfx = name => dispatchEvent(new CustomEvent('sfx', { detail: name })); // played by sound.js

// ---------- What happens while you scroll ----------
// Each part moves [right, forward, up] in mm, during step n of the scroll
const MOVES = {
  bow: [0, 0, 150, 1], band_screws: [0, 0, 128, 1], clamp: [0, 0, 104, 1], strap: [0, 0, 82, 1], band_nuts: [0, 0, 84, 1],
  cell: [0, 0, 62, 2], holder: [0, 0, 40, 2], fuse_main: [0, 0, 24, 2], fuse_middle: [0, 0, 24, 2], switch: [0, -52, 0, 2], protection: [0, -58, 0, 2],
  clip_screws: [0, 208, 0, 3], goggles: [0, 184, 0, 3], face_screws: [0, 172, 0, 3], button: [0, 158, 0, 3], mask: [0, 150, 0, 3], sensor: [0, 118, 0, 3], oled: [0, 118, 0, 3], light: [0, 118, 0, 3], clip: [0, 106, 0, 3], clip_left: [0, 106, 0, 3], clip_nuts: [0, 92, 0, 3], face_nuts: [0, 88, 0, 3],
  esp32: [0, 62, 42, 4], capacitor: [0, 62, 13, 4], driver: [0, 62, 13, 4], converter: [0, 62, 13, 4], imu: [0, 62, 13, 4], motor_fuses: [0, 62, 13, 4], pcb: [0, 62, -4, 4],
  bumper_nuts: [0, 0, -58, 5], bumpers: [0, 0, -104, 5], bumper_screws: [0, 0, -122, 5], caster_screws: [0, 0, -84, 5], caster: [0, 0, -132, 5],
  wheel: [66, 0, 0, 6], motor: [36, 0, -26, 6], motor_nuts: [0, 0, -4, 6], keel: [0, 0, -50, 6], motor_screws: [0, 0, -62, 6],
};
// yaw, pitch, distance, then the point she looks at: up, forward
const VIEWS = [[30, 12, 400, 58, 0], [36, 16, 690, 132, 0], [44, 18, 760, 132, 0], [54, 12, 860, 116, 74], [38, 26, 800, 118, 44], [17, 3, 720, -14, 0], [22, 4, 730, 8, 0], [50, 14, 1190, 76, 66], [-28, 12, 410, 58, 0]];
const LABELS = [[],
  [['bow', 'Bow'], ['clamp', 'Headband with ears'], ['strap', 'Battery strap'], ['band_screws[0]', 'M3 x 8 mm bolt']],
  [['cell[0]', 'Two 18650 cells'], ['holder', 'Battery holder'], ['fuse_main', '3 A fuse'], ['switch', 'Power switch'], ['protection', 'Protection board']],
  [['goggles', 'Glasses'], ['sensor', 'Distance sensor'], ['oled', '1.3 inch display'], ['mask', 'Face plate'], ['button', 'Button'], ['clip', 'Board clip']],
  [['esp32', 'ESP32-S3'], ['imu', 'Motion sensor'], ['driver', 'Motor driver'], ['converter', '5 V converter'], ['motor_fuses[0]', 'Motor fuses'], ['pcb', '5 x 7 cm board']],
  [['bumpers', 'Training paws'], ['caster[0]', 'Ball caster'], ['bumper_screws[0]', 'Two bolts']],
  [['wheel[0]', '44 mm wheel'], ['motor[0]', 'N20 motor, encoder'], ['keel', 'Motor cradle'], ['motor_screws[1]', 'Four bolts']],
  [['bow', 'Bow'], ['clamp', 'Headband'], ['cell[0]', 'Cells'], ['holder', 'Holder'], ['body', 'Frame'], ['esp32', 'ESP32-S3'], ['pcb', 'Circuit board'], ['mask', 'Face plate'], ['goggles', 'Glasses'], ['oled', 'Display'], ['wheel[0]', 'Wheel'], ['wheel[1]', 'Wheel'], ['motor[1]', 'Motor'], ['keel', 'Motor cradle'], ['bumpers', 'Paws'], ['caster[0]', 'Casters']], []];
const FEW = [0, 0, 0, ['sensor', 'oled'], ['esp32', 'imu', 'driver']]; // on a phone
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
    mesh.applyMatrix4(new THREE.Matrix4().fromArray(b.m)); mesh.castShadow = mesh.receiveShadow = true; mesh.userData.id = b.id; g.add(mesh);
    const [x, y, z, step] = MOVES[key] || [0, 0, 0, 0]; (key === 'wheel' ? rig : inner).add(g);
    parts[b.id] = { g, mesh, base: mesh.material, caster: key.startsWith('caster'), wheel: key === 'wheel', move: new THREE.Vector3(x * side, -y, z), step, mid: geo[b.s].boundingBox.getCenter(new THREE.Vector3()) };
  }
  // The display shows what the robot's own program writes on it
  const pic = document.createElement('canvas'); pic.width = 512; pic.height = 256; const cx = pic.getContext('2d'), tex = new THREE.CanvasTexture(pic); tex.colorSpace = THREE.SRGBColorSpace; let shown = '';
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(29.4, 14.7), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); screen.rotation.x = Math.PI / 2; screen.position.set(0, -1.75, 2.05); parts.oled.mesh.add(screen);
  const show = (a, b, c) => { const s = a + b + c; if (s === shown) return; shown = s; cx.fillStyle = '#07121d'; cx.fillRect(0, 0, 512, 256); cx.fillStyle = '#bfe6ff'; cx.font = '700 66px Arial, sans-serif'; cx.fillText(a, 10, 66); cx.font = '54px Arial, sans-serif'; cx.fillText(b, 10, 150); cx.fillText(c, 10, 232); tex.needsUpdate = true; };

  // ---------- State ----------
  let W = 0, H = 0, narrow = false, drawn = '';
  const size = () => { W = canvas.clientWidth; H = canvas.clientHeight; narrow = W <= 900 || W < H; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(W, H, false); drawn = ''; };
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
  $('#open').oninput = e => { look.goal = e.target.value / 100; }; $('#cast').onchange = () => { drawn = ''; };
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
  function paint(k, c) { coat[k] = c; skins[k].color.set(FILAMENT[c]); if (ready) { hopNow(); sfx('hop'); } rows[k].querySelectorAll('[type=radio]').forEach(q => q.checked = q.value === c); drawn = ''; saveColors(coat); $('#tag').textContent = `Full package in these colors: ${money(SHOP.price + colorExtra(coat))}`; }
  let ready = false; coat.forEach((c, k) => paint(k, c)); ready = true;
  $('#mix').onclick = () => { const n = Object.keys(FILAMENT); coat.forEach((_, k) => paint(k, n[Math.floor(Math.random() * n.length)])); }; $('#classic').onclick = () => PRINTED.forEach((p, k) => paint(k, p[2]));

  const ray = new THREE.Raycaster(); let drag = null;
  for (const grab of document.querySelectorAll('.grab')) {
  grab.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, far: 0 }; grab.setPointerCapture(e.pointerId); };
  grab.onpointermove = e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; look.yaw -= dx * .45; if (e.pointerType === 'mouse') look.pitch = clamp(look.pitch + dy * .35, -30, 80); };
  grab.onpointercancel = () => drag = null;
  grab.onpointerup = e => {
    if (drag && drag.far < 8) { ray.setFromCamera(new THREE.Vector2(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2), cam); const hit = ray.intersectObjects(Object.values(parts).filter(p => p.g.visible).map(p => p.mesh), false)[0]; if (grab.id !== 'grab') { const k = hit ? PRINTED.findIndex(p => p[1].includes(hit.object.userData.id)) : -1; if (k >= 0) { const n = Object.keys(FILAMENT); paint(k, n[(n.indexOf(coat[k]) + 1) % n.length]); } } else if (hit) { let i = partOf(hit.object.userData.id); if (i < 0) i = PARTS.length - 1; sfx('click'); if (i !== look.pick) pick(i); const b = list.children[i]; list.scrollTo({ top: b.offsetTop - list.offsetTop - 60, left: b.offsetLeft - list.offsetLeft - 20 }); } else if (look.pick != null) pick(look.pick); }
    drag = null;
  };
  grab.onkeydown = e => { const d = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[e.key]; if (d) { e.preventDefault(); look.yaw += d[0]; look.pitch = clamp(look.pitch + d[1], -30, 80); } };
  }

  // ---------- Draw ----------
  const v = new THREE.Vector3(), aim = (yaw, pitch, dist, up, fwd, sx, sy) => {
    const y = yaw * Math.PI / 180, p = pitch * Math.PI / 180, free = narrow ? Math.min(W / (H * .52), 1.15) : Math.min(W * .58 / H, 1.05), k = narrow ? 1.62 / Math.max(free, .5) * .92 : 1.02 / Math.max(free, .45); dist *= k;
    v.set(0, up, fwd); cam.position.set(v.x + Math.sin(y) * Math.cos(p) * dist, v.y + Math.sin(p) * dist, v.z + Math.cos(y) * Math.cos(p) * dist); cam.lookAt(v); cam.aspect = W / H; cam.setViewOffset(W, H, -W * sx, H * sy, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  };
  const place = (t, back = 0) => { // t: how far through the steps, back: how far reassembled
    for (const p of Object.values(parts)) { const e = p.step ? ease((t - p.step + .85) / .7) * (1 - back) : 0; p.g.position.copy(p.move).multiplyScalar(e); }
  };
  const pins = [];
  const label = (set, alpha) => {
    let i = 0; const rows = [];
    if (alpha > .02) for (const [id, text] of set) {
      if (narrow && !((FEW[Math.round(st)] || null)?.includes(id) ?? KEY.has(id))) continue; const p = parts[id]; if (!p.g.visible) continue;
      v.copy(p.mid); p.mesh.localToWorld(v).project(cam); rows.push({ text, x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H });
    }
    if (rows.length) {
      const lo = narrow ? 10 : W * .37 + W * .05 + 24, hi = W - 14, top = narrow ? 70 : 84, bot = narrow ? H * .5 : H - 24, gap = narrow ? 30 : 38; let mid = 0; rows.forEach(r => mid += r.x / rows.length);
      for (const side of [-1, 1]) {
        const c = rows.filter(r => (r.x < mid ? -1 : 1) === side).sort((a, b) => a.y - b.y); let y = top; c.forEach(r => { r.ly = Math.max(y, r.y - 10); y = r.ly + gap; }); let over = y - gap - bot; for (let k = c.length - 1; k >= 0 && over > 0; k--) { c[k].ly = Math.min(c[k].ly, bot - (c.length - 1 - k) * gap); }
        c.forEach(r => { r.side = side; r.lx = side < 0 ? lo : hi; });
      }
    }
    for (const r of rows) {
      let q = pins[i]; if (!q) { const el = document.createElement('span'), ln = document.createElementNS('http://www.w3.org/2000/svg', 'path'), dt = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); ln.setAttribute('stroke', '#161616'); ln.setAttribute('fill', 'none'); ln.setAttribute('stroke-width', 1.5); dt.setAttribute('r', 4); dt.setAttribute('fill', '#161616'); dt.setAttribute('stroke', '#fff'); dt.setAttribute('stroke-width', 1.5); svg.append(ln, dt); tags.append(el); q = pins[i] = { el, ln, dt }; }
      if (q.el.textContent !== r.text) { q.el.textContent = r.text; q.w = q.el.offsetWidth; q.h = q.el.offsetHeight; }
      const x = r.side < 0 ? r.lx : r.lx - q.w; q.el.style.transform = `translate(${x}px,${r.ly - q.h / 2}px)`; q.el.style.opacity = q.ln.style.opacity = q.dt.style.opacity = alpha; q.el.style.visibility = 'visible';
      q.ln.setAttribute('d', `M${r.side < 0 ? x + q.w : x} ${r.ly}L${r.x} ${r.y}`); q.dt.setAttribute('cx', r.x); q.dt.setAttribute('cy', r.y); i++;
    }
    for (; i < pins.length; i++) { const q = pins[i]; q.el.style.visibility = 'hidden'; q.ln.style.opacity = q.dt.style.opacity = 0; }
  };

  // She drops in and lands when the page opens, hops when she gets a new color, and turns a little towards the pointer
  let jump = null; const hopNow = () => { if (!still.matches) jump = { t: 0, drop: false }; }, eye = { x: 0, y: 0, gx: 0, gy: 0 };
  if (!still.matches && scrollY < innerHeight * .5) jump = { t: 0, drop: true };
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { eye.gx = e.clientX / innerWidth * 2 - 1; eye.gy = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
  const height = () => { // mm above the floor
    if (!jump) return 0; const t = jump.t; if (!jump.drop) { if (t > .55) { jump = null; return 0; } return t < .36 ? 16 * Math.sin(Math.PI * t / .36) : 4 * Math.sin(Math.PI * (t - .36) / .19); }
    if (t < .5) return 170 * (1 - (t / .5) ** 2); if (t < .82) return 26 * Math.sin(Math.PI * (t - .5) / .32); if (t < 1) return 6 * Math.sin(Math.PI * (t - .82) / .18); if (t > 2) jump = null; return 0;
  };
  let last = performance.now(), left = 0, clock = 0, heard = null, st = null, was = '';
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min((now - last) / 1000, .05); last = now; const zone = where(); if (!zone) { if (was) { label([], 0); was = ''; } return; }
    const mode = zone.dataset.mode; clock += dt; let t = 0, back = 0, casters = false, tip = 0, roll = 0, floorA = 1, set = [], alpha = 0, screenT = 0;
    if (jump) jump.t += dt; const up = height(), rock = jump ? (jump.drop ? (jump.t > .5 ? Math.exp(-(jump.t - .5) * 3) * Math.sin((jump.t - .5) * 13) * .1 : 0) : Math.sin(jump.t / .55 * Math.PI * 2) * .05) : 0;
    const g = still.matches ? 0 : 1 - Math.exp(-dt * 4); eye.x = Math.abs(eye.gx - eye.x) < .002 ? eye.gx : mix(eye.x, eye.gx, g); eye.y = Math.abs(eye.gy - eye.y) < .002 ? eye.gy : mix(eye.y, eye.gy, g);
    if (mode !== was) { was = mode; drawn = ''; if (mode === 'balance') { bot.log = []; } }
    const sx = narrow ? 0 : .19, sy = narrow ? .215 : 0;
    if (mode === 'hero' || mode === 'apart') {
      const goal = mode === 'hero' ? 0 : step(); st = st == null || still.matches || Math.abs(goal - st) > 2 ? goal : mix(st, goal, 1 - Math.exp(-dt * 9)); if (Math.abs(st - goal) < .0005) st = goal; t = st;
      back = ease((t - 7.1) / .8); const sway = still.matches || t > .6 ? 0 : (1 - ease(t / .5)) * (mode === 'hero' ? 1 : .6); tip = sway * (Math.sin(clock * 1.7) * .028 + Math.sin(clock * 2.9 + 1) * .012); roll = sway * Math.sin(clock * 1.7 - .5) * 5; screenT = tip;
      const i = Math.min(Math.floor(t), VIEWS.length - 2), f = ease(t - i), A = VIEWS[i], B = VIEWS[i + 1], c = A.map((a, k) => mix(a, B[k], f)); if (narrow) c[2] *= 1 + .12 * clamp(t) + .22 * ease((t - 4) / .8) * (1 - ease((t - 6) / .8)); const near0 = 1 - clamp(t * 2); c[0] -= eye.x * 12 * near0; c[1] += eye.y * 5 * near0; aim(...c, sx, sy);
      casters = t > 4.15 && back < .6; floorA = 1 - ease((t - 4.05) / .25) + back; const near = Math.round(t); if (near !== heard) { if (heard != null && mode === 'apart') sfx('part'); heard = near; } set = LABELS[near] || []; alpha = clamp(1 - Math.abs(t - near) * 3.2 + .35);
      if (mode === 'hero') alpha = 0;
    } else if (mode === 'balance') {
      left += dt; while (left > 1 / 480) { tick(1 / 480); left -= 1 / 480; } tip = bot.th; roll = bot.x * 1000; aim(62, 10, 490, 58, roll * .85, sx, sy); screenT = tip;
      bot.log.push([clock, bot.th]); while (bot.log[0][0] < clock - 6) bot.log.shift();
      $('#trace').innerHTML = `<path d="M0 55H400" stroke="#161616" stroke-opacity=".3" vector-effect="non-scaling-stroke"/><path d="M${bot.log.map(([a, b]) => `${(400 - (clock - a) / 6 * 400).toFixed(1)} ${(55 - b / .2094 * 48).toFixed(1)}`).join('L')}" fill="none" stroke="#2150a0" stroke-width="3" vector-effect="non-scaling-stroke"/>`;
      $('#tilt').textContent = (bot.th * 57.3).toFixed(1).replace('-0.0', '0.0'); $('#moved').textContent = Math.round(bot.x * 100) || 0;
    } else {
      look.open = still.matches ? look.goal : mix(look.open, look.goal, 1 - Math.exp(-dt * 8)); if (Math.abs(look.open - look.goal) < .001) look.open = look.goal; const o = mode === 'paint' ? 0 : look.open; t = 7; back = 1 - o; casters = mode === 'look' && $('#cast').checked; floorA = 1 - ease(o * 5);
      aim(look.yaw, look.pitch, mix(430, 1130, o), mix(58, 74, o), mix(0, 60, o), sx, sy);
    }
    if (mode !== 'balance') tip += rock;
    const sign = [mode, up, eye.x, eye.y, t, back, tip, roll, casters, look.pick, look.yaw, look.pitch, W, H, alpha].join(); if (sign === drawn) return; drawn = sign;
    place(t, back); lean.rotation.x = tip; rig.position.y = -roll; rig.position.z = up; const spin = roll / 22; // forward is minus y in the design
    for (const [id, p] of Object.entries(parts)) {
      if (p.wheel) { p.g.rotation.x = spin; p.g.position.z = 22 - 22 * Math.cos(spin); p.g.position.y = 22 * Math.sin(spin); }
      p.g.visible = !p.caster || casters; const dim = mode === 'look' && look.pick != null && (look.pick === PARTS.length - 1 ? !/screw|nut/.test(id) || p.caster : !PARTS[look.pick][1].includes(id)); p.mesh.material = dim ? ghost : p.base; p.mesh.castShadow = !dim; if (id === 'oled') screen.visible = !dim;
    }
    floor.material.opacity = .28 * clamp(floorA); floor.visible = floorA > .01; stripes.visible = mode === 'balance';
    show(mode === 'balance' && !bot.on ? 'Stopped' : 'Balancing', `Tilt ${(screenT * 57.3).toFixed(1).replace('-0.0', '0.0')}`, '7.9 V  PID');
    root.updateMatrixWorld(true); label(set, alpha); renderer.render(scene, cam);
  }
  requestAnimationFrame(frame);
}
