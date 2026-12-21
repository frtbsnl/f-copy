# F-COPY

Windows için yüksek kontrastlı cam tasarımlı, kategorili pano yöneticisi. Arka planda çalışır, kopyaladığın her şeyi
**Metin · Kod · Linkler · Dosyalar · Medya · Renkler** olarak ayırır.

## Özellikler (v0.2.0)

- **Yüksek kontrastlı füme cam arayüz** — Windows 11 Acrylic destekli, ayarlanabilir cam opaklığı (`%35–%80`), akıcı ölçeklenme ve serbest boyutlandırma.
- **Ayarlanabilir sütunlar** — Hangi başlıkların görüneceğini, sırasını ve *"boş sütunları otomatik gizle"* seçeneğini Ayarlar'dan veya sağ üst `⋯` menüsünden yönet; kapanan sütunların yerini kalanlar doldurur.
- **RAL Classic (213 renk, TR + EN) & Tasarım Paleti** — Renkler sütununda `Geçmiş | RAL | Palet` sekmeleri, özel `.json`/`.csv` palet yükleme ve herhangi bir renk için OKLab tabanlı **En yakın RAL** eşleştirmesi.
- **Yerel Windows OCR (Google Lens benzeri)** — `Ctrl + Shift + O` ile ekrandan alan seçip internetsiz metin oku; Medya önizlemesinden *"Yazıyı Çıkar (OCR)"*.
- **Sıralı yapıştırma (Kuyruk modu)** — `Ctrl + Shift + Q` ile aç/kapa, arka arkaya kopyala, köşe rozetinden sıradakini görerek `Ctrl + Alt + V` ile sırayla yapıştır.
- **Başlıklı sabitler & E-posta tanıma** — `F2` / sağ tık ile sabitlenenlere başlık ekle, başlıkla ara.
- **Tek satır yapıştır** — PDF/web kaynaklı kırık satırları temizleyip tek parça yapıştır.
- **Önizlemede kaynak ve zaman** — Büyük önizleme üst şeridinde kaynak uygulama ve zaman bilgisi (`Chrome · 4 dk önce`).

| Kısayol | Ne yapar |
|---|---|
| `Ctrl + Shift + V` | Paneli açar / kapatır |
| `Ctrl + Shift + B` | Hızlı geri: tek basışla liste açılır, tıkla/Enter yapıştırır |
| `Ctrl + Shift + O` | Ekrandan alan seçip metin oku (Yerel OCR) |
| `Ctrl + Shift + Q` | Sıralı yapıştırma (Kuyruk) modunu açar / kapatır |
| `Ctrl + Alt + V` | Kuyruktaki sıradaki öğeyi yapıştırır |
| `Enter` | Seçileni yapıştırır (`Shift + Enter`: sadece kopyalar) |
| `Boşluk` | Büyük önizleme (renklerde format + en yakın RAL, görsellerde OCR) |
| `F2` | Başlık ekle / düzenle |
| `Ctrl + P` | Sabitle / kaldır |
| `Ctrl + 1…6` | Sütunlar arasında geçiş |
| `Delete` | Seçileni siler |

## Bilgisayarında denemek

1. [Node.js 22](https://nodejs.org) kur.
2. Bu klasörde bir terminal aç:
   ```
   npm install
   npm start
   ```
3. Kurulum dosyası için: `npm run dist` → `dist/F-COPY-Kurulum-0.2.0.exe`

## Güncelleme yayınlamak (GitHub)

`package.json` içindeki `version` değerini artırıp `main` dalına gönderdiğinde `.github/workflows/kur.yml` otomatik olarak etiket oluşturur, Windows kurulum dosyasını derler ve **Releases** sayfasına yükler. Kurulu F-COPY'ler açılıştan kısa süre sonra ve 6 saatte bir güncellemeyi denetler.

## Bilinmesi gerekenler

- Buzlu cam (Acrylic) görünümü Windows 11 (22H2+ ve Saydamlık efektleri açık) içindir; aksi halde koyu cam gradyanı görünür.
- Geçmiş sadece bu bilgisayarda, Windows'un kendi şifrelemesiyle saklanır (`%APPDATA%\F-COPY`).
- Kod imzası olmadığı için ilk kurulumda Windows SmartScreen uyarı verebilir: *Ek bilgi › Yine de çalıştır*.
- Yönetici olarak çalışan pencerelere otomatik yapıştırma Windows tarafından engellenir; orada `Shift + Enter` ile kopyalayıp kendin yapıştır.

powered by **FRTBSNL**
