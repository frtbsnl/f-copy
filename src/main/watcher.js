// Panoyu arka planda izler, her yeni kopyayı kayda çevirir.
const { clipboard, nativeImage, app } = require('electron');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const win32 = require('./win32');
const { classifyText } = require('./classify');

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

  async function capture() {
    const settings = getSettings();
    if (settings.paused) return;
    if (settings.skipPasswordManagers && win32.isSensitiveClipboard(clipboard)) return;

    let item = null;
    const files = win32.readFiles();
    if (files.length) {
      item = await readFiles(files);
    } else {
      const text = clipboard.readText();
      if (text && text.trim()) {
        if (text.length > 1000000) return; // çok büyük metinleri kaydetme
        const info = classifyText(text, settings);
        item = { ...info, hash: sha('t:' + info.text) };
      } else if (clipboard.availableFormats().some((f) => f.startsWith('image/'))) {
        item = readBitmap();
      }
    }
    if (!item) return;
    onItem({ id: newId(), createdAt: Date.now(), pinned: false, ...item });
  }

  async function tick() {
    if (busy) return;
    // Windows'ta pano her değiştiğinde artan sıra numarası var; yoksa içerikten imza çıkar.
    if (win32.available()) {
      const seq = win32.clipboardSeq();
      if (seq === lastSeq) return;
      lastSeq = seq;
    } else {
      const sig = clipboard.availableFormats().join(',') + '|' + clipboard.readText();
      if (sig === lastSig) return;
      lastSig = sig;
    }
    busy = true;
    try { await capture(); } catch (err) { console.error('[F-COPY] Pano okunamadı:', err); } finally { busy = false; }
  }

  return {
    start() {
      // İlk açılışta panoda duranı tekrar kaydetme.
      lastSeq = win32.available() ? win32.clipboardSeq() : null;
      lastSig = clipboard.availableFormats().join(',') + '|' + clipboard.readText();
      timer = setInterval(tick, 300);
    },
    stop() { clearInterval(timer); timer = null; }
  };
}

module.exports = { createWatcher, mediaKind };
