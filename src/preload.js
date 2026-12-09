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
  deleteItem: (id) => ipcRenderer.invoke('item:delete', id),
  reveal: (p) => ipcRenderer.invoke('item:reveal', p),
  openUrl: (url) => ipcRenderer.invoke('item:openUrl', url),
  startDrag: (id) => ipcRenderer.send('item:drag', id),
  onShow: on('panel:show'),
  onHidden: on('panel:hidden'),
  onItems: on('items:update'),
  onError: on('app:error'),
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
