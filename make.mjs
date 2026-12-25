// Draws tonight's profile header, dark and light: node make.mjs [YYYY-MM-DD] [folder]
// Three headers take turns, one per night: 1 two emperors with the moon, 2 the moon with Caracalla and the name, 3 the typed moon with the name.
// They are always saved under the same two names, moon-dark.svg and moon-light.svg, so README.md never changes.
// In 1 and 2, what the moon lights is drawn in dots and what it leaves dark is typed. No packages, no network, no scripts in the pictures.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('.', import.meta.url)), data = JSON.parse(readFileSync(here + 'header-data.json', 'utf8'));
const day = new Date((process.argv[2] || new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' })) + 'T21:00:00Z'), out = process.argv[3] ? process.argv[3].replace(/[\\/]*$/, '/') : here;
if (isNaN(day)) throw Error('The date must look like 2026-12-25');
// Same rule as the website (moon.js): the date in Valencia, and the moon at 21:00 UTC on that date.
const TEXT = 'I find the data, build the automation around it, test what ships and help customers use it.'.toUpperCase().replace(/[^A-Z]/g, '');
const LOOP = 26, REST = 6, STRIPS = 20;                       // seconds in one loop, seconds of tonight, vertical strips of a head or of the moon

// where the sun stands seen from the moon; 0 is full, positive while it grows (Meeus, Astronomical Algorithms, chapter 48)
function moonOn(date) {
  const T = (date.getTime() / 864e5 + 2440587.5 - 2451545) / 36525, r = Math.PI / 180, s = v => Math.sin(v * r);
  const D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T, m = 134.9633964 + 477198.8675055 * T;
  let i = 180 - D - 6.289 * s(m) + 2.1 * s(M) - 1.274 * s(2 * D - m) - .658 * s(2 * D) - .214 * s(2 * m) - .11 * s(D);
  i = ((i % 360) + 360) % 360; if (i > 180) i -= 360; return { a: i * r, lit: (1 + Math.cos(i * r)) / 2, grows: i > 0 };
}
const night = moonOn(day), PI = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), n1 = v => String(+v.toFixed(1)).replace(/^(-?)0\./, '$1.');
const pct = Math.round(night.lit * 100), dateText = day.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' }), shortDay = day.toLocaleDateString('en-GB', { day: 'numeric', timeZone: 'Europe/Madrid' }) + ' ' + day.toLocaleDateString('en-GB', { month: 'long', timeZone: 'Europe/Madrid' }).slice(0, 3);
const wave = (x, y) => Math.sin(x * 1.3 + y * .7) * Math.cos(y * 1.1 - x * .4) * .6 + Math.sin(y * 2.3 + 1) * .4;   // the edge of the light is never a straight cut
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const bytes = s => new Uint8Array(Buffer.from(s, 'base64'));
for (const h of Object.values(data.heads)) h.px = bytes(h.px); data.moon.px = bytes(data.moon.px);
function look(h, u, v) { const x = u * h.w - .5, y = v * h.h - .5, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, at = (a, b, c) => a < 0 || b < 0 || a >= h.w || b >= h.h ? 0 : h.px[(b * h.w + a) * 2 + c];
  return [0, 1].map(c => ((at(i, j, c) * (1 - f) + at(i + 1, j, c) * f) * (1 - g) + (at(i, j + 1, c) * (1 - f) + at(i + 1, j + 1, c) * f) * g) / 255); }

// the days run: after the rest the sun goes once round; each strip is lit for half of it
const strip = lon => clamp(Math.floor((lon / PI + .5) * STRIPS), 0, STRIPS - 1), unease = y => { let a = 0, b = 1; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; m - Math.sin(2 * PI * m) / (2 * PI) * .72 < y ? a = m : b = m; } return a; };
function times(k) { const lon = ((k + .5) / STRIPS - .5) * PI, at = b => { const turn = ((night.a - b) % (2 * PI) + 2 * PI) % (2 * PI) / (2 * PI); return 100 * (REST + (LOOP - REST) * unease(turn)) / LOOP; };
  const lit = Math.cos(lon - night.a) > 0, off = at(lon - PI / 2), on = at(lon + PI / 2); return { lit, off, on }; }
