# FOLIO-P003.1 · Yaşam döngüsü regresyonu

13 Aralık 2026 · macOS arm64 · `feat/folio-p001-bilgi-cekirdegi` · `2e1a045` ve yerel P003 çalışması

## Yeniden üretim

Üretim koduna dokunmadan önce ilgili dosyaları özgün P003 ZIP içeriğiyle karşılaştırdım. Fark yoktu. İlk altı yeni testi `npm test -- tests/lifecycle.test.ts -t P003.1` ile çalıştırdım. Dördü başarısız oldu, ikisi geçti. Filtre dışındaki 27 test bu koşuda atlandı.

- SUPERSEDES sonrasında hem correction hem metadata ile B/z güvenilir seçime girdi.
- revoke sonrasında A/z aynı şekilde seçildi.
- İki ardışık revizyon ve sıradan activate sonrasında B/aa seçildi.
- Aktif karar düzeltmesi ve geçmiş kabul kaydı kontrolleri geçti.

T13 yalnız B/z için active, B/r için superseded bekliyordu. B/z için olumlu dış kontrol eklemiyor ve güvenilir seçimi sınamıyordu. Geçerlilik başlangıcını taşıyan düzeltme, dış kontrol eklenince bütün seçim koşullarını sağlayabiliyordu.

## Düzeltme

`src/core/lifecycle-state.ts` doğrulanmış previous bağlantılarından ardıl dizinini kurar. Bilgi kesitinde bilinen ve etkili revoke, ardıl revizyonlarda yeniden değerlendirme gerektirir. Zaman hassasiyetinin karşılaştırılamadığı durumda da ihtiyatlı davranılır. Gelecekte öğrenilecek iptal geçmişe sızmaz.

`src/core/lifecycle.ts` kabul işlemlerini özgün bağlarıyla değerlendirdikten sonra yerine geçilmiş revizyonların ardıllarını incelemeye ayırır. Eksik kabul geçmişi ve karşılaştırılamayan kabul zamanı da aynı korumayı tetikler. Önceki olay, ilişki veya superseded/revoked durumu yeni revizyona taşınmaz. Önceden active hesaplanan ardıl unknown olur. Tek engel bu ise eligibility değeri review_required, gerekçe PRIOR_LIFECYCLE_REVIEW olur. Başka dışlama gerekçeleri korunur.

Olumlu trusted kontrolü, güncel kanıt veya sıradan activate yeni bir yürürlük kararı sayılmaz. Bu düzeltme yetkili yeniden etkinleştirme protokolü eklemez. Yürürlüğe geri dönüş için P003'ün ayrı mantıksal kimlikli açık yeni karar yolu kullanılabilir. Değerlendirme çağıranın sağladığı geçmişle sınırlıdır. Hiç sağlanmayan bir olayı keşfedemez.

## Test kanıtları

[Yaşam döngüsü testleri](../tests/lifecycle.test.ts) içinde T13 güncellendi. P003.1 grubunda yedi yeni test bulunuyor.

| Kontrol | Sonuç |
| --- | --- |
| Yerine geçilmiş kararın correction revizyonu | Geçti |
| Yerine geçilmiş kararın metadata revizyonu | Geçti |
| İptal edilmiş kararın düzeltmesi ve iptalin henüz bilinmediği kesit | Geçti |
| Birden fazla revizyon, ters girdi sırası ve sıradan activate | Geçti |
| Geçmiş kabul kontrolleri eksik olduğunda düzeltme | Geçti |
| Aktif kararın olağan düzeltmesi | Geçti |
| Geçmiş kesit, eski payload, özgün kabul olayı ve hedefi | Geçti |

Engelleme testleri approved, verified, current ve olumlu dış kontrol ile çalışır. Yeni revizyonun güvenilir seçimde bulunmadığı ve tek gerekçenin PRIOR_LIFECYCLE_REVIEW olduğu denetlenir.

## Son doğrulama

- `npm test -- tests/lifecycle.test.ts -t P003.1` 7/7 geçti.
- `npm test` 8 dosyada 121/121 geçti. Hedefli çalışmada filtrelenen testler bu koşuda çalıştı.
- `npm run build` geçti. Vite 1500 kB üzerindeki parçalar ve MathDialog/DiagramDialog için etkisiz dinamik içe aktarma uyarılarını yineledi.
- `npm run test:e2e` yeniden derledi ve 21/21 geçti (16,5 sn). Electron gerçek dosya açma, atomik kayıt ve eski sürümle yazmayı reddetme kontrolünü geçti. Testlerin oluşturduğu üç ekran görüntüsü başlangıç hâline döndürüldü.

Son koşularda başarısız veya çalıştırılamayan zorunlu test yok. P001/P002 kaynakları, testleri ve üç özgün arşivin SHA-256 değerleri değişmedi. Yeni bağımlılık, P004 çalışması, commit, push veya yayın yok.

## Teslim

`teslimler/FOLIO-P003.1.zip` iki değişen kaynak dosyasını, `tests/lifecycle.test.ts`, `docs/memory/STATUS.md`, bu raporu ve özgün P003 arşivine göre hazırlanmış `FOLIO-P003.1.patch` farkını içerir. Özgün P003 arşivinin SHA-256 değeri `1b8f32450b76407e81dbfaab832350bc65bdafe00ca8f0ec3097b965680cbbbd`.
