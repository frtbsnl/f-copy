// F-COPY ana süreç: tepsi simgesi, kısayollar, panel, hızlı geri, ayarlar, OCR, kuyruk, RAL katalog, güncelleme.
const { app, BrowserWindow, globalShortcut, Tray, Menu, nativeImage, screen, ipcMain, clipboard, shell, desktopCapturer, dialog } = require('electron');
const path = require('path');
const os = require('os');
const fs = require('fs');
const crypto = require('crypto');
const { execFile } = require('child_process');
const log = require('./log');
const store = require('./store');
const win32 = require('./win32');
const updater = require('./updater');
const { createWatcher } = require('./watcher');
const { fetchPreview } = require('./linkpreview');
const { classifyText } = require('./classify');
const { getCatalog, parseCustomPalette } = require('./ral');
const { parseColor, colorFormats } = require('./colors');
const ocr = require('./ocr');

const DEMO = process.env.FCOPY_DEMO_SHOT || '';
const RENDERER = path.join(__dirname, '..', 'renderer');
const ASSETS = path.join(__dirname, '..', 'assets');
const PRELOAD = path.join(__dirname, '..', 'preload.js');

const SIZES = { s: { w: 960, h: 460 }, m: { w: 1160, h: 540 }, l: { w: 1320, h: 620 } };
const MARGIN = 12;
const HUD_SIZE = { w: 720, h: 150 };
const QUEUE_SIZE = { w: 340, h: 72 };

let tray = null;
let panel = null;
let hud = null;
let settingsWin = null;
let snipWin = null;
let queueWin = null;
let watcher = null;
let prevHwnd = 0;
let shownAt = 0;
let pinned = false;
let quitting = false;
let itemsDirty = true;
let hudState = null;
let resizingByCode = false;
let resizeSaveTimer = null;
let snipMeta = null;

const queueState = { active: false, items: [], idx: 0, pasting: false };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (s) => crypto.createHash('sha1').update(s).digest('hex');
const newId = () => crypto.randomBytes(8).toString('hex');

// Windows'ta "Saydamlık efektleri" kapalıysa buzlu cam çalışmaz, düz gri görünür.
function transparencyEnabled() {
  if (process.platform !== 'win32') return false;
  try {
    const out = require('child_process').execFileSync(
      'reg',
      ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize', '/v', 'EnableTransparency'],
      { encoding: 'utf8', windowsHide: true, timeout: 3000 }
    );
    return !/EnableTransparency\s+REG_DWORD\s+0x0\b/i.test(out);
  } catch (_) {
    return true;
  }
}

// Windows 11 22H2 ve sonrası (saydamlık açıksa): gerçek buzlu cam (Acrylic). Öncesi: koyu cam gradyanı.
const WIN_BUILD = parseInt(os.release().split('.')[2] || '0', 10);
const FLUENT = process.platform === 'win32' && WIN_BUILD >= 22621 && transparencyEnabled();
const LOOK = FLUENT ? 'fluent' : 'solid';

function glassOptions() {
  return FLUENT
    ? { titleBarStyle: 'hidden', backgroundMaterial: 'acrylic', backgroundColor: '#00000000' }
    : { frame: false, backgroundColor: '#111826' };
}

function webPrefs() {
  return { preload: PRELOAD, contextIsolation: true, sandbox: true, spellcheck: false };
}

function iconPath() {
  return path.join(ASSETS, process.platform === 'win32' ? 'tray.ico' : 'tray.png');
}

