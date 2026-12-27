// Draws tonight's profile header, dark and light: node make.mjs [YYYY-MM-DD] [folder]
// The typed moon with the name, always saved under the same two names, moon-dark.svg and moon-light.svg, so README.md never changes.
// No packages, no network, no scripts in the pictures.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('.', import.meta.url)), data = JSON.parse(readFileSync(here + 'header-data.json', 'utf8'));
const day = new Date((process.argv[2] || new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' })) + 'T21:00:00Z'), out = process.argv[3] ? process.argv[3].replace(/[\\/]*$/, '/') : here;
if (isNaN(day)) throw Error('The date must look like 2026-12-25');
// Same rule as the website (moon.js): the date in Valencia, and the moon at 21:00 UTC on that date.
const LOOP = 26, REST = 6, STRIPS = 20;                       // seconds in one loop, seconds of tonight, vertical strips of the moon

// where the sun stands seen from the moon; 0 is full, positive while it grows (Meeus, Astronomical Algorithms, chapter 48)
function moonOn(date) {
  const T = (date.getTime() / 864e5 + 2440587.5 - 2451545) / 36525, r = Math.PI / 180, s = v => Math.sin(v * r);
  const D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T, m = 134.9633964 + 477198.8675055 * T;
  let i = 180 - D - 6.289 * s(m) + 2.1 * s(M) - 1.274 * s(2 * D - m) - .658 * s(2 * D) - .214 * s(2 * m) - .11 * s(D);
  i = ((i % 360) + 360) % 360; if (i > 180) i -= 360; return { a: i * r, lit: (1 + Math.cos(i * r)) / 2, grows: i > 0 };
}
const night = moonOn(day), PI = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), n1 = v => String(+v.toFixed(1)).replace(/^(-?)0\./, '$1.');
const pct = Math.round(night.lit * 100), dateText = day.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' }), shortDay = day.toLocaleDateString('en-GB', { day: 'numeric', timeZone: 'Europe/Madrid' }) + ' ' + day.toLocaleDateString('en-GB', { month: 'long', timeZone: 'Europe/Madrid' }).slice(0, 3);
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const bytes = s => new Uint8Array(Buffer.from(s, 'base64'));
data.moon.px = bytes(data.moon.px);

// the days run: after the rest the sun goes once round; each strip is lit for half of it
const strip = lon => clamp(Math.floor((lon / PI + .5) * STRIPS), 0, STRIPS - 1), unease = y => { let a = 0, b = 1; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; m - Math.sin(2 * PI * m) / (2 * PI) * .72 < y ? a = m : b = m; } return a; };
function times(k) { const lon = ((k + .5) / STRIPS - .5) * PI, at = b => { const turn = ((night.a - b) % (2 * PI) + 2 * PI) % (2 * PI) / (2 * PI); return 100 * (REST + (LOOP - REST) * unease(turn)) / LOOP; };
  const lit = Math.cos(lon - night.a) > 0, off = at(lon - PI / 2), on = at(lon + PI / 2); return { lit, off, on }; }
function frames(name, k, one, two, soft) { const t = times(k), a = `opacity:${one}`, b = `opacity:${two}`, p = v => n1(clamp(v, .1, 99.8)); const [x, y, u, w] = t.lit ? [a, b, t.off, t.on] : [b, a, t.on, t.off];
  return `@keyframes ${name}${k}{0%,${p(u - soft)}%{${x}}${p(u + soft)}%,${p(w - soft)}%{${y}}${p(w + soft)}%,to{${x}}}.${name}${k}{animation-name:${name}${k};opacity:${t.lit ? one : two}}`; }

