// Ayarlar ekranı: her değişiklik anında kaydedilir ve açık panele yansır.
(function () {
  const api = window.fcopy;
  const { el, icon, prettyKey, updateText, applyAppearance, ICONS } = window.FC;
  const $ = (s) => document.querySelector(s);

  const COL_NAMES = {
    text: 'Metin',
    code: 'Kod',
    link: 'Linkler',
    file: 'Dosyalar',
    media: 'Medya',
    color: 'Renkler'
  };
  const DEFAULT_ORDER = ['text', 'code', 'link', 'file', 'media', 'color'];

  let settings = null;
  let update = null;
  let recording = null;
  let customPalCount = 0;

  const get = (obj, key) => key.split('.').reduce((o, k) => (o ? o[k] : undefined), obj);
  const patchFor = (key, value) => key.split('.').reverse().reduce((acc, k) => ({ [k]: acc }), value);

  function colCfg() {
    const c = (settings && settings.columns) || {};
    const order = Array.isArray(c.order) && c.order.length ? [...c.order.filter((k) => COL_NAMES[k])] : [...DEFAULT_ORDER];
    DEFAULT_ORDER.forEach((k) => { if (!order.includes(k)) order.push(k); });
    const hidden = Array.isArray(c.hidden) ? [...c.hidden] : [];
    return { order, hidden, hideEmpty: !!c.hideEmpty };
  }

  function renderColOrder() {
    const box = $('#colOrderList');
    if (!box) return;
    box.textContent = '';
    const cfg = colCfg();
    cfg.order.forEach((k, idx) => {
      const visible = !cfg.hidden.includes(k);
      const upBtn = el('button', 'ord-btn', icon('up'));
      upBtn.type = 'button';
      upBtn.disabled = idx === 0;
      upBtn.title = 'Yukarı taşı';
      upBtn.addEventListener('click', () => {
        const next = [...cfg.order];
        [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
        save({ columns: { ...cfg, order: next } });
      });

      const dnBtn = el('button', 'ord-btn', icon('down'));
      dnBtn.type = 'button';
      dnBtn.disabled = idx === cfg.order.length - 1;
      dnBtn.title = 'Aşağı taşı';
      dnBtn.addEventListener('click', () => {
        const next = [...cfg.order];
        [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
        save({ columns: { ...cfg, order: next } });
      });

      const sw = el('button', 'switch');
      sw.type = 'button';
      sw.setAttribute('role', 'switch');
      sw.setAttribute('aria-checked', String(visible));
      sw.setAttribute('aria-label', `${COL_NAMES[k]} sütunu`);
      sw.addEventListener('click', () => {
        const cur = colCfg();
        if (visible) {
          const visCount = cur.order.filter((x) => !cur.hidden.includes(x)).length;
          if (visCount <= 1) return; // en az 1 sütun açık kalmalı
          save({ columns: { ...cur, hidden: [...cur.hidden, k] } });
        } else {
          save({ columns: { ...cur, hidden: cur.hidden.filter((x) => x !== k) } });
        }
      });

      const row = el('div', 'col-ord-row' + (visible ? '' : ' is-off'), [
        el('span', 'ord-name', COL_NAMES[k]),
        el('div', 'ord-arrows', [upBtn, dnBtn]),
        sw
      ]);
      box.append(row);
    });
  }

  function renderCustomPal() {
    const note = $('#customPalNote');
    const clearBtn = $('#clearPalBtn');
    if (customPalCount > 0) {
      note.textContent = `${customPalCount} özel renk yüklü (Renkler › Özel sekmesinde görünür)`;
      clearBtn.hidden = false;
    } else {
      note.textContent = 'Kendi .json veya .csv palet dosyanı içe aktarabilirsin';
      clearBtn.hidden = true;
    }
  }

  function render() {
    applyAppearance(settings);
    const op = typeof settings.glassOpacity === 'number' ? settings.glassOpacity : 58;
    $('#opacitySlider').value = op;
    $('#opacityVal').textContent = '%' + op;

    document.querySelectorAll('[data-hotkey]').forEach((b) => {
      const which = b.dataset.hotkey;
      b.classList.toggle('rec', recording === which);
      b.textContent = recording === which ? 'Tuşlara bas… (Esc: vazgeç)' : prettyKey(settings.hotkeys[which]);
    });
    document.querySelectorAll('[data-seg]').forEach((seg) => {
      const isCustomSize = seg.dataset.seg === 'size' && settings.customSize && settings.customSize.w && settings.customSize.h;
      seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', !isCustomSize && settings[seg.dataset.seg] === b.dataset.v));
    });
    const badge = $('#customSizeBadge');
    if (badge) {
      if (settings.customSize && settings.customSize.w && settings.customSize.h) {
        badge.textContent = `Özel · ${settings.customSize.w} × ${settings.customSize.h}`;
        badge.hidden = false;
      } else {
        badge.hidden = true;
      }
    }
    document.querySelectorAll('.switch[data-key]').forEach((sw) => sw.setAttribute('aria-checked', String(!!get(settings, sw.dataset.key))));
    document.querySelectorAll('[data-select]').forEach((sel) => { sel.value = String(settings[sel.dataset.select]); });
    renderColOrder();
    renderCustomPal();
    renderUpdate();
  }

  function renderUpdate() {
    const text = updateText(update);
    const btn = $('#upBtn');
    if (text) {
      $('#upText').textContent = update.status === 'available'
        ? `${update.major ? 'Büyük güncelleme var' : 'Güncelleme var'}: v${update.version}. Yüklenince F-COPY kendiliğinden yeniden açılır.`
        : text;
      btn.textContent = update.status === 'available' ? 'Şimdi yükle' : text;
      btn.className = 'btn primary';
      btn.disabled = update.status !== 'available';
    } else {
      $('#upText').textContent = update && update.status === 'checking' ? 'Denetleniyor…' : 'Güncellemeler GitHub üzerinden otomatik denetlenir.';
      btn.textContent = 'Güncellemeleri denetle';
      btn.className = 'btn';
      btn.disabled = false;
    }
  }

  async function save(patch) {
    const res = await api.setSettings(patch);
    settings = res.settings;
    const err = $('#hotkeyErr');
    if (res.errors && (res.errors.panel || res.errors.back || res.errors.ocr || res.errors.queue)) {
      err.textContent = 'Bu kısayol başka bir program tarafından kullanılıyor. Başka bir tuş birleşimi dene.';
      err.hidden = false;
    } else if (patch.hotkeys) {
      err.hidden = true;
    }
    render();
  }

  // ---------- kısayol kaydedici ----------

  const CODE_MAP = {
    Space: 'Space', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
    Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', ArrowUp: 'Up', ArrowDown: 'Down',
    ArrowLeft: 'Left', ArrowRight: 'Right', Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown'
  };

  function keyFromCode(code) {
    if (/^Key[A-Z]$/.test(code)) return code.slice(3);
    if (/^Digit\d$/.test(code)) return code.slice(5);
    if (/^Numpad\d$/.test(code)) return 'num' + code.slice(6);
    if (/^F\d{1,2}$/.test(code)) return code;
    return CODE_MAP[code] || null;
  }

  function stopRecording() {
    recording = null;
    api.suspendHotkeys(false);
    render();
  }

  document.querySelectorAll('[data-hotkey]').forEach((b) => b.addEventListener('click', () => {
    recording = b.dataset.hotkey;
    api.suspendHotkeys(true);
    render();
  }));

  document.addEventListener('keydown', (e) => {
    if (!recording) return;
    e.preventDefault();
    if (e.key === 'Escape') return stopRecording();
    const key = keyFromCode(e.code);
    if (!key) return;
    const mods = [];
    if (e.ctrlKey) mods.push('CommandOrControl');
    if (e.altKey) mods.push('Alt');
    if (e.shiftKey) mods.push('Shift');
    if (e.metaKey) mods.push('Super');
    if (!mods.length && !/^F\d/.test(key)) {
      $('#hotkeyErr').textContent = 'En az bir tane Ctrl, Alt, Shift ya da Win tuşu kullan.';
      $('#hotkeyErr').hidden = false;
      return;
    }
    const which = recording;
    recording = null;
    save({ hotkeys: { [which]: [...mods, key].join('+') } }).then(() => api.suspendHotkeys(false));
  });

  // ---------- diğer kontroller ----------

  let opTimer = null;
  $('#opacitySlider').addEventListener('input', (e) => {
    const val = Number(e.target.value);
    $('#opacityVal').textContent = '%' + val;
    document.documentElement.style.setProperty('--glass-a', (val / 100).toFixed(2));
    clearTimeout(opTimer);
    opTimer = setTimeout(() => save({ glassOpacity: val }), 120);
  });

  document.querySelectorAll('[data-seg]').forEach((seg) => seg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) save({ [seg.dataset.seg]: b.dataset.v });
  }));

  document.querySelectorAll('.switch[data-key]').forEach((sw) => sw.addEventListener('click', () => {
    save(patchFor(sw.dataset.key, !get(settings, sw.dataset.key)));
  }));

  document.querySelectorAll('[data-select]').forEach((sel) => sel.addEventListener('change', () => {
    save({ [sel.dataset.select]: Number(sel.value) });
  }));

  $('#importPalBtn').addEventListener('click', async () => {
    const res = await api.importPalette();
    if (res && res.ok) {
      customPalCount = res.count;
      renderCustomPal();
    } else if (res && res.error) {
      $('#customPalNote').textContent = 'Hata: ' + res.error;
    }
  });

  $('#clearPalBtn').addEventListener('click', async () => {
    await api.clearCustomPalette();
    customPalCount = 0;
    renderCustomPal();
  });

  $('#clear').addEventListener('click', async () => {
    await api.clearHistory();
    $('#clear').textContent = 'Temizlendi';
    setTimeout(() => { $('#clear').textContent = 'Temizle'; }, 1500);
  });

  $('#upBtn').addEventListener('click', () => {
    if (update && update.status === 'available') api.downloadUpdate();
    else api.checkUpdate();
  });

  $('#logo').innerHTML = ICONS.logo;
  $('#close').innerHTML = ICONS.close;
  $('#close').addEventListener('click', () => api.closeSettings());

  api.onSettings((s) => { settings = s; render(); });
  api.onUpdate((u) => { update = u; renderUpdate(); });

  api.getSettings().then((data) => {
    settings = data.settings;
    update = data.update;
    customPalCount = data.customPaletteCount || 0;
    $('#ver').textContent = 'v' + data.version;
    render();
  });
})();
