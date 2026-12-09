// F-COPY ana süreç: tepsi simgesi, kısayollar, panel, hızlı geri, ayarlar, güncelleme.
const { app, BrowserWindow, globalShortcut, Tray, Menu, nativeImage, screen, ipcMain, clipboard, shell } = require('electron');
const path = require('path');
const os = require('os');
const fs = require('fs');
const log = require('./log');
const store = require('./store');
const win32 = require('./win32');
const updater = require('./updater');
const { createWatcher } = require('./watcher');
const { fetchPreview } = require('./linkpreview');

const DEMO = process.env.FCOPY_DEMO_SHOT || ''; // geliştirme: örnek verilerle ekran görüntüsü alır
const RENDERER = path.join(__dirname, '..', 'renderer');
const ASSETS = path.join(__dirname, '..', 'assets');
const PRELOAD = path.join(__dirname, '..', 'preload.js');

const SIZES = { s: { w: 720, h: 380 }, m: { w: 840, h: 440 }, l: { w: 960, h: 480 } };
const MARGIN = 12;
const HUD_SIZE = { w: 720, h: 150 };

let tray = null;
let panel = null;
let hud = null;
let settingsWin = null;
let watcher = null;
let prevHwnd = 0;
let shownAt = 0;
let pinned = false;
let quitting = false;
let itemsDirty = true;
let hudState = null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Windows'ta "Saydamlık efektleri" kapalıysa buzlu cam çalışmaz, düz gri görünür.
function transparencyEnabled() {
  if (process.platform !== 'win32') return false;
  try {
    const out = require('child_process').execFileSync('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize', '/v', 'EnableTransparency'], { encoding: 'utf8', windowsHide: true, timeout: 3000 });
    return !/EnableTransparency\s+REG_DWORD\s+0x0\b/i.test(out);
  } catch (_) {
    return true; // anahtar yoksa Windows varsayılanı açıktır
  }
}

// fluent: Windows 11 22H2+ ve saydamlık açık → gerçek buzlu cam (Acrylic).
// clear: diğer Windows'lar → yarı saydam pencere (bulanıklık yok ama arkası görünür).
// solid: Windows dışı (geliştirme).
const WIN_BUILD = parseInt(os.release().split('.')[2] || '0', 10);
const LOOK = process.platform !== 'win32' ? 'solid' : (WIN_BUILD >= 22621 && transparencyEnabled() ? 'fluent' : 'clear');
const FLUENT = LOOK === 'fluent';

function glassOptions() {
  if (LOOK === 'fluent') return { titleBarStyle: 'hidden', backgroundMaterial: 'acrylic', backgroundColor: '#00000000' };
  if (LOOK === 'clear') return { frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: true };
  return { frame: false, backgroundColor: '#0f1a2c' };
}

// Acrylic, boyutu kilitli (resizable:false) pencerelerde tutmuyor. Pencereyi boyutlanabilir
// bırakıp en küçük/en büyük boyutu aynı yaparak boyutu yine sabitliyoruz.
function lockedSize() {
  return FLUENT ? { resizable: true } : { resizable: false };
}

function setFixedBounds(win, b) {
  if (FLUENT) { win.setMinimumSize(1, 1); win.setMaximumSize(10000, 10000); }
  win.setBounds(b);
  if (FLUENT) { win.setMinimumSize(b.width, b.height); win.setMaximumSize(b.width, b.height); }
}

function webPrefs() {
  return { preload: PRELOAD, contextIsolation: true, sandbox: true, spellcheck: false };
}

function iconPath() {
  return path.join(ASSETS, process.platform === 'win32' ? 'tray.ico' : 'tray.png');
}

// Panelin yeri: görev çubuğunun hemen üstü, sol / orta / sağ. Ekranın ortasını geçmez.
function placement(w0, h0, minH = 220) {
  const s = store.getSettings();
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const wa = display.workArea;
  const b = display.bounds;
  // Sol/sağ konumda panel ekranın ortasını geçmesin; ortada ise ekranın %60'ından geniş olmasın.
  const maxW = s.position === 'center' ? wa.width * 0.6 : wa.width / 2 - MARGIN * 2;
  const w = Math.max(Math.min(w0, maxW), Math.min(w0, 520));
  const bottom = wa.y + wa.height - MARGIN;
  const limitTop = Math.max(b.y + b.height / 2, wa.y + MARGIN);
  const h = Math.max(Math.min(minH, h0), Math.min(h0, bottom - limitTop));
  let x = wa.x + wa.width - MARGIN - w;
  if (s.position === 'left') x = wa.x + MARGIN;
  if (s.position === 'center') x = wa.x + (wa.width - w) / 2;
  return { x: Math.round(x), y: Math.round(bottom - h), width: Math.round(w), height: Math.round(h) };
}

