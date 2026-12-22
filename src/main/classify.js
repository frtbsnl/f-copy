// Kopyalanan metnin türünü bulur: renk, link, kod ya da düz metin.
const { parseColor, colorFormats, isColor } = require('./colors');
const { findRalByCode, findNearestRal } = require('./ral');

const TRACKING_PARAMS = [
  /^utm_/i, /^fbclid$/i, /^gclid$/i, /^dclid$/i, /^gbraid$/i, /^wbraid$/i, /^msclkid$/i, /^mc_(cid|eid)$/i,
  /^igshid$/i, /^si$/i, /^yclid$/i, /^_hs(enc|mi)$/i, /^mkt_tok$/i, /^ref_src$/i, /^spm$/i, /^twclid$/i
];

function cleanUrl(raw, strip = true) {
  let text = String(raw).trim();
  if (/^www\./i.test(text)) text = 'https://' + text;
  let url;
  try { url = new URL(text); } catch (_) { return null; }
  if (!/^https?:$/.test(url.protocol)) return null;
  if (strip) {
    [...url.searchParams.keys()].forEach((k) => {
      if (TRACKING_PARAMS.some((re) => re.test(k))) url.searchParams.delete(k);
    });
  }
  return url.toString();
}

function isUrl(text) {
  const t = String(text).trim();
  return !/\s/.test(t) && /^(https?:\/\/(?:localhost(?::\d+)?(?:\/[^\s]*)?|[^\s]+\.[^\s]+)|www\.[^\s]+\.[^\s]+)/i.test(t) && t.length < 4000;
}

const SHELL = /^(git|npm|npx|pnpm|yarn|pip|python|py|node|cd|ls|dir|mkdir|rm|del|copy|xcopy|curl|wget|winget|choco|scoop|docker|kubectl|ssh|sudo|apt|pacman|paru|yay|flatpak|powershell|pwsh|cmd|set|setx|echo|cat|grep|code|adb|gradle|dotnet)\b/;

function detectCode(text) {
  const t = String(text).trim();
  if (!t || t.length > 200000) return null;
  const lines = t.split(/\r?\n/);
  const first = lines[0].trim();

  if (/^=\s*[A-ZÇĞİÖŞÜa-zçğıöşü._0-9]+\s*\(/.test(first) || /^=[A-Z]{1,3}\$?\d+[+\-*/]/.test(first)) return 'Excel';
  if (/^\s*<(!doctype|html|div|span|svg|section|head|body|script|style|p |a |img|ul|li|table)\b/i.test(t) && /<\/?[a-z][^>]*>/i.test(t)) return 'HTML';
  if (/^\s*[{[]/.test(t) && /[}\]]\s*$/.test(t)) {
    try { JSON.parse(t); return 'JSON'; } catch (_) { /* devam */ }
  }
  if (/^\s*(select|insert|update|delete|create|alter|with)\b[\s\S]*\b(from|into|set|table|where|values)\b/i.test(t)) return 'SQL';
  if (lines.length <= 3 && SHELL.test(first) && !/[.!?]$/.test(first)) return 'Komut';

  let score = 0;
  if (/[{};]\s*$/m.test(t)) score += 2;
  if (/^\s*(const|let|var|function|import|export|class|return|if|for|while|def|from|public|private|async|await|interface|type|package|using|#include)\b/m.test(t)) score += 2;
  if (/=>|===|!==|::|->|\+\+|&&|\|\|/.test(t)) score += 1;
  if (/^\s*[.#]?[a-z][\w-]*\s*\{[\s\S]*:[\s\S]*;?[\s\S]*\}/im.test(t) && /:\s*[^;]+;/.test(t)) return 'CSS';
  if (/^\s*(def|import|from|class)\b.*:?\s*$/m.test(t) && /:\s*$/m.test(t) && !/[{};]\s*$/m.test(t)) return 'Python';
  if (lines.length > 1 && lines.filter((l) => /^(\s{2,}|\t)/.test(l)).length >= Math.ceil(lines.length / 3)) score += 1;
  if (/\w+\([^)]*\)/.test(t)) score += 1;
  const words = t.split(/\s+/).length;
  const letters = (t.match(/[a-zA-ZçğıöşüÇĞİÖŞÜ]/g) || []).length;
  const symbols = (t.match(/[{}()[\];=<>]/g) || []).length;
  if (symbols / Math.max(1, letters) > 0.08) score += 1;
  if (words > 12 && /[.!?]\s/.test(t) && symbols < 3) score -= 3;
  if (score >= 4) {
    if (/\b(const|let|=>|function|console\.|document\.)/.test(t)) return 'JS';
    if (/\b(public|private|class)\b[\s\S]*;/.test(t)) return 'Kod';
    return 'Kod';
  }
  return null;
}

// Metin için kayıt alanlarını döndürür.
function classifyText(text, settings = {}) {
  const raw = String(text);
  const trimmed = raw.trim();
  if (/^ral\s*[-:]?\s*(\d{4})\b/i.test(trimmed)) {
    const ral = findRalByCode(trimmed);
    if (ral) {
      const rgb = parseColor(ral.hex);
      const fmts = colorFormats(rgb) || {};
      return {
        type: 'color',
        text: ral.code,
        css: ral.hex,
        ral: { code: ral.code, name: ral.name, nameEn: ral.nameEn, hex: ral.hex },
        formats: { RAL: ral.code, Ad: `${ral.code} ${ral.name}`, ...fmts }
      };
    }
  }
  if (isColor(trimmed)) {
    const rgb = parseColor(trimmed);
    const formats = colorFormats(rgb);
    const nearestRal = rgb && !Number.isNaN(rgb.r) ? findNearestRal(rgb) : null;
    return {
      type: 'color',
      text: trimmed,
      css: formats && trimmed.toLowerCase().startsWith('cmyk') ? formats.HEX : trimmed,
      formats,
      nearestRal
    };
  }
  if (isUrl(trimmed)) {
    const url = cleanUrl(trimmed, settings.stripTracking !== false);
    if (url) {
      let host = '';
      try { host = new URL(url).hostname.replace(/^www\./, ''); } catch (_) { /* yok */ }
      return { type: 'link', text: url, url, host };
    }
  }
  const lang = detectCode(raw);
  if (lang) return { type: 'code', text: raw.replace(/\s+$/, ''), lang };
  return { type: 'text', text: raw };
}

module.exports = { classifyText, cleanUrl, detectCode };
