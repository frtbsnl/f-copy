// Sıralı yapıştırma (kuyruk) rozet penceresi.
(function () {
  const { prettyKey, applyAppearance } = window.FC;
  const titleEl = document.getElementById('qTitle');
  const nextEl = document.getElementById('qNext');
  const keyEl = document.getElementById('qKey');
  const closeBtn = document.getElementById('qClose');

  function render(state) {
    if (!state) return;
    const total = state.items ? state.items.length : 0;
    const idx = state.idx || 0;
    const left = Math.max(0, total - idx);
    keyEl.textContent = prettyKey(state.hotkey || 'CommandOrControl+Alt+V');
    if (total === 0) {
      titleEl.textContent = 'Kuyruk hazır';
      nextEl.textContent = 'Kopyalamaya başla (Ctrl+C)';
    } else if (left === 0) {
      titleEl.textContent = `Tamamlandı (${total}/${total})`;
      nextEl.textContent = 'Tüm öğeler yapıştırıldı';
    } else {
      titleEl.textContent = `Kuyruk · ${idx + 1}/${total}`;
      nextEl.textContent = 'Sıradaki: ' + (state.nextText || '…');
    }
  }

  closeBtn.addEventListener('click', () => window.fcopy.stopQueue());
  window.fcopy.onQueue(render);
  window.fcopy.onSettings((s) => applyAppearance(s));
  window.fcopy.getSettings().then((d) => applyAppearance(d && d.settings));
  window.fcopy.getQueueState().then(render);
})();