// Panelin yeri: görev çubuğunun hemen üstü, sol / orta / sağ.
function placement(w0, h0, minH = 260) {
  const s = store.getSettings();
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const wa = display.workArea;
  const w = Math.min(w0, wa.width - MARGIN * 2);
  const bottom = wa.y + wa.height - MARGIN;
  const maxH = Math.max(minH, Math.round(wa.height * 0.72) - MARGIN);
  const h = Math.max(Math.min(minH, h0), Math.min(h0, maxH));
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

function notifyUser(title, body) {
  if (panel && !panel.isDestroyed() && panel.isVisible()) {
    panel.webContents.send('panel:toast', body);
  } else if (tray) {
    try { tray.displayBalloon({ iconType: 'info', title, content: body }); } catch (_) { /* yok say */ }
  }
}

function normalizeUserPath(rawPath) {
  let s = String(rawPath || '').trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  if (!s) return '';
  try { return path.normalize(s); } catch (_) { return s; }
}

async function revealPath(rawPath) {
  const p = normalizeUserPath(rawPath);
  if (!p) return { ok: false, status: 'invalid', message: 'Geçerli dosya yolu yok' };
  try {
    if (fs.existsSync(p)) {
      hidePanel();
      try {
        shell.showItemInFolder(p);
      } catch (err) {
        log.error('[reveal] showItemInFolder başarısız, explorer yedeği deneniyor:', err);
        execFile('explorer.exe', ['/select,', p], { windowsHide: false }, () => {});
      }
      return { ok: true, status: 'revealed' };
    }
    const parent = path.dirname(p);
    if (parent && parent !== p && fs.existsSync(parent)) {
      hidePanel();
      await shell.openPath(parent);
      return { ok: true, status: 'parent', message: 'Öğe taşınmış veya silinmiş; üst klasörü açıldı' };
    }
    return { ok: false, status: 'missing', message: 'Dosya veya klasör artık bu konumda yok' };
  } catch (err) {
    log.error('[reveal] hata:', err);
    return { ok: false, status: 'error', message: 'Klasör açılamadı' };
  }
}

async function openLocalPath(rawPath) {
  const p = normalizeUserPath(rawPath);
  if (!p || !fs.existsSync(p)) {
    return { ok: false, message: 'Dosya veya klasör artık bu konumda yok' };
  }
  try {
    hidePanel();
    const err = await shell.openPath(p);
    if (err) {
      log.error('[openPath] hata:', err);
      return { ok: false, message: 'Açılamadı: ' + err };
    }
    return { ok: true };
  } catch (err) {
    log.error('[openPath] istisna:', err);
    return { ok: false, message: 'Açılamadı' };
  }
}

async function openExternalUrl(rawUrl) {
  const url = String(rawUrl || '').trim();
  const isHttp = /^https?:\/\//i.test(url);
  const isMail = /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(url);
  if (!isHttp && !isMail) {
    return { ok: false, message: 'Geçersiz bağlantı' };
  }
  try {
    hidePanel();
    await shell.openExternal(url);
    return { ok: true };
  } catch (err) {
    log.error('[openExternal] hata:', err);
    return { ok: false, message: 'Bağlantı açılamadı' };
  }
}

function collapseLines(text) {
  return String(text || '').replace(/\s*\r?\n+\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

// ---------- Panel ----------

function applyPanelBounds() {
  if (!panel || panel.isDestroyed()) return;
  const s = store.getSettings();
  const preset = SIZES[s.size] || SIZES.m;
  const target = s.customSize && s.customSize.w && s.customSize.h ? s.customSize : preset;
  resizingByCode = true;
  panel.setBounds(placement(target.w, target.h));
  setTimeout(() => { resizingByCode = false; }, 120);
}

function createPanel() {
  panel = new BrowserWindow({
    width: 1160, height: 540, minWidth: 780, minHeight: 360, show: false, title: 'F-COPY',
    resizable: true, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    skipTaskbar: true, alwaysOnTop: true, icon: iconPath(),
    ...glassOptions(), webPreferences: webPrefs()
  });
  panel.setAlwaysOnTop(true, 'pop-up-menu');
  panel.setMenuBarVisibility(false);
  panel.loadFile(path.join(RENDERER, 'panel.html'), { query: { look: LOOK } });
  panel.on('resize', () => {
    if (resizingByCode || !panel || panel.isDestroyed() || !panel.isVisible()) return;
    clearTimeout(resizeSaveTimer);
    resizeSaveTimer = setTimeout(() => {
      if (!panel || panel.isDestroyed()) return;
      const [w, h] = panel.getSize();
      store.updateSettings({ customSize: { w, h } });
      sendAll('settings:update', store.getSettings());
    }, 250);
  });
  panel.on('blur', () => {
    if (Date.now() - shownAt < 300 || pinned) return;
    if (store.getSettings().close.onBlur) hidePanel();
  });
  panel.on('close', (e) => {
    if (!quitting) { e.preventDefault(); hidePanel(); }
  });
}

function payload() {
  const data = { settings: store.getSettings(), update: updater.getState(), version: app.getVersion(), look: LOOK, items: null };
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
  applyPanelBounds();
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
  if (panel && !panel.isDestroyed() && panel.isVisible()) {
    panel.webContents.send('items:update', store.getHistory());
    itemsDirty = false;
  }
}

function sendAll(channel, data) {
  [panel, hud, settingsWin, queueWin].forEach((w) => {
    if (w && !w.isDestroyed()) w.webContents.send(channel, data);
  });
}

// ---------- Yapıştırma ----------

async function writeToClipboard(item, format, singleLine = false) {
  switch (item.type) {
    case 'text':
    case 'code': {
      const txt = singleLine ? collapseLines(item.text) : item.text;
      clipboard.writeText(txt);
      return true;
    }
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

async function pasteTextDirect(text, copyOnly = false) {
  clipboard.writeText(String(text || ''));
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

async function pasteItem({ id, format, copyOnly, singleLine }) {
  const item = store.getHistory().find((h) => h.id === id);
  if (!item) return false;
  const ok = await writeToClipboard(item, format, !!singleLine);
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
    width: HUD_SIZE.w, height: HUD_SIZE.h, show: false, title: 'F-COPY',
    resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    skipTaskbar: true, alwaysOnTop: true, ...glassOptions(), webPreferences: webPrefs()
  });
  hud.setAlwaysOnTop(true, 'screen-saver');
  hud.setMenuBarVisibility(false);
  hud.loadFile(path.join(RENDERER, 'hud.html'), { query: { look: LOOK } });
  hud.on('blur', () => { if (hudState && Date.now() - hudState.openedAt > 300) cancelHud(); });
}

function sendHud() {
  if (!hud || !hudState) return;
  const strip = (i) => ({ id: i.id, type: i.type, text: i.text, name: i.name, label: i.label, kind: i.kind, thumb: i.thumb, css: i.css, host: i.host, title: i.title, lang: i.lang });
  hud.webContents.send('hud:state', { items: hudState.list.map(strip), idx: hudState.idx, hotkey: store.getSettings().hotkeys.back });
}

function moveHud(delta) {
  if (!hudState) return;
  const n = hudState.list.length;
  hudState.idx = (hudState.idx + delta + n) % n;
  sendHud();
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
      openedAt: Date.now()
    };
    if (!hud) createHud();
    hud.setBounds(placement(HUD_SIZE.w, HUD_SIZE.h, HUD_SIZE.h));
    sendHud();
    hud.show();
    hud.focus();
  } else {
    moveHud(1);
  }
}

function stopHud() {
  if (!hudState) return null;
  const s = hudState;
  hudState = null;
  if (hud) hud.hide();
  return s;
}

function cancelHud() {
  stopHud();
}

async function commitHud(index) {
  if (hudState && Number.isInteger(index) && index >= 0 && index < hudState.list.length) hudState.idx = index;
  const s = stopHud();
  if (!s) return;
  const item = s.list[s.idx];
  if (!item || !(await writeToClipboard(item))) return;
  await sleep(40);
  win32.focusWindow(s.target);
  await sleep(60);
  win32.sendCtrlV();
}

// ---------- Sıralı Yapıştırma (Kuyruk) ----------

function queuePayload() {
  const next = queueState.items[queueState.idx];
  const nextText = next
    ? (next.label || next.title || next.name || next.text || '').replace(/\s+/g, ' ').trim().slice(0, 60)
    : '';
  return {
    active: queueState.active,
    items: queueState.items.map((i) => ({ id: i.id, type: i.type })),
    idx: queueState.idx,
    nextText,
    hotkey: store.getSettings().hotkeys.queuePaste
  };
}

function broadcastQueue() {
  const data = queuePayload();
  if (queueWin && !queueWin.isDestroyed()) queueWin.webContents.send('queue:state', data);
  if (panel && !panel.isDestroyed()) panel.webContents.send('queue:state', data);
}

function createQueueWin() {
  queueWin = new BrowserWindow({
    width: QUEUE_SIZE.w, height: QUEUE_SIZE.h, show: false, focusable: false, title: 'F-COPY Kuyruk',
    resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    skipTaskbar: true, alwaysOnTop: true, ...glassOptions(), webPreferences: webPrefs()
  });
  queueWin.setAlwaysOnTop(true, 'screen-saver');
  queueWin.loadFile(path.join(RENDERER, 'queue.html'), { query: { look: LOOK } });
  queueWin.on('closed', () => { queueWin = null; });
}

function positionQueueWin() {
  if (!queueWin || queueWin.isDestroyed()) return;
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const wa = display.workArea;
  queueWin.setBounds({
    x: Math.round(wa.x + wa.width - QUEUE_SIZE.w - 16),
    y: Math.round(wa.y + wa.height - QUEUE_SIZE.h - 16),
    width: QUEUE_SIZE.w,
    height: QUEUE_SIZE.h
  });
}

function startQueue() {
  const s = store.getSettings();
  if (!s.features || !s.features.queue) return;
  queueState.active = true;
  queueState.items = [];
  queueState.idx = 0;
  queueState.pasting = false;
  if (!queueWin) createQueueWin();
  positionQueueWin();
  broadcastQueue();
  queueWin.showInactive();
  if (s.hotkeys.queuePaste) {
    safeRegister(s.hotkeys.queuePaste, pasteNextInQueue);
  }
}

function stopQueue() {
  const s = store.getSettings();
  queueState.active = false;
  queueState.items = [];
  queueState.idx = 0;
  queueState.pasting = false;
  if (s.hotkeys.queuePaste) {
    try { globalShortcut.unregister(s.hotkeys.queuePaste); } catch (_) { /* yok say */ }
  }
  if (queueWin && !queueWin.isDestroyed()) queueWin.hide();
  broadcastQueue();
}

function toggleQueue() {
  if (queueState.active) stopQueue();
  else startQueue();
}

async function pasteNextInQueue() {
  if (!queueState.active || queueState.idx >= queueState.items.length) return;
  const item = queueState.items[queueState.idx];
  queueState.pasting = true;
  const ok = await writeToClipboard(item);
  if (ok) {
    queueState.idx++;
    broadcastQueue();
    await sleep(40);
    win32.sendCtrlV();
  }
  setTimeout(() => { queueState.pasting = false; }, 400);
  if (queueState.idx >= queueState.items.length) {
    setTimeout(() => { if (queueState.active && queueState.idx >= queueState.items.length) stopQueue(); }, 650);
  }
}

// ---------- Yerel OCR (Ekran Seçimi) ----------

function closeSnip() {
  if (snipWin && !snipWin.isDestroyed()) {
    snipWin.close();
  }
  snipWin = null;
  snipMeta = null;
}

async function startOcrSnip() {
  const s = store.getSettings();
  if (s.features && s.features.ocr === false) return false;
  hidePanel();
  closeSnip();

  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const b = display.bounds;
  const sf = display.scaleFactor || 1;
  const tw = Math.round(b.width * sf);
  const th = Math.round(b.height * sf);

  let sources = [];
  try {
    sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: tw, height: th }
    });
  } catch (err) {
    notifyUser('F-COPY OCR', 'Ekran görüntüsü alınamadı.');
    return false;
  }
  if (!sources.length) return false;
  const match = sources.find((src) => String(src.display_id) === String(display.id)) || sources[0];
  const img = match.thumbnail;
  if (img.isEmpty()) return false;

  snipMeta = { img, scaleX: img.getSize().width / b.width, scaleY: img.getSize().height / b.height };
  snipWin = new BrowserWindow({
    x: b.x, y: b.y, width: b.width, height: b.height,
    frame: false, resizable: false, movable: false, minimizable: false, maximizable: false,
    skipTaskbar: true, alwaysOnTop: true, fullscreenable: false,
    webPreferences: webPrefs()
  });
  snipWin.setAlwaysOnTop(true, 'screen-saver');
  snipWin.loadFile(path.join(RENDERER, 'ocr-snip.html'));
  snipWin.webContents.once('did-finish-load', () => {
    if (snipWin && !snipWin.isDestroyed()) {
      snipWin.webContents.send('snip:init', { dataUrl: img.toDataURL(), width: b.width, height: b.height });
      snipWin.show();
      snipWin.focus();
    }
  });
  return true;
}

