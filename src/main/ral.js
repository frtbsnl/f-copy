// RAL Classic (213 renk) ve açık tasarım paleti + OKLab en yakın RAL eşleştirme + özel palet ayrıştırıcı.
const { parseColor, rgbToOklab } = require('./colors');

// [kod, hex, Türkçe ad, İngilizce ad]
const RAL_CLASSIC = [
  // 1xxx Sarı ve Bej (29)
  ['1000', '#CCC58F', 'Yeşil Bej', 'Green beige'],
  ['1001', '#D1BC8A', 'Bej', 'Beige'],
  ['1002', '#D2B773', 'Kum Sarısı', 'Sand yellow'],
  ['1003', '#F7BA0B', 'Sinyal Sarısı', 'Signal yellow'],
  ['1004', '#E2B007', 'Altın Sarısı', 'Golden yellow'],
  ['1005', '#C89F04', 'Bal Sarısı', 'Honey yellow'],
  ['1006', '#E1A100', 'Mısır Sarısı', 'Maize yellow'],
  ['1007', '#E79C00', 'Nergis Sarısı', 'Daffodil yellow'],
  ['1011', '#AF8A54', 'Kahverengi Bej', 'Brown beige'],
  ['1012', '#D9C022', 'Limon Sarısı', 'Lemon yellow'],
  ['1013', '#E9E5CE', 'İnci Beyazı', 'Oyster white'],
  ['1014', '#DFCEA1', 'Fildişi', 'Ivory'],
  ['1015', '#EDE6D6', 'Açık Fildişi', 'Light ivory'],
  ['1016', '#F1DD38', 'Kükürt Sarısı', 'Sulfur yellow'],
  ['1017', '#F6A950', 'Safran Sarısı', 'Saffron yellow'],
  ['1018', '#FACA30', 'Çinko Sarısı', 'Zinc yellow'],
  ['1019', '#A48F7A', 'Gri Bej', 'Grey beige'],
  ['1020', '#A08F65', 'Zeytin Sarısı', 'Olive yellow'],
  ['1021', '#F6B600', 'Kolza Sarısı', 'Colza yellow'],
  ['1023', '#F7B500', 'Trafik Sarısı', 'Traffic yellow'],
  ['1024', '#BA8F4C', 'Aşı Sarısı', 'Ochre yellow'],
  ['1026', '#FFFF00', 'Parlak Sarı', 'Luminous yellow'],
  ['1027', '#A77F0E', 'Köri Sarısı', 'Curry'],
  ['1028', '#FF9B00', 'Kavun Sarısı', 'Melon yellow'],
  ['1032', '#E2A300', 'Katırtırnağı Sarısı', 'Broom yellow'],
  ['1033', '#F99A1C', 'Yıldızçiçeği Sarısı', 'Dahlia yellow'],
  ['1034', '#EB9C52', 'Pastel Sarı', 'Pastel yellow'],
  ['1035', '#908370', 'İnci Bej', 'Pearl beige'],
  ['1036', '#80643F', 'İnci Altın', 'Pearl gold'],
  ['1037', '#F09200', 'Güneş Sarısı', 'Sun yellow'],

  // 2xxx Turuncu (14) — 1000..1037 üstte 30, kontrol edilecek
  ['2000', '#DA6E00', 'Sarı Turuncu', 'Yellow orange'],
  ['2001', '#BA481B', 'Kırmızı Turuncu', 'Red orange'],
  ['2002', '#BF3922', 'Zincifre Turuncu', 'Vermilion'],
  ['2003', '#F67828', 'Pastel Turuncu', 'Pastel orange'],
  ['2004', '#E25303', 'Saf Turuncu', 'Pure orange'],
  ['2005', '#FF4D06', 'Parlak Turuncu', 'Luminous orange'],
  ['2007', '#FFB200', 'Parlak Açık Turuncu', 'Luminous bright orange'],
  ['2008', '#ED6B21', 'Açık Kırmızı Turuncu', 'Bright red orange'],
  ['2009', '#DE5307', 'Trafik Turuncusu', 'Traffic orange'],
  ['2010', '#D05D28', 'Sinyal Turuncusu', 'Signal orange'],
  ['2011', '#E26E0E', 'Koyu Turuncu', 'Deep orange'],
  ['2012', '#D5654D', 'Somon Turuncusu', 'Salmon orange'],
  ['2013', '#923E25', 'İnci Turuncu', 'Pearl orange'],

  // 3xxx Kırmızı (25)
  ['3000', '#A72920', 'Alev Kırmızısı', 'Flame red'],
  ['3001', '#9B2423', 'Sinyal Kırmızısı', 'Signal red'],
  ['3002', '#9B2321', 'Karmin Kırmızısı', 'Carmine red'],
  ['3003', '#861A22', 'Yakut Kırmızısı', 'Ruby red'],
  ['3004', '#6B1C23', 'Mor Kırmızı', 'Purple red'],
  ['3005', '#59191F', 'Şarap Kırmızısı', 'Wine red'],
  ['3007', '#3E2022', 'Siyah Kırmızı', 'Black red'],
  ['3009', '#6D342D', 'Oksit Kırmızısı', 'Oxide red'],
  ['3011', '#792423', 'Kahverengi Kırmızı', 'Brown red'],
  ['3012', '#C6846D', 'Bej Kırmızı', 'Beige red'],
  ['3013', '#972E25', 'Domates Kırmızısı', 'Tomato red'],
  ['3014', '#CB7375', 'Antik Pembe', 'Antique pink'],
  ['3015', '#D8A0A6', 'Açık Pembe', 'Light pink'],
  ['3016', '#A63D2F', 'Mercan Kırmızısı', 'Coral red'],
  ['3017', '#CB555D', 'Gül Kırmızısı', 'Rose'],
  ['3018', '#C73F4A', 'Çilek Kırmızısı', 'Strawberry red'],
  ['3020', '#BB1E10', 'Trafik Kırmızısı', 'Traffic red'],
  ['3022', '#CF6955', 'Somon Pembesi', 'Salmon pink'],
  ['3024', '#FF2D21', 'Parlak Kırmızı', 'Luminous red'],
  ['3026', '#FF2A1B', 'Parlak Açık Kırmızı', 'Luminous bright red'],
  ['3027', '#AB273C', 'Ahududu Kırmızısı', 'Raspberry red'],
  ['3028', '#CC2C24', 'Saf Kırmızı', 'Pure red'],
  ['3031', '#A63437', 'Doğu Kırmızısı', 'Orient red'],
  ['3032', '#701D23', 'İnci Yakut', 'Pearl ruby red'],
  ['3033', '#A53A2D', 'İnci Pembe', 'Pearl pink'],

  // 4xxx Mor ve Menekşe (12)
  ['4001', '#816183', 'Kırmızı Leylak', 'Red lilac'],
  ['4002', '#8D3C4B', 'Kırmızı Menekşe', 'Red violet'],
  ['4003', '#C4618C', 'Funda Menekşesi', 'Heather violet'],
  ['4004', '#651E38', 'Bordo Menekşe', 'Claret violet'],
  ['4005', '#76689A', 'Mavi Leylak', 'Blue lilac'],
  ['4006', '#903373', 'Trafik Moru', 'Traffic purple'],
  ['4007', '#47243C', 'Mor Menekşe', 'Purple violet'],
  ['4008', '#844C82', 'Sinyal Menekşesi', 'Signal violet'],
  ['4009', '#9D8692', 'Pastel Menekşe', 'Pastel violet'],
  ['4010', '#BC4077', 'Telemacenta', 'Telemagenta'],
  ['4011', '#6E6387', 'İnci Menekşe', 'Pearl violet'],
  ['4012', '#6B6B7F', 'İnci Böğürtlen', 'Pearl blackberry'],

  // 5xxx Mavi (25)
  ['5000', '#314F6F', 'Menekşe Mavisi', 'Violet blue'],
  ['5001', '#0F4C64', 'Yeşil Mavi', 'Green blue'],
  ['5002', '#00387B', 'Lacivert (Ultramarin)', 'Ultramarine blue'],
  ['5003', '#1F3855', 'Safir Mavisi', 'Sapphire blue'],
  ['5004', '#191E28', 'Siyah Mavi', 'Black blue'],
  ['5005', '#005387', 'Sinyal Mavisi', 'Signal blue'],
  ['5007', '#376B8C', 'Parlak Mavi', 'Brillant blue'],
  ['5008', '#2B3A44', 'Gri Mavi', 'Grey blue'],
  ['5009', '#225F78', 'Gök Mavisi', 'Azure blue'],
  ['5010', '#004F7C', 'Yılanotu Mavisi', 'Gentian blue'],
  ['5011', '#1A2B3C', 'Çelik Mavisi', 'Steel blue'],
  ['5012', '#0089B6', 'Açık Mavi', 'Light blue'],
  ['5013', '#193153', 'Kobalt Mavisi', 'Cobalt blue'],
  ['5014', '#637D96', 'Güvercin Mavisi', 'Pigeon blue'],
  ['5015', '#007CB0', 'Sema Mavisi', 'Sky blue'],
  ['5017', '#005B8C', 'Trafik Mavisi', 'Traffic blue'],
  ['5018', '#058B8C', 'Turkuaz Mavisi', 'Turquoise blue'],
  ['5019', '#005E83', 'Capri Mavisi', 'Capri blue'],
  ['5020', '#00414B', 'Okyanus Mavisi', 'Ocean blue'],
  ['5021', '#007577', 'Su Mavisi', 'Water blue'],
  ['5022', '#222D5A', 'Gece Mavisi', 'Night blue'],
  ['5023', '#41698C', 'Uzak Mavi', 'Distant blue'],
  ['5024', '#6093AC', 'Pastel Mavi', 'Pastel blue'],
  ['5025', '#20697C', 'İnci Yılanotu', 'Pearl gentian blue'],
  ['5026', '#0F3052', 'İnci Gece Mavisi', 'Pearl night blue'],

  // 6xxx Yeşil (36)
  ['6000', '#3C7460', 'Patina Yeşili', 'Patina green'],
  ['6001', '#366735', 'Zümrüt Yeşili', 'Emerald green'],
  ['6002', '#325928', 'Yaprak Yeşili', 'Leaf green'],
  ['6003', '#50533C', 'Zeytin Yeşili', 'Olive green'],
  ['6004', '#024442', 'Mavi Yeşil', 'Blue green'],
  ['6005', '#114232', 'Yosun Yeşili', 'Moss green'],
  ['6006', '#3C392E', 'Gri Zeytin', 'Grey olive'],
  ['6007', '#2C3222', 'Şişe Yeşili', 'Bottle green'],
  ['6008', '#37342A', 'Kahverengi Yeşil', 'Brown green'],
  ['6009', '#27352A', 'Köknar Yeşili', 'Fir green'],
  ['6010', '#4D6F39', 'Çimen Yeşili', 'Grass green'],
  ['6011', '#6C7C59', 'Muhabbet Yeşili', 'Reseda green'],
  ['6012', '#303D3A', 'Siyah Yeşil', 'Black green'],
  ['6013', '#7D765A', 'Saz Yeşili', 'Reed green'],
  ['6014', '#474135', 'Sarı Zeytin', 'Yellow olive'],
  ['6015', '#3D3D36', 'Siyah Zeytin', 'Black olive'],
  ['6016', '#00694C', 'Turkuaz Yeşili', 'Turquoise green'],
  ['6017', '#587F40', 'Mayıs Yeşili', 'May green'],
  ['6018', '#61993B', 'Sarı Yeşil', 'Yellow green'],
  ['6019', '#B9CEAC', 'Pastel Yeşil', 'Pastel green'],
  ['6020', '#37422F', 'Krom Yeşili', 'Chrome green'],
  ['6021', '#8A9977', 'Soluk Yeşil', 'Pale green'],
  ['6022', '#3A3327', 'Zeytin Kahve', 'Olive drab'],
  ['6024', '#008351', 'Trafik Yeşili', 'Traffic green'],
  ['6025', '#5E6E3B', 'Eğrelti Yeşili', 'Fern green'],
  ['6026', '#005F4E', 'Opal Yeşili', 'Opal green'],
  ['6027', '#7EBAB5', 'Açık Yeşil', 'Light green'],
  ['6028', '#315442', 'Çam Yeşili', 'Pine green'],
  ['6029', '#006F3D', 'Nane Yeşili', 'Mint green'],
  ['6032', '#237F52', 'Sinyal Yeşili', 'Signal green'],
  ['6033', '#46877F', 'Nane Turkuaz', 'Mint turquoise'],
  ['6034', '#7AACAC', 'Pastel Turkuaz', 'Pastel turquoise'],
  ['6035', '#194D25', 'İnci Yeşil', 'Pearl green'],
  ['6036', '#04574B', 'İnci Opal Yeşili', 'Pearl opal green'],
  ['6037', '#008B29', 'Saf Yeşil', 'Pure green'],
  ['6038', '#00B51A', 'Parlak Yeşil', 'Luminous green'],

  // 7xxx Gri (38)
  ['7000', '#7A888E', 'Sincap Grisi', 'Squirrel grey'],
  ['7001', '#8C969D', 'Gümüş Grisi', 'Silver grey'],
  ['7002', '#817863', 'Zeytin Grisi', 'Olive grey'],
  ['7003', '#7A7669', 'Yosun Grisi', 'Moss grey'],
  ['7004', '#9B9B9B', 'Sinyal Grisi', 'Signal grey'],
  ['7005', '#6C6E6B', 'Fare Grisi', 'Mouse grey'],
  ['7006', '#766A5E', 'Bej Grisi', 'Beige grey'],
  ['7008', '#745E3D', 'Haki Gri', 'Khaki grey'],
  ['7009', '#5D6058', 'Yeşil Gri', 'Green grey'],
  ['7010', '#585C56', 'Branda Grisi', 'Tarpaulin grey'],
  ['7011', '#52595D', 'Demir Grisi', 'Iron grey'],
  ['7012', '#575D5E', 'Bazalt Grisi', 'Basalt grey'],
  ['7013', '#575044', 'Kahverengi Gri', 'Brown grey'],
  ['7015', '#4F5358', 'Arduvaz Grisi', 'Slate grey'],
  ['7016', '#383E42', 'Antrasit Gri', 'Anthracite grey'],
  ['7021', '#2F3234', 'Siyah Gri', 'Black grey'],
  ['7022', '#4C4A44', 'Umbra Grisi', 'Umbra grey'],
  ['7023', '#808076', 'Beton Grisi', 'Concrete grey'],
  ['7024', '#45494E', 'Grafit Grisi', 'Graphite grey'],
  ['7026', '#374345', 'Granit Grisi', 'Granite grey'],
  ['7030', '#928E85', 'Taş Grisi', 'Stone grey'],
  ['7031', '#5B686D', 'Mavi Gri', 'Blue grey'],
  ['7032', '#B5B0A1', 'Çakıl Grisi', 'Pebble grey'],
  ['7033', '#7F8274', 'Çimento Grisi', 'Cement grey'],
  ['7034', '#92886F', 'Sarı Gri', 'Yellow grey'],
  ['7035', '#C5C7C4', 'Açık Gri', 'Light grey'],
  ['7036', '#979392', 'Platin Grisi', 'Platinum grey'],
  ['7037', '#7A7B7A', 'Toz Grisi', 'Dusty grey'],
  ['7038', '#B0B0A9', 'Akik Grisi', 'Agate grey'],
  ['7039', '#6B665E', 'Kuvars Grisi', 'Quartz grey'],
  ['7040', '#989EA1', 'Pencere Grisi', 'Window grey'],
  ['7042', '#8E9291', 'Trafik Grisi A', 'Traffic grey A'],
  ['7043', '#4F5250', 'Trafik Grisi B', 'Traffic grey B'],
  ['7044', '#B7B3A8', 'İpek Grisi', 'Silk grey'],
  ['7045', '#8D9295', 'Telegri 1', 'Telegrey 1'],
  ['7046', '#7F868A', 'Telegri 2', 'Telegrey 2'],
  ['7047', '#C8C8C7', 'Telegri 4', 'Telegrey 4'],
  ['7048', '#817B73', 'İnci Fare Grisi', 'Pearl mouse grey'],

  // 8xxx Kahverengi (20)
  ['8000', '#89693E', 'Yeşil Kahverengi', 'Green brown'],
  ['8001', '#9D622B', 'Toprak Kahverengi', 'Ochre brown'],
  ['8002', '#794D3E', 'Sinyal Kahverengi', 'Signal brown'],
  ['8003', '#7E4B26', 'Kil Kahverengi', 'Clay brown'],
  ['8004', '#8D4931', 'Bakır Kahverengi', 'Copper brown'],
  ['8007', '#70452A', 'Geyik Kahverengi', 'Fawn brown'],
  ['8008', '#724A25', 'Zeytin Kahverengi', 'Olive brown'],
  ['8011', '#5A3826', 'Fındık Kahverengi', 'Nut brown'],
  ['8012', '#66332B', 'Kırmızı Kahverengi', 'Red brown'],
  ['8014', '#4A3526', 'Sepya Kahverengi', 'Sepia brown'],
  ['8015', '#5E2F26', 'Kestane Kahverengi', 'Chestnut brown'],
  ['8016', '#4C2B20', 'Maun Kahverengi', 'Mahogany brown'],
  ['8017', '#442F29', 'Çikolata Kahverengi', 'Chocolate brown'],
  ['8019', '#3D3635', 'Gri Kahverengi', 'Grey brown'],
  ['8022', '#1A1718', 'Siyah Kahverengi', 'Black brown'],
  ['8023', '#A45729', 'Turuncu Kahverengi', 'Orange brown'],
  ['8024', '#795038', 'Bej Kahverengi', 'Beige brown'],
  ['8025', '#755847', 'Soluk Kahverengi', 'Pale brown'],
  ['8028', '#513A2A', 'Toprak Koyu Kahve', 'Terra brown'],
  ['8029', '#7F4031', 'İnci Bakır', 'Pearl copper'],

  // 9xxx Beyaz ve Siyah (14)
  ['9001', '#E9E0D2', 'Krem', 'Cream'],
  ['9002', '#D7D5CB', 'Gri Beyaz', 'Grey white'],
  ['9003', '#ECECE7', 'Sinyal Beyazı', 'Signal white'],
  ['9004', '#2B2B2C', 'Sinyal Siyahı', 'Signal black'],
  ['9005', '#0E0E10', 'Simsiyah (Jet Black)', 'Jet black'],
  ['9006', '#A1A1A0', 'Beyaz Alüminyum', 'White aluminium'],
  ['9007', '#878581', 'Gri Alüminyum', 'Grey aluminium'],
  ['9010', '#F1ECE1', 'Saf Beyaz', 'Pure white'],
  ['9011', '#27292B', 'Grafit Siyahı', 'Graphite black'],
  ['9016', '#F1F0EA', 'Trafik Beyazı', 'Traffic white'],
  ['9017', '#2A292A', 'Trafik Siyahı', 'Traffic black'],
  ['9018', '#C8CBC4', 'Papirüs Beyazı', 'Papyrus white'],
  ['9022', '#858583', 'İnci Açık Gri', 'Pearl light grey'],
  ['9023', '#797B7A', 'İnci Koyu Gri', 'Pearl dark grey']
];

