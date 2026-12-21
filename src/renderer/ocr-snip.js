// Tam ekran OCR alan seçici.
(function () {
  const api = window.fcopy;
  const shot = document.getElementById('shot');
  const shade = document.getElementById('shade');
  const sel = document.getElementById('sel');
  const dim = document.getElementById('dim');
  const hint = document.getElementById('hint');

  let start = null;
  let rect = null;

  api.onSnipInit(({ dataUrl }) => {
    shot.src = dataUrl;
  });

  function updateBox(x1, y1, x2, y2) {
    const x = Math.min(x1, x2);
    const y = Math.min(y1, y2);
    const w = Math.abs(x2 - x1);
    const h = Math.abs(y2 - y1);
    rect = { x, y, w, h };
    shade.style.display = 'none';
    sel.style.display = 'block';
    sel.style.left = x + 'px';
    sel.style.top = y + 'px';
    sel.style.width = w + 'px';
    sel.style.height = h + 'px';
    dim.style.display = 'block';
    dim.textContent = `${Math.round(w)} × ${Math.round(h)}`;
    dim.style.left = Math.min(x, window.innerWidth - 96) + 'px';
    dim.style.top = Math.max(8, y - 26) + 'px';
  }

  document.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return api.cancelSnip();
    start = { x: e.clientX, y: e.clientY };
    hint.style.display = 'none';
    updateBox(start.x, start.y, start.x, start.y);
  });

  document.addEventListener('mousemove', (e) => {
    if (!start) return;
    updateBox(start.x, start.y, e.clientX, e.clientY);
  });

  document.addEventListener('mouseup', () => {
    if (!start) return;
    start = null;
    if (!rect || rect.w < 8 || rect.h < 8) return api.cancelSnip();
    api.sendSnipRect(rect);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') api.cancelSnip();
  });

  document.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    api.cancelSnip();
  });
})();
