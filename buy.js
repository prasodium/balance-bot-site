import { FILAMENT, PRINTED, SHOP, loadColors, colorName } from './shop.js';
const $ = q => document.querySelector(q), f = $('#f'), open = !!(SHOP.form || SHOP.email), colors = loadColors(); let quote = null;
const money = n => n == null ? 'To be confirmed' : new Intl.NumberFormat(undefined, { style: 'currency', currency: SHOP.currency, maximumFractionDigits: 2 }).format(n);
const el = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; };
if (!open) $('#state').textContent = 'Orders aren\'t open yet. You can still make a quotation and save it, but nothing is sent to anyone.';
$('#send').hidden = !open;
if (SHOP.form) $('#privacy').textContent = `Your details stay in this browser until you press Send. Then they go to the seller through a form service, ${new URL(SHOP.form).hostname}. This page takes no payment.`;
PRINTED.forEach((p, i) => { const li = document.createElement('li'), d = document.createElement('i'); d.style.background = FILAMENT[colors[i]] || colors[i]; li.append(d, `${p[0]}: ${colorName(colors[i])}`); $('#dots').append(li); });

function draw() {
  const n = clampQty(), item = SHOP.price == null ? null : SHOP.price * n, sum = item == null || SHOP.delivery == null ? null : item + SHOP.delivery;
  const rows = [[`${n} x balance bot, in your colors`, money(item)], ['Delivery', SHOP.delivery === 0 ? 'Free' : money(SHOP.delivery)], ['Total', money(sum)]];
  $('#rows').replaceChildren(...rows.map(([a, b], i) => { const r = document.createElement('tr'); if (i === 2) r.className = 'sum'; r.append(el('td', a), el('td', b)); return r; })); return rows;
}
const clampQty = () => Math.min(20, Math.max(1, Math.floor(+$('#qty').value) || 1));
draw();
// A quotation that no longer matches the form must not be sent
f.oninput = () => { draw(); if (quote) { quote = null; $('#acts').hidden = true; $('#who').replaceChildren(); $('#meta').textContent = 'You changed something. Press "Make my quotation" again.'; $('#said').textContent = ''; } };
f.onsubmit = e => {
  e.preventDefault(); const d = Object.fromEntries(new FormData(f)); for (const k in d) d[k] = d[k].trim();
  const now = new Date(), day = t => t.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }), end = new Date(now); end.setDate(end.getDate() + SHOP.validDays);
  const p2 = x => String(x).padStart(2, '0'), id = `BB-${now.getFullYear()}${p2(now.getMonth() + 1)}${p2(now.getDate())}-${crypto.getRandomValues(new Uint16Array(1))[0].toString(16).padStart(4, '0').toUpperCase()}`;
  const who = [['Name', d.name], ['Phone', d.phone], ['Email', d.email], ['Address', [d.address, [d.city, d.state, d.postcode].filter(Boolean).join(', '), d.country].join('\n')], ['Colors', PRINTED.map((p, i) => `${p[0]}: ${colorName(colors[i])}`).join('\n')], ...(d.note ? [['Note', d.note]] : [])], rows = draw();
  $('#meta').textContent = `${id}, made ${day(now)}, counts until ${day(end)}.`; $('#who').replaceChildren(...who.flatMap(([a, b]) => [el('dt', a), el('dd', b)])); $('#acts').hidden = false; $('#said').textContent = '';
  quote = { id, email: d.email, text: [`Quotation ${id}`, `Made ${day(now)}, counts until ${day(end)}`, '', ...rows.map(r => r.join(': ')), '', ...who.map(([a, b]) => `${a}:${b.includes('\n') ? '\n' : ' '}${b}`)].join('\n') };
  $('#sheet').focus({ preventScroll: true }); $('#sheet').scrollIntoView({ block: innerWidth > 900 ? 'nearest' : 'start' });
};
$('#save').onclick = () => print();
$('#send').onclick = async () => {
  if (!quote) return; const said = $('#said'), b = $('#send');
  if (!SHOP.form) { location.href = `mailto:${SHOP.email}?subject=${encodeURIComponent('Balance bot, quotation ' + quote.id)}&body=${encodeURIComponent(quote.text.replace(/\n/g, '\r\n'))}`; said.textContent = 'Your mail app should open with everything filled in. Press send there.'; return; }
  b.disabled = true; said.textContent = 'Sending';
  try { const r = await fetch(SHOP.form, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ subject: 'Balance bot, quotation ' + quote.id, email: quote.email, message: quote.text }) }); if (!r.ok) throw r.status; said.textContent = 'Sent. The seller has your details and your quotation.'; }
  catch { b.disabled = false; said.textContent = 'It didn\'t go through. Try again, or save the quotation as a PDF.'; }
};