function frames(name, k, one, two, soft) { const t = times(k), a = `opacity:${one}`, b = `opacity:${two}`, p = v => n1(clamp(v, .1, 99.8)); const [x, y, u, w] = t.lit ? [a, b, t.off, t.on] : [b, a, t.on, t.off];
  return `@keyframes ${name}${k}{0%,${p(u - soft)}%{${x}}${p(u + soft)}%,${p(w - soft)}%{${y}}${p(w + soft)}%,to{${x}}}.${name}${k}{animation-name:${name}${k};opacity:${t.lit ? one : two}}`; }

function page({ dark, W, H, ink, back, round, label }) {
  const used = new Set(), body = [], css = [], extra = [], g = c => { used.add(c); return 'g' + c.charCodeAt(0).toString(36); }, kinds = new Set(), sized = new Map();
  const P = {
    // one bust: a layer of dots and a layer of letters, both cut into strips
    head(name, x0, y0, h, S, fade) {
      const pic = data.heads[name], w = h * pic.w / pic.h, [bx, by, br] = pic.ball, D = {}, L = {}, near = S * Math.SQRT1_2, wide = S * 1.36; let q = 0;
      const walk = (S, each) => { for (let j = 0; j * S / 2 < h; j++) for (let i = j % 2; i * S / 2 < w; i += 2) {
        const x = i * S / 2, y = j * S / 2; if (y0 + y > H - S * .4 || x0 + x < S * .4) continue; let [t, m] = look(pic, x / w, y / h); if (m < .35) continue;
        t = (dark ? t : (1 - t) * .98) * clamp((m - .3) / .5, 0, 1) * clamp((Math.min(H, y0 + h) - y0 - y) / (fade * h), 0, 1); if (t < .035) continue;
        each(i, j, t, strip(Math.asin(clamp((x - bx * w) / (br * h) * .90 + wave(x / 26, y / 26) * .16, -.86, .86)))); } };
      walk(S, (i, j, t, k) => { const r = t < .78 ? near * Math.sqrt(t / PI) : near * (.5 + (t - .78) / .22 * .19), e = Math.round(clamp(r, .35, near) * 5) / 5; ((D[k] ??= {})[e] ??= []).push([i, j]); });
      walk(wide, (i, j, t, k) => { if (t > .07) (L[k] ??= []).push([i, j, clamp(Math.floor(t * 4.6), 0, 3), TEXT[q++ % TEXT.length]]); });
      const grid = S => `transform="translate(${n1(x0)} ${n1(y0)}) scale(${+(S / 2).toFixed(3)})"`;             // every mark sits on whole numbers, which keeps the file small
      for (const k in D) { kinds.add('d').add('l');
        body.push(`<g class="a d${k}" ${grid(S)}>` + Object.entries(D[k]).map(([r, l]) => { let px = 0, py = 0; return `<path stroke-width="${(r * 4 / S).toFixed(2)}" d="${l.map(([x, y], n) => { const s = n ? `m${x - px} ${y - py}h0` : `M${x} ${y}h0`; px = x; py = y; return s.replace(' -', '-'); }).join('')}"/>`; }).join('') + '</g>');
        if (L[k]) body.push(`<g class="a l${k}" ${grid(wide)}>` + L[k].map(([x, y, z, c]) => { const id = g(c) + 'abcd'[z]; sized.set(id, [g(c), [.55, .75, .95, 1.12][z] * 2.72 / 250]); return `<use href="#${id}" x="${x}" y="${y}"/>`; }).join('') + '</g>'); }
    },
    // the moon of the night, typed; its dark side stays there, faintly
    moon(cx, cy, r, size, thin) {
      const cw = size * .6, ch = size * .95, s = size / 250, M = {}, abc = Object.keys(data.mono).filter(c => !'"&<>`^_,kK'.includes(c)).sort((a, b) => data.mono[a][1] - data.mono[b][1]), top = data.mono[abc.at(-1)][1], n = data.moon.n;
      for (let j = -Math.ceil(r / ch); j <= r / ch; j++) for (let i = -Math.ceil(r / cw); i <= r / cw; i++) {
        const x = i * cw / r, y = j * ch / r, q = x * x + y * y; if (q > 1) continue; const z = Math.sqrt(1 - q), lat = Math.asin(-y), lon = Math.atan2(x, z);
        const U = clamp(Math.floor((lon / PI + .5) * n), 1, n - 2), V = clamp(Math.floor((.5 - lat / PI) * n), 1, n - 2); let a = 0; for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) a += data.moon.px[(V + b) * n + U + c] / 2295;
        const b = (.07 + .93 * a ** 1.2) * (.62 + .38 * z ** .6), t = dark ? b : 1 - b * .9, want = (t * .95 + .03) * top; let m = abc.findIndex(c => data.mono[c][1] >= want); if (m < 0) m = abc.length - 1; m = clamp(m + Math.floor(rnd() * 3) - 1, 0, abc.length - 1);
        ((M[strip(lon)] ??= {})[(Math.round((thin ? .3 + .7 * t : .56 + .5 * t) * 5) / 5).toFixed(1)] ??= []).push([cx + i * cw - cw / 2, cy + j * ch + size * .34, abc[m]]);
      }
      kinds.add('m'); for (const k in M) body.push(`<g class="a m${k}">` + Object.entries(M[k]).map(([o, l]) => `<g opacity="${o}" stroke-width="${thin ? 0 : dark ? 9 : 5}" transform="scale(${s.toFixed(4)})">${l.map(([x, y, c]) => `<use href="#${g(c)}" x="${Math.round(x / s)}" y="${Math.round(y / s)}"/>`).join('')}</g>`).join('') + '</g>');
    },
    line(text, x, y, size, mid) { const s = size / 250, w = text.length * 150; let X = x / s - (mid ? w / 2 : 0); body.push(`<g transform="scale(${s.toFixed(4)})">` + [...text].map(c => { const u = c === ' ' ? '' : `<use href="#${g(c)}" x="${Math.round(X)}" y="${Math.round(y / s)}"/>`; X += 150; return u; }).join('') + '</g>'); },
    // a line that types itself once, letter by letter, and stays; returns when it ends
    typed(text, x, y, size, from) { const s = size / 250; body.push(`<g transform="scale(${s.toFixed(4)})">` + [...text].map((c, i) => c === ' ' ? '' : `<use href="#${g(c)}" class="t" style="animation-delay:${(from + i * .035).toFixed(2)}s" x="${Math.round(x / s + i * 150)}" y="${Math.round(y / s)}"/>`).join('') + '</g>');
      if (!extra.length) extra.push('.t{animation:t .01s linear backwards}@keyframes t{from{opacity:0}}.s{animation:s 6s ease-in-out infinite}@keyframes s{50%{opacity:.25}}.c{animation:c 1.1s steps(1) infinite backwards}@keyframes c{0%{opacity:0}50%{opacity:1}}@media (prefers-reduced-motion:reduce){.t,.s,.c{animation:none}}'); return from + text.length * .035; },
    cursor(x, y, w, h, from) { body.push(`<rect class="c" style="animation-delay:${from.toFixed(2)}s" x="${n1(x)}" y="${n1(y)}" width="${w}" height="${h}"/>`); },
    star(c, x, y, i) { body.push(`<use href="#${g(c)}" class="s" style="animation-delay:-${(i * 1.7 % 6).toFixed(1)}s" transform="translate(${x} ${y}) scale(.045)"/>`); },
    name(x, y, size) { const s = size / 500; data.name.forEach(([d], i) => body.push(`<path d="${d}" transform="translate(${x} ${n1(y + i * size * .9)}) scale(${s.toFixed(4)})"/>`)); },
    done() {
      for (const k of kinds) for (let i = 0; i < STRIPS; i++) css.push(k === 'd' ? frames('d', i, 1, 0, .4) : k === 'l' ? frames('l', i, 0, 1, .4) : frames('m', i, 1, dark ? .16 : .15, 1.2));
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${label}"><style>.a{animation:0s linear -${REST - 2.5}s infinite;animation-duration:${LOOP}s}path{stroke-linecap:round}${css.join('')}@media (prefers-reduced-motion:reduce){.a{animation:none}}${extra.join('')}</style><defs>${[...used].map(c => `<path id="${g(c)}" d="${data.mono[c][0]}"/>`).join('')}${[...sized].map(([id, [c, z]]) => `<g id="${id}"><use href="#${c}" transform="scale(${z.toFixed(5)}) translate(-75 87)" stroke-width="7"/></g>`).join('')}</defs>${back ? `<rect width="${W}" height="${H}" rx="${round || 0}" fill="${back}"/>` : ''}<g fill="${ink}" stroke="${ink}" stroke-width="0">${body.join('')}</g></svg>`;
    }
  }; return P;
}
const moonSays = `${pct}% lit` + (pct > 0 && pct < 100 ? (night.grows ? ', waxing' : ', waning') : '');
const theMoon = `moon of ${dateText}, ${moonSays},`;
function emperors(dark) {
  const p = page({ dark, W: 840, H: 360, ink: dark ? '#f8f3e8' : '#1238d8', back: dark ? '#1238d8' : '#ffffff', round: dark ? 8 : 0, label: `The Roman emperors Septimius Severus and Caracalla, father and son, with the ${theMoon} between them. What the moon lights is drawn in dots, what it leaves dark is typed.` });
  p.head('severus', -24, 10, 436, 6.2, .13); p.head('caracalla', 594, 20, 340, 6.2, .14); p.moon(494, 112, 84, 8.2);
  [shortDay, ...moonSays.split(', ')].forEach((t, i) => p.line(t, 506, 240 + i * 35, 32, true)); return p.done();
}
function moon(dark) {
  const p = page({ dark, W: 840, H: 320, ink: dark ? '#f0f6fc' : '#1238d8', back: dark ? '#0d1117' : '#ffffff', label: `The ${theMoon} typed in characters, and the emperor Caracalla in profile, drawn in dots and letters. Mohamed Benhaddi.` });
  p.head('profile', 2, 8, 312, 6.2, .14); p.moon(696, 160, 140, 9.4); p.name(274, 112, 54); [shortDay + ' ' + day.getUTCFullYear(), ...moonSays.split(', ')].forEach((t, i) => p.line(t, 276, 218 + i * 36, 32)); return p.done();
}
function typedMoon(dark) {
  const p = page({ dark, W: 840, H: 300, ink: dark ? '#f0f6fc' : '#000000', back: dark ? '#0d1117' : '#ffffff', label: `The ${theMoon} typed in characters. Mohamed Benhaddi finds the data, builds the automation around it, tests what ships.` });
  [['.', 198, 31], ['*', 76, 14], ['+', 451, 83], ['.', 220, 283], ['+', 516, 36], ['*', 398, 27], ['.', 389, 292], ['.', 56, 274], ['.', 760, 30], ['*', 69, 292], ['*', 806, 14], ['+', 571, 23], ['.', 340, 62]].forEach(([c, x, y], i) => p.star(c, x, y, i));
  p.moon(664, 150, 138, 11.1, true); let t = .3;
  for (const [text, y, size] of [['Mohamed', 88, 46], ['Benhaddi', 134, 46], ['finds the data,', 186, 25], ['builds the automation around it,', 218, 25], ['tests what ships.', 250, 25]]) t = p.typed(text, 26, y, size, t);
  p.cursor(26 + 17.6 * 15, 230, 12, 25, t); return p.done();
}
// one header per night: the number of the day decides, so a night that is skipped or drawn twice never upsets the order
const turn = Math.floor(day / 864e5) % 3, tonight = [emperors, moon, typedMoon][turn];
for (const d of [1, 0]) { const s = tonight(!!d), to = `moon-${d ? 'dark' : 'light'}.svg`; writeFileSync(out + to, s); console.log(to, Math.round(s.length / 1024) + ' KB'); }
console.log(`${dateText}: header ${turn + 1}, ${moonSays}`);