// Açık tasarım ve sunum paleti (tamamen özgür, telifsiz).
const DESIGN_PALETTE = [
  ['Beyaz', '#FFFFFF', 'Tam Beyaz', 'Pure White'],
  ['Slate 50', '#F8FAFC', 'Buz Beyazı', 'Ice White'],
  ['Slate 200', '#E2E8F0', 'Açık Nötr', 'Light Slate'],
  ['Slate 400', '#94A3B8', 'Orta Gri', 'Slate'],
  ['Slate 600', '#475569', 'Koyu Metin', 'Dark Slate'],
  ['Slate 900', '#0F172A', 'Gece Mürekkep', 'Ink Slate'],
  ['Siyah', '#000000', 'Tam Siyah', 'Black'],
  ['Kırmızı 500', '#EF4444', 'Canlı Kırmızı', 'Red'],
  ['Mercan', '#F43F5E', 'Gül Kırmızı', 'Rose'],
  ['Turuncu 500', '#F97316', 'Canlı Turuncu', 'Orange'],
  ['Kehribar', '#F59E0B', 'Sıcak Sarı', 'Amber'],
  ['Sarı 400', '#FACC15', 'Vurgu Sarısı', 'Yellow'],
  ['Limon', '#84CC16', 'Lime Yeşil', 'Lime'],
  ['Yeşil 500', '#22C55E', 'Başarı Yeşili', 'Green'],
  ['Zümrüt 500', '#10B981', 'Zümrüt', 'Emerald'],
  ['Turkuaz 500', '#14B8A6', 'Teal', 'Teal'],
  ['Camgöbeği', '#06B6D4', 'Cyan', 'Cyan'],
  ['Gök 500', '#0EA5E9', 'Gök Mavisi', 'Sky'],
  ['Mavi 500', '#3B82F6', 'Standart Mavi', 'Blue'],
  ['Mavi 600', '#2563EB', 'Kurumsal Mavi', 'Royal Blue'],
  ['Lacivert', '#1E3A8A', 'Derin Lacivert', 'Navy'],
  ['İndigo', '#6366F1', 'İndigo', 'Indigo'],
  ['Menekşe', '#8B5CF6', 'Violet', 'Violet'],
  ['Mor', '#A855F7', 'Canlı Mor', 'Purple'],
  ['Fuşya', '#D946EF', 'Fuşya', 'Fuchsia'],
  ['Pembe', '#EC4899', 'Canlı Pembe', 'Pink'],
  ['Sıcak Taş', '#A8A29E', 'Beton Taş', 'Stone'],
  ['Bronz', '#B45309', 'Bronz / Bakır', 'Bronze'],
  ['Altın', '#D4AF37', 'Klasik Altın', 'Gold'],
  ['Adaçayı', '#6B8E78', 'Adaçayı Yeşili', 'Sage']
];

