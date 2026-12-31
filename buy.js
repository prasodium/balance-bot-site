import { COLOR_EXTRA, COUPONS, ELECTRONICS, FILAMENT, LANDS, PARTS, PRINTED, SHOP, basePrice, chosenLand, cleanCode, colorExtra, couponOff, findCoupon, guessLand, isExtra, loadColors, money as cash, partPrice, saveLand, terms } from './shop.js';
const $ = q => document.querySelector(q), f = $('#f'), open = !!(SHOP.form || SHOP.email), colors = loadColors(); let quote = null;
const sfx = name => dispatchEvent(new CustomEvent('sfx', { detail: name })); // played by sound.js
const el = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; };
if (!open) $('#state').textContent = 'Orders aren\'t open yet. You can still make a quotation and save it, but nothing is sent to anyone.';
$('#send').hidden = !open;
const ITEMS = PARTS.flatMap(g => g[2]), MAX = 20, tags = []; let coupon = null; // tags: the price beside each part
// The country decides the currency, the prices and the delivery. It is the same everywhere on the page: the switch at the top and the address below
let land = chosenLand() || guessLand(), FULL, EXTRA, PRICE, PACK; const guessed = !chosenLand() && !!land, money = n => cash(n, land);
$('#country').append(...Object.keys(LANDS).map(c => new Option(c)));
for (const l of Object.keys(LANDS)) { const o = document.createElement('label'), r = Object.assign(document.createElement('input'), { type: 'radio', name: 'land', value: l }); r.addEventListener('input', () => { saveLand(l); reprice(l); }); o.append(r, el('b', `${l} ${cash(0, l).replace(/[\d\s]/g, '')}`)); $('#lands').append(o); }
$('#country').addEventListener('input', e => { if (e.target.value) { saveLand(e.target.value); reprice(e.target.value); } });
function reprice(l) {
  land = l; const t = terms(land); PRICE = t.price; FULL = ITEMS.reduce((a, p) => a + basePrice(p, land), 0); EXTRA = colorExtra(colors, land); PACK = PRICE + EXTRA;
  $('#now').textContent = money(PACK); $('#was').textContent = money(FULL + EXTRA); $('#was').setAttribute('aria-label', `Normal price ${money(FULL + EXTRA)}`); for (const [p, e] of tags) e.textContent = money(partPrice(p, colors, land));
  for (const r of document.querySelectorAll('[name=land]')) r.checked = r.value === land; if (land) $('#country').value = land;
  $('#ship').textContent = `Sold only in ${Object.keys(LANDS).join(' and ')}. ` + (!land ? 'Choose your country above to see your price.' : t.delivery == null ? '' : t.delivery ? `Delivery in ${land} is free from ${money(t.freeFrom)}, and ${money(t.delivery)} below that.` : `Delivery in ${land} is free.`);
  $('#guess').hidden = !(guessed && !chosenLand());
}
reprice(land);
$('#elec').append(...ELECTRONICS.map(t => el('li', t)));
for (const [title, about, list] of PARTS) {
  const g = document.createElement('fieldset'); g.append(el('legend', title), Object.assign(el('p', about), { className: 'small' }));
  for (const p of list) {
    const [id, name] = p, price = Object.assign(el('span', money(partPrice(p, colors, land))), { className: 'cost' }), what = isExtra(p, colors) ? `${colors[p[4]]}, ${COLOR_EXTRA * 100}% extra` : p[3];
    const row = document.createElement('div'), text = document.createElement('span'), step = document.createElement('span'), n = Object.assign(document.createElement('input'), { type: 'number', id: 'n-' + id, min: 0, max: MAX, value: 0, inputMode: 'numeric' });
    n.setAttribute('aria-label', `How many: ${name}`); text.append(el('b', name)); if (what) text.append(Object.assign(el('span', what), { className: 'small' }));
    const b = (t, d, say) => { const x = Object.assign(el('button', t), { type: 'button' }); x.setAttribute('aria-label', `${say} ${name}`); x.onclick = () => { n.value = count(id) + d; n.value = count(id); changed(); n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); }; return x; };
    step.className = 'step'; step.append(b('\u2212', -1, 'Remove one'), n, b('+', 1, 'Add one')); row.className = 'part'; row.append(text, price, step); tags.push([p, price]); g.append(row);
  }
  $('#parts').append(g);
}
const whole = (v, low) => Math.min(MAX, Math.max(low, Math.floor(+v) || low)), count = id => whole($('#n-' + id).value, 0);
const byParts = () => f.elements.mode.value === 'parts';
// Coming back from the color picker keeps what was chosen
let kept = ''; try { const c = JSON.parse(sessionStorage.getItem('cart')); if (c) { kept = typeof c.code === 'string' ? c.code : ''; f.elements.mode.value = c.mode === 'parts' ? 'parts' : 'package'; $('#qty').value = whole(c.qty, 1); for (const p of ITEMS) $('#n-' + p[0]).value = whole(c.n?.[p[0]], 0); } } catch { }
PRINTED.forEach((p, i) => { const li = document.createElement('li'), d = document.createElement('i'); d.style.background = FILAMENT[colors[i]]; li.append(d, `${p[0]}: ${colors[i]}`); $('#dots').append(li); });

