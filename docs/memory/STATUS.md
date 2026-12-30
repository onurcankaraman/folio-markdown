# Folio durum ve devir kaydı

## 14 Aralık 2026 · P004.2

- `feat/folio-p001-bilgi-cekirdegi` dalı, referans `2e1a045` ve yerel P004.1. [Kalıcı hafıza sözleşmesi](../FOLIO-P004.2.md) v3 Workspace, atomik yazma, tam tarihçe, dış güven ve kalıcı unutma engeli içerir. Ürün arayüzüne bağlanmadı.
- macOS arm64 üzerinde `npm test` 194/194, `npm run build` başarılı, `npm run test:e2e` 21/21. `node scripts/storage/run42.mjs` ailesi ile S/M ve paketlenmiş utility doğrulandı. [Sonuç, komutlar ve riskler](../FOLIO-P004.2-RESULT.md).
- İlk adım bağımsız P004.2 incelemesi ve kullanıcı onayı. P004.3 yedek ve restore politikası, P006 tam tarama maliyeti, P009 gerçek yetki açık. Windows/Linux ve dağıtım onayı yok.

## 13 Aralık 2026 · P004.1

- `feat/folio-p001-bilgi-cekirdegi` dalı, başlangıç `2e1a045` ve yerel P003.1. [Depolama temeli](../FOLIO-P004.1.md) ayrı utility process içinde SQLite DELETE/FULL ile sınandı. Editör ve MCP bağlantısı yok.
- macOS arm64 üzerinde `npm test` 150/150, `npm run build` başarılı, `npm run test:e2e` 21/21 geçti. [Sonuçlar ve S/M ölçümleri](../FOLIO-P004.1-RESULT.md). Windows/Linux ve dağıtım onayı açık. P004.2 bütüncül kayıt ve yaşam döngüsü, P004.3 aktarım ve kullanıcı kurtarma bağımsız inceleme ve kullanıcı onayı bekliyor.

## 13 Aralık 2026 · P003.1

- `feat/folio-p001-bilgi-cekirdegi` dalı, referans `2e1a045` ve yerel P003. İptal edilen veya yerine geçilen kararların düzeltmeleri `PRIOR_LIFECYCLE_REVIEW` ile güvenilir seçimden çıkarılır. [Regresyon raporu](../FOLIO-P003.1-RESULT.md).
- `npm test` 121/121, `npm run build` başarılı, `npm run test:e2e` 21/21 geçti.

## 13 Aralık 2026 · P003

- `feat/folio-p001-bilgi-cekirdegi` dalında referans `2e1a045`. [Yaşam döngüsü çekirdeği](../FOLIO-P003.md) açık zaman kesitleri ve dış kontrol girdileriyle çalışır. P001 ve P002 dosyaları korunmuştur.
- macOS arm64 üzerinde `npm test` 114/114, `npm run build` başarılı, `npm run test:e2e` 21/21 geçti. [P003 sonuçları](../FOLIO-P003-RESULT.md) bağımsız incelemeye hazır.

## 13 Aralık 2026 · P002

- `feat/folio-p001-bilgi-cekirdegi` dalında referans `2e1a045`. [İlişki çekirdeği](../FOLIO-P002.md) P001 şemalarını paylaşır ve yalnızca doğrudan ilişkileri sorgular.
- macOS arm64 üzerinde `npm test` 87/87, `npm run build` başarılı, `npm run test:e2e` 21/21 geçti. [P002 sonuçları](../FOLIO-P002-RESULT.md) bağımsız incelemeye hazır.

## 13 Aralık 2026 · P001

- `feat/folio-p001-bilgi-cekirdegi` dalında referans `2e1a045`. [Saf bilgi çekirdeği](../FOLIO-P001.md) uygulama akışlarına bağlanmadı. Kaynak adresi doğrulaması biçimseldir.
- macOS arm64 üzerinde `npm test` 73/73, `npm run build` başarılı, `npm run test:e2e` 21/21 geçti. Sonraki paket kararlarından önce [P001 sonuçlarını](../FOLIO-P001-RESULT.md) incele.

## 9 Aralık 2026 incelemesi

- Yerel inceleme başlangıcı `feat/markdown-only-folder-tree` dalındaki `2e1a045`. Yerel `origin/main` referansı `2b66bad`, v1.0.0 etiketi `7713f37` commit’ini gösteriyordu. Çalışma dalında ana dalın üstünde klasör filtresi değişikliği vardı. Bu kayıt yerel Git referanslarına dayanır.
- v1.0.0 etiketindeki commit sayfa yakınlaştırmasını ve ilk yayın sitesini ekledi. Sonraki ana dal commit’i dar ekranlarda siteyi iyileştirdi. Çalışma dalındaki filtre Markdown içeren alt ağaçları, taramada görünür girdisi olmayan klasörleri ve tarama sınırında içeriği kesinleşmeyen dalları görünür tutar.
- `npm test` yerel macOS ortamında geçti. 5 dosyada 63 test. `npm run build` geçti. Vite büyük paket parçaları ve MathDialog/DiagramDialog için etkisiz dinamik içe aktarma uyarıları verdi.
- Bu incelemede Playwright, paket kurulumu ve fiziksel trackpad kabulü çalıştırılmadı. Uzak GitHub yayın varlıkları ve CI durumu doğrulanmadı. İlk sürüm notları paketleri imzasız olarak tanımlıyor. [Sürüm notları](../releases/v1.0.0.md) · [Test raporu](../TEST_RAPORU.md)

## Açık kabul başlıkları

- Diyagramlarda gelişmiş tür seçenekleri, harici Mermaid dönüşümünde kayıp ayrıntıları ve kalıcı tuval konumu.
- Belge iş akışlarında ileri pano/tablo desteği, görsel varlık yönetimi, baskı düzeni ve büyük belge performans ölçümü.
- Platformlarda erişilebilirlik kabulü, gerçek kurulum ve güncelleme çevrimi, kod imzalama ve Apple noter onayı.

Tam kapsam için [teslimat kontrolü](../TESLIMAT_KONTROLU.md). README’deki başlangıç/yayın anlatımı ile v1.0.0 sürüm notları farklı aşamaları yansıtıyor. Yayın durumu üzerinde çalışırken güncel paket ve CI kanıtını ayrıca doğrula.