const ralEntries = RAL_CLASSIC.map(([num, hex, name, nameEn]) => ({
  id: 'ral-' + num,
  code: 'RAL ' + num,
  num,
  hex,
  name,
  nameEn,
  group: 'ral'
}));

const designEntries = DESIGN_PALETTE.map(([code, hex, name, nameEn], i) => ({
  id: 'des-' + i,
  code,
  hex,
  name,
  nameEn,
  group: 'design'
}));

let labCache = null;
function ensureLabCache() {
  if (labCache) return labCache;
  labCache = ralEntries.map((r) => ({ entry: r, lab: rgbToOklab(parseColor(r.hex)) }));
  return labCache;
}

function getCatalog() {
  return { ral: ralEntries, design: designEntries };
}

function findRalByCode(str) {
  const m = /(?:ral\s*[-:]?\s*)?(\d{4})\b/i.exec(String(str || '').trim());
  if (!m) return null;
  return ralEntries.find((r) => r.num === m[1]) || null;
}

function findNearestRal(rgb) {
  if (!rgb || Number.isNaN(rgb.r)) return null;
  const target = rgbToOklab(rgb);
  let best = null;
  let bestDist = Infinity;
  for (const item of ensureLabCache()) {
    const dL = target.L - item.lab.L;
    const da = target.a - item.lab.a;
    const db = target.b - item.lab.b;
    const d = Math.sqrt(dL * dL + da * da + db * db);
    if (d < bestDist) {
      bestDist = d;
      best = item.entry;
    }
  }
  if (!best) return null;
  return {
    code: best.code,
    name: best.name,
    nameEn: best.nameEn,
    hex: best.hex,
    dist: Math.round(bestDist * 1000) / 1000
  };
}