function ownHandle(win) {
  try {
    const buf = win.getNativeWindowHandle();
    return buf.length >= 8 ? Number(buf.readBigUInt64LE(0)) : buf.readUInt32LE(0);
  } catch (_) {
    return -1;
  }
}

// ---------- Panel ----------

function createPanel() {
  panel = new BrowserWindow({
    width: 840, height: 440, show: false, title: 'F-COPY',
    ...lockedSize(), movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    skipTaskbar: true, alwaysOnTop: true, icon: iconPath(),
    ...glassOptions(), webPreferences: webPrefs()
  });
  panel.setAlwaysOnTop(true, 'pop-up-menu');
  panel.setMenuBarVisibility(false);
  panel.loadFile(path.join(RENDERER, 'panel.html'), { query: { look: LOOK } });
  panel.on('blur', () => {
    if (Date.now() - shownAt < 300 || pinned) return;
    if (store.getSettings().close.onBlur) hidePanel();
  });
  panel.on('close', (e) => {
    if (!quitting) { e.preventDefault(); hidePanel(); }
  });
}

function payload() {
  const data = { settings: store.getSettings(), update: updater.getState(), version: app.getVersion(), look: LOOK, items: null, lastError: log.getLastError() };
  if (itemsDirty) { data.items = store.getHistory(); itemsDirty = false; }
  return data;
}

function showPanel(opts = {}) {
  if (!panel) createPanel();
  if (hudState) cancelHud();
  if (!opts.inactive) {
    const fg = win32.getForeground();
    if (fg && fg !== ownHandle(panel)) prevHwnd = fg;
  }
  const size = SIZES[store.getSettings().size] || SIZES.m;
  setFixedBounds(panel, placement(size.w, size.h));
  panel.webContents.send('panel:show', payload());
  shownAt = Date.now();
  if (opts.inactive) panel.showInactive();
  else { panel.show(); panel.focus(); }
}

function hidePanel() {
  if (!panel || !panel.isVisible()) return;
  pinned = false;
  panel.hide();
  panel.webContents.send('panel:hidden');
}

function broadcastItems() {
  itemsDirty = true;
  if (panel && panel.isVisible()) {
    panel.webContents.send('items:update', store.getHistory());
    itemsDirty = false;
  }
}

function sendAll(channel, data) {
  [panel, hud, settingsWin].forEach((w) => { if (w && !w.isDestroyed()) w.webContents.send(channel, data); });
}

// ---------- Yapıştırma ----------

async function writeToClipboard(item, format) {
  switch (item.type) {
    case 'text':
    case 'code':
      clipboard.writeText(item.text);
      return true;
    case 'link':
      clipboard.write({ text: item.url, bookmark: item.title || item.url });
      return true;
    case 'color':
      clipboard.writeText((format && item.formats && item.formats[format]) || item.text);
      return true;
    case 'media':
      if (item.source === 'bitmap') {
        const img = nativeImage.createFromPath(item.path);
        if (img.isEmpty()) return false;
        clipboard.writeImage(img);
        return true;
      }
      return win32.setClipboardFiles([item.path]);
    case 'file':
      return win32.setClipboardFiles(item.files.map((f) => f.path));
    default:
      return false;
  }
}

async function pasteItem({ id, format, copyOnly }) {
  const item = store.getHistory().find((h) => h.id === id);
  if (!item) return false;
  const ok = await writeToClipboard(item, format);
  if (!ok) return false;
  const s = store.getSettings();
  if (copyOnly) {
    if (s.close.onPaste) hidePanel();
    return true;
  }
  const target = prevHwnd;
  hidePanel();
  await sleep(90);
  win32.focusWindow(target);
  await sleep(50);
  win32.sendCtrlV();
  if (!s.close.onPaste) setTimeout(() => showPanel({ inactive: true }), 300);
  return true;
}

// ---------- Hızlı geri (Ctrl+Shift+B) ----------

