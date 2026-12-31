# 2mi, the website

A public page about 2mi, the [balance bot](https://github.com/prasodium/balance-bot), a small two-wheel robot that balances itself. Scroll down and she comes apart, piece by piece. You can also push her, turn her around and pick any part.

It's a plain website: no build step, no tracking, and nothing loaded from other sites.

## Put it online

1. In this repository, open **Settings**, then **Pages**.
2. Under **Branch**, choose `main` and `/ (root)`, then **Save**.
3. After a minute or two, the page shows its address.

## Try it on your computer

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`. Opening `index.html` directly doesn't work, because browsers block 3D files that way.

## What's where

| Path | What it is |
|---|---|
| `index.html` | The words and sections, and the welcome screen, whose button lets browsers play sound |
| `buy.html`, `buy.js` | The buying page and its quotation |
| `shop.js` | Colors, price and where orders go |
| `style.css` | The look |
| `sound.js` | Sound effects made in the browser, and the button that switches them off. Browsers block sound until the first tap, so her first landing can be silent |
| `motion.js` | Movement on both pages. Off for people who ask for less motion |
| `pages.js` | Full-screen pages on the main page: the next page glides in once 30% of it shows. Off for people who ask for less motion |
| `build-steps.js` | The building steps: what goes in, from where, and the text. Placing and screwing only, with a link to the matching step of the robot's `docs/build.md` |
| `main.js` | The 3D view, the scroll animation, the push demo and the parts list |
| `assets/model/` | The robot's 62 parts, from the real 3D design |
| `assets/vendor/`, `assets/fonts/` | three.js and the two typefaces, with their licenses |
| `tools/export_model.py` | Turns a part export of the 3D design into `assets/model/` |

In `main.js`, `MOVES` says how far each part travels and in which step, and `VIEWS` holds the camera angle for each step. `measure` works out the distance, so that she fills the free part of any screen, and `plan` finds the spots for the pointers and names.

## Colors, price and orders

Everything about selling is in `shop.js`: the filament colors, the price, the delivery cost, and how a quotation reaches you.

- `LANDS`: the countries you sell in, each with its currency, package price and delivery. `delivery: null` makes the quotation say "To be confirmed", and `freeFrom` is the amount from which delivery is free.
- The site guesses the country from the time zone of the visitor's device. Nothing is sent anywhere for that. Visitors can switch, and the country in the address decides.
- `PARTS`: what people can buy, with a price for each country in the same order as `LANDS`. One of everything adds up to the normal price, and whoever picks one of everything gets the package price.
- Printed parts are sold one by one, wheels and casters in pairs, and electronics only as a complete set.
- `COUPONS`: coupon codes, with a percentage or a fixed amount off and an optional last day. The box on the buying page shows only while there is at least one code. This file is public, so each code is stored scrambled. To add one, run `printf SAMPLE | sha256sum` with your own code in capitals, and paste the result: `'<result>': { off: .1, until: '2027-01-31' }`. Add `pack: 'India'` to count it only on the full package's price in that country. Use long codes that are hard to guess, and check the code in each order before you confirm it.
- `BASE` and `COLOR_EXTRA`: black and white cost the normal price, and printed parts in other colors cost 35% more.
- `form`: the address of a form service that sends you mail. Your own email address stays hidden.
- `email`: opens the buyer's own mail app with the quotation filled in. Everyone can see this address.

While both are empty, `buy.html` says that orders aren't open. No payment is taken anywhere on the site.

The robot is a draft that nobody has built yet, and `buy.html` says so. Keep that note until she has been tested.

## License

Open source under the [MIT license](LICENSE). three.js and the typefaces in `assets/vendor/` and `assets/fonts/` are by their own authors, and their licenses are next to them.
