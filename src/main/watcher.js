// Panoyu arka planda izler, her yeni kopyayı kayda çevirir.
const { clipboard, nativeImage, app } = require('electron');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const win32 = require('./win32');
const { classifyText } = require('./classify');
const log = require('./log');

const IMAGE_EXT = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.tif', '.tiff', '.heic', '.svg', '.ico'];
const VIDEO_EXT = ['.mp4', '.mov', '.mkv', '.avi', '.webm', '.wmv', '.m4v'];
const AUDIO_EXT = ['.mp3', '.wav', '.m4a', '.aac', '.flac', '.ogg', '.wma', '.opus'];

const sha = (s) => crypto.createHash('sha1').update(s).digest('hex');
const newId = () => crypto.randomBytes(8).toString('hex');

function mediaKind(file) {
  const ext = path.extname(file).toLowerCase();
  if (IMAGE_EXT.includes(ext)) return 'image';
  if (VIDEO_EXT.includes(ext)) return 'video';
  if (AUDIO_EXT.includes(ext)) return 'audio';
  return null;
}

async function thumbOf(file, kind) {
  try {
    const img = await nativeImage.createThumbnailFromPath(file, { width: 192, height: 192 });
    if (!img.isEmpty()) return img.toDataURL();
  } catch (_) { /* Windows dışı ya da desteklenmeyen dosya */ }
  if (kind === 'image') {
    const img = nativeImage.createFromPath(file);
    if (!img.isEmpty()) return img.resize({ width: 192 }).toDataURL();
  }
  return null;
}

async function iconOf(file) {
  try {
    const icon = await app.getFileIcon(file, { size: 'large' });
    return icon.isEmpty() ? null : icon.toDataURL();
  } catch (_) {
    return null;
  }
}

function createWatcher({ getSettings, mediaDir, onItem }) {
  let timer = null;
  let lastSeq = null;
  let lastSig = '';
  let busy = false;
  let busySince = 0;

  async function readFiles(files) {
    const list = files.map((f) => {
      let size = 0;
      try { size = fs.statSync(f).size; } catch (_) { /* klasör olabilir */ }
      return { path: f, name: path.basename(f), size };
    });
    const hash = sha('f:' + files.join('|'));
    if (files.length === 1 && mediaKind(files[0])) {
      const kind = mediaKind(files[0]);
      return {
        type: 'media', kind, source: 'file', path: files[0], name: list[0].name, size: list[0].size,
        thumb: (await thumbOf(files[0], kind)) || (await iconOf(files[0])), hash
      };
    }
    return {
      type: 'file', files: list, name: files.length === 1 ? list[0].name : `${files.length} öğe`,
      icon: await iconOf(files[0]), hash
    };
  }

  function readBitmap() {
    const img = clipboard.readImage();
    if (img.isEmpty()) return null;
    const png = img.toPNG();
    const hash = sha(png);
    const file = path.join(mediaDir(), hash + '.png');
    if (!fs.existsSync(file)) fs.writeFileSync(file, png);
    const { width, height } = img.getSize();
    return {
      type: 'media', kind: 'image', source: 'bitmap', path: file, name: `Görsel ${width}×${height}`,
      size: png.length, width, height, thumb: img.resize({ width: Math.min(192, width) }).toDataURL(), hash
    };
  }

  // Her adım ayrı korunur: biri bozulursa (dosya, görsel, şifre kontrolü) metin yine kaydedilir.
  function safe(label, fn, fallback) {
    try { return fn(); } catch (err) { log.error(`[pano] ${label}:`, err); return fallback; }
  }

  function withTimeout(promise, ms, label) {
    return Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error(`${label} ${ms} ms içinde bitmedi`)), ms))]);
  }

  function textItem(settings) {
    const text = safe('metin okunamadı', () => clipboard.readText(), '');
    if (!text || !text.trim() || text.length > 1000000) return null;
    const info = safe('metin sınıflandırılamadı', () => classifyText(text, settings), null) || { type: 'text', text };
    return { ...info, hash: sha('t:' + info.text) };
  }

  async function capture() {
    const settings = getSettings();
    if (settings.paused) return;
    if (settings.skipPasswordManagers && safe('şifre kontrolü', () => win32.isSensitiveClipboard(clipboard), false)) {
      log.info('[pano] şifre yöneticisi kopyası atlandı');
      return;
    }

    let item = null;
    const files = safe('dosya listesi okunamadı', () => win32.readFiles(), []);
    if (files.length) {
      try { item = await withTimeout(readFiles(files), 4000, 'dosya önizlemesi'); } catch (err) {
        log.error('[pano] dosya okunamadı:', err);
        item = {
          type: 'file',
          files: files.map((f) => ({ path: f, name: path.basename(f), size: 0 })),
          name: files.length === 1 ? path.basename(files[0]) : `${files.length} öğe`,
          icon: null,
          hash: sha('f:' + files.join('|'))
        };
      }
    }
    if (!item) item = textItem(settings);
    if (!item) {
      const formats = safe('biçimler okunamadı', () => clipboard.availableFormats(), []);
      if (formats.some((f) => f.startsWith('image/'))) item = safe('görsel okunamadı', () => readBitmap(), null);
      else if (formats.length) log.info('[pano] tanınmayan içerik, biçimler:', formats.join(', '));
    }
    if (!item) return;
    const sourceApp = safe('uygulama adı', () => win32.getForegroundAppName(), '');
    onItem({ id: newId(), createdAt: Date.now(), pinned: false, sourceApp, ...item });
    log.info(`[pano] kaydedildi: ${item.type}${item.kind ? '/' + item.kind : ''}`);
  }

  function signature() {
    return safe('imza', () => clipboard.availableFormats().join(',') + '|' + clipboard.readText(), lastSig);
  }

  async function tick() {
    // Takılan bir okuma (ör. dosya simgesi) izlemeyi sonsuza dek durdurmasın.
    if (busy && Date.now() - busySince < 8000) return;
    if (busy) log.error('[pano] önceki okuma takıldı, yeniden başlatılıyor');

    // Windows'ta pano her değiştiğinde artan sıra numarası var. 0 dönerse (erişim yok) içerik imzasına geç.
    let changed = false;
    const seq = win32.available() ? safe('sıra numarası', () => win32.clipboardSeq(), 0) : 0;
    if (seq) {
      changed = seq !== lastSeq;
      lastSeq = seq;
    } else {
      const sig = signature();
      changed = sig !== lastSig;
      lastSig = sig;
    }
    if (!changed) return;

    busy = true;
    busySince = Date.now();
    try { await capture(); } catch (err) { log.error('[pano] okunamadı:', err); } finally { busy = false; }
  }

  return {
    start() {
      // İlk açılışta panoda duranı tekrar kaydetme.
      lastSeq = win32.available() ? safe('sıra numarası', () => win32.clipboardSeq(), 0) : 0;
      lastSig = signature();
      timer = setInterval(() => { tick().catch((err) => log.error('[pano] izleme hatası:', err)); }, 300);
      log.info(`[pano] izleme başladı (Windows API: ${win32.available() ? 'var' : 'yok'}, sıra no: ${lastSeq})`);
    },
    stop() { clearInterval(timer); timer = null; }
  };
}

module.exports = { createWatcher, mediaKind };
