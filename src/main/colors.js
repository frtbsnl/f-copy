// Renk metinlerini tanır ve farklı formatlara çevirir.

const COLOR_RE = /^\s*(#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|cmyk|hsb|hsv)\(\s*[^()]{3,80}\))\s*;?\s*$/i;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const round = (v, d = 0) => { const m = 10 ** d; return Math.round(v * m) / m; };

function num(str, scale = 1) {
  const s = String(str).trim();
  if (s.endsWith('%')) return (parseFloat(s) / 100) * scale;
  if (s.endsWith('deg')) return parseFloat(s);
  if (s.endsWith('turn')) return parseFloat(s) * 360;
  if (s.endsWith('rad')) return (parseFloat(s) * 180) / Math.PI;
  return parseFloat(s);
}

function args(str) {
  const inner = str.slice(str.indexOf('(') + 1, str.lastIndexOf(')'));
  const [main, alpha] = inner.split('/');
  const parts = main.replace(/,/g, ' ').split(/\s+/).filter(Boolean);
  if (alpha !== undefined) parts.push(alpha.trim());
  return parts;
}

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}

function hsvToRgb(h, s, v) {
  const l = v * (1 - s / 2);
  const sl = l === 0 || l === 1 ? 0 : (v - l) / Math.min(l, 1 - l);
  return hslToRgb(h, sl, l);
}

const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLin = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function oklabToRgb(L, a, b) {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
  return {
    r: clamp(fromLin(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)) * 255,
    g: clamp(fromLin(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)) * 255,
    b: clamp(fromLin(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)) * 255
  };
}

function rgbToOklab({ r, g, b }) {
  const R = toLin(r / 255), G = toLin(g / 255), B = toLin(b / 255);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  };
}

// Metni {r,g,b,a} renge çevirir; tanınmazsa null.
function parseColor(text) {
  const m = COLOR_RE.exec(String(text || ''));
  if (!m) return null;
  const s = m[1].toLowerCase();
  if (s.startsWith('#')) {
    let h = s.slice(1);
    if (h.length <= 4) h = h.split('').map((c) => c + c).join('');
    const n = (i) => parseInt(h.slice(i, i + 2), 16);
    return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 };
  }
  const fn = s.slice(0, s.indexOf('(')).trim();
  const p = args(s);
  const alpha = (i) => (p[i] !== undefined ? clamp(num(p[i], 1)) : 1);
  try {
    if (fn === 'rgb' || fn === 'rgba') {
      const c = (v) => (String(v).endsWith('%') ? num(v, 255) : parseFloat(v));
      return { r: c(p[0]), g: c(p[1]), b: c(p[2]), a: alpha(3) };
    }
    if (fn === 'hsl' || fn === 'hsla') {
      const pct = (v) => (String(v).endsWith('%') ? num(v, 1) : parseFloat(v) / 100);
      return { ...hslToRgb(num(p[0]), pct(p[1]), pct(p[2])), a: alpha(3) };
    }
    if (fn === 'hsb' || fn === 'hsv') {
      const pct = (v) => (String(v).endsWith('%') ? num(v, 1) : parseFloat(v) / 100);
      return { ...hsvToRgb(num(p[0]), pct(p[1]), pct(p[2])), a: 1 };
    }
    if (fn === 'hwb') {
      const w = num(p[1], 1), bl = num(p[2], 1);
      const base = hslToRgb(num(p[0]), 1, 0.5);
      const f = (c) => (c / 255) * (1 - w - bl) + w;
      return { r: f(base.r) * 255, g: f(base.g) * 255, b: f(base.b) * 255, a: alpha(3) };
    }
    if (fn === 'cmyk') {
      const pct = (v) => (String(v).endsWith('%') ? num(v, 1) : parseFloat(v) > 1 ? parseFloat(v) / 100 : parseFloat(v));
      const [c, mm, y, k] = p.map(pct);
      return { r: 255 * (1 - c) * (1 - k), g: 255 * (1 - mm) * (1 - k), b: 255 * (1 - y) * (1 - k), a: 1 };
    }
    if (fn === 'oklab') {
      const L = String(p[0]).endsWith('%') ? num(p[0], 1) : parseFloat(p[0]);
      return { ...oklabToRgb(L, parseFloat(p[1]), parseFloat(p[2])), a: alpha(3) };
    }
    if (fn === 'oklch') {
      const L = String(p[0]).endsWith('%') ? num(p[0], 1) : parseFloat(p[0]);
      const C = parseFloat(p[1]);
      const H = (num(p[2]) * Math.PI) / 180;
      return { ...oklabToRgb(L, C * Math.cos(H), C * Math.sin(H)), a: alpha(3) };
    }
  } catch (_) {
    return null;
  }
  return { r: NaN, g: NaN, b: NaN, a: 1 }; // lab / lch: tanınır ama çevrilmez
}

function hex2(v) {
  return Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0').toUpperCase();
}

// Bir rengin bütün formatlarını üretir.
function colorFormats(rgb) {
  if (!rgb || Number.isNaN(rgb.r)) return null;
  const r = clamp(rgb.r, 0, 255), g = clamp(rgb.g, 0, 255), b = clamp(rgb.b, 0, 255);
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B), d = max - min;
  let h = 0;
  if (d) {
    if (max === R) h = 60 * (((G - B) / d) % 6);
    else if (max === G) h = 60 * ((B - R) / d + 2);
    else h = 60 * ((R - G) / d + 4);
  }
  if (h < 0) h += 360;
  const l = (max + min) / 2;
  const sl = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const sv = max === 0 ? 0 : d / max;
  const k = 1 - max;
  const cm = (c) => (k === 1 ? 0 : (1 - c - k) / (1 - k));
  const ok = rgbToOklab({ r, g, b });
  const C = Math.sqrt(ok.a ** 2 + ok.b ** 2);
  let H = (Math.atan2(ok.b, ok.a) * 180) / Math.PI;
  if (H < 0) H += 360;
  const a = rgb.a ?? 1;
  const hex = '#' + hex2(r) + hex2(g) + hex2(b) + (a < 1 ? hex2(a * 255) : '');
  return {
    HEX: hex,
    RGB: a < 1 ? `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${round(a, 2)})` : `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`,
    HSL: `hsl(${Math.round(h)} ${Math.round(sl * 100)}% ${Math.round(l * 100)}%)`,
    HSB: `hsb(${Math.round(h)} ${Math.round(sv * 100)}% ${Math.round(max * 100)}%)`,
    CMYK: `cmyk(${Math.round(cm(R) * 100)} ${Math.round(cm(G) * 100)} ${Math.round(cm(B) * 100)} ${Math.round(k * 100)})`,
    OKLCH: `oklch(${round(ok.L, 2)} ${round(C, 2)} ${Math.round(H)})`
  };
}

function isColor(text) {
  return COLOR_RE.test(String(text || ''));
}

module.exports = { parseColor, colorFormats, isColor, rgbToOklab };
