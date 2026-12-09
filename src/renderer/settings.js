// Ayarlar ekranı: her değişiklik anında kaydedilir.
(function () {
  const api = window.fcopy;
  const { prettyKey, updateText, ICONS } = window.FC;
  const $ = (s) => document.querySelector(s);
  let settings = null;
  let update = null;
  let recording = null;

  const get = (obj, key) => key.split('.').reduce((o, k) => (o ? o[k] : undefined), obj);
  const patchFor = (key, value) => key.split('.').reverse().reduce((acc, k) => ({ [k]: acc }), value);

  function render() {
    document.querySelectorAll('[data-hotkey]').forEach((b) => {
      const which = b.dataset.hotkey;
      b.classList.toggle('rec', recording === which);
      b.textContent = recording === which ? 'Tuşlara bas… (Esc: vazgeç)' : prettyKey(settings.hotkeys[which]);
    });
    document.querySelectorAll('[data-seg]').forEach((seg) => {
      seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', settings[seg.dataset.seg] === b.dataset.v));
    });
    document.querySelectorAll('.switch').forEach((sw) => sw.setAttribute('aria-checked', String(!!get(settings, sw.dataset.key))));
    document.querySelectorAll('[data-select]').forEach((sel) => { sel.value = String(settings[sel.dataset.select]); });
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
    if (res.errors && (res.errors.panel || res.errors.back)) {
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
    if (!key) return; // sadece değiştirici tuşa basıldı, devamını bekle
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

  document.querySelectorAll('[data-seg]').forEach((seg) => seg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) save({ [seg.dataset.seg]: b.dataset.v });
  }));

  document.querySelectorAll('.switch').forEach((sw) => sw.addEventListener('click', () => {
    save(patchFor(sw.dataset.key, !get(settings, sw.dataset.key)));
  }));

  document.querySelectorAll('[data-select]').forEach((sel) => sel.addEventListener('change', () => {
    save({ [sel.dataset.select]: Number(sel.value) });
  }));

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
    $('#ver').textContent = 'v' + data.version;
    render();
  });
})();