function createHud() {
  hud = new BrowserWindow({
    width: HUD_SIZE.w, height: HUD_SIZE.h, show: false, focusable: false, title: 'F-COPY',
    ...lockedSize(), movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    skipTaskbar: true, alwaysOnTop: true, ...glassOptions(), webPreferences: webPrefs()
  });
  hud.setAlwaysOnTop(true, 'screen-saver');
  hud.setIgnoreMouseEvents(true);
  hud.loadFile(path.join(RENDERER, 'hud.html'), { query: { look: LOOK } });
}

function sendHud() {
  if (!hud || !hudState) return;
  const strip = (i) => ({ id: i.id, type: i.type, text: i.text, name: i.name, kind: i.kind, thumb: i.thumb, css: i.css, host: i.host, title: i.title, lang: i.lang });
  hud.webContents.send('hud:state', { items: hudState.list.map(strip), idx: hudState.idx, hotkey: store.getSettings().hotkeys.back });
}

function onBackHotkey() {
  const list = store.getHistory();
  if (!list.length) return;
  if (panel && panel.isVisible()) hidePanel();
  if (!hudState) {
    hudState = {
      list: list.slice(0, 8),
      idx: Math.min(1, list.length - 1),
      target: win32.getForeground(),
      mods: win32.modifierKeys(store.getSettings().hotkeys.back)
    };
    if (!hud) createHud();
    setFixedBounds(hud, placement(HUD_SIZE.w, HUD_SIZE.h, HUD_SIZE.h));
    sendHud();
    hud.showInactive();
    try { globalShortcut.register('Escape', cancelHud); } catch (_) { /* yok say */ }
    if (win32.available() && hudState.mods.length) {
      hudState.poll = setInterval(() => {
        if (hudState && hudState.mods.every((vk) => !win32.isKeyDown(vk))) commitHud();
      }, 30);
    } else {
      hudState.timer = setTimeout(commitHud, 1400);
    }
  } else {
    hudState.idx = (hudState.idx + 1) % hudState.list.length;
    sendHud();
    if (hudState.timer) { clearTimeout(hudState.timer); hudState.timer = setTimeout(commitHud, 1400); }
  }
}

function stopHud() {
  if (!hudState) return null;
  const s = hudState;
  clearInterval(s.poll);
  clearTimeout(s.timer);
  hudState = null;
  try { globalShortcut.unregister('Escape'); } catch (_) { /* yok say */ }
  if (hud) hud.hide();
  return s;
}

function cancelHud() {
  stopHud();
}

async function commitHud() {
  const s = stopHud();
  if (!s) return;
  const item = s.list[s.idx];
  if (!item || !(await writeToClipboard(item))) return;
  await sleep(40);
  win32.focusWindow(s.target);
  await sleep(30);
  win32.sendCtrlV();
}

// ---------- Kısayollar ----------

function safeRegister(accelerator, fn) {
  if (!accelerator) return true;
  try { return globalShortcut.register(accelerator, fn); } catch (_) { return false; }
}

function onPanelHotkey() {
  if (panel && panel.isVisible()) {
    if (store.getSettings().close.onHotkey) hidePanel();
    else panel.focus();
  } else {
    showPanel();
  }
}

function registerHotkeys() {
  globalShortcut.unregisterAll();
  const s = store.getSettings();
  const errors = {};
  if (!safeRegister(s.hotkeys.panel, onPanelHotkey)) errors.panel = true;
  if (!safeRegister(s.hotkeys.back, onBackHotkey)) errors.back = true;
  return errors;
}

// ---------- Ayarlar ----------

function applyLogin() {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  app.setLoginItemSettings({ openAtLogin: !!store.getSettings().startWithWindows, args: ['--hidden'] });
}

function applySettings(patch) {
  const before = store.getSettings();
  store.updateSettings(patch);
  let errors = {};
  if (patch.hotkeys) {
    errors = registerHotkeys();
    if (errors.panel || errors.back) {
      // Başka program kullanıyorsa eski kısayola dön.
      store.updateSettings({
        hotkeys: { panel: errors.panel ? before.hotkeys.panel : store.getSettings().hotkeys.panel, back: errors.back ? before.hotkeys.back : store.getSettings().hotkeys.back }
      });
      registerHotkeys();
    }
  }
  if (patch.startWithWindows !== undefined) applyLogin();
  if (patch.keepDays !== undefined || patch.maxItems !== undefined) {
    store.prune();
    store.saveHistoryNow();
    broadcastItems();
  }
  rebuildTray();
  sendAll('settings:update', store.getSettings());
  return { settings: store.getSettings(), errors };
}

