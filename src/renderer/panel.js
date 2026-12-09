// Ana panel: altı sütun, arama, klavye ile gezinme, önizleme, sağ tık menüsü.
(function () {
  const api = window.fcopy;
  const { el, icon, highlight, fileSize, fileUrl, updateText } = window.FC;
  const $ = (s) => document.querySelector(s);

  const ALL_COLS = [
    { key: 'text', name: 'Metin' },
    { key: 'code', name: 'Kod' },
    { key: 'link', name: 'Linkler' },
    { key: 'file', name: 'Dosyalar' },
    { key: 'media', name: 'Medya' },
    { key: 'color', name: 'Renkler' }
  ];
  let COLS = ALL_COLS;
  const MAX_PER_COL = 80;

  // Kullanıcının seçtiği başlıklar ve sırası (ayarlar › columns). Boşsa hepsi.
  function applyCols() {
    const want = st.settings && Array.isArray(st.settings.columns) ? st.settings.columns : null;
    const list = want ? want.map((k) => ALL_COLS.find((c) => c.key === k)).filter(Boolean) : [];
    COLS = list.length ? list : ALL_COLS;
  }

  function ago(t) {
    const s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 60) return s + ' sn';
    if (s < 3600) return Math.round(s / 60) + ' dk';
    if (s < 86400) return Math.round(s / 3600) + ' sa';
    return Math.round(s / 86400) + ' gün';
  }

  // Tasarımdaki dosya ikonları: uzantıya göre renkli etiketli kağıt, klasör.
  const EXT_COLOR = { pdf: '#E5484D', xls: '#1F9D55', xlsx: '#1F9D55', csv: '#1F9D55', doc: '#2B579A', docx: '#2B579A', ppt: '#D24726', pptx: '#D24726',
    dwg: '#2F6FEB', dxf: '#2F6FEB', zip: '#7A5AF8', rar: '#7A5AF8', '7z': '#7A5AF8', apk: '#3DDC84', exe: '#64748B', msi: '#64748B', txt: '#94A3B8', json: '#F59E0B', js: '#F59E0B', html: '#E34F26' };
  function docIcon(name, isDir, count) {
    if (isDir || count > 1) {
      return el('span', 'fold', [el('span', 'tab'), el('span', 'body'), count > 1 ? el('span', 'n', String(count)) : null].filter(Boolean));
    }
    const m = /\.([a-z0-9]{1,5})$/i.exec(name || '');
    const ext = m ? m[1].toLowerCase() : '';
    const lab = el('span', 'lab', (ext || 'DOSYA').toUpperCase().slice(0, 4));
    lab.style.background = EXT_COLOR[ext] || '#64748B';
    return el('span', 'doc', [el('span', 'ear'), el('span', 'l1'), el('span', 'l2'), lab]);
  }

  const st = { items: [], settings: null, update: null, q: '', col: 0, row: 0, pinned: false, view: [], previewId: null };

  // ---------- veri ----------

  function haystack(it) {
    const parts = [it.text, it.title, it.url, it.host, it.name, it.lang];
    if (it.files) it.files.forEach((f) => parts.push(f.name));
    if (it.formats) parts.push(...Object.values(it.formats));
    return parts.filter(Boolean).join(' ').toLocaleLowerCase('tr');
  }

  function listFor(key) {
    const terms = st.q.toLocaleLowerCase('tr').split(/\s+/).filter(Boolean);
    const all = st.items.filter((it) => it.type === key && (!terms.length || terms.every((t) => haystack(it).includes(t))));
    return [...all.filter((i) => i.pinned), ...all.filter((i) => !i.pinned)].slice(0, MAX_PER_COL);
  }

  function selected() {
    const list = st.view[st.col] || [];
    return list[st.row] || null;
  }

  function clampSel() {
    if (!st.view[st.col] || !st.view[st.col].length) {
      const firstFull = st.view.findIndex((l) => l.length);
      if (firstFull !== -1) st.col = firstFull;
    }
    const len = (st.view[st.col] || []).length;
    st.row = Math.max(0, Math.min(st.row, len - 1));
  }

  // ---------- çizim ----------

  function pinMark(it) {
    return it.pinned ? icon('pinFill', 'pinmark') : null;
  }

  function renderItem(it) {
    let node;
    const when = el('span', 'when ellipsis', ago(it.createdAt));
    switch (it.type) {
      case 'text':
        node = el('div', 'item text', [el('span', 't clip5', it.text.slice(0, 600)), when]);
        break;
      case 'code': {
        const pre = el('pre');
        pre.innerHTML = highlight(it.text.split('\n').slice(0, 8).join('\n').slice(0, 1200), it.lang);
        node = el('div', 'item code', [el('span', 'lang', (it.lang || 'KOD').toUpperCase()), pre, when]);
        break;
      }
      case 'link': {
        const fav = el('span', 'fav');
        if (it.favicon) {
          const img = el('img'); img.src = it.favicon;
          img.onerror = () => { img.remove(); fav.textContent = (it.host || '?')[0].toUpperCase(); };
          fav.append(img);
        } else fav.textContent = (it.host || '?')[0].toUpperCase();
        node = el('div', 'item link', [el('span', 'host', [fav, el('span', 'ellipsis', it.host || '')]), el('span', 't clip3', it.title || decodeURIComponentSafe(URLSafe(it.url).pathname) || it.url), when]);
        break;
      }
      case 'file': {
        const one = it.files.length === 1 ? it.files[0] : null;
        const isDir = one && !/\.[a-z0-9]{1,5}$/i.test(one.name) && !one.size;
        const meta = it.files.length > 1 ? it.files.length + ' öğe' : isDir ? 'Klasör' : fileSize(one.size);
        node = el('div', 'item file', [docIcon(it.name, isDir, it.files.length), el('span', 't clip3', it.name), el('span', 'when ellipsis', meta + ' · ' + ago(it.createdAt))]);
        break;
      }
      case 'media': {
        const tile = el('div', 'tile');
        if (it.thumb) { const img = el('img'); img.src = it.thumb; tile.append(img); }
        else tile.append(icon(it.kind === 'audio' ? 'note' : 'media'));
        if (it.kind === 'video') tile.append(el('span', 'badge', icon('play')));
        if (it.kind === 'audio') tile.append(el('span', 'badge', icon('note')));
        node = el('div', 'item media', [tile, el('span', 'n ellipsis', it.name), when]);
        break;
      }
      case 'color': {
        const sw = el('span', 'swatch');
        sw.style.background = it.css || it.text;
        node = el('div', 'item color', [sw, el('span', 'v ellipsis', it.text)]);
        break;
      }
      default:
        node = el('div', 'item', it.text || '');
    }
    if (st.items[0] && st.items[0].id === it.id && Date.now() - it.createdAt < 120000) {
      node.classList.add('latest');
      node.append(el('span', 'az', 'Az önce'));
    }
    const pm = pinMark(it);
    if (pm) node.append(pm);
    node.dataset.id = it.id;
    node.title = it.type === 'file' ? it.files.map((f) => f.path).join('\n') : it.type === 'media' && it.path ? it.path : '';
    node.draggable = true;
    return node;
  }

  function URLSafe(u) { try { return new URL(u); } catch (_) { return { pathname: '' }; } }
  function decodeURIComponentSafe(s) { try { s = decodeURIComponent(s); } catch (_) { /* olduğu gibi */ } return s === '/' ? '' : s; }

  function render() {
    applyCols();
    st.view = COLS.map((c) => listFor(c.key));
    clampSel();
    const cols = $('#cols');
    cols.textContent = '';
    COLS.forEach((c, ci) => {
      const list = st.view[ci];
      const total = st.items.filter((i) => i.type === c.key).length;
      const head = el('div', 'col-head', [icon(c.key), c.name, el('span', 'count', String(total))]);
      const body = el('div', 'col-body' + (c.key === 'media' ? ' grid' : ''));
      if (!list.length) body.append(el('div', 'empty', st.q ? 'Sonuç yok' : 'Henüz yok'));
      const hasPinned = list.some((i) => i.pinned);
      let histShown = false;
      list.forEach((it, ri) => {
        if (hasPinned && ri === 0) body.append(el('div', 'sub', 'SABİTLENENLER'));
        if (hasPinned && !it.pinned && !histShown) { body.append(el('div', 'sub', 'GEÇMİŞ')); histShown = true; }
        const node = renderItem(it);
        node.dataset.col = ci;
        node.dataset.row = ri;
        body.append(node);
      });
      const col = el('section', 'col' + (ci === st.col ? ' active' : ''), [head, body]);
      col.dataset.col = ci;
      cols.append(col);
    });
    applySel(true);
    const s = st.settings || { keepDays: 30 };
    renderCount();
  }

  // Bir hata olduysa (son 10 dk) alt satırda göster; ayrıntı tepsideki "Kayıt dosyasını aç"ta.
  function renderCount() {
    const s = st.settings || { keepDays: 30 };
    const c = $('#count');
    const err = st.lastError && Date.now() - st.lastError.at < 600000 ? st.lastError : null;
    c.classList.toggle('err', !!err);
    c.title = err ? err.text : '';
    c.textContent = err
      ? `⚠ ${err.text.slice(0, 70)} · ayrıntı: tepsi › Kayıt dosyası`
      : `${st.items.length} öğe · son ${s.keepDays} gün`;
    const last = st.items[0];
    const lt = !last ? '' : last.type === 'link' ? (last.title || last.url) : last.type === 'file' || last.type === 'media' ? last.name : (last.text || '');
    $('#last').textContent = last ? lt.replace(/\s+/g, ' ').slice(0, 90) + ' · ' + ago(last.createdAt) + ' önce' : 'henüz yok';
  }

  function applySel(scroll) {
    document.querySelectorAll('.item.sel').forEach((n) => n.classList.remove('sel'));
    document.querySelectorAll('.col').forEach((c) => c.classList.toggle('active', Number(c.dataset.col) === st.col));
    const node = document.querySelector(`.item[data-col="${st.col}"][data-row="${st.row}"]`);
    if (node) {
      node.classList.add('sel');
      if (scroll) node.scrollIntoView({ block: 'nearest' });
    }
    if (st.previewId && selected() && selected().id !== st.previewId) showPreview();
  }

  function renderUpdate() {
    const b = $('#update');
    const text = updateText(st.update);
    b.hidden = !text;
    if (!text) return;
    b.textContent = text;
    b.classList.toggle('major', !!st.update.major && st.update.status === 'available');
    b.disabled = st.update.status !== 'available';
    b.title = st.update.status === 'available' ? 'Tıkla: indir ve kur' : '';
  }

  // ---------- işlemler ----------

  function toast(text) {
    const t = $('#toast');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { t.hidden = true; }, 1100);
  }

  async function paste(it, opts = {}) {
    if (!it) return;
    const ok = await api.paste(it.id, opts);
    if (opts.copyOnly && ok) toast('Kopyalandı');
    if (!ok) toast('Bu öğe artık yok');
  }

  function togglePin(it) {
    if (!it) return;
    api.pinItem(it.id, !it.pinned);
  }

  function remove(it) {
    if (!it) return;
    api.deleteItem(it.id);
  }

  // ---------- önizleme ----------

  function hidePreview() {
    st.previewId = null;
    $('#preview').hidden = true;
  }

  function showPreview() {
    const it = selected();
    const box = $('#preview');
    if (!it) return hidePreview();
    st.previewId = it.id;
    const body = el('div', 'pv-body');
    const foot = el('div', 'pv-foot', [el('span', '', [el('kbd', '', 'Enter'), ' yapıştır']), el('span', '', [el('kbd', '', 'Esc'), ' önizlemeyi kapat'])]);
    if (it.type === 'text') body.append(el('div', 'pv-text', it.text));
    if (it.type === 'code') { const pre = el('pre'); pre.innerHTML = highlight(it.text.slice(0, 20000), it.lang); body.append(pre); }
    if (it.type === 'link') {
      if (it.image) { const img = el('img', 'big'); img.src = it.image; img.onerror = () => img.remove(); body.append(img); }
      body.append(el('div', 'pv-title', it.title || it.host));
      const a = el('div', 'pv-link', it.url);
      a.addEventListener('click', () => api.openUrl(it.url));
      body.append(a);
    }
    if (it.type === 'media') {
      if (it.kind === 'video' && it.path) { const v = el('video'); v.src = fileUrl(it.path); v.controls = true; v.muted = true; v.autoplay = true; body.append(v); }
      else if (it.kind === 'audio' && it.path) { const a = el('audio'); a.src = fileUrl(it.path); a.controls = true; body.append(a); }
      else { const img = el('img', 'big'); img.src = it.path ? fileUrl(it.path) : it.thumb; img.onerror = () => { if (it.thumb) img.src = it.thumb; }; body.append(img); }
      body.append(el('div', 'pv-title', it.name));
      body.append(el('div', 'm', [fileSize(it.size), it.width ? ` · ${it.width}×${it.height}` : '']));
    }
    if (it.type === 'file') {
      it.files.forEach((f) => {
        const btn = el('button', '', 'Klasörde göster');
        btn.addEventListener('click', () => api.reveal(f.path));
        body.append(el('div', 'filerow', [icon('file'), el('span', 'meta', [el('span', 't ellipsis', f.name), el('span', 'm ellipsis', f.path)]), btn]));
      });
    }
    if (it.type === 'color') {
      const big = el('div', 'bigswatch');
      big.style.background = it.css || it.text;
      body.append(big);
      const formats = it.formats || { Orijinal: it.text };
      Object.entries(formats).forEach(([k, v]) => {
        const row = el('div', 'fmt', [el('span', 'k', k), el('span', 'v', v), icon('copy')]);
        row.title = 'Tıkla: bu formatta yapıştır · Shift+tıkla: sadece kopyala';
        row.addEventListener('click', (e) => paste(it, { format: k, copyOnly: e.shiftKey }));
        body.append(row);
      });
    }
    box.textContent = '';
    box.append(body, foot);
    box.hidden = false;
  }

  // ---------- sağ tık menüsü ----------

  function hideMenu() { $('#menu').hidden = true; }

  function showMenu(it, x, y) {
    const m = $('#menu');
    m.textContent = '';
    const add = (label, hint, fn, cls) => {
      const b = el('button', cls || '', [el('span', '', label), el('span', '', hint || '')]);
      b.addEventListener('click', () => { hideMenu(); fn(); });
      m.append(b);
    };
    add('Yapıştır', 'Enter', () => paste(it));
    add('Sadece kopyala', 'Shift+Enter', () => paste(it, { copyOnly: true }));
    add('Önizle', 'Boşluk', () => showPreview());
    add(it.pinned ? 'Sabitlemeyi kaldır' : 'Sabitle', 'Ctrl+P', () => togglePin(it));
    if (it.type === 'link') add('Tarayıcıda aç', '', () => api.openUrl(it.url));
    if (it.type === 'file' || (it.type === 'media' && it.source === 'file')) add('Klasörde göster', '', () => api.reveal(it.type === 'file' ? it.files[0].path : it.path));
    add('Sil', 'Del', () => remove(it), 'danger');
    m.hidden = false;
    const r = m.getBoundingClientRect();
    m.style.left = Math.min(x, innerWidth - r.width - 8) + 'px';
    m.style.top = Math.min(y, innerHeight - r.height - 8) + 'px';
  }

  // ---------- başlık seçimi ----------

  function showColsMenu(x, y) {
    const m = $('#menu');
    m.textContent = '';
    const order = (st.settings && Array.isArray(st.settings.columns) && st.settings.columns.length) ? st.settings.columns.slice() : ALL_COLS.map((c) => c.key);
    const rest = ALL_COLS.map((c) => c.key).filter((k) => !order.includes(k));
    const save = (list) => { api.setSettings({ columns: list.length ? list : ALL_COLS.map((c) => c.key) }); };
    m.append(el('div', 'mhead', 'Görünecek başlıklar'));
    [...order, ...rest].forEach((k) => {
      const c = ALL_COLS.find((x) => x.key === k);
      const on = order.includes(k);
      const row = el('div', 'colrow' + (on ? ' on' : ''), [el('span', 'chk', on ? '✓' : ''), el('span', 'nm', c.name)]);
      const up = el('button', 'mv', '▲'); const dn = el('button', 'mv', '▼');
      up.title = 'Sola al'; dn.title = 'Sağa al';
      up.addEventListener('click', (e) => { e.stopPropagation(); const i = order.indexOf(k); if (i > 0) { [order[i - 1], order[i]] = [order[i], order[i - 1]]; save(order); setTimeout(() => showColsMenu(x, y), 60); } });
      dn.addEventListener('click', (e) => { e.stopPropagation(); const i = order.indexOf(k); if (i !== -1 && i < order.length - 1) { [order[i + 1], order[i]] = [order[i], order[i + 1]]; save(order); setTimeout(() => showColsMenu(x, y), 60); } });
      if (on) row.append(up, dn);
      row.addEventListener('click', () => {
        const list = on ? order.filter((o) => o !== k) : [...order, k];
        if (!list.length) return;
        save(list);
        setTimeout(() => showColsMenu(x, y), 60);
      });
      m.append(row);
    });
    m.hidden = false;
    const r = m.getBoundingClientRect();
    m.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
    m.style.top = Math.min(y, innerHeight - r.height - 8) + 'px';
  }

  // ---------- olaylar ----------

  function itemFromEvent(e) {
    const node = e.target.closest('.item');
    if (!node) return null;
    return { node, col: Number(node.dataset.col), row: Number(node.dataset.row), it: st.items.find((i) => i.id === node.dataset.id) };
  }

  const cols = $('#cols');
  cols.addEventListener('mousemove', (e) => {
    const hit = itemFromEvent(e);
    if (!hit || (hit.col === st.col && hit.row === st.row)) return;
    st.col = hit.col; st.row = hit.row;
    applySel(false);
  });
  cols.addEventListener('click', (e) => {
    const hit = itemFromEvent(e);
    if (hit) paste(hit.it, { copyOnly: e.shiftKey });
  });
  cols.addEventListener('contextmenu', (e) => {
    const hit = itemFromEvent(e);
    if (!hit) return;
    e.preventDefault();
    st.col = hit.col; st.row = hit.row;
    applySel(false);
    showMenu(hit.it, e.clientX, e.clientY);
  });
  cols.addEventListener('dragstart', (e) => {
    const hit = itemFromEvent(e);
    if (!hit) return;
    const it = hit.it;
    if (it.type === 'file' || (it.type === 'media' && it.path)) {
      e.preventDefault();
      api.startDrag(it.id);
      return;
    }
    e.dataTransfer.setData('text/plain', it.type === 'link' ? it.url : it.text || '');
  });
  document.addEventListener('mousedown', (e) => { if (!e.target.closest('.menu')) hideMenu(); });

  const q = $('#q');
  q.addEventListener('input', () => {
    st.q = q.value;
    st.row = 0;
    hidePreview();
    render();
  });

  function moveRow(delta) {
    const len = (st.view[st.col] || []).length;
    if (!len) return;
    st.row = Math.max(0, Math.min(len - 1, st.row + delta));
    applySel(true);
  }

  function moveCol(delta) {
    const isMedia = COLS[st.col].key === 'media';
    const len = (st.view[st.col] || []).length;
    if (isMedia && delta > 0 && st.row % 2 === 0 && st.row + 1 < len) return moveRow(1);
    if (isMedia && delta < 0 && st.row % 2 === 1) return moveRow(-1);
    let c = st.col;
    for (let i = 0; i < COLS.length; i++) {
      c = (c + delta + COLS.length) % COLS.length;
      if ((st.view[c] || []).length) break;
    }
    st.col = c;
    st.row = Math.min(st.row, Math.max(0, (st.view[c] || []).length - 1));
    applySel(true);
  }

  document.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === 'Escape') {
      e.preventDefault();
      if (!$('#menu').hidden) return hideMenu();
      if (st.previewId) return hidePreview();
      if (st.q) { q.value = ''; st.q = ''; render(); return; }
      if (!st.settings || st.settings.close.onEsc) api.close();
      return;
    }
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      e.preventDefault();
      const step = COLS[st.col].key === 'media' ? 2 : 1;
      moveRow(k === 'ArrowDown' ? step : -step);
      return;
    }
    if (k === 'ArrowRight' || k === 'ArrowLeft') {
      if (st.q && q.selectionStart !== q.value.length && k === 'ArrowRight') return;
      e.preventDefault();
      moveCol(k === 'ArrowRight' ? 1 : -1);
      return;
    }
    if (k === 'Enter') { e.preventDefault(); paste(selected(), { copyOnly: e.shiftKey }); return; }
    if (e.ctrlKey && /^[1-6]$/.test(k)) { e.preventDefault(); st.col = Number(k) - 1; st.row = 0; applySel(true); return; }
    if (e.ctrlKey && (k === 'p' || k === 'P')) { e.preventDefault(); togglePin(selected()); return; }
    if (e.ctrlKey && (k === 'c' || k === 'C') && q.selectionStart === q.selectionEnd) { e.preventDefault(); paste(selected(), { copyOnly: true }); return; }
    if (k === ' ' && !st.q) { e.preventDefault(); if (st.previewId) hidePreview(); else showPreview(); return; }
    if (k === 'Delete' && !st.q) { e.preventDefault(); remove(selected()); return; }
    if (document.activeElement !== q && k.length === 1 && !e.ctrlKey && !e.altKey) q.focus();
  });

  // ---------- üst çubuk ----------

  $('#searchIcon').innerHTML = window.FC.ICONS.search;
  $('#logo').innerHTML = window.FC.ICONS.logo;
  $('#pin').innerHTML = window.FC.ICONS.pin;
  $('#settings').innerHTML = window.FC.ICONS.gear;
  $('#close').innerHTML = window.FC.ICONS.close;
  $('#close').addEventListener('click', () => api.close());
  $('#settings').addEventListener('click', () => api.openSettings());
  $('#colsBtn').addEventListener('click', (e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); showColsMenu(r.right - 230, r.bottom + 6); });
  $('#pin').addEventListener('click', () => {
    st.pinned = !st.pinned;
    $('#pin').setAttribute('aria-pressed', String(st.pinned));
    $('#pin').title = st.pinned ? 'Açık tutuluyor: dışarı tıklayınca kapanmaz' : 'Paneli açık tut';
    api.setPinned(st.pinned);
  });
  $('#update').addEventListener('click', () => { if (st.update && st.update.status === 'available') api.downloadUpdate(); });

  // ---------- ana süreçten gelenler ----------

  api.onShow((data) => {
    if (data.items) st.items = data.items;
    st.lastError = data.lastError || st.lastError || null;
    st.settings = data.settings;
    applyCols();
    st.update = data.update;
    st.q = '';
    q.value = '';
    st.pinned = false;
    $('#pin').setAttribute('aria-pressed', 'false');
    hidePreview();
    hideMenu();
    st.view = COLS.map((c) => listFor(c.key));
    // En son kopyalananın üstünde başla.
    const latest = st.items[0];
    if (latest) {
      st.col = Math.max(0, COLS.findIndex((c) => c.key === latest.type));
      st.row = Math.max(0, st.view[st.col].findIndex((i) => i.id === latest.id));
    }
    render();
    renderUpdate();
    q.focus();
  });

  api.onError((err) => { st.lastError = err; renderCount(); });

  api.onItems((items) => {
    const sel = selected();
    st.items = items;
    st.view = COLS.map((c) => listFor(c.key));
    if (sel) {
      const r = st.view[st.col].findIndex((i) => i.id === sel.id);
      if (r !== -1) st.row = r;
    }
    render();
  });

  api.onSettings((s) => { st.settings = s; render(); });
  api.onUpdate((u) => { st.update = u; renderUpdate(); });
  api.onHidden(() => { hidePreview(); hideMenu(); });
})();