async function handleSnipDone(rect) {
  const meta = snipMeta;
  closeSnip();
  if (!meta || !rect || rect.w < 8 || rect.h < 8) return;
  const cropRect = {
    x: Math.max(0, Math.round(rect.x * meta.scaleX)),
    y: Math.max(0, Math.round(rect.y * meta.scaleY)),
    width: Math.max(1, Math.round(rect.w * meta.scaleX)),
    height: Math.max(1, Math.round(rect.h * meta.scaleY))
  };
  const cropped = meta.img.crop(cropRect);
  const res = await ocr.recognizeDataUrl(cropped.toDataURL());
  if (!res.ok) {
    notifyUser('F-COPY OCR', res.error || 'Metin okunamadı.');
    return;
  }
  if (!res.text) {
    notifyUser('F-COPY OCR', 'Seçili alanda okunabilir metin bulunamadı.');
    return;
  }
  clipboard.writeText(res.text);
  const info = classifyText(res.text, store.getSettings());
  onNewItem({
    id: newId(),
    createdAt: Date.now(),
    pinned: false,
    sourceApp: 'Ekran OCR',
    ...info,
    hash: sha('t:' + info.text)
  });
  notifyUser('F-COPY OCR', 'Metin kopyalandı: ' + res.text.replace(/\s+/g, ' ').slice(0, 60));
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
  const f = s.features || {};
  const errors = {};
  if (!safeRegister(s.hotkeys.panel, onPanelHotkey)) errors.panel = true;
  if (!safeRegister(s.hotkeys.back, onBackHotkey)) errors.back = true;
  if (f.ocr !== false && s.hotkeys.ocr) {
    if (!safeRegister(s.hotkeys.ocr, startOcrSnip)) errors.ocr = true;
  }
  if (f.queue !== false && s.hotkeys.queue) {
    if (!safeRegister(s.hotkeys.queue, toggleQueue)) errors.queue = true;
  }
  if (queueState.active && f.queue !== false && s.hotkeys.queuePaste) {
    safeRegister(s.hotkeys.queuePaste, pasteNextInQueue);
  }
  return errors;
}