function openSettings() {
  if (settingsWin) { settingsWin.show(); settingsWin.focus(); return; }
  settingsWin = new BrowserWindow({
    width: 560, height: 780, show: false, title: 'F-COPY Ayarları', icon: iconPath(),
    ...lockedSize(), maximizable: false, fullscreenable: false,
    ...glassOptions(), webPreferences: webPrefs()
  });
  settingsWin.setMenuBarVisibility(false);
  if (FLUENT) { settingsWin.setMinimumSize(560, 780); settingsWin.setMaximumSize(560, 780); }
  settingsWin.loadFile(path.join(RENDERER, 'settings.html'), { query: { look: LOOK } });
  settingsWin.once('ready-to-show', () => { if (!DEMO) settingsWin.show(); });
  settingsWin.on('closed', () => {
    settingsWin = null;
    registerHotkeys(); // kayıt sırasında askıya alındıysa geri aç
  });
}

// ---------- Tepsi ----------

function updateLabel(u) {
  if (u.status === 'available') return `${u.major ? 'Büyük güncelleme var' : 'Güncelleme var'} · v${u.version} — Yükle`;
  if (u.status === 'downloading') return `Güncelleme indiriliyor… %${u.progress}`;
  if (u.status === 'ready') return 'Güncelleme kuruluyor…';
  return null;
}

function rebuildTray() {
  if (!tray) return;
  const s = store.getSettings();
  const u = updater.getState();
  const label = updateLabel(u);
  const template = [
    { label: 'Paneli aç', accelerator: s.hotkeys.panel, registerAccelerator: false, click: () => showPanel() },
    { label: 'Kaydı duraklat (gizli mod)', type: 'checkbox', checked: !!s.paused, click: (mi) => applySettings({ paused: mi.checked }) },
    { label: 'Geçmişi temizle (sabitlenenler kalır)', click: () => { store.clearHistory(true); broadcastItems(); } },
    { type: 'separator' }
  ];
  if (label) template.push({ label, enabled: u.status === 'available', click: () => updater.download() }, { type: 'separator' });
  template.push(
    { label: 'Ayarlar', click: openSettings },
    { label: 'Kayıt dosyasını aç', click: () => shell.openPath(log.file()) },
    { label: `Sürüm ${app.getVersion()}`, enabled: false },
    { type: 'separator' },
    { label: 'Çıkış', click: () => { quitting = true; app.quit(); } }
  );
  tray.setContextMenu(Menu.buildFromTemplate(template));
  tray.setToolTip(s.paused ? 'F-COPY (duraklatıldı)' : 'F-COPY');
}

function createTray() {
  tray = new Tray(nativeImage.createFromPath(iconPath()));
  tray.on('click', () => {
    prevHwnd = 0;
    if (panel && panel.isVisible()) hidePanel();
    else showPanel();
  });
  rebuildTray();
}

// ---------- Kayıtlar ----------

function onNewItem(item) {
  const added = store.addItem(item);
  broadcastItems();
  if (added.type === 'link' && store.getSettings().linkPreviews && !added.title) {
    fetchPreview(added.url).then((p) => {
      if (!p) return;
      store.patchItem(added.id, p);
      broadcastItems();
    });
  }
}

// ---------- IPC ----------

