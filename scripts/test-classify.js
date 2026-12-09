// Basit sınıflandırma testleri: node scripts/test-classify.js
const assert = require('assert');
const { classifyText } = require('../src/main/classify');
const { parseColor, colorFormats } = require('../src/main/colors');

const cases = [
  ['Teklifimiz KDV hariç olup 30 gün geçerlidir.', 'text'],
  ["Alçıpan bölme duvar, 12,5 mm çift kat, 75'lik profil", 'text'],
  ['https://www.p-modern.com/?utm_source=x&id=3', 'link'],
  ['www.alternativeto.net/software/copy-haste/about/', 'link'],
  ['#F5A524', 'color'],
  ['rgb(45, 212, 191)', 'color'],
  ['hsl(221 83% 53%)', 'color'],
  ['oklch(0.70 0.19 15)', 'color'],
  ['cmyk(0 64 85 4)', 'color'],
  ['=EĞER(C4>0;C4*D4;"")', 'code'],
  ['.panel {\n  backdrop-filter: blur(30px);\n  border-radius: 20px;\n}', 'code'],
  ["const kur = await getKur('USD');\nif (kur > 40) uyar();", 'code'],
  ['git commit -m "v0.3 hazır"', 'code'],
  ['SELECT * FROM teklifler WHERE durum = 1', 'code'],
  ['{"a": 1, "b": [1,2]}', 'code'],
  ['Merhaba, yarın şantiyede görüşelim. Saat 9 uygun mu? Malzeme listesi ekte.', 'text'],
  ['Hak ediş No: 7 – Kasım 2026', 'text']
];

let fail = 0;
for (const [text, want] of cases) {
  const got = classifyText(text).type;
  const ok = got === want;
  if (!ok) fail++;
  console.log(ok ? 'OK  ' : 'HATA', want.padEnd(6), '←', got.padEnd(6), JSON.stringify(text).slice(0, 60));
}

const link = classifyText('https://www.p-modern.com/?utm_source=x&id=3');
assert.strictEqual(link.url, 'https://www.p-modern.com/?id=3');

const f = colorFormats(parseColor('#F5A524'));
console.log(f);
assert.strictEqual(f.RGB, 'rgb(245, 165, 36)');
assert.strictEqual(f.CMYK, 'cmyk(0 33 85 4)');
const back = colorFormats(parseColor(f.OKLCH));
console.log('OKLCH geri dönüş:', back.HEX);

if (fail) { console.error(fail + ' test başarısız'); process.exit(1); }
console.log('Tüm testler geçti');
