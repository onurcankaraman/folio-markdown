# FOLIO-P001 sonuç kaydı

## Özet

13 Aralık 2026 · `feat/folio-p001-bilgi-cekirdegi` · başlangıç `2e1a045` · macOS arm64, Node.js 26.13.1. On iki kabul senaryosu geçti. Yeni bağımlılık yok. Mevcut uygulama akışlarına bağlantı eklenmedi.

## Uygulanan kapsam

[Alan sözleşmesi](FOLIO-P001.md) tek iddiayı, kapsamını, koşullarını, kökenini ve sürüme bağlı alıntılarını ayrı tutar. Mevcut Zod ile oluşturma ve JSON gidiş dönüşünde aynı doğrulama uygulanır. Kimliği çağıran sağlar. Electron grant/authorize kimliği oturuma bağlıdır. Dosya katmanındaki SHA-256 doğrudan kullanılabilir. Editörün karakter dilimleri korunur, kanıt adresinde 1 tabanlı kapalı satır aralığı kullanılır. MCP baseHash denetimi, dosya izinleri, geçmiş ve kurtarma kodu değişmedi.

## Kabul senaryoları

| ID | Sonuç | Doğrulanan davranış |
| --- | --- | --- |
| P001-T01 | Geçti | PostgreSQL kararı, sürüm, adres ve ham alıntı ayrı kaldı. |
| P001-T02 | Geçti | Yük, ağ, ortalama, eşik ve ms tek gereksinimde korundu. |
| P001-T03 | Geçti | İki belge doğrulama durumunu değiştirmedi. |
| P001-T04 | Geçti | Farklı projelerdeki karşıt kararlar korundu. |
| P001-T05 | Geçti | Aynı projedeki karşıt kararlar korundu. |
| P001-T06 | Geçti | Kullanıcı, model ve kaynak kökenleri ayrıldı. |
| P001-T07 | Geçti | Eksikler doldurulmadı, kanıtsız doğrulama reddedildi. |
| P001-T08 | Geçti | JSON dönüşümünde zamanlar, onay, doğrulama ve kanıt rolleri korundu. |
| P001-T09 | Geçti | Özel tür aynen okundu. |
| P001-T10 | Geçti | Eksik iddia, hatalı satır ve sürüm reddedildi. |
| P001-T11 | Geçti | On alan testi anahtarsız, model ve dış hizmet olmadan geçti. |
| P001-T12 | Geçti | Vitest, üretim derlemesi, Chromium ve Electron geçti. |

## Test ve derleme komutları ve sonuçları

- Başlangıçta `npm test` 5 dosyada 63/63 geçti. Son durumda 6 dosyada 73/73 geçti.
- `npm test -- tests/knowledge.test.ts` 10/10 geçti. `env -i PATH="$PATH" HOME="$HOME" npm_config_offline=true npm test -- tests/knowledge.test.ts` 10/10 geçti. Çekirdek ağ çağrısı içermez.
- `npm run build` geçti. Vite 1500 kB üzeri parçalar ve MathDialog/DiagramDialog için etkisiz dinamik içe aktarma uyarılarını yineledi.
- `npx playwright install chromium` önbellek yazma izni verildikten sonra tamamlandı. `npm run test:e2e` derlemeyi tekrarladı ve 21/21 test 25,3 saniyede geçti. Electron gerçek dosya açma, atomik kayıt ve eski sürümle yazmayı reddetme senaryosunu kapsadı.

## Değişen dosyalar

- `src/core/knowledge.ts` alan modeli ve saf işlevler
- `tests/knowledge.test.ts` sentetik senaryolar
- `docs/FOLIO-P001.md` teknik sözleşme
- `docs/FOLIO-P001-RESULT.md` sonuç kaydı
- `docs/memory/STATUS.md` doğrulama kaydı

## Sapmalar

Kapsam sapması yok. Playwright’ın yeniden ürettiği üç ekran görüntüsü başlangıç hâline döndürüldü. Doğrulama biçimseldir. Geçerli bir adres yanlış veya eskimiş bir alıntıya işaret edebilir. Destekleyen kanıt şartı otomatik doğrulama sağlamaz.

## Açık kararlar

P001 değerlendirmesinden sonra ayrı bir pakette mevcut okuma yetkileriyle kaynak sürümü ve alıntı eşleşmesinin sınanması önerilir. Taşıma ve kimlik uzlaştırma, kalıcı depolama, otorite, birleştirme, ilişki politikaları, çıkarım ve kullanıcı arayüzü açık bırakıldı.
