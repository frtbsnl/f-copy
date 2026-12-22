// Arayüz ile ana süreç arasındaki güvenli köprü.
const { contextBridge, ipcRenderer } = require('electron');

const on = (channel) => (fn) => {
  const handler = (_e, data) => fn(data);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
};

contextBridge.exposeInMainWorld('fcopy', {
  // panel
  close: () => ipcRenderer.invoke('panel:close'),
  setPinned: (v) => ipcRenderer.invoke('panel:pin', v),
  paste: (id, opts = {}) => ipcRenderer.invoke('item:paste', { id, ...opts }),
  pinItem: (id, value) => ipcRenderer.invoke('item:pin', { id, value }),
  labelItem: (id, label) => ipcRenderer.invoke('item:label', { id, label }),
  ocrItem: (id) => ipcRenderer.invoke('item:ocr', id),
  deleteItem: (id) => ipcRenderer.invoke('item:delete', id),
  reveal: (p) => ipcRenderer.invoke('item:reveal', p),
  openPath: (p) => ipcRenderer.invoke('item:openPath', p),
  openUrl: (url) => ipcRenderer.invoke('item:openUrl', url),
  startDrag: (id) => ipcRenderer.send('item:drag', id),
  onShow: on('panel:show'),
  onHidden: on('panel:hidden'),
  onItems: on('items:update'),
  onToast: on('panel:toast'),
  // ocr
  startOcrSnip: () => ipcRenderer.invoke('ocr:startSnip'),
  addOcrText: (text) => ipcRenderer.invoke('ocr:saveText', text),
  onSnipInit: on('snip:init'),
  sendSnipRect: (rect) => ipcRenderer.send('snip:done', rect),
  cancelSnip: () => ipcRenderer.send('snip:cancel'),
  // renk kataloğu
  getCatalog: () => ipcRenderer.invoke('catalog:get'),
  pasteCatalogColor: (payload) => ipcRenderer.invoke('catalog:paste', payload),
  importPalette: () => ipcRenderer.invoke('catalog:import'),
  clearCustomPalette: () => ipcRenderer.invoke('catalog:clearCustom'),
  // kuyruk
  toggleQueue: () => ipcRenderer.invoke('queue:toggle'),
  stopQueue: () => ipcRenderer.invoke('queue:stop'),
  getQueueState: () => ipcRenderer.invoke('queue:state'),
  onQueue: on('queue:state'),
  // ayarlar
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (patch) => ipcRenderer.invoke('settings:set', patch),
  openSettings: () => ipcRenderer.invoke('settings:open'),
  closeSettings: () => ipcRenderer.invoke('settings:close'),
  suspendHotkeys: (v) => ipcRenderer.invoke('hotkeys:suspend', v),
  clearHistory: () => ipcRenderer.invoke('history:clear'),
  onSettings: on('settings:update'),
  // güncelleme
  downloadUpdate: () => ipcRenderer.invoke('update:download'),
  checkUpdate: () => ipcRenderer.invoke('update:check'),
  onUpdate: on('update:state'),
  // hızlı geri
  onHud: on('hud:state'),
  hudPick: (i) => ipcRenderer.invoke('hud:pick', i),
  hudMove: (d) => ipcRenderer.invoke('hud:move', d),
  hudCancel: () => ipcRenderer.invoke('hud:cancel')
});
