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
    logo: '<svg viewBox="0 0 24 24" fill="none" stroke="#F5A524" stroke-width="2.2" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 4H7a3 3 0 0 0-3 3v9"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>'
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

  window.FC = { el, icon, esc, highlight, prettyKey, fileSize, fileUrl, updateText, ICONS, look };
})();