// ---------- Ayarlar ----------

function applyLogin() {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  app.setLoginItemSettings({ openAtLogin: !!store.getSettings().startWithWindows, args: ['--hidden'] });
}

function applySettings(patch) {
  const before = store.getSettings();
  if (patch.size !== undefined && patch.customSize === undefined) {
    patch = { ...patch, customSize: null };
  }
  store.updateSettings(patch);
  let errors = {};
  if (patch.hotkeys || patch.features) {
    errors = registerHotkeys();
    if (patch.hotkeys && (errors.panel || errors.back || errors.ocr || errors.queue)) {
      const cur = store.getSettings().hotkeys;
      store.updateSettings({
        hotkeys: {
          panel: errors.panel ? before.hotkeys.panel : cur.panel,
          back: errors.back ? before.hotkeys.back : cur.back,
          ocr: errors.ocr ? before.hotkeys.ocr : cur.ocr,
          queue: errors.queue ? before.hotkeys.queue : cur.queue,
          queuePaste: cur.queuePaste
        }
      });
      registerHotkeys();
    }
  }
  if (patch.features && patch.features.queue === false && queueState.active) {
    stopQueue();
  }
  if (patch.startWithWindows !== undefined) applyLogin();
  if (patch.keepDays !== undefined || patch.maxItems !== undefined) {
    store.prune();
    store.saveHistoryNow();
    broadcastItems();
  }
  if ((patch.size !== undefined || patch.position !== undefined || patch.customSize !== undefined) && panel && !panel.isDestroyed() && panel.isVisible()) {
    applyPanelBounds();
  }
  rebuildTray();
  sendAll('settings:update', store.getSettings());
  return { settings: store.getSettings(), errors };
}

