// Link kopyalanınca sayfanın başlığını, kapak görselini ve ikonunu getirir.
const { net } = require('electron');

function pick(html, re) {
  const m = re.exec(html);
  return m ? decode(m[1].trim()) : '';
}

function decode(s) {
  return s
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}

function meta(html, prop) {
  const a = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']+)["']`, 'i');
  const b = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${prop}["']`, 'i');
  return pick(html, a) || pick(html, b);
}

function absolute(href, base) {
  if (!href) return '';
  try {
    const u = new URL(href, base);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
  } catch (_) {
    return '';
  }
}

async function fetchPreview(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await net.fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) F-COPY', Accept: 'text/html' }
    });
    const type = res.headers.get('content-type') || '';
    if (!res.ok || !type.includes('text/html')) return null;
    // Sadece sayfanın başını oku (başlık ve meta etiketleri orada).
    const reader = res.body.getReader();
    let html = '';
    const decoder = new TextDecoder();
    while (html.length < 400000) {
      const { done, value } = await reader.read();
      if (done) break;
      html += decoder.decode(value, { stream: true });
      if (/<\/head>/i.test(html)) break;
    }
    reader.cancel().catch(() => {});
    const finalUrl = res.url || url;
    const title = meta(html, 'og:title') || pick(html, /<title[^>]*>([^<]{1,300})<\/title>/i);
    const image = absolute(meta(html, 'og:image') || meta(html, 'twitter:image'), finalUrl);
    const iconHref = pick(html, /<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]*href=["']([^"']+)["']/i) ||
      pick(html, /<link[^>]+href=["']([^"']+)["'][^>]*rel=["'][^"']*icon[^"']*["']/i);
    const favicon = absolute(iconHref || '/favicon.ico', finalUrl);
    return { title: title.slice(0, 200), image, favicon };
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { fetchPreview };