function setupIpc() {
  ipcMain.handle('panel:close', () => hidePanel());
  ipcMain.handle('panel:pin', (_e, v) => { pinned = !!v; });
  ipcMain.handle('item:paste', (_e, args) => pasteItem(args || {}));
  ipcMain.handle('item:pin', (_e, { id, value }) => { store.patchItem(id, { pinned: !!value }); broadcastItems(); });
  ipcMain.handle('item:delete', (_e, id) => { store.removeItem(id); broadcastItems(); });
  ipcMain.handle('item:reveal', (_e, p) => { if (p && fs.existsSync(p)) shell.showItemInFolder(p); });
  ipcMain.handle('item:openUrl', (_e, url) => { if (/^https?:\/\//i.test(url)) shell.openExternal(url); });
  ipcMain.on('item:drag', (e, id) => {
    const item = store.getHistory().find((h) => h.id === id);
    if (!item) return;
    const files = item.type === 'file' ? item.files.map((f) => f.path) : item.path ? [item.path] : [];
    const existing = files.filter((f) => fs.existsSync(f));
    if (!existing.length) return;
    let icon = item.thumb || item.icon ? nativeImage.createFromDataURL(item.thumb || item.icon) : nativeImage.createFromPath(iconPath());
    if (icon.isEmpty()) icon = nativeImage.createFromPath(iconPath());
    e.sender.startDrag({ files: existing, file: existing[0], icon: icon.resize({ width: 64 }) });
  });
  ipcMain.handle('settings:get', () => ({ settings: store.getSettings(), version: app.getVersion(), update: updater.getState(), look: LOOK }));
  ipcMain.handle('settings:set', (_e, patch) => applySettings(patch || {}));
  ipcMain.handle('settings:open', () => { hidePanel(); openSettings(); });
  ipcMain.handle('settings:close', () => { if (settingsWin) settingsWin.close(); });
  ipcMain.handle('hotkeys:suspend', (_e, v) => { if (v) globalShortcut.unregisterAll(); else registerHotkeys(); });
  ipcMain.handle('history:clear', () => { store.clearHistory(true); broadcastItems(); });
  ipcMain.handle('update:download', () => updater.download());
  ipcMain.handle('update:check', () => updater.check());
}

// ---------- Geliştirme: örnek veriyle ekran görüntüsü ----------

async function runDemo() {
  const sample = require('./sample');
  sample.forEach((it) => store.getHistory().push(it));
  createPanel();
  createHud();
  openSettings();
  await sleep(1500);
  showPanel();
  hudState = { list: store.getHistory().slice(0, 8), idx: 1 };
  hud.setBounds({ x: 0, y: 0, width: HUD_SIZE.w, height: HUD_SIZE.h });
  sendHud();
  await sleep(1500);
  const shots = [[panel, ''], [hud, '-hud'], [settingsWin, '-ayarlar']];
  for (const [w, suffix] of shots) {
    const img = await w.webContents.capturePage();
    fs.writeFileSync(DEMO.replace(/\.png$/, suffix + '.png'), img.toPNG());
  }
  app.exit(0);
}

// ---------- Başlangıç ----------

function start() {
  app.setAppUserModelId('com.frtbsnl.fcopy');

  log.install((err) => sendAll('app:error', err));
  app.whenReady().then(() => {
    log.info(`F-COPY ${app.getVersion()} başladı · Windows ${os.release()} · görünüm: ${LOOK}`);
    store.loadSettings();
    if (DEMO) { setupIpc(); runDemo(); return; }
    store.loadHistory();
    setupIpc();
    createTray();
    createPanel();
    const errors = registerHotkeys();
    applyLogin();

    watcher = createWatcher({ getSettings: store.getSettings, mediaDir: store.mediaDir, onItem: onNewItem });
    watcher.start();

    updater.init((state) => { rebuildTray(); sendAll('update:state', state); });

    const s = store.getSettings();
    if (!s.firstRunDone || errors.panel) {
      tray.displayBalloon({
        iconType: 'info',
        title: errors.panel ? 'F-COPY: kısayol kullanılamıyor' : 'F-COPY arka planda çalışıyor',
        content: errors.panel
          ? 'Ctrl+Shift+V başka bir program tarafından kullanılıyor. Tepsi simgesi › Ayarlar\'dan başka bir kısayol seç.'
          : 'Kopyaladıkların burada birikir. Açmak için Ctrl + Shift + V, bir öncekine dönmek için Ctrl + Shift + B.'
      });
      store.updateSettings({ firstRunDone: true });
    }
  }).catch((err) => log.error('Başlangıç hatası:', err));

  app.on('second-instance', () => openSettings());
  app.on('window-all-closed', () => { /* tepside çalışmaya devam et */ });
  app.on('before-quit', () => { quitting = true; store.saveHistoryNow(); });
  app.on('will-quit', () => { globalShortcut.unregisterAll(); if (watcher) watcher.stop(); });
}

if (DEMO) {
  app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'fcopy-demo-')));
  start();
} else if (app.requestSingleInstanceLock()) {
  start();
} else {
  app.quit();
}
