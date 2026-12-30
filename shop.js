// ---------- Everything about selling her is in this file ----------
// Change these to the filaments you really have
// Black and white are the base version. Printed parts in any other color cost COLOR_EXTRA more
export const BASE = ['White', 'Black'], COLOR_EXTRA = .25;
export const FILAMENT = { White: '#f6f6f3', Black: '#2b2c2e', Pink: '#e8437f', Blue: '#2f74d0', Yellow: '#f5bd23' };

export const SHOP = {
  price: 4899,         // the full package. The normal price is all the parts below added up
  countries: ['India', 'Bangladesh'],   // where you sell
  askDelivery: ['Bangladesh'],          // countries where you confirm the delivery price for each order
  delivery: 150,       // for one order. 0 = always free, null = "to be confirmed"
  freeFrom: 2500,      // delivery is free when the parts cost this much or more, after any discount
  currency: 'INR',
  validDays: 14,       // how long a quotation counts
  // How a quotation reaches you. Orders open as soon as ONE of these is filled in.
  form: 'https://formspree.io/f/xvkrlely',            // address of a form service that sends you mail, such as https://formspree.io/f/abcdefgh. Your own email stays hidden
  email: '',           // opens the buyer's mail app with everything filled in. Everyone can see this address
};

// What people can buy. One of everything adds up to the normal price, 5499.
// [id, name, price, what's in it, color: number of the part in PRINTED below]
export const PARTS = [
  ['Printed parts', 'Buy any you like, as many as you like. They come in your colors.', [
    ['frame', 'Frame', 134, '', 0], ['face', 'Face plate', 100, '', 1], ['holder', 'Motor holder', 67, '', 0], ['headband', 'Headband with ears', 34, '', 2], ['paws', 'Training paws', 100, '', 4],
    ['glasses', 'Glasses', 33, '', 3], ['clip-right', 'Board clip, right', 8, '', 3], ['clip-left', 'Board clip, left', 8, '', 3], ['bow', 'Bow', 17, '', 5]]],
  ['Wheels, screws and battery holder', 'Wheels and casters come in pairs.', [
    ['wheels', 'Pair of wheels', 150, '2 wheels, 44 x 18 mm'], ['casters', 'Pair of ball casters', 151, '2 casters and their 4 small screws'],
    ['screws', 'Screw set', 56, '12 M3 x 8 mm bolts and 12 nuts'], ['battery-holder', 'Battery holder', 42, 'For 2 x 18650, side by side. Empty']]],
  ['Electronics', 'Sold only as a complete set, not as single parts.', [
    ['electronics', 'Complete electronics set', 4599, 'The full list is just below']]],
];
export const ELECTRONICS = ['ESP32-S3 board', '2 N20 gear motors with encoders', '2 motor leads', 'Motion sensor, MPU6050', 'Motor driver, TB6612FNG', '5 V converter, MP1584EN', '1.3 inch OLED display', 'Distance sensor, HC-SR04', 'RGB light', 'Push button', 'Power switch', 'Circuit board, 5 x 7 cm', '2 x 18650 cells', '2S protection board', 'Type-C 2S charging module', '3 A slow-blow fuse', '470 uF capacitor', '2 x 0.1 uF capacitors', 'Resistors 1k, 2k, 33k and 100k', '2 pin socket strips', 'Signal wire, power wire and heat-shrink tube', 'USB-C data cable'];
// Needed to build her, but not sold here
export const NOT_INCLUDED = ['0.5 A slow-blow fuse with wire ends, for the battery holder\'s middle wire', '2 resettable fuses, 0.2 A hold, one for each motor', 'Cable ties, foam tape, masking tape, hot glue and fine sandpaper', 'Solder and tools'];

// Printed parts people can color: name, parts in the 3D model, classic color
export const PRINTED = [['Frame', ['body', 'keel'], 'White'], ['Face', ['mask'], 'White'], ['Headband', ['clamp'], 'Black'], ['Glasses', ['goggles', 'clip', 'clip_left'], 'Black'], ['Paws', ['bumpers'], 'Black'], ['Bow', ['bow'], 'White']];
const ok = c => typeof c === 'string' && Object.hasOwn(FILAMENT, c);
export function loadColors() { let a; try { a = JSON.parse(localStorage.getItem('colors')); } catch { } return PRINTED.map((p, i) => ok(a?.[i]) ? a[i] : p[2]); }
export function saveColors(a) { try { localStorage.setItem('colors', JSON.stringify(a)); } catch { } }
export const isExtra = (part, colors) => part[4] != null && !BASE.includes(colors[part[4]]);
// Price of one part, and of one full package, in the chosen colors
export const partPrice = (part, colors) => isExtra(part, colors) ? Math.round(part[2] * (1 + COLOR_EXTRA)) : part[2];
export const colorExtra = colors => PARTS.flatMap(g => g[2]).reduce((a, p) => a + partPrice(p, colors) - p[2], 0);
export const money = n => n == null ? 'To be confirmed' : new Intl.NumberFormat(undefined, { style: 'currency', currency: SHOP.currency, maximumFractionDigits: 0 }).format(n);
