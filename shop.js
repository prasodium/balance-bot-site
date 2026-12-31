// ---------- Everything about selling her is in this file ----------
// Change these to the filaments you really have
// Black and white are the base version. Printed parts in any other color cost COLOR_EXTRA more
export const BASE = ['White', 'Black'], COLOR_EXTRA = .35; // .35 = 35%. The words in index.html and buy.html say it too
export const FILAMENT = { White: '#f6f6f3', Black: '#2b2c2e', Pink: '#e8437f', Blue: '#2f74d0', Yellow: '#f5bd23' };

// Where you sell, and the prices there. Visitors see the country their device's time zone belongs to, and can switch
// price: the full package. delivery: for one order, 0 = always free, null = you confirm it for each order. freeFrom: delivery is free when the order costs this much or more
export const LANDS = {
  India: { currency: 'INR', price: 4899, delivery: 150, freeFrom: 2500, zones: ['Asia/Kolkata', 'Asia/Calcutta'] },
  Bangladesh: { currency: 'BDT', price: 6999, delivery: null, zones: ['Asia/Dhaka', 'Asia/Dacca'] },
};

export const SHOP = {
  validDays: 14,       // how long a quotation counts
  // How a quotation reaches you. Orders open as soon as ONE of these is filled in.
  form: 'https://formspree.io/f/xvkrlely',            // address of a form service that sends you mail, such as https://formspree.io/f/abcdefgh. Your own email stays hidden
  email: '',           // opens the buyer's mail app with everything filled in. Everyone can see this address
};

// Coupon codes. The box on the buying page shows only while there is at least one here.
// Everyone can read this file, so a code is stored scrambled (SHA-256 of the code in capitals, no spaces). README.md says how to make one
// off: .1 = 10% off, or [rupees, taka] for a fixed amount off the order, in the same order as LANDS. until: the last day it works, '2027-01-31'. Leave it out for no end
// pack: 'India' = only on the price of the full package there, not on color extras, loose parts or the other country
// The discount is on what is bought, not on delivery
export const COUPONS = {
  '010b07566c913f5960df0d2d27187b719c693c783318b425394d7491b88c802f': { off: .092, pack: 'India', until: '2027-01-31' },
};
const day = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const cleanCode = t => t.replace(/\s/g, '').toUpperCase();
// Gives { code, off }, or { bad: why }
export async function findCoupon(text) {
  const code = cleanCode(text), hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)))].map(b => b.toString(16).padStart(2, '0')).join('');
  if (!Object.hasOwn(COUPONS, hash)) return { bad: 'We don\'t know this code. Check the spelling, or leave the box empty.' };
  const c = COUPONS[hash]; return c.until && day(new Date()) > c.until ? { bad: 'This code has ended.' } : { code, off: c.off, pack: c.pack };
}
export const couponOff = (c, sum, land) => Math.min(sum, Array.isArray(c.off) ? c.off[Object.keys(LANDS).indexOf(at(land))] : Math.round(sum * c.off));

// What people can buy. One of everything adds up to the normal price, 5289 rupees or 7598 taka.
// [id, name, [price in India, price in Bangladesh], what's in it, color: number of the part in PRINTED below]
export const PARTS = [
  ['Printed parts', 'Buy any you like, as many as you like. They come in your colors.', [
    ['frame', 'Frame', [134, 192], '', 0], ['face', 'Face plate', [100, 144], '', 1], ['holder', 'Motor holder', [67, 96], '', 0], ['headband', 'Headband with ears', [34, 49], '', 2], ['paws', 'Training paws', [100, 144], '', 4],
    ['glasses', 'Glasses', [33, 47], '', 3], ['clip-right', 'Board clip, right', [8, 11], '', 3], ['clip-left', 'Board clip, left', [8, 11], '', 3], ['bow', 'Bow', [17, 24], '', 5]]],
  ['Wheels, screws and battery holder', 'Wheels and casters come in pairs.', [
    ['wheels', 'Pair of wheels', [150, 215], '2 wheels, 44 x 18 mm'], ['casters', 'Pair of ball casters', [151, 217], '2 casters and their 4 small screws'],
    ['screws', 'Screw set', [56, 80], '12 M3 x 8 mm bolts and 12 nuts'], ['battery-holder', 'Battery holder', [42, 60], 'For 2 x 18650, side by side. Empty']]],
  ['Electronics', 'Sold only as a complete set, not as single parts.', [
    ['electronics', 'Complete electronics set', [4389, 6308], 'With the circuit board ready-made. The full list is just below']]],
];
// The circuit board is delivered ready-made, so what sits on it isn't listed as loose parts
export const ELECTRONICS = ['Ready-made circuit board, 5 x 7 cm, already soldered and wired. On it: MPU6050 motion sensor, TB6612FNG motor driver, 5 V converter, 2S protection board, 470 uF capacitor, two motor fuses, resistors and the sockets for the ESP32', 'ESP32-S3 board, plugs into it', '2 N20 gear motors with encoders', '2 motor leads', '0.96 inch OLED display (I2C, 4 pins)', 'Distance sensor, HC-SR04', 'RGB light', 'Push button', 'Power switch', '2 x 18650 cells', 'Type-C 2S charging module', '3 A slow-blow fuse', '2 x 0.1 uF capacitors for the motors', 'Signal wire, power wire and heat-shrink tube', 'USB-C data cable'];

// Printed parts people can color: name, parts in the 3D model, classic color
export const PRINTED = [['Frame', ['body', 'keel'], 'White'], ['Face', ['mask'], 'White'], ['Headband', ['clamp'], 'Black'], ['Glasses', ['goggles', 'clip', 'clip_left'], 'Black'], ['Paws', ['bumpers'], 'Black'], ['Bow', ['bow'], 'White']];
const ok = c => typeof c === 'string' && Object.hasOwn(FILAMENT, c);
export function loadColors() { let a; try { a = JSON.parse(localStorage.getItem('colors')); } catch { } return PRINTED.map((p, i) => ok(a?.[i]) ? a[i] : p[2]); }
export function saveColors(a) { try { localStorage.setItem('colors', JSON.stringify(a)); } catch { } }
export const isExtra = (part, colors) => part[4] != null && !BASE.includes(colors[part[4]]);
// The visitor's country: what they chose, or else what the time zone suggests. '' when it is neither India nor Bangladesh. Nothing is sent anywhere for this
export const chosenLand = () => { try { const l = localStorage.getItem('land'); return Object.hasOwn(LANDS, l ?? '') ? l : ''; } catch { return ''; } };
export const guessLand = () => { let z; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { } return Object.keys(LANDS).find(l => LANDS[l].zones.includes(z)) || ''; };
export const saveLand = l => { try { localStorage.setItem('land', l); } catch { } };
const at = land => Object.hasOwn(LANDS, land) ? land : Object.keys(LANDS)[0]; // unknown countries see the first one's prices
export const terms = land => LANDS[at(land)];
// Prices of one part, and of one full package, in the chosen colors
export const basePrice = (part, land) => part[2][Object.keys(LANDS).indexOf(at(land))];
export const partPrice = (part, colors, land) => isExtra(part, colors) ? Math.round(basePrice(part, land) * (1 + COLOR_EXTRA)) : basePrice(part, land);
export const colorExtra = (colors, land) => PARTS.flatMap(g => g[2]).reduce((a, p) => a + partPrice(p, colors, land) - basePrice(p, land), 0);
export const money = (n, land) => n == null ? 'To be confirmed' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: terms(land).currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(n);
