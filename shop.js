// ---------- Everything about selling her is in this file ----------
// Change these to the filaments you really have
export const FILAMENT = { White: '#f6f6f3', Black: '#2b2c2e', Pink: '#e8437f', Blue: '#2f74d0', Yellow: '#f5bd23' };

export const SHOP = {
  price: null,         // price of one robot, for example 4999. null = "to be confirmed"
  delivery: null,      // delivery for one order. 0 = free, null = "to be confirmed"
  currency: 'INR',
  validDays: 14,       // how long a quotation counts
  // How a quotation reaches you. Orders open as soon as ONE of these is filled in.
  form: 'https://formspree.io/f/xvkrlely',            // address of a form service that sends you mail, such as https://formspree.io/f/abcdefgh. Your own email stays hidden
  email: '',           // opens the buyer's mail app with everything filled in. Everyone can see this address
};

// Printed parts people can color: name, parts in the 3D model, classic color
export const PRINTED = [['Frame', ['body', 'keel'], 'White'], ['Face', ['mask'], 'White'], ['Headband', ['clamp'], 'Black'], ['Glasses', ['goggles', 'clip', 'clip_left'], 'Black'], ['Paws', ['bumpers'], 'Black'], ['Bow', ['bow'], 'White']];
const ok = c => typeof c === 'string' && (Object.hasOwn(FILAMENT, c) || /^#[0-9a-f]{6}$/i.test(c));
export function loadColors() { let a; try { a = JSON.parse(localStorage.getItem('colors')); } catch { } return PRINTED.map((p, i) => ok(a?.[i]) ? a[i] : p[2]); }
export function saveColors(a) { try { localStorage.setItem('colors', JSON.stringify(a)); } catch { } }
export const colorName = c => FILAMENT[c] ? c : `${c}, closest filament`;
