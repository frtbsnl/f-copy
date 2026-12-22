// Panel, hızlı geri ve ayarlar ekranlarının ortak yardımcıları.
(function () {
  const look = new URLSearchParams(location.search).get('look') || 'solid';
  document.documentElement.classList.add(look);

  const ICONS = {
    text: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M8.5 4.5v15"/></svg>',
    lines: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 7h14M5 12h14M5 17h9"/></svg>',
    code: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/></svg>',
    media: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 16l5-5 4 4 3-3 6 6"/></svg>',
    color: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1.3"/><circle cx="12" cy="7.5" r="1.3"/><circle cx="15.5" cy="10" r="1.3"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6l-1 6 4 3v2H6v-2l4-3z"/><path d="M12 15v6"/></svg>',
    pinFill: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 3h6l-1 7 4 3v2H6v-2l4-3z"/><path d="M11 15h2v6h-2z"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><circle cx="8" cy="12" r="0.9" fill="currentColor"/><circle cx="12" cy="12" r="0.9" fill="currentColor"/><circle cx="16" cy="12" r="0.9" fill="currentColor"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    play: '<svg viewBox="0 0 10 12"><path d="M1 1l8 5-8 5z" fill="currentColor"/></svg>',
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/></svg>',
    folder: '<svg viewBox="0 0 24 24"><path d="M3 6.5A2.5 2.5 0 0 1 5.5 4H9l2 2h7.5A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z" fill="#F5B83D"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 4H7a3 3 0 0 0-3 3v9"/></svg>',
    logo: '<svg viewBox="0 0 24 24" fill="none" stroke="#60A5FA" stroke-width="2.2" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 4H7a3 3 0 0 0-3 3v9"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>',
    dots: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9.5"/><circle cx="7.8" cy="12" r="1.15" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.15" fill="currentColor" stroke="none"/><circle cx="16.2" cy="12" r="1.15" fill="currentColor" stroke="none"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/></svg>',
    grid2: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/></svg>',
    grid3: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><rect x="3.5" y="3.5" width="4.4" height="4.4" rx="1"/><rect x="9.8" y="3.5" width="4.4" height="4.4" rx="1"/><rect x="16.1" y="3.5" width="4.4" height="4.4" rx="1"/><rect x="3.5" y="9.8" width="4.4" height="4.4" rx="1"/><rect x="9.8" y="9.8" width="4.4" height="4.4" rx="1"/><rect x="16.1" y="9.8" width="4.4" height="4.4" rx="1"/><rect x="3.5" y="16.1" width="4.4" height="4.4" rx="1"/><rect x="9.8" y="16.1" width="4.4" height="4.4" rx="1"/><rect x="16.1" y="16.1" width="4.4" height="4.4" rx="1"/></svg>',
    sidebar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4.5" width="18" height="15" rx="3"/><path d="M9 4.5v15"/><path d="M6 8.5h1M6 11.5h1" stroke-linecap="round"/></svg>',
    filePdf: '<svg viewBox="0 0 32 32"><path d="M7 3h12l7 7v17a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="#EF4444"/><path d="M19 3v6a1 1 0 0 0 1 1h6z" fill="#FCA5A5"/><text x="15.5" y="22.5" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="7.5" font-weight="800" fill="#fff">PDF</text></svg>',
    fileSheet: '<svg viewBox="0 0 32 32"><path d="M7 3h12l7 7v17a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="#10B981"/><path d="M19 3v6a1 1 0 0 0 1 1h6z" fill="#6EE7B7"/><rect x="9.5" y="14.5" width="12" height="9" rx="1" fill="none" stroke="#fff" stroke-width="1.4"/><path d="M9.5 18h12M9.5 21h12M14.5 14.5v9" stroke="#fff" stroke-width="1.3"/></svg>',
    fileDoc: '<svg viewBox="0 0 32 32"><path d="M7 3h12l7 7v17a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="#3B82F6"/><path d="M19 3v6a1 1 0 0 0 1 1h6z" fill="#93C5FD"/><path d="M10 15.5h11M10 19h11M10 22.5h7" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/></svg>',
    fileCode: '<svg viewBox="0 0 32 32"><path d="M7 3h12l7 7v17a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="#0EA5E9"/><path d="M19 3v6a1 1 0 0 0 1 1h6z" fill="#7DD3FC"/><path d="M13 15.5l-3.5 3.5 3.5 3.5M18 15.5l3.5 3.5-3.5 3.5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    fileZip: '<svg viewBox="0 0 32 32"><path d="M7 3h12l7 7v17a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="#F59E0B"/><path d="M19 3v6a1 1 0 0 0 1 1h6z" fill="#FDE68A"/><rect x="14" y="8" width="3" height="2" fill="#fff"/><rect x="14" y="12" width="3" height="2" fill="#fff"/><rect x="13" y="16" width="5" height="6" rx="1.2" fill="#fff"/></svg>',
    fileApp: '<svg viewBox="0 0 32 32"><rect x="3.5" y="3.5" width="25" height="25" rx="7" fill="#6366F1"/><path d="M10.5 16.5l5.5-5.5 5.5 5.5-5.5 5.5z" fill="#fff" opacity="0.92"/><circle cx="16" cy="16.5" r="2.2" fill="#6366F1"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/></svg>',
    ocr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8V6a2 2 0 0 1 2-2h2M20 8V6a2 2 0 0 0-2-2h-2M4 16v2a2 2 0 0 0 2 2h2M20 16v2a2 2 0 0 1-2 2h-2"/><path d="M8 10h8M8 14h5"/></svg>',
    queue: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 6h12M4 12h10M4 18h7"/><path d="M17 14v6M14 17h6"/></svg>',
    tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 12V6a2 2 0 0 1 2-2h6l8 8-8 8z"/><circle cx="9" cy="9" r="1.4" fill="currentColor" stroke="none"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 14l5-5 5 5"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10l5 5 5-5"/></svg>',
    singleLine: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 12h16M7 7h10M7 17h6" opacity="0.45"/><path d="M4 12h16"/></svg>',
    folderOpen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1"/><path d="M3 10h18l-1.6 7.5a2 2 0 0 1-2 1.5H6.6a2 2 0 0 1-2-1.5z"/></svg>',
    external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 5h5v5"/><path d="M19 5l-9 9"/><path d="M19 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4"/></svg>'
  };

  function el(tag, cls, children) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (children !== undefined) {
      (Array.isArray(children) ? children : [children]).forEach((c) => {
        if (c === null || c === undefined || c === false) return;
        n.append(c instanceof Node ? c : document.createTextNode(String(c)));
      });
    }
    return n;
  }

  function icon(name, cls) {
    const span = el('span', 'svg ' + (cls || ''));
    span.innerHTML = ICONS[name] || '';
    return span;
  }

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const KW = new Set((
    'const let var function return if else for while do switch case break continue new class extends import export from default ' +
    'async await try catch finally throw typeof instanceof in of this null undefined true false def elif lambda pass with as yield ' +
    'None True False public private protected static void int string bool select where and or not insert into values update set ' +
    'delete create table join left right inner on group by order having limit interface type enum using namespace package'
  ).split(' '));

  // Basit sözdizimi renklendirme (dış kütüphane yok).
  function highlight(src, lang) {
    const comment = lang === 'Python' || lang === 'Komut' ? '#[^\\n]*'
      : lang === 'SQL' ? '--[^\\n]*'
      : lang === 'HTML' ? '<!--[\\s\\S]*?-->'
      : lang === 'Excel' || lang === 'JSON' ? '(?!)'
      : '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/';
    const parts = [
      ['c', comment],
      ['s', '"(?:[^"\\\\\\n]|\\\\.)*"|\'(?:[^\'\\\\\\n]|\\\\.)*\'|`(?:[^`\\\\]|\\\\.)*`'],
      ['t', lang === 'HTML' ? '<\\/?[A-Za-z][\\w-]*|\\/?>' : '(?!)'],
      ['p', lang === 'CSS' ? '[a-z-]+(?=\\s*:)' : lang === 'Excel' ? '\\$?[A-Z]{1,3}\\$?\\d+' : '(?!)'],
      ['f', lang === 'CSS' ? '[.#]?[A-Za-z][\\w-]*(?=\\s*[{(])' : '[A-Za-zÇĞİÖŞÜçğıöşü_$][\\w$.ÇĞİÖŞÜçğıöşü]*(?=\\s*\\()'],
      ['n', '#[0-9a-fA-F]{3,8}\\b|\\b\\d+(?:[.,]\\d+)?(?:px|em|rem|%|ms|s|vh|vw|deg)?'],
      ['w', '[A-Za-z_$][\\w$]*']
    ];
    const re = new RegExp(parts.map((p) => '(' + p[1] + ')').join('|'), 'g');
    let out = '';
    let last = 0;
    let m;
    while ((m = re.exec(src))) {
      if (m[0] === '') { re.lastIndex++; continue; }
      out += esc(src.slice(last, m.index));
      const gi = m.slice(1).findIndex((g) => g !== undefined);
      let cls = parts[gi][0];
      if (cls === 'w') cls = KW.has(m[0].toLowerCase()) && lang !== 'Excel' ? 'k' : '';
      out += cls ? `<span class="h-${cls}">${esc(m[0])}</span>` : esc(m[0]);
      last = re.lastIndex;
    }
    return out + esc(src.slice(last));
  }

  function prettyKey(acc) {
    return String(acc || '')
      .replace(/CommandOrControl|CmdOrCtrl|Control/g, 'Ctrl')
      .replace(/Super|Meta/g, 'Win')
      .split('+').join(' + ');
  }

  function fileSize(n) {
    if (!n) return '';
    if (n < 1024) return n + ' B';
    if (n < 1048576) return Math.round(n / 1024) + ' KB';
    return (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
  }

  function fileUrl(p) {
    return 'file:///' + String(p).replace(/\\/g, '/').split('/').map(encodeURIComponent).join('/').replace(/^\/?([A-Za-z])%3A/, '$1:');
  }

  function updateText(u) {
    if (!u) return null;
    if (u.status === 'available') return (u.major ? 'Büyük güncelleme var' : 'Güncelleme var') + ' · v' + u.version;
    if (u.status === 'downloading') return 'İndiriliyor %' + (u.progress || 0);
    if (u.status === 'ready') return 'Kuruluyor…';
    return null;
  }

  // Dosya uzantısına göre renkli SVG ikon anahtarı seçer.
  function fileIconFor(name) {
    const ext = String(name || '').toLowerCase().split('.').pop();
    if (ext === 'pdf') return 'filePdf';
    if (['xlsx', 'xls', 'csv', 'ods'].includes(ext)) return 'fileSheet';
    if (['doc', 'docx', 'rtf', 'txt', 'odt'].includes(ext)) return 'fileDoc';
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return 'fileZip';
    if (['js', 'ts', 'jsx', 'tsx', 'css', 'scss', 'html', 'json', 'py', 'xcodeproj', 'dwg'].includes(ext)) return 'fileCode';
    if (['exe', 'app', 'msi'].includes(ext)) return 'fileApp';
    return 'file';
  }

  function relTime(ts) {
    if (!ts || ts < 1000000) return '';
    const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diff < 45) return 'az önce';
    if (diff < 3600) return Math.floor(diff / 60) + ' dk önce';
    if (diff < 86400) return Math.floor(diff / 3600) + ' sa önce';
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, '0');
    const now = new Date();
    const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    if (d.getDate() === y.getDate() && d.getMonth() === y.getMonth() && d.getFullYear() === y.getFullYear()) {
      return `dün ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }
    return `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function applyAppearance(settings) {
    const pct = settings && typeof settings.glassOpacity === 'number' ? settings.glassOpacity : 58;
    const a = Math.max(0.35, Math.min(0.85, pct / 100));
    document.documentElement.style.setProperty('--glass-a', a.toFixed(2));
  }

  // Öğeden dışarıda açılabilir / klasörde gösterilebilir hedefleri çıkarır.
  function extractTargets(it) {
    const out = { path: null, url: null, mailto: null, canReveal: false, canOpenPath: false };
    if (!it || it.isCatalog) return out;
    if (it.type === 'file') {
      const p = it.files && it.files[0] && it.files[0].path;
      if (p) { out.path = p; out.canReveal = true; out.canOpenPath = true; }
      return out;
    }
    if (it.type === 'media') {
      if (it.path) { out.path = it.path; out.canReveal = true; out.canOpenPath = true; }
      return out;
    }
    if (it.type === 'link') {
      if (it.url) out.url = it.url;
      return out;
    }
    if (it.type === 'text' || it.type === 'code') {
      const txt = String(it.text || '');
      const pm = /[A-Za-z]:\\[^\r\n"'<>|*?\t]+|\\\\[^\s"'<>|]+\\[^\r\n"'<>|*?\t]+/.exec(txt);
      if (pm) {
        const cleaned = pm[0].replace(/[.,;)\]]+$/, '').trim();
        if (cleaned.length >= 4) { out.path = cleaned; out.canReveal = true; out.canOpenPath = true; }
      }
      const um = /https?:\/\/[^\s"'<>)]+/i.exec(txt);
      if (um) {
        out.url = um[0].replace(/[.,;)]+$/, '');
      }
      const em = /^\s*([^\s@]+@[^\s@]+\.[^\s@]{2,})\s*$/.exec(txt);
      if (em) {
        out.mailto = 'mailto:' + em[1];
      }
    }
    return out;
  }

  window.FC = { el, icon, esc, highlight, prettyKey, fileSize, fileUrl, updateText, fileIconFor, relTime, applyAppearance, extractTargets, ICONS, look };
})();
