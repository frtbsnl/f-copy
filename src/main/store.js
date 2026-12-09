// Ayarlar ve kopyalama geçmişi. Geçmiş, mümkünse Windows'un şifrelemesiyle (DPAPI) saklanır.
const { app, safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');

const DEFAULTS = {
  hotkeys: { panel: 'CommandOrControl+Shift+V', back: 'CommandOrControl+Shift+B' },
  position: 'right', // left | center | right
  size: 'm', // s | m | l
  close: { onPaste: true, onBlur: true, onEsc: true, onHotkey: true },
  startWithWindows: true,
  skipPasswordManagers: true,
  stripTracking: true,
  linkPreviews: true,
  keepDays: 30,
  maxItems: 1000,
  paused: false,
  columns: [], // görünen başlıklar ve sırası; boş = hepsi
  firstRunDone: false
};

let settings = null;
let history = [];
let saveTimer = null;

const dir = () => app.getPath('userData');
const file = (name) => path.join(dir(), name);

function mediaDir() {
  const d = file('media');
  fs.mkdirSync(d, { recursive: true });
  return d;
}

function merge(base, extra) {
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const [k, v] of Object.entries(extra || {})) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' ? merge(base[k], v) : v;
  }
  return out;
}

function writeAtomic(target, data) {
  const tmp = target + '.tmp';
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, target);
}

function loadSettings() {
  try {
    settings = merge(DEFAULTS, JSON.parse(fs.readFileSync(file('settings.json'), 'utf8')));
  } catch (_) {
    settings = merge(DEFAULTS, {});
  }
  return settings;
}

function getSettings() {
  return settings || loadSettings();
}

function updateSettings(patch) {
  settings = merge(getSettings(), patch);
  fs.mkdirSync(dir(), { recursive: true });
  writeAtomic(file('settings.json'), JSON.stringify(settings, null, 2));
  return settings;
}

function loadHistory() {
  try {
    if (fs.existsSync(file('history.bin')) && safeStorage.isEncryptionAvailable()) {
      history = JSON.parse(safeStorage.decryptString(fs.readFileSync(file('history.bin'))));
    } else if (fs.existsSync(file('history.json'))) {
      history = JSON.parse(fs.readFileSync(file('history.json'), 'utf8'));
    }
  } catch (err) {
    console.error('[F-COPY] Geçmiş okunamadı:', err);
    history = [];
  }
  if (!Array.isArray(history)) history = [];
  prune();
  return history;
}

function saveHistoryNow() {
  clearTimeout(saveTimer);
  saveTimer = null;
  try {
    fs.mkdirSync(dir(), { recursive: true });
    const json = JSON.stringify(history);
    if (safeStorage.isEncryptionAvailable()) {
      writeAtomic(file('history.bin'), safeStorage.encryptString(json));
      if (fs.existsSync(file('history.json'))) fs.unlinkSync(file('history.json'));
    } else {
      writeAtomic(file('history.json'), json);
    }
  } catch (err) {
    console.error('[F-COPY] Geçmiş kaydedilemedi:', err);
  }
}

function saveHistorySoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveHistoryNow, 700);
}

function removeMedia(item) {
  if (item && item.type === 'media' && item.source === 'bitmap' && item.path) {
    fs.promises.unlink(item.path).catch(() => {});
  }
}

// Eski kayıtları ve fazlalıkları siler. Sabitlenenler hiç silinmez.
function prune() {
  const s = getSettings();
  const cutoff = Date.now() - s.keepDays * 86400000;
  let kept = 0;
  history = history.filter((item) => {
    if (item.pinned) return true;
    const keep = item.createdAt >= cutoff && kept < s.maxItems;
    if (keep) kept++;
    else removeMedia(item);
    return keep;
  });
}

function getHistory() {
  return history;
}

// Yeni kaydı en üste ekler. Aynısı varsa onu en üste taşır.
function addItem(item) {
  const existing = history.findIndex((h) => h.hash === item.hash);
  if (existing !== -1) {
    const [old] = history.splice(existing, 1);
    const merged = { ...old, ...item, id: old.id, pinned: old.pinned, createdAt: Date.now() };
    history.unshift(merged);
    saveHistorySoon();
    return merged;
  }
  history.unshift(item);
  prune();
  saveHistorySoon();
  return item;
}

function patchItem(id, patch) {
  const item = history.find((h) => h.id === id);
  if (!item) return null;
  Object.assign(item, patch);
  saveHistorySoon();
  return item;
}

function removeItem(id) {
  const i = history.findIndex((h) => h.id === id);
  if (i === -1) return;
  removeMedia(history[i]);
  history.splice(i, 1);
  saveHistorySoon();
}

function clearHistory(keepPinned = true) {
  history.filter((h) => !(keepPinned && h.pinned)).forEach(removeMedia);
  history = keepPinned ? history.filter((h) => h.pinned) : [];
  saveHistoryNow();
}

module.exports = {
  DEFAULTS,
  mediaDir,
  loadSettings,
  getSettings,
  updateSettings,
  loadHistory,
  getHistory,
  addItem,
  patchItem,
  removeItem,
  clearHistory,
  prune,
  saveHistoryNow
};
