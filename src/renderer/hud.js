// Hızlı geri: Ctrl+Shift+B ile açılır; tıkla/Enter yapıştırır, ← → seçer, Esc/dışarı tıklama kapatır.
(function () {
  const { el, icon, prettyKey, applyAppearance } = window.FC;
  const LABEL = { text: 'METİN', code: 'KOD', link: 'LİNK', file: 'DOSYA', media: 'MEDYA', color: 'RENK' };

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); window.fcopy.hudCancel(); }
    else if (e.key === 'Enter') { e.preventDefault(); window.fcopy.hudPick(-1); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'Tab') { e.preventDefault(); window.fcopy.hudMove(1); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); window.fcopy.hudMove(-1); }
  });

  window.fcopy.onHud(({ items, idx, hotkey }) => {
    const box = document.getElementById('cards');
    box.textContent = '';
    const start = Math.max(0, Math.min(idx - 2, items.length - 5));
    items.slice(start, start + 5).forEach((it, i) => {
      const n = start + i;
      let ico;
      if (it.thumb) { ico = el('img'); ico.src = it.thumb; }
      else if (it.type === 'color') { ico = el('span', 'sw'); ico.style.background = it.css || it.text; }
      else ico = icon(it.type === 'text' ? 'lines' : it.type);
      const label = (n === 0 ? 'ŞİMDİKİ' : n + 1 + ' · ' + LABEL[it.type]) + (it.lang ? ' · ' + it.lang.toUpperCase() : '');
      const body = it.label || (it.type === 'link' ? (it.title || it.text) : it.type === 'file' || it.type === 'media' ? it.name : it.text);
      const card = el('div', 'card' + (n === idx ? ' sel' : ''), [el('div', 'top', [ico, el('span', 'ellipsis', label)]), el('div', 'body clip2', String(body || '').slice(0, 200))]);
      card.style.cursor = 'pointer';
      card.title = 'Yapıştırmak için tıkla';
      card.addEventListener('click', () => window.fcopy.hudPick(n));
      box.append(card);
    });
    document.getElementById('key').textContent = prettyKey(hotkey) + ' · bir önceki';
    document.getElementById('pos').textContent = (idx + 1) + ' / ' + items.length;
  });

  window.fcopy.onSettings((s) => applyAppearance(s));
  window.fcopy.getSettings().then((d) => applyAppearance(d && d.settings)).catch(() => {});
})();
