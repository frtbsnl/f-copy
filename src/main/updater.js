// GitHub Releases üzerinden güncelleme. Yeni sürüm çıkınca panelde ve tepside
// "Güncelleme var" düğmesi görünür; tıklanınca indirilir ve kurulur.
const { app } = require('electron');

let autoUpdater = null;
let state = { status: 'idle', version: null, major: false, progress: 0 };
let listener = () => {};

function set(patch) {
  state = { ...state, ...patch };
  listener(state);
}

function isMajor(current, next) {
  const a = String(current).split('.').map(Number);
  const b = String(next).split('.').map(Number);
  return (b[0] || 0) > (a[0] || 0) || ((b[0] || 0) === (a[0] || 0) && (b[1] || 0) > (a[1] || 0));
}

function init(onChange) {
  listener = onChange || listener;
  if (!app.isPackaged) return; // geliştirme sırasında güncelleme denetlenmez
  try {
    ({ autoUpdater } = require('electron-updater'));
  } catch (err) {
    console.error('[F-COPY] electron-updater yüklenemedi:', err);
    return;
  }
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-available', (info) => set({ status: 'available', version: info.version, major: isMajor(app.getVersion(), info.version) }));
  autoUpdater.on('update-not-available', () => { if (state.status === 'checking') set({ status: 'idle' }); });
  autoUpdater.on('download-progress', (p) => set({ status: 'downloading', progress: Math.round(p.percent || 0) }));
  autoUpdater.on('update-downloaded', () => {
    set({ status: 'ready' });
    setTimeout(() => autoUpdater.quitAndInstall(true, true), 800);
  });
  autoUpdater.on('error', (err) => {
    console.error('[F-COPY] Güncelleme hatası:', err);
    if (state.status === 'downloading') set({ status: 'available' });
    else if (state.status === 'checking') set({ status: 'idle' });
  });
  setTimeout(check, 15000);
  setInterval(check, 6 * 60 * 60 * 1000);
}

function check() {
  if (!autoUpdater || ['downloading', 'ready'].includes(state.status)) return;
  if (state.status !== 'available') set({ status: 'checking' });
  autoUpdater.checkForUpdates().catch(() => {});
}

function download() {
  if (autoUpdater && state.status === 'available') {
    set({ status: 'downloading', progress: 0 });
    autoUpdater.downloadUpdate().catch(() => set({ status: 'available' }));
  }
}

module.exports = { init, check, download, getState: () => state };
