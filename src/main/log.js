// Basit kayıt dosyası: %APPDATA%\F-COPY\f-copy.log
// Hatalar artık görünmeyen konsolda kaybolmaz; son hata panelde de gösterilir.
const { app } = require('electron');
const fs = require('fs');
const path = require('path');

const MAX_BYTES = 1024 * 1024;
let lastError = null;
let onError = null;

function file() {
  return path.join(app.getPath('userData'), 'f-copy.log');
}

function write(level, parts) {
  const text = parts.map((p) => (p instanceof Error ? (p.stack || p.message) : typeof p === 'string' ? p : JSON.stringify(p))).join(' ');
  const line = `${new Date().toISOString()} [${level}] ${text}\n`;
  try {
    const f = file();
    fs.mkdirSync(path.dirname(f), { recursive: true });
    try { if (fs.statSync(f).size > MAX_BYTES) fs.renameSync(f, f + '.1'); } catch (_) { /* dosya yok */ }
    fs.appendFileSync(f, line);
  } catch (_) { /* kayıt da yazılamıyorsa yapacak bir şey yok */ }
  return text;
}

function info(...parts) { write('BİLGİ', parts); }

function error(...parts) {
  const text = write('HATA', parts);
  lastError = { at: Date.now(), text: text.split('\n')[0].slice(0, 200) };
  if (onError) { try { onError(lastError); } catch (_) { /* yok say */ } }
}

// console.error ve yakalanmamış hatalar da dosyaya gitsin.
function install(handler) {
  onError = handler || null;
  const orig = console.error.bind(console);
  console.error = (...a) => { orig(...a); error(...a); };
  process.on('uncaughtException', (e) => error('Yakalanmamış hata:', e));
  process.on('unhandledRejection', (e) => error('Yakalanmamış söz (promise):', e instanceof Error ? e : String(e)));
}

module.exports = { info, error, install, file, getLastError: () => lastError };
