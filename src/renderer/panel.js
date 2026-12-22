// Ana panel: ayarlanabilir sütunlar, arama, RAL Classic kataloğu, başlıklı sabitler, OCR, kuyruk ve büyük önizleme.
(function () {
  const api = window.fcopy;
  const { el, icon, highlight, fileSize, fileUrl, updateText, fileIconFor, relTime, applyAppearance, extractTargets } = window.FC;
  const $ = (s) => document.querySelector(s);

  const COL_MAP = {
    text: { key: 'text', name: 'Metin' },
    code: { key: 'code', name: 'Kod' },
    link: { key: 'link', name: 'Linkler' },
    file: { key: 'file', name: 'Dosyalar' },
    media: { key: 'media', name: 'Medya' },
    color: { key: 'color', name: 'Renkler' }
  };
  const DEFAULT_ORDER = ['text', 'code', 'link', 'file', 'media', 'color'];
  const MAX_PER_COL = 80;
  const EMAIL_RE = /^\s*[^\s@]+@[^\s@]+\.[^\s@]{2,}\s*$/;

  const st = {
    items: [],
    settings: null,
    update: null,
    catalog: { ral: [], design: [], custom: [] },
    colorTab: 'auto', // auto | history | ral | design | custom
    q: '',
    col: 0,
    row: 0,
    pinned: false,
    mediaCols: 2,
    activeCols: DEFAULT_ORDER.map((k) => COL_MAP[k]),
    view: [],
    previewId: null,
    labelTargetId: null,
    queueActive: false
  };

  // ---------- ayar yardımcıları ----------

  function colCfg() {
    const c = (st.settings && st.settings.columns) || {};
    const order = Array.isArray(c.order) && c.order.length ? c.order.filter((k) => COL_MAP[k]) : [...DEFAULT_ORDER];
    DEFAULT_ORDER.forEach((k) => { if (!order.includes(k)) order.push(k); });
    const hidden = Array.isArray(c.hidden) ? c.hidden : [];
    return { order, hidden, hideEmpty: !!c.hideEmpty };
  }

  function feat(key) {
    const f = (st.settings && st.settings.features) || {};
    return f[key] !== false;
  }

  // ---------- veri ----------

  function haystack(it) {
    const parts = [it.label, it.text, it.title, it.url, it.host, it.name, it.lang, it.sourceApp];
    if (it.ral) parts.push(it.ral.code, it.ral.name, it.ral.nameEn);
    if (it.nearestRal) parts.push(it.nearestRal.code, it.nearestRal.name);
    if (it.files) it.files.forEach((f) => parts.push(f.name));
    if (it.formats) parts.push(...Object.values(it.formats));
    return parts.filter(Boolean).join(' ').toLocaleLowerCase('tr');
  }

  function searchCatalog(group) {
    const terms = st.q.toLocaleLowerCase('tr').split(/\s+/).filter(Boolean);
    const src = group === 'all'
      ? [...(st.catalog.ral || []), ...(st.catalog.design || []), ...(st.catalog.custom || [])]
      : (st.catalog[group] || []);
    const matched = !terms.length
      ? src.slice(0, 48)
      : src.filter((c) => {
          const hay = `${c.code} ${c.name} ${c.nameEn || ''} ${c.hex}`.toLocaleLowerCase('tr');
          return terms.every((t) => hay.includes(t));
        }).slice(0, 48);
    return matched.map((c) => ({
      id: 'cat:' + c.id,
      type: 'color',
      isCatalog: true,
      entry: c,
      text: c.code,
      subName: c.name,
      css: c.hex,
      ral: c.group === 'ral' ? c : null
    }));
  }

  function effectiveColorTab() {
    if (!feat('colorCatalog')) return 'history';
    if (st.colorTab !== 'auto') return st.colorTab;
    const hasHist = st.items.some((i) => i.type === 'color');
    return hasHist ? 'history' : 'ral';
  }

  function listFor(key) {
    const terms = st.q.toLocaleLowerCase('tr').split(/\s+/).filter(Boolean);
    if (key === 'color' && feat('colorCatalog')) {
      const tab = effectiveColorTab();
      if (tab === 'ral' || tab === 'design' || tab === 'custom') {
        return searchCatalog(tab);
      }
      const hist = st.items
        .filter((it) => it.type === 'color' && (!terms.length || terms.every((t) => haystack(it).includes(t))));
      const ordered = [...hist.filter((i) => i.pinned), ...hist.filter((i) => !i.pinned)].slice(0, MAX_PER_COL);
      // Arama aktifken geçmişe ek olarak RAL/Palet sonuçlarını da göster.
      if (terms.length) {
        const catHits = searchCatalog('all').slice(0, Math.max(8, 30 - ordered.length));
        return [...ordered, ...catHits];
      }
      return ordered;
    }
    const all = st.items.filter((it) => it.type === key && (!terms.length || terms.every((t) => haystack(it).includes(t))));
    return [...all.filter((i) => i.pinned), ...all.filter((i) => !i.pinned)].slice(0, MAX_PER_COL);
  }

  function computeActiveCols() {
    const { order, hidden, hideEmpty } = colCfg();
    let cols = order.filter((k) => !hidden.includes(k)).map((k) => COL_MAP[k]);
    if (!cols.length) cols = [COL_MAP.text];
    if (hideEmpty && !st.q.trim()) {
      const nonEmpty = cols.filter((c) => {
        if (c.key === 'color' && feat('colorCatalog')) return true;
        return st.items.some((i) => i.type === c.key);
      });
      if (nonEmpty.length) cols = nonEmpty;
    }
    return cols;
  }

  function selected() {
    const list = st.view[st.col] || [];
    return list[st.row] || null;
  }

  function clampSel() {
    if (st.col >= st.activeCols.length) st.col = Math.max(0, st.activeCols.length - 1);
    if (!st.view[st.col] || !st.view[st.col].length) {
      const firstFull = st.view.findIndex((l) => l.length);
      if (firstFull !== -1) st.col = firstFull;
    }
    const len = (st.view[st.col] || []).length;
    st.row = Math.max(0, Math.min(st.row, Math.max(0, len - 1)));
  }

  // ---------- çizim ----------

  function pinMark(it) {
    return it.pinned ? icon('pinFill', 'pinmark') : null;
  }

  function renderItem(it, ci, ri) {
    let node;
    switch (it.type) {
      case 'text': {
        const isMail = EMAIL_RE.test(it.text || '');
        const bodyNodes = [];
        if (it.label) bodyNodes.push(el('span', 'item-label ellipsis', it.label));
        bodyNodes.push(el('span', 't ' + (it.label ? 'clip2' : 'clip3'), it.text.slice(0, 480)));
        node = el('div', 'item text', [
          el('span', 'ico' + (isMail ? ' is-mail' : ''), icon(isMail ? 'mail' : 'lines')),
          el('span', 'meta', bodyNodes)
        ]);
        break;
      }
      case 'code': {
        const pre = el('pre');
        pre.innerHTML = highlight(it.text.split('\n').slice(0, 7).join('\n').slice(0, 1200), it.lang);
        const kids = [];
        if (it.label) kids.push(el('span', 'item-label ellipsis', it.label));
        kids.push(pre);
        node = el('div', 'item code', kids);
        break;
      }
      case 'link': {
        const thumb = el('span', 'thumb');
        const src = it.image || it.favicon;
        if (src) {
          const img = el('img', it.image ? '' : 'fav');
          img.src = src;
          img.onerror = () => {
            img.remove();
            thumb.append(el('span', 'letter', (it.host || '?')[0].toUpperCase()));
          };
          thumb.append(img);
        } else {
          thumb.append(el('span', 'letter', (it.host || '?')[0].toUpperCase()));
        }
        const pathPart = decodeURIComponentSafe(URLSafe(it.url).pathname);
        const metaKids = [];
        if (it.label) metaKids.push(el('span', 'item-label ellipsis', it.label));
        metaKids.push(el('span', 't clip2', it.title || it.host));
        metaKids.push(el('span', 'u ellipsis', (it.host || '') + pathPart));
        node = el('div', 'item link', [thumb, el('span', 'meta', metaKids)]);
        break;
      }
      case 'file': {
        const fi = el('span', 'ficon');
        if (it.files.length > 1) {
          fi.append(icon('folder'));
          fi.append(el('span', 'badge', String(it.files.length)));
        } else if (it.icon) {
          const img = el('img');
          img.src = it.icon;
          fi.append(img);
        } else {
          fi.append(icon(fileIconFor(it.name)));
        }
        const subText = it.files.length > 1
          ? it.files.map((f) => f.name).slice(0, 3).join(', ')
          : fileSize(it.files[0].size);
        const metaKids = [];
        if (it.label) metaKids.push(el('span', 'item-label ellipsis', it.label));
        metaKids.push(el('span', 't clip2', it.name));
        if (subText) metaKids.push(el('span', 'm ellipsis', subText));
        node = el('div', 'item file', [fi, el('span', 'meta', metaKids)]);
        break;
      }
      case 'media': {
        const isAudio = it.kind === 'audio';
        const tile = el('div', 'tile' + (isAudio && !it.thumb ? ' audio' : ''));
        if (it.thumb) {
          const img = el('img');
          img.src = it.thumb;
          tile.append(img);
        } else {
          tile.append(icon(isAudio ? 'note' : 'media'));
        }
        if (it.kind === 'video') tile.append(el('span', 'play-dot', icon('play')));
        node = el('div', 'item media', [tile, el('span', 'n clip2', it.label || it.name)]);
        break;
      }
      case 'color': {
        const sw = el('span', 'swatch');
        sw.style.background = it.css || it.text;
        const metaKids = [];
        if (it.label) metaKids.push(el('span', 'item-label ellipsis', it.label));
        metaKids.push(el('span', 'v clip2', it.text));
        if (it.subName) metaKids.push(el('span', 'm ellipsis', it.subName));
        else if (it.ral && it.ral.name) metaKids.push(el('span', 'm ellipsis', it.ral.name));
        node = el('div', 'item color' + (it.isCatalog ? ' is-cat' : ''), [sw, el('span', 'meta', metaKids)]);
        break;
      }
      default:
        node = el('div', 'item', it.text || '');
    }

    const pm = pinMark(it);
    if (pm) node.append(pm);

    // Hızlı aksiyonlar: uygun öğede "Klasörde göster" / "Tarayıcıda aç" / "E-posta gönder" + her zaman "Önizle"
    const t = extractTargets(it);
    const actions = el('div', 'card-actions');
    let hasPrimaryAct = false;
    if (t.canReveal) {
      const btn = el('button', 'act-btn', icon('folderOpen'));
      btn.type = 'button';
      btn.title = 'Klasörde göster';
      btn.setAttribute('aria-label', 'Klasörde göster');
      btn.addEventListener('click', (e) => { e.stopPropagation(); runReveal(t.path); });
      actions.append(btn);
      hasPrimaryAct = true;
    } else if (t.url) {
      const btn = el('button', 'act-btn', icon('external'));
      btn.type = 'button';
      btn.title = 'Tarayıcıda aç';
      btn.setAttribute('aria-label', 'Tarayıcıda aç');
      btn.addEventListener('click', (e) => { e.stopPropagation(); runOpenUrl(t.url); });
      actions.append(btn);
      hasPrimaryAct = true;
    } else if (t.mailto) {
      const btn = el('button', 'act-btn', icon('mail'));
      btn.type = 'button';
      btn.title = 'E-posta uygulamasında aç';
      btn.setAttribute('aria-label', 'E-posta uygulamasında aç');
      btn.addEventListener('click', (e) => { e.stopPropagation(); runOpenUrl(t.mailto); });
      actions.append(btn);
      hasPrimaryAct = true;
    }

    const pvBtn = el('button', 'pv-btn', icon('eye'));
    pvBtn.type = 'button';
    pvBtn.title = 'Önizle (Boşluk)';
    pvBtn.setAttribute('aria-label', 'Önizle');
    pvBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      st.col = ci;
      st.row = ri;
      applySel(false);
      showPreview();
    });
    actions.append(pvBtn);
    if (hasPrimaryAct) node.classList.add('has-act');
    node.append(actions);

    node.dataset.id = it.id;
    node.dataset.col = ci;
    node.dataset.row = ri;
    node.title = it.type === 'code'
      ? (it.lang || 'Kod')
      : it.type === 'file'
        ? it.files.map((f) => f.path).join('\n')
        : it.isCatalog
          ? `${it.entry.code} · ${it.entry.name} (${it.entry.hex})`
          : '';
    node.draggable = !it.isCatalog;
    return node;
  }

  function URLSafe(u) { try { return new URL(u); } catch (_) { return { pathname: '' }; } }
  function decodeURIComponentSafe(s) {
    try { s = decodeURIComponent(s); } catch (_) { /* olduğu gibi */ }
    return s === '/' ? '' : s;
  }

  function toggleMediaCols() {
    st.mediaCols = st.mediaCols === 2 ? 3 : 2;
    render();
  }

  function render() {
    st.activeCols = computeActiveCols();
    st.view = st.activeCols.map((c) => listFor(c.key));
    clampSel();

    const cols = $('#cols');
    cols.textContent = '';

    st.activeCols.forEach((c, ci) => {
      const list = st.view[ci];
      const headChildren = [];
      if (ci === 0 && c.key === 'text') headChildren.push(icon('sidebar', 'head-ico'));
      headChildren.push(el('span', 'head-name', c.name));

      if (c.key === 'media') {
        const toggle = el('button', 'col-toggle', icon(st.mediaCols === 2 ? 'grid3' : 'grid2'));
        toggle.type = 'button';
        toggle.title = st.mediaCols === 2 ? "Kompakt 3'lü görünüme geç" : "Büyük 2'li önizlemeye geç";
        toggle.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleMediaCols();
        });
        headChildren.push(toggle);
      }

      if (c.key === 'color' && feat('colorCatalog')) {
        const activeTab = effectiveColorTab();
        const tabs = el('div', 'cat-tabs');
        const defs = [['history', 'Geçmiş'], ['ral', 'RAL'], ['design', 'Palet']];
        if ((st.catalog.custom || []).length) defs.push(['custom', 'Özel']);
        defs.forEach(([k, lbl]) => {
          const b = el('button', activeTab === k ? 'on' : '', lbl);
          b.type = 'button';
          b.addEventListener('click', (e) => {
            e.stopPropagation();
            st.colorTab = k;
            st.row = 0;
            render();
          });
          tabs.append(b);
        });
        headChildren.push(tabs);
      }

      const head = el('div', 'col-head', headChildren);
      const bodyCls = 'col-body' + (c.key === 'media' ? ` grid-${st.mediaCols}` : '');
      const body = el('div', bodyCls);

      if (!list.length) {
        body.append(el('div', 'empty', st.q ? 'Sonuç yok' : 'Henüz yok'));
      }
      const hasPinned = list.some((i) => i.pinned);
      const hasCatalogMixed = c.key === 'color' && effectiveColorTab() === 'history' && list.some((i) => i.isCatalog);
      let histShown = false;
      let catShown = false;

      list.forEach((it, ri) => {
        if (hasPinned && ri === 0) body.append(el('div', 'sub', 'SABİTLENENLER'));
        if (hasPinned && !it.pinned && !it.isCatalog && !histShown) {
          body.append(el('div', 'sub', 'GEÇMİŞ'));
          histShown = true;
        }
        if (hasCatalogMixed && it.isCatalog && !catShown) {
          body.append(el('div', 'sub', 'KATALOG EŞLEŞMELERİ'));
          catShown = true;
        }
        body.append(renderItem(it, ci, ri));
      });

      const col = el('section', 'col' + (ci === st.col ? ' active' : ''), [head, body]);
      col.dataset.col = ci;
      cols.append(col);
    });

    applySel(true);

    const mc = $('#matchCount');
    if (st.q.trim()) {
      const total = st.view.reduce((acc, l) => acc + l.length, 0);
      mc.textContent = `${total} sonuç`;
      mc.hidden = false;
    } else {
      mc.hidden = true;
    }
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

  function syncPinUi() {
    const p = $('#pinIndicator');
    p.hidden = !st.pinned;
    p.setAttribute('aria-pressed', String(st.pinned));
  }

  // ---------- işlemler ----------

  async function runReveal(p) {
    const res = await api.reveal(p);
    if (res && res.message) toast(res.message);
  }

  async function runOpenPath(p) {
    const res = await api.openPath(p);
    if (res && !res.ok && res.message) toast(res.message);
  }

  async function runOpenUrl(u) {
    const res = await api.openUrl(u);
    if (res && !res.ok && res.message) toast(res.message);
  }

  function toast(text) {
    const t = $('#toast');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { t.hidden = true; }, 1400);
  }

  async function paste(it, opts = {}) {
    if (!it) return;
    if (it.isCatalog) {
      const mode = (st.settings && st.settings.colorCatalogPaste) || 'code';
      const ok = await api.pasteCatalogColor({ entry: it.entry, mode, format: opts.format, copyOnly: !!opts.copyOnly });
      if (opts.copyOnly && ok) toast('Kopyalandı');
      return;
    }
    const ok = await api.paste(it.id, opts);
    if (opts.copyOnly && ok) toast('Kopyalandı');
    if (opts.singleLine && ok && opts.copyOnly) toast('Tek satır kopyalandı');
    if (!ok) toast('Bu öğe artık yok');
  }

  function togglePin(it) {
    if (!it || it.isCatalog) return;
    api.pinItem(it.id, !it.pinned);
  }

  function remove(it) {
    if (!it || it.isCatalog) return;
    api.deleteItem(it.id);
  }

  function togglePanelPin() {
    st.pinned = !st.pinned;
    syncPinUi();
    api.setPinned(st.pinned);
  }

  // ---------- başlık düzenleme modalı ----------

  function openLabelModal(it) {
    if (!it || it.isCatalog) return;
    st.labelTargetId = it.id;
    $('#labelInput').value = it.label || '';
    $('#labelModal').hidden = false;
    setTimeout(() => { $('#labelInput').focus(); $('#labelInput').select(); }, 20);
  }

  function closeLabelModal() {
    st.labelTargetId = null;
    $('#labelModal').hidden = true;
    $('#q').focus();
  }

  async function saveLabel(value) {
    const id = st.labelTargetId;
    if (!id) return closeLabelModal();
    await api.labelItem(id, value);
    closeLabelModal();
    toast(value ? 'Başlık kaydedildi' : 'Başlık kaldırıldı');
  }

  $('#labelSave').addEventListener('click', () => saveLabel($('#labelInput').value));
  $('#labelClear').addEventListener('click', () => saveLabel(''));
  $('#labelCancel').addEventListener('click', closeLabelModal);
  $('#labelInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); saveLabel($('#labelInput').value); }
    if (e.key === 'Escape') { e.preventDefault(); closeLabelModal(); }
  });

  // ---------- önizleme ----------

  function hidePreview() {
    st.previewId = null;
    $('#preview').hidden = true;
  }

  function rgbFromHex(hex) {
    const h = String(hex || '').replace('#', '');
    if (h.length < 6) return null;
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return { r, g, b };
  }

  function catalogFormats(entry) {
    const out = {};
    if (entry.group === 'ral') {
      out.RAL = entry.code;
      out.Ad = `${entry.code} ${entry.name}`;
    } else {
      out.KOD = entry.code;
      if (entry.name && entry.name !== entry.code) out.Ad = entry.name;
    }
    out.HEX = entry.hex;
    const rgb = rgbFromHex(entry.hex);
    if (rgb) {
      out.RGB = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
      const R = rgb.r / 255, G = rgb.g / 255, B = rgb.b / 255;
      const max = Math.max(R, G, B), min = Math.min(R, G, B), k = 1 - max;
      const cm = (c) => (k === 1 ? 0 : Math.round(((1 - c - k) / (1 - k)) * 100));
      out.CMYK = `cmyk(${cm(R)} ${cm(G)} ${cm(B)} ${Math.round(k * 100)})`;
    }
    return out;
  }

  async function runOcrInPreview(it, container) {
    container.textContent = '';
    container.append(el('div', 'pv-ocr-status', 'Görseldeki yazı okunuyor (yerel OCR)…'));
    const res = await api.ocrItem(it.id);
    container.textContent = '';
    if (!res || !res.ok) {
      container.append(el('div', 'pv-ocr-status err', (res && res.error) || 'OCR başarısız.'));
      return;
    }
    if (!res.text) {
      container.append(el('div', 'pv-ocr-status', 'Görselde okunabilir metin bulunamadı.'));
      return;
    }
    const ta = el('textarea', 'pv-ocr-text');
    ta.value = res.text;
    const copyBtn = el('button', 'btn primary', 'Metni kopyala');
    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(ta.value).catch(() => {});
      api.addOcrText(ta.value).then(() => toast('OCR metni kaydedildi'));
    });
    const saveBtn = el('button', 'btn', 'Metinlere ekle');
    saveBtn.addEventListener('click', async () => {
      await api.addOcrText(ta.value);
      toast('Metin sütununa eklendi');
    });
    container.append(ta, el('div', 'pv-ocr-actions', [saveBtn, copyBtn]));
  }

  function showPreview() {
    const it = selected();
    const box = $('#preview');
    if (!it) return hidePreview();
    st.previewId = it.id;

    const kindLabel = it.isCatalog
      ? (it.entry.group === 'ral' ? 'RAL Classic' : it.entry.group === 'custom' ? 'Özel Palet' : 'Tasarım Paleti')
      : it.type === 'code'
        ? (it.lang || 'Kod')
        : ({
            text: EMAIL_RE.test(it.text || '') ? 'E-posta' : 'Metin',
            link: 'Link',
            file: 'Dosya',
            media: it.kind === 'video' ? 'Video' : it.kind === 'audio' ? 'Ses' : 'Görsel',
            color: 'Renk'
          }[it.type] || 'Önizleme');

    // Kaynak uygulama ve zaman bilgisi üst şeritte — içerik alanından tek piksel almaz.
    const originParts = [];
    if (!it.isCatalog) {
      if (it.sourceApp) originParts.push(it.sourceApp);
      const rt = relTime(it.createdAt);
      if (rt) originParts.push(rt);
    }
    const headLeft = el('div', 'pv-head-left', [
      el('span', 'pv-kind', kindLabel),
      originParts.length ? el('span', 'pv-origin', originParts.join(' · ')) : null
    ]);
    const closeBtn = el('button', 'pv-close', icon('close'));
    closeBtn.addEventListener('click', hidePreview);
    const head = el('div', 'pv-head', [headLeft, closeBtn]);

    const body = el('div', 'pv-body');
    const footKids = [
      el('span', '', [el('kbd', '', 'Enter'), ' yapıştır']),
      el('span', '', [el('kbd', '', 'Shift+Enter'), ' kopyala'])
    ];

    if (it.label) body.append(el('div', 'pv-label-pill', it.label));

    const t = extractTargets(it);

    if (it.type === 'text') body.append(el('div', 'pv-text', it.text));
    if (it.type === 'code') {
      const pre = el('pre');
      pre.innerHTML = highlight(it.text.slice(0, 20000), it.lang);
      body.append(pre);
    }
    if (it.type === 'link') {
      if (it.image) {
        const img = el('img', 'big');
        img.src = it.image;
        img.onerror = () => img.remove();
        body.append(img);
      }
      body.append(el('div', 'pv-title', it.title || it.host));
      const a = el('div', 'pv-link', it.url);
      a.addEventListener('click', () => runOpenUrl(it.url));
      body.append(a);
    }
    if (it.type === 'media') {
      if (it.kind === 'video' && it.path) {
        const v = el('video');
        v.src = fileUrl(it.path);
        v.controls = true; v.muted = true; v.autoplay = true;
        body.append(v);
      } else if (it.kind === 'audio' && it.path) {
        const a = el('audio');
        a.src = fileUrl(it.path);
        a.controls = true;
        body.append(a);
      } else {
        const img = el('img', 'big');
        img.src = it.path ? fileUrl(it.path) : it.thumb;
        img.onerror = () => { if (it.thumb) img.src = it.thumb; };
        body.append(img);
      }
      body.append(el('div', 'pv-title', it.name));
      body.append(el('div', 'pv-meta', [fileSize(it.size), it.width ? ` · ${it.width}×${it.height}` : '']));

      if (it.kind === 'image' && feat('ocr')) {
        const ocrBox = el('div', 'pv-ocr-box');
        body.append(ocrBox);
        const ocrBtn = el('button', 'pv-action-btn', [icon('ocr'), 'Yazıyı Çıkar (OCR)']);
        ocrBtn.addEventListener('click', () => runOcrInPreview(it, ocrBox));
        footKids.push(ocrBtn);
      }
    }
    if (it.type === 'file') {
      it.files.forEach((f) => {
        const openBtn = el('button', '', 'Aç');
        openBtn.addEventListener('click', () => runOpenPath(f.path));
        const revBtn = el('button', '', 'Klasörde göster');
        revBtn.addEventListener('click', () => runReveal(f.path));
        body.append(el('div', 'filerow', [
          icon(fileIconFor(f.name)),
          el('span', 'meta', [el('span', 't ellipsis', f.name), el('span', 'm ellipsis', f.path)]),
          el('span', 'fr-btns', [openBtn, revBtn])
        ]));
      });
    }
    if (it.type !== 'file') {
      if (t.canReveal) {
        const revBtn = el('button', 'pv-action-btn subtle', [icon('folderOpen'), 'Klasörde göster']);
        revBtn.addEventListener('click', () => runReveal(t.path));
        footKids.push(revBtn);
      }
      if (t.canOpenPath) {
        const openBtn = el('button', 'pv-action-btn subtle', [icon('external'), 'Aç']);
        openBtn.addEventListener('click', () => runOpenPath(t.path));
        footKids.push(openBtn);
      }
      if (t.url) {
        const urlBtn = el('button', 'pv-action-btn subtle', [icon('external'), 'Tarayıcıda aç']);
        urlBtn.addEventListener('click', () => runOpenUrl(t.url));
        footKids.push(urlBtn);
      }
      if (t.mailto) {
        const mailBtn = el('button', 'pv-action-btn subtle', [icon('mail'), 'E-posta gönder']);
        mailBtn.addEventListener('click', () => runOpenUrl(t.mailto));
        footKids.push(mailBtn);
      }
    }
    if (it.type === 'color') {
      const big = el('div', 'bigswatch');
      big.style.background = it.css || it.text;
      body.append(big);

      // En yakın RAL karşılaştırması (katalog dışındaki normal renklerde).
      if (!it.isCatalog && it.nearestRal) {
        const nr = it.nearestRal;
        const nrSw = el('span', 'nr-sw');
        nrSw.style.background = nr.hex;
        const nrRow = el('div', 'nearest-ral', [
          nrSw,
          el('span', 'meta', [
            el('span', 'nr-title', 'En yakın RAL'),
            el('span', 'nr-val', `${nr.code} · ${nr.name}`)
          ]),
          icon('copy')
        ]);
        nrRow.title = 'Tıkla: RAL kodunu yapıştır';
        nrRow.addEventListener('click', (e) => {
          api.pasteCatalogColor({ entry: { ...nr, group: 'ral' }, mode: 'code', copyOnly: e.shiftKey });
        });
        body.append(nrRow);
      }

      const formats = it.isCatalog ? catalogFormats(it.entry) : (it.formats || { Orijinal: it.text });
      Object.entries(formats).forEach(([k, v]) => {
        const row = el('div', 'fmt', [el('span', 'k', k), el('span', 'v', v), icon('copy')]);
        row.title = 'Tıkla: bu formatta yapıştır · Shift+tıkla: sadece kopyala';
        row.addEventListener('click', (e) => {
          if (it.isCatalog) {
            api.pasteCatalogColor({ entry: it.entry, format: k === 'Ad' ? 'AD' : k, copyOnly: e.shiftKey });
          } else {
            paste(it, { format: k, copyOnly: e.shiftKey });
          }
        });
        body.append(row);
      });
    }

    footKids.push(el('span', 'right', [el('kbd', '', 'Esc'), ' kapat']));
    const foot = el('div', 'pv-foot', footKids);
    box.textContent = '';
    box.append(head, body, foot);
    box.hidden = false;
  }

  // ---------- sağ tık ve seçenek menüleri ----------

  function hideMenu() { $('#menu').hidden = true; }

  function hideMoreMenu() {
    $('#moreMenu').hidden = true;
    $('#more').setAttribute('aria-expanded', 'false');
  }

  async function quickToggleColumn(colKey) {
    const cfg = colCfg();
    const isHidden = cfg.hidden.includes(colKey);
    let nextHidden;
    if (isHidden) {
      nextHidden = cfg.hidden.filter((k) => k !== colKey);
    } else {
      const visibleCount = cfg.order.filter((k) => !cfg.hidden.includes(k)).length;
      if (visibleCount <= 1) { toast('En az 1 sütun açık kalmalı'); return; }
      nextHidden = [...cfg.hidden, colKey];
    }
    const res = await api.setSettings({ columns: { ...cfg, hidden: nextHidden } });
    st.settings = res.settings;
    render();
  }

  function showMoreMenu() {
    const m = $('#moreMenu');
    if (!m.hidden) return hideMoreMenu();
    hideMenu();
    m.textContent = '';

    const add = (label, hint, fn, cls) => {
      const b = el('button', cls || '', [el('span', '', label), el('span', '', hint || '')]);
      b.addEventListener('click', () => { hideMoreMenu(); fn(); });
      m.append(b);
    };

    if (feat('ocr')) add('Ekrandan metin oku (OCR)', 'Ctrl+Shift+O', () => api.startOcrSnip());
    if (feat('queue')) add(st.queueActive ? 'Sıralı yapıştırmayı kapat' : 'Sıralı yapıştırma (Kuyruk)', 'Ctrl+Shift+Q', () => api.toggleQueue());
    add(st.pinned ? 'Panel sabitlemesini kaldır' : 'Paneli açık tut', '', togglePanelPin);
    if (st.activeCols.some((c) => c.key === 'media')) {
      add(st.mediaCols === 2 ? "Medya: Kompakt 3'lü görünüm" : "Medya: Büyük 2'li önizleme", '', toggleMediaCols);
    }

    // Hızlı sütun aç/kapa düğmeleri
    m.append(el('div', 'menu-sep'));
    m.append(el('div', 'menu-sub', 'GÖRÜNEN SÜTUNLAR'));
    const pillWrap = el('div', 'col-pills');
    const cfg = colCfg();
    cfg.order.forEach((k) => {
      const on = !cfg.hidden.includes(k);
      const pill = el('button', 'col-pill' + (on ? ' on' : ''), COL_MAP[k].name);
      pill.type = 'button';
      pill.addEventListener('click', (e) => {
        e.stopPropagation();
        quickToggleColumn(k).then(() => {
          const curHidden = colCfg().hidden;
          pill.classList.toggle('on', !curHidden.includes(k));
        });
      });
      pillWrap.append(pill);
    });
    m.append(pillWrap);

    m.append(el('div', 'menu-sep'));
    add('Ayarlar', '', () => api.openSettings());

    const s = st.settings || { keepDays: 30 };
    m.append(el('div', 'menu-info', [
      el('div', 'info-count', `${st.items.length} öğe · son ${s.keepDays} gün`)
    ]));
    add('Kapat', 'Esc', () => api.close());

    m.hidden = false;
    $('#more').setAttribute('aria-expanded', 'true');
  }

  function showMenu(it, x, y) {
    hideMoreMenu();
    const m = $('#menu');
    m.textContent = '';
    const add = (label, hint, fn, cls) => {
      const b = el('button', cls || '', [el('span', '', label), el('span', '', hint || '')]);
      b.addEventListener('click', () => { hideMenu(); fn(); });
      m.append(b);
    };
    add('Yapıştır', 'Enter', () => paste(it));
    add('Sadece kopyala', 'Shift+Enter', () => paste(it, { copyOnly: true }));
    if (it.type === 'text' || it.type === 'code') {
      add('Tek satır yapıştır', '', () => paste(it, { singleLine: true }));
    }
    add('Önizle', 'Boşluk', () => showPreview());
    if (!it.isCatalog) {
      add(it.label ? 'Başlığı düzenle' : 'Başlık ekle', 'F2', () => openLabelModal(it));
      add(it.pinned ? 'Sabitlemeyi kaldır' : 'Sabitle', 'Ctrl+P', () => togglePin(it));
    }
    if (it.type === 'media' && it.kind === 'image' && feat('ocr')) {
      add('Yazıyı çıkar (OCR)', '', () => {
        showPreview();
        setTimeout(() => {
          const ocrBtn = document.querySelector('.pv-action-btn');
          if (ocrBtn) ocrBtn.click();
        }, 30);
      });
    }
    const t = extractTargets(it);
    if (t.canOpenPath) add('Aç', '', () => runOpenPath(t.path));
    if (t.canReveal) add('Klasörde göster', '', () => runReveal(t.path));
    if (t.url) add('Tarayıcıda aç', '', () => runOpenUrl(t.url));
    if (t.mailto) add('E-posta gönder', '', () => runOpenUrl(t.mailto));
    if (!it.isCatalog) add('Sil', 'Del', () => remove(it), 'danger');
    m.hidden = false;
    const r = m.getBoundingClientRect();
    m.style.left = Math.min(x, innerWidth - r.width - 8) + 'px';
    m.style.top = Math.min(y, innerHeight - r.height - 8) + 'px';
  }

  // ---------- olaylar ----------

  function findItemById(id) {
    for (const list of st.view) {
      const found = list.find((i) => i.id === id);
      if (found) return found;
    }
    return st.items.find((i) => i.id === id) || null;
  }

  function itemFromEvent(e) {
    const node = e.target.closest('.item');
    if (!node) return null;
    return {
      node,
      col: Number(node.dataset.col),
      row: Number(node.dataset.row),
      it: findItemById(node.dataset.id)
    };
  }

  const cols = $('#cols');
  cols.addEventListener('mousemove', (e) => {
    const hit = itemFromEvent(e);
    if (!hit || (hit.col === st.col && hit.row === st.row)) return;
    st.col = hit.col;
    st.row = hit.row;
    applySel(false);
  });
  cols.addEventListener('click', (e) => {
    if (e.target.closest('.card-actions') || e.target.closest('.act-btn') || e.target.closest('.pv-btn') || e.target.closest('.col-toggle') || e.target.closest('.cat-tabs')) return;
    const hit = itemFromEvent(e);
    if (hit) paste(hit.it, { copyOnly: e.shiftKey });
  });
  cols.addEventListener('contextmenu', (e) => {
    const hit = itemFromEvent(e);
    if (!hit || !hit.it) return;
    e.preventDefault();
    st.col = hit.col;
    st.row = hit.row;
    applySel(false);
    showMenu(hit.it, e.clientX, e.clientY);
  });
  cols.addEventListener('dragstart', (e) => {
    const hit = itemFromEvent(e);
    if (!hit || !hit.it || hit.it.isCatalog) return;
    const it = hit.it;
    if (it.type === 'file' || (it.type === 'media' && it.path)) {
      e.preventDefault();
      api.startDrag(it.id);
      return;
    }
    e.dataTransfer.setData('text/plain', it.type === 'link' ? it.url : it.text || '');
  });

  document.addEventListener('mousedown', (e) => {
    if (!e.target.closest('#menu')) hideMenu();
    if (!e.target.closest('#moreMenu') && !e.target.closest('#more')) hideMoreMenu();
  });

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
    const curCol = st.activeCols[st.col];
    const isMedia = curCol && curCol.key === 'media';
    const len = (st.view[st.col] || []).length;
    const mCols = st.mediaCols;
    if (isMedia && delta > 0 && (st.row % mCols) < mCols - 1 && st.row + 1 < len) return moveRow(1);
    if (isMedia && delta < 0 && (st.row % mCols) > 0) return moveRow(-1);
    let c = st.col;
    for (let i = 0; i < st.activeCols.length; i++) {
      c = (c + delta + st.activeCols.length) % st.activeCols.length;
      if ((st.view[c] || []).length) break;
    }
    st.col = c;
    st.row = Math.min(st.row, Math.max(0, (st.view[c] || []).length - 1));
    applySel(true);
  }

  document.addEventListener('keydown', (e) => {
    if (!$('#labelModal').hidden) return;
    const k = e.key;
    if (k === 'Escape') {
      e.preventDefault();
      if (!$('#moreMenu').hidden) return hideMoreMenu();
      if (!$('#menu').hidden) return hideMenu();
      if (st.previewId) return hidePreview();
      if (st.q) { q.value = ''; st.q = ''; render(); return; }
      if (!st.settings || st.settings.close.onEsc) api.close();
      return;
    }
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      e.preventDefault();
      const curCol = st.activeCols[st.col];
      const step = curCol && curCol.key === 'media' ? st.mediaCols : 1;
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
    if (k === 'F2') { e.preventDefault(); openLabelModal(selected()); return; }
    if (e.ctrlKey && /^[1-6]$/.test(k)) {
      const idx = Number(k) - 1;
      if (idx < st.activeCols.length) { e.preventDefault(); st.col = idx; st.row = 0; applySel(true); }
      return;
    }
    if (e.ctrlKey && (k === 'p' || k === 'P')) { e.preventDefault(); togglePin(selected()); return; }
    if (e.ctrlKey && (k === 'c' || k === 'C') && q.selectionStart === q.selectionEnd) { e.preventDefault(); paste(selected(), { copyOnly: true }); return; }
    if (k === ' ' && !st.q) { e.preventDefault(); if (st.previewId) hidePreview(); else showPreview(); return; }
    if (k === 'Delete' && !st.q) { e.preventDefault(); remove(selected()); return; }
    if (document.activeElement !== q && k.length === 1 && !e.ctrlKey && !e.altKey) q.focus();
  });

  // ---------- üst çubuk ----------

  $('#searchIcon').innerHTML = window.FC.ICONS.search;
  $('#pinIndicator').innerHTML = window.FC.ICONS.pinFill;
  $('#more').innerHTML = window.FC.ICONS.dots;
  $('#pinIndicator').addEventListener('click', togglePanelPin);
  $('#more').addEventListener('click', showMoreMenu);
  $('#update').addEventListener('click', () => {
    if (st.update && st.update.status === 'available') api.downloadUpdate();
  });

  // ---------- ana süreçten gelenler ----------

  function loadCatalog() {
    api.getCatalog().then((cat) => {
      if (cat) {
        st.catalog = cat;
        render();
      }
    }).catch(() => {});
  }

  api.onShow((data) => {
    if (data.items) st.items = data.items;
    st.settings = data.settings;
    st.update = data.update;
    applyAppearance(st.settings);
    st.q = '';
    q.value = '';
    st.pinned = false;
    syncPinUi();
    hidePreview();
    hideMenu();
    hideMoreMenu();
    st.activeCols = computeActiveCols();
    st.view = st.activeCols.map((c) => listFor(c.key));
    const latest = st.items[0];
    if (latest) {
      const ci = st.activeCols.findIndex((c) => c.key === latest.type);
      st.col = ci >= 0 ? ci : 0;
      st.row = Math.max(0, (st.view[st.col] || []).findIndex((i) => i.id === latest.id));
    }
    render();
    renderUpdate();
    loadCatalog();
    q.focus();
  });

  api.onItems((items) => {
    const sel = selected();
    st.items = items;
    st.activeCols = computeActiveCols();
    st.view = st.activeCols.map((c) => listFor(c.key));
    if (sel) {
      const r = (st.view[st.col] || []).findIndex((i) => i.id === sel.id);
      if (r !== -1) st.row = r;
    }
    render();
  });

  api.onSettings((s) => {
    st.settings = s;
    applyAppearance(s);
    render();
  });
  api.onUpdate((u) => { st.update = u; renderUpdate(); });
  api.onToast((msg) => toast(msg));
  api.onQueue((qs) => { st.queueActive = !!(qs && qs.active); });
  api.onHidden(() => { hidePreview(); hideMenu(); hideMoreMenu(); closeLabelModal(); });
})();
