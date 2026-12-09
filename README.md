# F-COPY

Windows için kategorili pano yöneticisi. Arka planda çalışır, kopyaladığın her şeyi
**Metin · Kod · Linkler · Dosyalar · Medya · Renkler** olarak ayırır.

| Kısayol | Ne yapar |
|---|---|
| `Ctrl + Shift + V` | Paneli açar / kapatır |
| `Ctrl + Shift + B` | Hızlı geri: basılı tut, her basışta bir önceki kopyaya geçer, bırakınca yapıştırır |
| `Enter` | Seçileni yapıştırır (`Shift + Enter`: sadece kopyalar) |
| `Boşluk` | Büyük önizleme (renklerde format seçimi) |
| `Ctrl + P` | Sabitle / kaldır |
| `Ctrl + 1…6` | Sütunlar arasında geçiş |
| `Delete` | Seçileni siler |

Kısayollar, panelin yeri (sol alt / orta / sağ alt), boyutu ve **nasıl kapanacağı**
tepsi simgesi › Ayarlar'dan değiştirilir.

## Bilgisayarında denemek

1. [Node.js 22](https://nodejs.org) kur.
2. Bu klasörde bir terminal aç:
   ```
   npm install
   npm start
   ```
3. Kurulum dosyası için: `npm run dist` → `dist/F-COPY-Kurulum-0.1.0.exe`

## Güncelleme yayınlamak (GitHub)

Kod GitHub'a yüklendikten sonra her yeni sürüm şöyle çıkar:

1. `package.json` içindeki `version` değerini artır (ör. `0.1.0` → `0.2.0`).
2. Değişikliği gönder ve etiketle:
   ```
   git commit -am "v0.2.0"
   git tag v0.2.0
   git push && git push --tags
   ```
3. GitHub Actions kurulum dosyasını kendisi derler ve **Releases** sayfasına koyar.
4. Kurulu F-COPY'ler açılıştan kısa süre sonra ve 6 saatte bir denetler. Yeni sürüm varsa
   panelin üstünde ve tepsi menüsünde düğme çıkar:
   - yama sürümü (`0.1.0` → `0.1.1`): **Güncelleme var**
   - büyük sürüm (`0.1.x` → `0.2.0` ya da `1.0.0`): **Büyük güncelleme var**

   Tıklanınca indirilir, kurulur ve F-COPY yeniden açılır.

## Bilinmesi gerekenler

- Buzlu cam görünümü Windows 11 (22H2 ve sonrası) içindir; Windows 10'da panel düz koyu görünür.
- Geçmiş sadece bu bilgisayarda, Windows'un kendi şifrelemesiyle saklanır (`%APPDATA%\F-COPY`).
- Kod imzası olmadığı için ilk kurulumda Windows SmartScreen uyarı verebilir: *Ek bilgi › Yine de çalıştır*.
- Yönetici olarak çalışan pencerelere (ör. Görev Yöneticisi) otomatik yapıştırma Windows tarafından engellenir;
  orada `Shift + Enter` ile kopyalayıp kendin yapıştır.

powered by **FRTBSNL**