function openSettings() {
  if (settingsWin) { settingsWin.show(); settingsWin.focus(); return; }
  settingsWin = new BrowserWindow({
    width: 580, height: 800, show: false, title: 'F-COPY Ayarları', icon: iconPath(),
    resizable: true, minWidth: 500, minHeight: 580, maximizable: false, fullscreenable: false,
    ...glassOptions(), webPreferences: webPrefs()
  });
  settingsWin.setMenuBarVisibility(false);
  settingsWin.loadFile(path.join(RENDERER, 'settings.html'), { query: { look: LOOK } });
  settingsWin.once('ready-to-show', () => { if (!DEMO) settingsWin.show(); });
  settingsWin.on('closed', () => {
    settingsWin = null;
    registerHotkeys();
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
  const f = s.features || {};
  const u = updater.getState();
  const label = updateLabel(u);
  const template = [
    { label: 'Paneli aç', accelerator: s.hotkeys.panel, registerAccelerator: false, click: () => showPanel() }
  ];
  if (f.ocr !== false) template.push({ label: 'Ekrandan metin oku (OCR)', accelerator: s.hotkeys.ocr, registerAccelerator: false, click: () => startOcrSnip() });
  if (f.queue !== false) template.push({ label: queueState.active ? 'Kuyruk modunu kapat' : 'Sıralı yapıştırma (Kuyruk)', accelerator: s.hotkeys.queue, registerAccelerator: false, click: () => toggleQueue() });
  template.push(
    { label: 'Kaydı duraklat (gizli mod)', type: 'checkbox', checked: !!s.paused, click: (mi) => applySettings({ paused: mi.checked }) },
    { label: 'Geçmişi temizle (sabitlenenler kalır)', click: () => { store.clearHistory(true); broadcastItems(); } },
    { type: 'separator' }
  );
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
  if (queueState.active && !queueState.pasting) {
    queueState.items.push(added);
    broadcastQueue();
  }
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
  ipcMain.handle('item:label', (_e, { id, label }) => {
    const clean = String(label || '').trim().slice(0, 80);
    store.patchItem(id, { label: clean || '' });
    broadcastItems();
    return true;
  });
  ipcMain.handle('item:ocr', async (_e, id) => {
    const item = store.getHistory().find((h) => h.id === id);
    if (!item || item.type !== 'media') return { ok: false, text: '', error: 'Görsel bulunamadı.' };
    if (item.path && fs.existsSync(item.path)) return ocr.recognizeFile(item.path);
    if (item.thumb) return ocr.recognizeDataUrl(item.thumb);
    return { ok: false, text: '', error: 'Görsel dosyası mevcut değil.' };
  });
  ipcMain.handle('item:delete', (_e, id) => { store.removeItem(id); broadcastItems(); });
  ipcMain.handle('item:reveal', (_e, p) => revealPath(p));
  ipcMain.handle('item:openPath', (_e, p) => openLocalPath(p));
  ipcMain.handle('item:openUrl', (_e, url) => openExternalUrl(url));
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

  // OCR
  ipcMain.handle('ocr:startSnip', () => startOcrSnip());
  ipcMain.handle('ocr:saveText', (_e, text) => {
    const t = String(text || '').trim();
    if (!t) return false;
    const info = classifyText(t, store.getSettings());
    onNewItem({ id: newId(), createdAt: Date.now(), pinned: false, sourceApp: 'OCR', ...info, hash: sha('t:' + info.text) });
    return true;
  });
  ipcMain.on('snip:done', (_e, rect) => handleSnipDone(rect));
  ipcMain.on('snip:cancel', () => closeSnip());

  // Renk kataloğu (RAL Classic + Açık Tasarım Paleti + Özel Palet)
  ipcMain.handle('catalog:get', () => ({ ...getCatalog(), custom: store.loadCustomPalette() }));
  ipcMain.handle('catalog:paste', async (_e, { entry, mode, format, copyOnly }) => {
    if (!entry) return false;
    const rgb = parseColor(entry.hex);
    const fmts = colorFormats(rgb) || {};
    let value = entry.hex;
    if (format && fmts[format]) value = fmts[format];
    else if (format === 'RAL' || format === 'KOD') value = entry.code;
    else if (format === 'AD') value = `${entry.code} ${entry.name}`;
    else if (mode === 'code') value = entry.code;
    else if (mode === 'name') value = `${entry.code} ${entry.name}`;
    return pasteTextDirect(value, !!copyOnly);
  });
  ipcMain.handle('catalog:import', async () => {
    const win = settingsWin || panel;
    const res = await dialog.showOpenDialog(win, {
      title: 'Özel renk paleti seç (.json veya .csv)',
      filters: [{ name: 'Renk Paleti', extensions: ['json', 'csv'] }],
      properties: ['openFile']
    });
    if (res.canceled || !res.filePaths.length) return { ok: false, count: 0 };
    try {
      const fp = res.filePaths[0];
      const raw = fs.readFileSync(fp, 'utf8');
      const list = parseCustomPalette(raw, path.extname(fp));
      if (!list.length) return { ok: false, count: 0, error: 'Dosyada geçerli renk bulunamadı.' };
      store.saveCustomPalette(list);
      return { ok: true, count: list.length };
    } catch (err) {
      return { ok: false, count: 0, error: err.message };
    }
  });
  ipcMain.handle('catalog:clearCustom', () => {
    store.saveCustomPalette([]);
    return true;
  });

  // Kuyruk
  ipcMain.handle('queue:toggle', () => { toggleQueue(); return queuePayload(); });
  ipcMain.handle('queue:stop', () => { stopQueue(); return queuePayload(); });
  ipcMain.handle('queue:state', () => queuePayload());

  // Ayarlar & güncelleme
  ipcMain.handle('settings:get', () => ({ settings: store.getSettings(), version: app.getVersion(), update: updater.getState(), look: LOOK, customPaletteCount: store.loadCustomPalette().length }));
  ipcMain.handle('settings:set', (_e, patch) => applySettings(patch || {}));
  ipcMain.handle('settings:open', () => { hidePanel(); openSettings(); });
  ipcMain.handle('settings:close', () => { if (settingsWin) settingsWin.close(); });
  ipcMain.handle('hotkeys:suspend', (_e, v) => { if (v) globalShortcut.unregisterAll(); else registerHotkeys(); });
  ipcMain.handle('history:clear', () => { store.clearHistory(true); broadcastItems(); });
  ipcMain.handle('update:download', () => updater.download());
  ipcMain.handle('update:check', () => updater.check());
  ipcMain.handle('hud:pick', (_e, i) => commitHud(i));
  ipcMain.handle('hud:move', (_e, d) => moveHud(d > 0 ? 1 : -1));
  ipcMain.handle('hud:cancel', () => cancelHud());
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
  hudState = { list: store.getHistory().slice(0, 8), idx: 1, openedAt: Date.now() };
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

  log.install();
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
          : 'Kopyaladıkların burada birikir. Açmak için Ctrl + Shift + V, OCR için Ctrl + Shift + O, kuyruk için Ctrl + Shift + Q.'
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
