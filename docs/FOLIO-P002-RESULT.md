# FOLIO-P002 sonuç raporu

## Özet ve başlangıç

13 Aralık 2026 · macOS arm64 · Node.js 26.13.1 · `feat/folio-p001-bilgi-cekirdegi` · `2e1a045`.

Başlangıçta Git’in izlediği dosyalarda veya hazırlama alanında fark yoktu. P001 kaynak, test, belge ve teslim paketi henüz izlenmiyordu. Yerel rehberler, talimatlar ve hafıza dosyaları da çalışma ağacındaydı. Aynı dalda devam edildi. P002 tipli ilişkiler, 13 yerleşik tür, özel katalog, JSON doğrulama ve doğrudan sorgu sağlıyor. Yeni bağımlılık yok.

## Değişiklikler ve inceleme listesi

- Yeni [relations.ts](../src/core/relations.ts), [relations.test.ts](../tests/relations.test.ts), [teknik sözleşme](FOLIO-P002.md) ve bu rapor.
- P001’den devralınan [knowledge.ts](../src/core/knowledge.ts) içinde scope, knowledgeFields ve hasRequiredEvidence ortak kullanıma açıldı. P001 dışa aktarımları ve alan kuralları korundu. Ortak alanlar başa taşındığından JSON anahtar sırası değişebilir. Alan değerleri korunur.
- [Durum kaydına](memory/STATUS.md) yalnızca P002 bölümü eklendi.
- `teslimler/FOLIO-P002.zip` yukarıdaki dosyalarla birlikte değişmeyen P001 testini ve P001 belgelerini referans olarak içerir. `knowledge.patch` başlangıçtaki yerel P001 kaynağına göre farktır. P001 testi, iki belgesi ve özgün ZIP dosyası başlangıç özetleriyle eşleşti.

## Kabul ve test referansları

T01–T14 satırları [ilişki testlerindeki](../tests/relations.test.ts) aynı numaralı Vitest örneklerine karşılık gelir. T15 bu grubun çevrimdışı çalışması, T16 ürün regresyonudur.

| Senaryo | Sonuç | Kanıt |
| --- | --- | --- |
| P002-T01 | Geçti | Eski JSON, hata davranışı ve değişmeyen [10 P001 testi](../tests/knowledge.test.ts) |
| P002-T02 | Geçti | JUSTIFIED_BY özgün yönü, uçları ve kapsamı |
| P002-T03 | Geçti | Simetrik erişim, ters kayıt ve tekil sonuç |
| P002-T04 | Geçti | Sürümlü alıntı, CRLF, iki rol ve bağımsız uç kanıtları |
| P002-T05 | Geçti | Kanıtsız öneri ve destek zorunluluğu |
| P002-T06 | Geçti | Üç köken, onay, tarih ve doğrulama ayrımı |
| P002-T07 | Geçti | Proje, sürüm, bilinmeyen kapsam ve zaman hassasiyeti |
| P002-T08 | Geçti | İki özel yön ve tanımlarla JSON dönüşümü |
| P002-T09 | Geçti | Katalog içeriği, çakışma, eksik yön ve çözümsüz tür |
| P002-T10 | Geçti | Hatalı alanlar, JSON ve üç yasaklı öz bağlantı |
| P002-T11 | Geçti | Tipli kimlik ayrımı ve yinelenen kayıt hatası |
| P002-T12 | Geçti | Yönler, birleşik filtreler, sıra ve girdi bütünlüğü |
| P002-T13 | Geçti | SATISFIES ve VIOLATES birlikte kalır |
| P002-T14 | Geçti | Geçişli çıkarım, birleştirme ve durum değişimi yok |
| P002-T15 | Geçti | Temiz ortamda yerel ilişki testleri |
| P002-T16 | Geçti | Tam Vitest, üretim derlemesi ve [Playwright/Electron](../tests/e2e) |

## Çalıştırılan komutlar

- `npm test` başlangıçta 6 dosyada 73/73, son durumda 7 dosyada 87/87 geçti.
- `env -i PATH="$PATH" HOME="$HOME" npm_config_offline=true npm test -- tests/relations.test.ts` 14/14 geçti. API anahtarı, model, ağ çağrısı, veritabanı veya servis gerekmedi.
- `npm run build` başarılı. Vite 1500 kB üstü parçalar ve MathDialog/DiagramDialog için etkisiz dinamik içe aktarma uyarılarını yineledi.
- `npm run test:e2e` yeniden derledi ve 25,0 saniyede 21/21 geçti. Electron gerçek dosya açma, atomik kayıt ve eski sürümle yazmayı reddetme kontrolünü geçti. Üç test ekran görüntüsü başlangıç hâline döndürüldü.

## Teknik tercihler, sapmalar ve açık riskler

Kapsam sapması yok. Tür kimlikleri harfe duyarlı ve boşluksuzdur. JSON zarfı sağlanan tüm özel tanımları taşır. Sorguda tek katalog kullanılır. Farklı kaynaklardan gelen özel sözlüklerin uyumunu çağıran değerlendirmelidir. Varsayılan yön both, sonuç sırası girdi sırasıdır. Tüm koleksiyon her sorguda doğrulanır. Büyük koleksiyon performansı ölçülmedi.

Doğrulama biçimseldir. Uç varlığı, alıntı doğruluğu, yetki ve güncellik garantisi vermez. Editör, dosya işlemleri, izinler, geçmiş, kurtarma ve MCP baseHash yolları değiştirilmedi. P003 için yaşam döngüsü, P004 için referans bütünlüğü ve depolama, ilerideki paketler için izolasyon ve erişim kararları açık kaldı. Otomatik keşif ve çıkarım uygulanmadı.