// Colors that matter for what is chosen
const tints = () => PRINTED.map((p, i) => i).filter(i => !byParts() || ITEMS.some(p => p[4] === i && count(p[0])));
function draw() {
  const parts = byParts(), rows = []; let sum = 0, packs = 0; // packs: full packages in this order
  if (parts) {
    for (const p of ITEMS) { const n = count(p[0]), price = partPrice(p, colors, land); if (n) { rows.push([`${n} x ${p[1]}${isExtra(p, colors) ? `, ${colors[p[4]].toLowerCase()}` : ''}`, money(n * price)]); sum += n * price; } }
    // One of everything is the full package, so it gets the package price
    const sets = Math.min(...ITEMS.map(p => count(p[0]))); packs = sets; if (sets) { const off = sets * (FULL - PRICE); rows.push([`${sets} x full package discount`, '\u2212' + money(off)]); sum -= off; }
  } else { const n = whole($('#qty').value, 1); rows.push([`${n} x full package, normal price`, money(n * FULL)], ...(EXTRA ? [[`Color parts, ${COLOR_EXTRA * 100}% extra`, money(n * EXTRA)]] : []), ['Package discount', '\u2212' + money(n * (FULL - PRICE))]); sum = n * PACK; packs = n; }
  const full = sum, on = !coupon?.pack ? sum : coupon.pack === land ? packs * PRICE : 0; // on: what the coupon counts for
  if (coupon && on) { const off = couponOff(coupon, on, land); rows.push([`Coupon ${coupon.code}${Array.isArray(coupon.off) ? '' : `, ${+(coupon.off * 100).toFixed(1)}% off`}`, '\u2212' + money(off)]); sum -= off; $('#codesaid').textContent = `Applied: ${money(off)} off.`; } else if (coupon && sum) $('#codesaid').textContent = `No discount here: this code is only for the full package in ${coupon.pack}.`; else if (coupon) $('#codesaid').textContent = 'Applied. The discount shows when you choose something.';
  const none = !rows.length, t = terms(land), ship = none ? 0 : !land || t.delivery == null ? null  : full >= t.freeFrom ? 0 : t.delivery;
  if (none) rows.push(['Nothing chosen yet', money(0)]);
  if (!none) rows.push(['Delivery', ship === 0 ? 'Free' : land ? money(ship) : 'Choose your country']); rows.push([ship == null ? 'Total without delivery' : 'Total', money(sum + (ship ?? 0))]);
  const before = new Map([...$('#rows').rows].map(r => [r.cells[0].textContent, r.cells[1].textContent]));
  $('#rows').replaceChildren(...rows.map(([a, b], i) => { const r = document.createElement('tr'), old = before.get(a); if (i === rows.length - 1) r.className = 'sum' + (old != null && old !== b ? ' bump' : ''); else if (old == null && before.size) r.className = 'new'; r.append(el('td', a), el('td', b)); return r; }));
  // Say so when the whole package costs less than the parts chosen
  const dear = parts && full > PACK && ITEMS.some(p => !count(p[0])); $('#tip').hidden = !dear; $('#tip').textContent = dear ? `The full package has every part and costs less: ${money(PACK)}.` : '';
  $('#parts').hidden = !parts; $('#many').hidden = parts; $('#qty').disabled = parts; const used = tints(); $('#tint').hidden = !used.length; [...$('#dots').children].forEach((li, i) => li.hidden = !used.includes(i));
  const first = $('#n-' + ITEMS[0][0]); first.setCustomValidity(parts && !ITEMS.some(p => count(p[0])) ? 'Choose at least one part.' : '');
  try { sessionStorage.setItem('cart', JSON.stringify({ mode: f.elements.mode.value, code: coupon?.code, qty: $('#qty').value, n: Object.fromEntries(ITEMS.map(p => [p[0], count(p[0])])) })); } catch { }
  return rows;
}
draw();
// A quotation that no longer matches the form must not be sent
const changed = f.oninput = () => { draw(); if (quote) { quote = null; $('#acts').hidden = true; $('#who').replaceChildren(); $('#meta').textContent = 'You changed something. Press "Make my quotation" again.'; $('#said').textContent = ''; } };
// Coupon code. One code for an order
const codeBox = $('#code'), use = $('#use'), tell = (text, bad) => { const p = $('#codesaid'); p.textContent = text; p.classList.toggle('bad', !!bad); codeBox.setAttribute('aria-invalid', !!bad); };
const setCoupon = c => { coupon = c; codeBox.readOnly = !!c; use.textContent = c ? 'Remove' : 'Apply'; changed(); };
async function apply() { // true when the box is empty or its code counts
  if (coupon || !cleanCode(codeBox.value)) { if (!coupon) tell(''); return true; }
  const c = await findCoupon(codeBox.value); if (c.bad) { tell(c.bad, true); return false; }
  codeBox.value = c.code; tell(''); setCoupon(c); return true;
}
$('#coupon').hidden = !Object.keys(COUPONS).length;
use.onclick = async () => { if (coupon) { codeBox.value = ''; setCoupon(null); tell(''); codeBox.focus(); } else if (!cleanCode(codeBox.value)) { tell('Type your code first.', true); codeBox.focus(); } else await apply(); };
codeBox.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (!coupon) use.click(); } };
codeBox.addEventListener('input', () => tell(''));
if (kept && !$('#coupon').hidden) { codeBox.value = kept; apply(); } else codeBox.value = '';
f.onsubmit = async e => {
  e.preventDefault(); if (!$('#coupon').hidden && !await apply()) { codeBox.focus(); return; } const d = Object.fromEntries(new FormData(f)); for (const k in d) d[k] = d[k].trim();
  const now = new Date(), day = t => t.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }), end = new Date(now); end.setDate(end.getDate() + SHOP.validDays);
  const p2 = x => String(x).padStart(2, '0'), id = `2mi-${now.getFullYear()}${p2(now.getMonth() + 1)}${p2(now.getDate())}-${crypto.getRandomValues(new Uint16Array(1))[0].toString(16).padStart(4, '0').toUpperCase()}`;
  const who = [['Name', d.name], ['Phone', d.phone], ['Email', d.email], ['Address', [d.address, [d.city, d.state, d.postcode].filter(Boolean).join(', '), d.country].join('\n')], ...(tints().length ? [['Colors', tints().map(i => `${PRINTED[i][0]}: ${colors[i]}`).join('\n')]] : []), ...(d.note ? [['Note', d.note]] : [])], rows = draw();
  $('#meta').textContent = `${id}, made ${day(now)}, counts until ${day(end)}.`; $('#who').replaceChildren(...who.flatMap(([a, b]) => [el('dt', a), el('dd', b)])); $('#acts').hidden = false; $('#said').textContent = '';
  quote = { id, email: d.email, text: [`2mi robot, quotation ${id}`, `Made ${day(now)}, counts until ${day(end)}`, '', ...rows.map(r => r.join(': ')), '', ...who.map(([a, b]) => `${a}:${b.includes('\n') ? '\n' : ' '}${b}`)].join('\n') };
  sfx('ready'); $('#sheet').focus({ preventScroll: true }); $('#sheet').scrollIntoView({ block: innerWidth > 900 ? 'nearest' : 'start' });
};
$('#save').onclick = () => print();
$('#send').onclick = async () => {
  if (!quote) return; const said = $('#said'), b = $('#send');
  if (!SHOP.form) { location.href = `mailto:${SHOP.email}?subject=${encodeURIComponent('2mi robot, quotation ' + quote.id)}&body=${encodeURIComponent(quote.text.replace(/\n/g, '\r\n'))}`; said.textContent = 'Your mail app should open with everything filled in. Press send there.'; return; }
  b.disabled = true; said.textContent = 'Sending';
  try { const r = await fetch(SHOP.form, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ subject: '2mi robot, quotation ' + quote.id, email: quote.email, message: quote.text }) }); if (!r.ok) throw r.status; said.textContent = 'Sent. The seller has your details and your quotation.'; said.classList.add('sent'); sfx('sent'); }
  catch { sfx('error'); b.disabled = false; said.textContent = 'It didn\'t go through. Try again, or save the quotation as a PDF.'; }
};
// Colors changed on the other page, and the back button brought this one back as it was
// The browser may also put an old country back into the address after a reload
onpageshow = e => { if (e.persisted && (loadColors().join() !== colors.join() || (chosenLand() && chosenLand() !== land))) return location.reload(); if (($('#country').value || land) !== land) { reprice($('#country').value); draw(); } };
