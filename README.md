# SPL Sınav Hazırlık

SPL 1001, 1020, 1021, 1022 ve 1023 sınavları için mobil çalışma uygulaması: konu anlatımı, mini kontrol, soru bankası, yanlış defteri, aralıklı tekrar, süreli deneme ve istatistik. React + TypeScript + Vite; sunucu gerektirmez.

## Kurulum (bilgisayarda)

1. [Node.js](https://nodejs.org) 22.12 veya üstünü kur.
2. Klasörde terminal aç:

```
npm install
npm run dev
```

3. Ekranda görünen adresi tarayıcıda aç.

| Komut | İşi |
| --- | --- |
| `npm run dev` | Geliştirme sunucusu |
| `npm test` | Soru motorunu on binlerce rastgele soruyla sınar |
| `npm run build` | `dist/` klasörüne yayın sürümünü, `dist-tek/index.html` dosyasına tek dosyalık sürümü üretir |

## Yayınlama (GitHub Pages)

`main` dalına her yüklemede site kendiliğinden derlenip güncellenir. İlk seferde **Settings → Pages → Source** alanında **GitHub Actions** seçilmelidir.

İçerik, çalışma notlarından yararlanılarak yeniden yazılmıştır; kitap değerlendirme soruları bu depoda yoktur. Sorular resmî SPL sorusu değildir ve uygulamanın SPL ile bağlantısı yoktur.

## iPhone ana ekranına ekleme

1. Yayın adresini **Safari** ile aç.
2. **Paylaş** simgesine dokun.
3. **Ana Ekrana Ekle**'yi seç, sonra **Ekle**'ye dokun.
4. Uygulamayı ana ekrandaki simgeden **internet açıkken bir kez** başlat. Sonrasında çevrimdışı da çalışır.

Ana ekrandaki uygulamanın kaydı Safari sekmesinden ayrıdır. İlerlemeni taşımak için **Ayarlar → İlerleme kodunu kopyala** ve diğer tarafta **Kodu yükle** adımlarını kullan.

## İçeriği genişletme

Her sınavın dersleri ve soruları kendi klasöründedir (`content/1001/*.txt` gibi).

**Yeni sınav eklemek için:** `content/sinavlar.json` dosyasına kod, ad, bölümler, kitap sayfa sayısı ve sayfa farkını (`offset` = PDF sayfası − kitap sayfası) ekle, ardından `content/<kod>/` klasörünü oluştur. Konu kimlikleri tüm sınavlarda benzersiz olmalıdır; mevcut kimlikleri değiştirme, yoksa kayıtlı ilerleme kaybolur.

 Derleme sırasında her sorunun beş seçeneği, tek doğru cevabı, gerekçeleri ve sayfa numarası denetlenir; hata varsa derleme durur.

```
@in c3                               konu kimliği (yeni konu için: @topic kimlik|bölüm|başlık|sayfalar)
@q senaryo|3|RTO, RPO, WRT|110       tür | zorluk (1-4) | kavram | kitap sayfası
Soru metni
* Doğru seçenek ~ neden doğru
- Yanlış seçenek ~ neden yanlış       (dört adet)
= Akılda kalacak tek cümle

@s                                   öncüllü sorularda kullanılan ifadeler
D|kavram|Doğru ifade.|Gerekçe.|110
Y|kavram|Yanlış ifade.|Düzeltmesi.|110

@t aile|Terim|Tanım|110               tanım ve eşleştirme soruları; çeldiriciler aynı aileden seçilir
```

Türler: `tanim kavram senaryo karsilastirma siralama denetim coklu yanlis`. Kitaptaki sorular `@src konu|kavram|sayfa` ile ayrı tutulur. Sayfa numarası kitabın bastığı numaradır; PDF sayfası `offset` kadar fazladır.

## Dosyalar

| Dosya | İçerik |
| --- | --- |
| `content/` | Dersler, sorular, ifadeler, kavramlar |
| `src/engine.ts` | Soru üretimi, tekrar aralığı, puanlama, analiz |
| `src/store.ts` | İlerlemenin saklanması ve birleştirilmesi |
| `src/Quiz.tsx`, `src/App.tsx` | Ekranlar |
| `scripts/` | İçerik derleyici, motor testi, çevrimdışı dosyası |
