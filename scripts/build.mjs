// Draws the profile README: README.md and the image in assets/. No npm packages, no GitHub API, no tokens.
// Edit scripts/content.mjs, then run:  node scripts/build.mjs
import { writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { FONTS, JP_PARTS } from './fonts.mjs';
import { ICONS } from './icons.mjs';
import { USER, OPEN_TO_WORK, ABOUT, ABOUT_FOOT, ACHIEVEMENTS, RESULTS_CAPTION, TABLE_CAPTION, STACK, CONCEPTS } from './content.mjs';

const ROOT = new URL('../', import.meta.url);
const ASSETS = new URL('assets/', ROOT);

const P = {
  ink: '#2a1f17', mute: '#5e5247', soft: '#8c8074', red: '#991b1b', card1: '#ffffff', card2: '#faf8f5',
  border: '#ebe5dc', borderDash: '#d8cfc2', hi: '#ffffff', chip: '#ffffff', chipStroke: '#e6dfd4', track: '#f1ede6', rule2: '#e6dfd4',
  shades: ['#f1ede6', '#d8cfc2', '#a39684', '#5c4f43', '#991b1b'], green: '#2f9a6a', greenText: '#226e4c', gold: '#b08a3e', issue: '#6b5d50',
  shadow: '#3c2814', sheen: '#ffffff', sheenOp: 0.8, glowOp: 0.22,
};
const { ink: INK, mute: MUTE, soft: SOFT, red: RED } = P;
const W = 820; // narrower canvas = bigger text when GitHub shrinks the image on phones
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FAM = { g400: 'G', g400i: 'G', g700: 'G', c400: 'C', c700: 'C' };
const ATTR = {
  g400: 'font-family="G" font-weight="400"', g400i: 'font-family="G" font-weight="400" font-style="italic"',
  g700: 'font-family="G" font-weight="700"', c400: 'font-family="C" font-weight="400"', c700: 'font-family="C" font-weight="700"',
};
const cjk = ch => /[\u3000-\u9fff\uff00-\uffef]/.test(ch);
function tw(str, f, size, ls = 0) {
  let w = 0;
  for (const ch of String(str)) w += cjk(ch) ? 1 : (FONTS[f].w[ch] ?? (/\p{Extended_Pictographic}/u.test(ch) ? 1.15 : f.startsWith('c') ? 0.6 : 0.55));
  return w * size + ls * [...String(str)].length;
}
const T = (x, y, f, size, fill, body, extra = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" ${ATTR[f]} font-size="${size}" fill="${fill}" ${extra}>${body}</text>`;

// Justified paragraph. Words may be marked **bold**. Returns { svg, h }.
function para(text, x, y, width, size, lh, fill = INK, { justify = true, base = 'g400', bold = 'g700' } = {}) {
  const words = [];
  for (const part of String(text).split(/(\*\*[^*]+\*\*)/)) {
    const isB = part.startsWith('**');
    for (const w of part.replace(/\*\*/g, '').split(/\s+/)) if (w) words.push({ w, f: isB ? bold : base });
  }
  const sp = tw(' ', base, size);
  const lines = [[]]; let cur = 0;
  for (const wd of words) {
    wd.width = tw(wd.w, wd.f, size);
    const add = (lines.at(-1).length ? sp : 0) + wd.width;
    if (cur + add > width && lines.at(-1).length) { lines.push([wd]); cur = wd.width; } else { lines.at(-1).push(wd); cur += add; }
  }
  let svg = '';
  lines.forEach((ln, i) => {
    const sum = ln.reduce((a, b) => a + b.width, 0);
    const last = i === lines.length - 1;
    const gap = justify && !last && ln.length > 1 ? (width - sum) / (ln.length - 1) : sp;
    let xx = x;
    svg += `<text y="${(y + i * lh).toFixed(1)}" font-size="${size}" fill="${fill}">` + ln.map(wd => { const t = `<tspan x="${xx.toFixed(1)}" ${ATTR[wd.f]}>${esc(wd.w)}</tspan>`; xx += wd.width + gap; return t; }).join('') + '</text>';
  });
  return { svg, h: lines.length * lh };
}
// Plain wrap (no justify) into lines that fit width.
function wrapW(text, f, size, width, breakDash = false) {
  const words = String(text).split(breakDash ? /(?<=-)|\s+/ : /\s+/).filter(Boolean);
  const out = []; let line = '';
  for (const w of words) {
    const join = breakDash && line.endsWith('-') ? line + w : (line ? line + ' ' + w : w);
    if (tw(join, f, size) > width && line) { out.push(line); line = w; } else line = join;
  }
  if (line) out.push(line);
  // a single "word" still too wide (e.g. aVeryLongRepositoryName): split it by characters
  return out.flatMap(l => {
    if (tw(l, f, size) <= width) return [l];
    const parts = []; let cur = '';
    for (const ch of l) { if (tw(cur + ch, f, size) > width && cur) { parts.push(cur); cur = ch; } else cur += ch; }
    if (cur) parts.push(cur);
    return parts;
  });
}

let uid = 0;
function fcard(x, y, w, h, glow, { dashed = false } = {}) {
  const id = 'k' + (uid++);
  return `<g filter="url(#shadow)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20" fill="url(#cardfill)"/></g>
<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20"/></clipPath>
<g clip-path="url(#${id})">
<ellipse class="glow" cx="${x + w / 2}" cy="${y + h + 20}" rx="${w * 0.62}" ry="${Math.min(60, h * 0.3)}" fill="${glow}" opacity="${P.glowOp}" filter="url(#blur)" style="animation-delay:-${(uid % 5) * 1.4}s"/>
<rect class="sheen" x="${x - 180}" y="${y}" width="130" height="${h}" fill="url(#sh)" transform="skewX(-18)" style="animation-delay:${(uid % 6) * 0.9}s"/>
</g>
<rect x="${x + .5}" y="${y + .5}" width="${w - 1}" height="${h - 1}" rx="20" fill="none" stroke="${dashed ? P.borderDash : P.border}"${dashed ? ' stroke-dasharray="6 5"' : ''}/>
<line x1="${x + 20}" y1="${y + 1.2}" x2="${x + w - 20}" y2="${y + 1.2}" stroke="${P.hi}" stroke-width="1.5"/>`;
}
// Typewriter title, EN -> DE -> JA. Built from one <text> per prefix with discrete visibility,
// so if animation is unavailable the image still shows a clean "Welcome to my space".
function typewriter(cy) {
  const PH = [['Welcome to my space', 'en'], ['Willkommen in meinem Raum', 'de'], ['私のスペースへようこそ', 'ja']];
  const TT = 15, size = Math.min(54, Math.floor((W - 120) / Math.max(...PH.map(([t]) => tw(t, 'g700', 1)))));
  const states = [[0, 0, 0]];
  PH.forEach(([t], i) => {
    const n = [...t].length, s = 5 * i;
    for (let k = 1; k <= n; k++) states.push([s + 0.35 + k * 1.5 / n, i, k]);
    for (let j = 1; j <= n; j++) states.push([s + 3.9 + j * 0.6 / n, i, n - j]);
  });
  const kt = states.map(s => (s[0] / TT).toFixed(4));
  let svg = '';
  const geo = PH.map(([t, lang]) => {
    const f = 'g700';
    const full = tw(t, f, size);
    return { x0: W / 2 - full / 2, chars: [...t], lang };
  });
  const compress = (vals) => { const v = [], k = []; vals.forEach((x, j) => { if (!v.length || v.at(-1) !== x) { v.push(x); k.push(kt[j]); } }); k[0] = '0'; return { v: v.join(';'), k: k.join(';') }; };
  geo.forEach((g, i) => {
    for (let k = 1; k <= g.chars.length; k++) {
      const vis = states.map(s => (s[1] === i && s[2] === k ? 'visible' : 'hidden'));
      const c = compress(vis);
      const base = i === 0 && k === g.chars.length ? 'visible' : 'hidden';
      const jp = g.lang === 'ja' ? ' font-family="J, G, serif"' : '';
      svg += `<text x="${g.x0.toFixed(1)}" y="${cy}" ${jp ? 'font-weight="700"' : ATTR.g700} font-size="${size}" fill="${INK}" visibility="${base}"${jp}>${esc(g.chars.slice(0, k).join(''))}<animate attributeName="visibility" values="${c.v}" keyTimes="${c.k}" dur="${TT}s" calcMode="discrete" repeatCount="indefinite"/></text>`;
    }
  });
  const cx = states.map(([, i, k]) => (geo[i].x0 + tw(geo[i].chars.slice(0, k).join(''), 'g700', size) + 3).toFixed(1));
  const c = compress(cx);
  const endEN = geo[0].x0 + tw(geo[0].chars.join(''), 'g700', size) + 3;
  svg += `<rect x="${endEN.toFixed(1)}" y="${(cy - size * 0.8).toFixed(1)}" width="3.5" height="${(size * 0.92).toFixed(1)}" fill="${RED}"><animate attributeName="x" values="${c.v}" keyTimes="${c.k}" dur="${TT}s" calcMode="discrete" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0;1" dur="1s" calcMode="discrete" repeatCount="indefinite"/></rect>`;
  // language chips + language name
  const names = ['English', 'Deutsch', '日本語'];
  const hintW = 70, gw = 3 * 44 + 2 * 4 + 14 + hintW, gx = W / 2 - gw / 2, chipY = cy + 22;
  const xs = [0, 1, 2].map(i => gx + i * 48);
  svg += `<rect x="${xs[0]}" y="${chipY}" width="44" height="32" rx="16" fill="${P.chip}" stroke="${RED}" stroke-opacity=".35" filter="url(#softshadow)"><animate attributeName="x" values="${xs.join(';')}" keyTimes="0;.3333;.6667" dur="${TT}s" calcMode="discrete" repeatCount="indefinite"/></rect>`;
  svg += ['EN', 'DE', 'JA'].map((l, i) => {
    const vals = [0, 1, 2].map(j => (j === i ? RED : SOFT));
    return `<text x="${xs[i] + 22}" y="${chipY + 21}" ${ATTR.c700} font-size="13" fill="${vals[0]}" text-anchor="middle">${l}<animate attributeName="fill" values="${vals.join(';')}" keyTimes="0;.3333;.6667" dur="${TT}s" calcMode="discrete" repeatCount="indefinite"/></text>`;
  }).join('');
  svg += names.map((n, i) => {
    const vals = [0, 1, 2].map(j => (j === i ? 'visible' : 'hidden'));
    return `<text x="${gx + 154}" y="${chipY + 21}" ${i === 2 ? 'font-family="J, G, serif" font-weight="700"' : ATTR.g400} font-size="15" fill="${MUTE}" visibility="${vals[0]}">${n}<animate attributeName="visibility" values="${vals.join(';')}" keyTimes="0;.3333;.6667" dur="${TT}s" calcMode="discrete" repeatCount="indefinite"/></text>`;
  }).join('');
  // visitors who turn on "reduce motion" get a still title instead of the typewriter
  const enW = tw(PH[0][0], 'g700', size);
  const still = `<g class="still"><text x="${(W / 2 - enW / 2).toFixed(1)}" y="${cy}" ${ATTR.g700} font-size="${size}" fill="${INK}">${esc(PH[0][0])}</text>`
    + `<rect x="${xs[0]}" y="${chipY}" width="44" height="32" rx="16" fill="${P.chip}" stroke="${RED}" stroke-opacity=".35"/>`
    + ['EN', 'DE', 'JA'].map((l, i) => `<text x="${xs[i] + 22}" y="${chipY + 21}" ${ATTR.c700} font-size="13" fill="${i ? SOFT : RED}" text-anchor="middle">${l}</text>`).join('')
    + `<text x="${gx + 154}" y="${chipY + 21}" ${ATTR.g400} font-size="15" fill="${MUTE}">English</text></g>`;
  return { svg: `<g class="tw">${svg}</g>${still}`, h: 22 + 32 };
}

// ------------------------------------------------------------------ card layout (bento blocks)
function svgShell(H, body) {
  const fontCss = [['g400', 400, 'normal'], ['g400i', 400, 'italic'], ['g700', 700, 'normal'], ['c400', 400, 'normal'], ['c700', 700, 'normal']]
    .map(([k, wgt, st]) => `@font-face{font-family:${FAM[k]};font-weight:${wgt};font-style:${st};src:url(data:font/woff2;base64,${FONTS[k].b64}) format("woff2")}`).join('\n')
    + '\n' + JP_PARTS.map(b => `@font-face{font-family:J;font-weight:700;src:url(data:font/woff2;base64,${b}) format("woff2")}`).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="G, Georgia, serif">
<style>
${fontCss}
.glow{transform-box:fill-box;transform-origin:center;animation:breathe 7s ease-in-out infinite}
@keyframes breathe{50%{opacity:.34;transform:translateY(-10px) scale(1.06)}}
.sheen{animation:sheen 10s ease-in-out infinite}
@keyframes sheen{0%,72%{transform:skewX(-18deg) translateX(0)}100%{transform:skewX(-18deg) translateX(1300px)}}
.cell{animation:wave 4.5s ease-in-out infinite}
@keyframes wave{0%,30%,100%{opacity:1}15%{opacity:.5}}
.bar{transform-box:fill-box;transform-origin:left center;animation:grow 1.6s cubic-bezier(.22,1,.36,1) both}
@keyframes grow{from{transform:scaleX(0)}}
.still{display:none}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.tw{display:none}.still{display:inline}}
</style>
<defs>
<filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22"/></filter>
<filter id="shadow" x="-10%" y="-10%" width="120%" height="140%"><feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="${P.shadow}" flood-opacity=".13"/></filter>
<filter id="softshadow" x="-20%" y="-30%" width="140%" height="190%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="${P.shadow}" flood-opacity=".12"/></filter>
<linearGradient id="cardfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.card1}"/><stop offset="1" stop-color="${P.card2}"/></linearGradient>
<linearGradient id="sh" x1="0" x2="1"><stop offset="0" stop-color="${P.sheen}" stop-opacity="0"/><stop offset=".5" stop-color="${P.sheen}" stop-opacity="${P.sheenOp}"/><stop offset="1" stop-color="${P.sheen}" stop-opacity="0"/></linearGradient>
</defs>
${body}
</svg>`;
}

function render() {
  uid = 0;
  const M = 16, G = 16, X0 = M, FW = W - 2 * M, PAD = 26, half = (FW - G) / 2;
  const S = { label: 13, body: 19, lh: 29 };
  const label = (x, y, text) => T(x, y, 'c700', S.label, RED, esc(text), 'letter-spacing="1.2"');
  const line = (x1, x2, yy, w = 1, color = P.rule2) => `<line x1="${x1}" y1="${yy.toFixed(1)}" x2="${x2}" y2="${yy.toFixed(1)}" stroke="${color}" stroke-width="${w}"/>`;
  const logo = (key, cx, top, size) => {
    if (!ICONS[key]) throw new Error(`No logo called "${key}" in icons.mjs`);
    const [vb, art] = ICONS[key];
    return `<svg x="${(cx - size / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${size}" height="${size}" viewBox="${vb}">${art}</svg>`;
  };
  const caption = (x, yy, tag, text) => T(x, yy, 'g700', 16, INK, esc(tag)) + T(x + tw(tag, 'g700', 16) + 6, yy, 'g400i', 16, MUTE, esc(text));
  let out = '', y = M;
  const add = s => { out += s; };

  // ---- hero
  const heroH = 300;
  add(fcard(X0, y, FW, heroH, '#b08a3e'));
  add(T(X0 + PAD, y + 40, 'c700', S.label, RED, esc(USER), 'letter-spacing="1"') + T(X0 + PAD + tw(USER, 'c700', S.label, 1) + 8, y + 40, 'c700', S.label, SOFT, '[cs.LG]', 'letter-spacing="1"'));
  if (OPEN_TO_WORK) {
    const pw = tw('Open to work', 'c700', 13) + 26;
    add(`<rect x="${X0 + FW - PAD - pw}" y="${y + 22}" width="${pw}" height="28" rx="14" fill="${P.green}" fill-opacity=".12" stroke="${P.green}" stroke-opacity=".4"/>` + T(X0 + FW - PAD - pw / 2, y + 41, 'c700', 13, P.greenText, 'Open to work', 'text-anchor="middle"'));
  }
  add(T(W / 2, y + 80, 'g400', 15, MUTE, 'PREPRINT · WORK IN PROGRESS', 'text-anchor="middle" letter-spacing="1.6"'));
  add(typewriter(y + 142).svg);
  const nameW = tw('Abhinav Raj', 'g700', 26), hhW = tw(' (he/him)', 'g400', 19);
  add(`<text y="${y + 240}"><tspan x="${(W / 2 - (nameW + hhW) / 2).toFixed(1)}" ${ATTR.g700} font-size="26" fill="${INK}">Abhinav Raj</tspan><tspan ${ATTR.g400} font-size="19" fill="${MUTE}"> (he/him)</tspan></text>`);
  add(T(W / 2, y + 272, 'g400i', 18, MUTE, esc('“Watch this space, buddy. I’ve got some cheese to chase.”'), 'text-anchor="middle"'));
  y += heroH + G;

  // ---- about me + achievements: two equal cards
  const RX = X0 + half + G, IW = half - 2 * PAD;
  const pa = para(ABOUT, X0 + PAD, y + 76, IW, S.body, S.lh, INK, { justify: false });
  const rowH = Math.max(76 + pa.h + 62, 72 + ACHIEVEMENTS.length * 84);
  add(fcard(X0, y, half, rowH, '#b08a3e'));
  add(label(X0 + PAD, y + 42, '§1 ABOUT ME'));
  add(pa.svg);
  add(`<line x1="${X0 + PAD}" y1="${y + rowH - 56}" x2="${X0 + half - PAD}" y2="${y + rowH - 56}" stroke="${P.rule2}"/>`);
  add(T(X0 + PAD, y + rowH - 26, 'g400i', 16, MUTE, esc(ABOUT_FOOT)));
  add(fcard(RX, y, half, rowH, '#b08a3e'));
  add(label(RX + PAD, y + 42, '§2 ACHIEVEMENTS'));
  const L = RX + PAD, R = RX + half - PAD;
  let by = y + 76;
  ACHIEVEMENTS.forEach(text => { // bullet points, set like the About text
    const p = para(text, L + 20, by, IW - 20, S.body, S.lh, INK, { justify: false });
    add(`<circle cx="${L + 5}" cy="${(by - 6).toFixed(1)}" r="3.2" fill="${RED}"/>` + p.svg);
    by += p.h + 16;
  });
  add(line(L, R, y + rowH - 56) + T(L, y + rowH - 26, 'g400i', 16, MUTE, esc(RESULTS_CAPTION)));
  y += rowH + G;

  // ---- tech stack: logo with its name underneath, one row per group
  const colX = X0 + PAD + 124, right = X0 + FW - PAD, COLS = 6, cell = (right - colX) / COLS, IC = 40, ROW = 96;
  const groupName = (text, mid) => { // group name, on two lines when long, centred on the row
    const ls = wrapW(text, 'g400i', 18, 112);
    return ls.map((l, k) => T(X0 + PAD, mid + 6 + (k - (ls.length - 1) / 2) * 22, 'g400i', 18, MUTE, esc(l))).join('');
  };
  const dot = (cx, cy) => `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4" fill="#ffffff" stroke="${RED}" stroke-width="2"/>`; // marks a tool still being learned
  let body = line(X0 + PAD, right, y + 90, 1.8, INK) + T(X0 + PAD, y + 114, 'g700', 17, INK, 'Category') + T(colX + 14, y + 114, 'g700', 17, INK, 'Technologies') + line(X0 + PAD, right, y + 127, 0.9, INK);
  let sy = y + 127;
  STACK.forEach(([group, list], g) => {
    if (g) body += line(X0 + PAD, right, sy);
    const rows = Math.ceil(list.length / COLS);
    body += groupName(group, sy + rows * ROW / 2);
    list.forEach(([key, name, learning], k) => {
      const cx = colX + cell * (k % COLS + 0.5), top = sy + Math.floor(k / COLS) * ROW + 15;
      body += logo(key, cx, top, IC) + T(cx, top + IC + 22, learning ? 'g400i' : 'g400', 16, learning ? MUTE : INK, esc(name), 'text-anchor="middle"');
      if (learning) body += dot(cx + IC / 2 + 7, top + 3);
    });
    sy += rows * ROW;
  });
  CONCEPTS.forEach(([group, names]) => {
    body += line(X0 + PAD, right, sy);
    let chips = '', cx = colX + 14, cy = sy + 18;
    names.forEach(n => {
      const w = tw(n, 'g400', 15) + 22;
      if (cx + w > right && cx > colX + 14) { cx = colX + 14; cy += 42; }
      chips += `<rect x="${cx.toFixed(1)}" y="${cy}" width="${w.toFixed(1)}" height="32" rx="16" fill="${P.chip}" stroke="${P.borderDash}"/>` + T(cx + w / 2, cy + 21, 'g400', 15, INK, esc(n), 'text-anchor="middle"');
      cx += w + 8;
    });
    body += groupName(group, (sy + 18 + cy + 32) / 2) + chips;
    sy = cy + 32 + 18;
  });
  body += line(X0 + PAD, right, sy, 1.8, INK);
  const stackH = sy - y + 30;
  add(fcard(X0, y, FW, stackH, '#b08a3e'));
  add(label(X0 + PAD, y + 42, '§3 TECH STACK'));
  add(caption(X0 + PAD, y + 74, 'Table 1.', TABLE_CAPTION));
  if (STACK.some(([, list]) => list.some(t => t[2]))) add(T(right, y + 74, 'g400i', 16, MUTE, 'currently learning', 'text-anchor="end"') + dot(right - tw('currently learning', 'g400i', 16) - 11, y + 69));
  add(body);
  y += stackH + G;

  uid = 8; // keeps the footer's shimmer timing the same as before
  // ---- footer
  const footH = 70;
  add(fcard(X0, y, FW, footH, '#5e5247'));
  add(`<text y="${y + 43}" font-size="18"><tspan x="${X0 + PAD}" ${ATTR.g400} fill="${INK}">Questions, ideas and pull requests are welcome on </tspan><tspan ${ATTR.g400} fill="${RED}">GitHub</tspan><tspan ${ATTR.g400} fill="${INK}">.</tspan></text>`);
  add(T(X0 + FW - PAD, y + 43, 'c400', 14, SOFT, esc(USER), 'text-anchor="end"'));
  y += footH + M + 8;

  return svgShell(+y.toFixed(1), out);
}

// ------------------------------------------------------------------ write files
const svg = render();
const name = `profile-${createHash('sha1').update(svg).digest('hex').slice(0, 10)}.svg`; // new name per change, so GitHub never shows a cached old image
const plain = s => s.replace(/\*\*/g, '');
const alt = `Abhinav Raj (${USER}), ${ABOUT_FOOT}. ${plain(ABOUT)} Achievements: ${ACHIEVEMENTS.map(plain).join(' ')} Tech stack: ${[...STACK.flatMap(s => s[1].map(t => t[1] + (t[2] ? ' (learning)' : ''))), ...CONCEPTS.flatMap(c => c[1])].join(', ')}.`;
mkdirSync(ASSETS, { recursive: true });
for (const f of readdirSync(ASSETS)) if (/^profile-.*\.svg$/.test(f)) unlinkSync(new URL(f, ASSETS));
writeFileSync(new URL(name, ASSETS), svg);
writeFileSync(new URL('README.md', ROOT), `<!-- Generated by scripts/build.mjs. Edit scripts/content.mjs, not this file. -->
<a href="https://github.com/${USER}?tab=repositories"><img src="assets/${name}" width="100%" alt="${esc(alt)}"></a>
`);
console.log(`written: README.md, assets/${name}`);
