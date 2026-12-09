// Sadece geliştirme sırasında ekran görüntüsü almak için örnek kayıtlar.
const { classifyText } = require('./classify');

const svg = (body, bg) => 'data:image/svg+xml;base64,' + Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="${bg}"/>${body}</svg>`
).toString('base64');

let n = 0;
const T = (text, extra = {}) => ({ id: 'd' + n++, createdAt: Date.now() - n * 60000, pinned: false, ...classifyText(text), ...extra });

module.exports = [
  T('Teklifimiz KDV hariç olup 30 gün geçerlidir.', { pinned: true }),
  T('#F5A524', { pinned: true }),
  T('=EĞER(C4>0;C4*D4;"")'),
  T('https://www.p-modern.com/?utm_source=x', { title: 'P-Modern | Architecture & Construction' }),
  T("Alçıpan bölme duvar, 12,5 mm çift kat, 75'lik profil"),
  T('.panel {\n  backdrop-filter: blur(30px);\n  border-radius: 20px;\n}'),
  T('rgb(45, 212, 191)'),
  T('https://alternativeto.net/software/copy-haste/about/', { title: 'Copy Haste – AlternativeTo' }),
  T('Ataşman revize edildi, kontrol edebilir misiniz?'),
  T("const kur = await getKur('USD');\nif (kur > 40) uyar();"),
  T('hsl(221 83% 53%)'),
  T('Şantiye giriş saati 07:30, baret zorunlu'),
  T('git commit -m "v0.3 hazır"'),
  T('oklch(0.70 0.19 15)'),
  T('Hak ediş No: 7 – Kasım 2026'),
  { id: 'f1', createdAt: 1, pinned: false, type: 'file', name: 'Hilton_ilave_tutanak.pdf', files: [{ path: 'C:\\Users\\Firat\\Downloads\\Hilton_ilave_tutanak.pdf', name: 'Hilton_ilave_tutanak.pdf', size: 1250000 }] },
  { id: 'f2', createdAt: 1, pinned: false, type: 'file', name: '4 öğe', files: ['a.dwg', 'b.dwg', 'c.pdf', 'd.xlsx'].map((x) => ({ path: 'C:\\Portfolyo\\' + x, name: x, size: 1000 })) },
  { id: 'f3', createdAt: 1, pinned: false, type: 'file', name: 'Teklif_ISTOC.xlsx', files: [{ path: 'C:\\Teklifler\\Teklif_ISTOC.xlsx', name: 'Teklif_ISTOC.xlsx', size: 640000 }] },
  { id: 'm1', createdAt: 1, pinned: false, type: 'media', kind: 'image', source: 'bitmap', name: 'ay.png', thumb: svg('<circle cx="48" cy="44" r="24" fill="#E9E3D2"/><circle cx="40" cy="38" r="5" fill="#CFC7B1"/>', '#0A1226') },
  { id: 'm2', createdAt: 1, pinned: false, type: 'media', kind: 'image', source: 'file', name: 'santiye_04.jpg', thumb: svg('<rect y="70" width="96" height="26" fill="#8A6A4A"/><rect x="18" y="30" width="34" height="40" fill="#D5DAE1"/><rect x="56" y="44" width="22" height="26" fill="#AEB7C3"/>', '#9CC9E6') },
  { id: 'm3', createdAt: 1, pinned: false, type: 'media', kind: 'video', source: 'file', name: 'kolye_s3.mp4', thumb: svg('<circle cx="48" cy="20" r="34" fill="none" stroke="#D9B45A" stroke-width="3"/><ellipse cx="48" cy="60" rx="8" ry="10" fill="#E7C46A"/>', '#2A1E33') },
  { id: 'm4', createdAt: 1, pinned: false, type: 'media', kind: 'audio', source: 'file', name: 'seslendirme.mp3', thumb: null }
];
