// Hızlı geri: Ctrl+Shift+B ile açılan küçük şerit.
(function () {
  const { el, icon, prettyKey } = window.FC;
  const LABEL = { text: 'METİN', code: 'KOD', link: 'LİNK', file: 'DOSYA', media: 'MEDYA', color: 'RENK' };
  window.fcopy.onHud(({ items, idx, hotkey }) => {
    const box = document.getElementById('cards');
    box.textContent = '';
    // Seçili kartı görünür tutmak için en fazla 5 kart göster.
    const start = Math.max(0, Math.min(idx - 2, items.length - 5));
    items.slice(start, start + 5).forEach((it, i) => {
      const n = start + i;
      let ico;
      if (it.thumb) { ico = el('img'); ico.src = it.thumb; }
      else if (it.type === 'color') { ico = el('span', 'sw'); ico.style.background = it.css || it.text; }
      else ico = icon(it.type === 'text' ? 'lines' : it.type);
      const label = (n === 0 ? 'ŞİMDİKİ' : n + 1 + ' · ' + LABEL[it.type]) + (it.lang ? ' · ' + it.lang.toUpperCase() : '');
      const body = it.type === 'link' ? (it.title || it.text) : it.type === 'file' || it.type === 'media' ? it.name : it.text;
      box.append(el('div', 'card' + (n === idx ? ' sel' : ''), [el('div', 'top', [ico, el('span', 'ellipsis', label)]), el('div', 'body clip2', String(body || '').slice(0, 200))]));
    });
    document.getElementById('key').textContent = prettyKey(hotkey) + ' · bir önceki';
    document.getElementById('pos').textContent = (idx + 1) + ' / ' + items.length;
  });
})();