function page({ dark, W, H, ink, back, round, label }) {
  const used = new Set(), body = [], css = [], extra = [], g = c => { used.add(c); return 'g' + c.charCodeAt(0).toString(36); };
  const P = {
    // the moon of the night, typed; its dark side stays there, faintly
    moon(cx, cy, r, size, thin) {
      const cw = size * .6, ch = size * .95, s = size / 250, M = {}, abc = Object.keys(data.mono).filter(c => !'"&<>`^_,kK'.includes(c)).sort((a, b) => data.mono[a][1] - data.mono[b][1]), top = data.mono[abc.at(-1)][1], n = data.moon.n;
      for (let j = -Math.ceil(r / ch); j <= r / ch; j++) for (let i = -Math.ceil(r / cw); i <= r / cw; i++) {
        const x = i * cw / r, y = j * ch / r, q = x * x + y * y; if (q > 1) continue; const z = Math.sqrt(1 - q), lat = Math.asin(-y), lon = Math.atan2(x, z);
        const U = clamp(Math.floor((lon / PI + .5) * n), 1, n - 2), V = clamp(Math.floor((.5 - lat / PI) * n), 1, n - 2); let a = 0; for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) a += data.moon.px[(V + b) * n + U + c] / 2295;
        const b = (.07 + .93 * a ** 1.2) * (.62 + .38 * z ** .6), t = dark ? b : 1 - b * .9, want = (t * .95 + .03) * top; let m = abc.findIndex(c => data.mono[c][1] >= want); if (m < 0) m = abc.length - 1; m = clamp(m + Math.floor(rnd() * 3) - 1, 0, abc.length - 1);
        ((M[strip(lon)] ??= {})[(Math.round((thin ? .3 + .7 * t : .56 + .5 * t) * 5) / 5).toFixed(1)] ??= []).push([cx + i * cw - cw / 2, cy + j * ch + size * .34, abc[m]]);
      }
      for (const k in M) body.push(`<g class="a m${k}">` + Object.entries(M[k]).map(([o, l]) => `<g opacity="${o}" stroke-width="${thin ? 0 : dark ? 9 : 5}" transform="scale(${s.toFixed(4)})">${l.map(([x, y, c]) => `<use href="#${g(c)}" x="${Math.round(x / s)}" y="${Math.round(y / s)}"/>`).join('')}</g>`).join('') + '</g>');
    },
    line(text, x, y, size, mid) { const s = size / 250, w = text.length * 150; let X = x / s - (mid ? w / 2 : 0); body.push(`<g transform="scale(${s.toFixed(4)})">` + [...text].map(c => { const u = c === ' ' ? '' : `<use href="#${g(c)}" x="${Math.round(X)}" y="${Math.round(y / s)}"/>`; X += 150; return u; }).join('') + '</g>'); },
    // a line that types itself once, letter by letter, and stays; returns when it ends
    typed(text, x, y, size, from) { const s = size / 250; body.push(`<g transform="scale(${s.toFixed(4)})">` + [...text].map((c, i) => c === ' ' ? '' : `<use href="#${g(c)}" class="t" style="animation-delay:${(from + i * .035).toFixed(2)}s" x="${Math.round(x / s + i * 150)}" y="${Math.round(y / s)}"/>`).join('') + '</g>');
      if (!extra.length) extra.push('.t{animation:t .01s linear backwards}@keyframes t{from{opacity:0}}.s{animation:s 6s ease-in-out infinite}@keyframes s{50%{opacity:.25}}.c{animation:c 1.1s steps(1) infinite backwards}@keyframes c{0%{opacity:0}50%{opacity:1}}@media (prefers-reduced-motion:reduce){.t,.s,.c{animation:none}}'); return from + text.length * .035; },
    cursor(x, y, w, h, from) { body.push(`<rect class="c" style="animation-delay:${from.toFixed(2)}s" x="${n1(x)}" y="${n1(y)}" width="${w}" height="${h}"/>`); },
    star(c, x, y, i) { body.push(`<use href="#${g(c)}" class="s" style="animation-delay:-${(i * 1.7 % 6).toFixed(1)}s" transform="translate(${x} ${y}) scale(.045)"/>`); },
    done() {
      for (let i = 0; i < STRIPS; i++) css.push(frames('m', i, 1, dark ? .16 : .15, 1.2));
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${label}"><style>.a{animation:0s linear -${REST - 2.5}s infinite;animation-duration:${LOOP}s}path{stroke-linecap:round}${css.join('')}@media (prefers-reduced-motion:reduce){.a{animation:none}}${extra.join('')}</style><defs>${[...used].map(c => `<path id="${g(c)}" d="${data.mono[c][0]}"/>`).join('')}</defs>${back ? `<rect width="${W}" height="${H}" rx="${round || 0}" fill="${back}"/>` : ''}<g fill="${ink}" stroke="${ink}" stroke-width="0">${body.join('')}</g></svg>`;
    }
  }; return P;
}
const moonSays = `${pct}% lit` + (pct > 0 && pct < 100 ? (night.grows ? ', waxing' : ', waning') : '');
const theMoon = `moon of ${dateText}, ${moonSays},`;
function typedMoon(dark) {
  const p = page({ dark, W: 840, H: 300, ink: dark ? '#f0f6fc' : '#000000', back: dark ? '#0d1117' : '#ffffff', label: `The ${theMoon} typed in characters. Mohamed Benhaddi finds the data, builds the automation around it, tests what ships.` });
  [['.', 198, 31], ['*', 76, 14], ['+', 451, 83], ['.', 220, 283], ['+', 516, 36], ['*', 398, 27], ['.', 389, 292], ['.', 56, 274], ['.', 760, 30], ['*', 69, 292], ['*', 806, 14], ['+', 571, 23], ['.', 340, 62]].forEach(([c, x, y], i) => p.star(c, x, y, i));
  p.moon(664, 150, 138, 11.1, true); let t = .3;
  for (const [text, y, size] of [['Mohamed', 88, 46], ['Benhaddi', 134, 46], ['finds the data,', 186, 25], ['builds the automation around it,', 218, 25], ['tests what ships.', 250, 25]]) t = p.typed(text, 26, y, size, t);
  p.cursor(26 + 17.6 * 15, 230, 12, 25, t); return p.done();
}
for (const d of [1, 0]) { const s = typedMoon(!!d), to = `moon-${d ? 'dark' : 'light'}.svg`; writeFileSync(out + to, s); console.log(to, Math.round(s.length / 1024) + ' KB'); }
console.log(`${dateText}: ${moonSays}`);