// Kullanıcının içe aktardığı .json veya .csv özel paleti güvenli şekilde ayrıştırır.
function parseCustomPalette(rawText, ext = '.json') {
  const out = [];
  const lower = String(ext || '').toLowerCase();
  if (lower === '.json') {
    const parsed = JSON.parse(rawText);
    const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.colors) ? parsed.colors : []);
    arr.forEach((it, i) => {
      if (!it || typeof it !== 'object') return;
      const hex = String(it.hex || it.color || it.value || '').trim();
      if (!/^#[0-9a-fA-F]{3,8}$/.test(hex)) return;
      const code = String(it.code || it.name || `Renk ${i + 1}`).trim().slice(0, 60);
      const name = String(it.name || code).trim().slice(0, 80);
      out.push({ id: 'cus-' + i, code, name, nameEn: String(it.nameEn || '').slice(0, 80), hex: hex.toUpperCase(), group: 'custom' });
    });
  } else {
    const lines = String(rawText || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    lines.forEach((line, i) => {
      const parts = line.split(/[;,]/).map((p) => p.trim().replace(/^["']|["']$/g, ''));
      const hex = parts.find((p) => /^#[0-9a-fA-F]{3,8}$/.test(p));
      if (!hex) return;
      const others = parts.filter((p) => p !== hex);
      const code = (others[0] || `Renk ${i + 1}`).slice(0, 60);
      const name = (others[1] || code).slice(0, 80);
      out.push({ id: 'cus-' + i, code, name, nameEn: '', hex: hex.toUpperCase(), group: 'custom' });
    });
  }
  return out;
}

module.exports = { getCatalog, findRalByCode, findNearestRal, parseCustomPalette, RAL_CLASSIC };
