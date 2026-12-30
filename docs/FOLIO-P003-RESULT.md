# FOLIO-P003 · Sonuç raporu

13 Aralık 2026 · macOS arm64 · Node.js 26.13.1 · Vitest 5.0.5

## Başlangıç ve teslim

Çalışma `feat/folio-p001-bilgi-cekirdegi` dalında `2e1a045` üzerinde sürdü. Başlangıçta izlenen dosyalarda fark yoktu. P001/P002 kaynakları, testleri, belgeleri, teslimler, yerel rehberler, hafıza ve paket talimatları izlenmiyordu. Önceki sekiz kaynak, test ve belge P002 arşiviyle birebir eşleşti. Bunların ve iki özgün ZIP dosyasının başlangıç ve bitiş SHA-256 değerleri aynı. Dal değişmedi. Commit, push, yayın veya uzak işlem yapılmadı.

[Yaşam döngüsü sözleşmesi](FOLIO-P003.md) ayrı bir v1 zarfında uygulanmıştır. P001/P002 dışa aktarımları ve ham sorguları değişmedi. Yeni bağımlılık, dosya erişimi, UI, veri tabanı, ajan, model veya MCP bağlantısı eklenmedi. Testlerin ürettiği üç ekran görüntüsü başlangıç hâline döndürüldü.

## Doğrulama

| Komut | Başlangıç | Son |
| --- | --- | --- |
| `npm test` | 7 dosya, 87/87 | 8 dosya, 114/114 |
| `npm run build` | Geçti | Geçti |
| `npm run test:e2e` | 21/21, 15,9 sn | 21/21, 25,6 sn |
| `npm test -- tests/knowledge.test.ts tests/relations.test.ts` | Tam koşuda | 24/24 |
| `npm test -- tests/lifecycle.test.ts` | Dosya yoktu | 27/27 |

Aşağıdaki komut UTC ve America/Los_Angeles değerleriyle ayrı süreçlerde çalıştırıldı. Her iki koşuda 27/27 geçti.

```sh
env -i PATH="$PATH" HOME="$HOME" TZ=UTC npm_config_offline=true NO_COLOR=1 npm test -- tests/lifecycle.test.ts
env -i PATH="$PATH" HOME="$HOME" TZ=America/Los_Angeles npm_config_offline=true NO_COLOR=1 npm test -- tests/lifecycle.test.ts
```

Çekirdek API anahtarı, model, servis veya DB gerektirmedi. npm çevrimdışı modu kullanıldı. İşletim sistemi seviyesinde ağ izolasyonu sınanmadı. Playwright yerel test sunucusunu kullandı.

İlk geliştirme tipi kontrolünde kullanılmayan logical içe aktarımı TS6133 verdi. Kaldırıldı ve TypeScript kontrolleri geçti. Başarısız veya çalıştırılamayan zorunlu test yok. Vite 1500 kB üzerindeki parçaları ve MathDialog/DiagramDialog için etkisiz dinamik içe aktarmaları bildirdi. Playwright süreçlerinde FORCE_COLOR nedeniyle NO_COLOR yok sayıldı.

## Kabul matrisi

[Test dosyasındaki](../tests/lifecycle.test.ts) T01–T23 önekleri doğrudan Vitest adlarına karşılık gelir. Dört ek test T05/T07, T11/T19, T13/T18 ve T16/T22 kesişimlerini sınar. T24 tüm regresyon ve ortam kontrollerine dayanır.

| ID | Durum | Test kanıtı |
| --- | --- | --- |
| T01 | Geçti | preserves raw historical and rejected records ve 24 eski çekirdek testi |
| T02 | Geçti | distinguishes rejected active and undated legacy |
| T03 | Geçti | compares inclusive days and offset instants, iki süreç saat dilimi |
| T04 | Geçti | rejects invalid cuts, eksik başlangıç ve karışık hassasiyet |
| T05 | Geçti | separates effective and learned time, 1/3/5 Aralık kesitleri |
| T06 | Geçti | retains correction, decision and measurement independently |
| T07 | Geçti | rejects duplicate revisions, gaps, cycles and forks in either order |
| T08 | Geçti | binds observations to exact revision, SHA-256 ve erişim hataları |
| T09 | Geçti | preserves partial support and never promotes questions |
| T10 | Geçti | never interprets archive or future observation as current or revocation |
| T11 | Geçti | requires equal unambiguous scopes and revision-bound conditions |
| T12 | Geçti | blocks proposed, unapproved, rejected and unsupported supersession |
| T13 | Geçti | binds authority to all revisions, context and effective time |
| T14 | Geçti | applies only at the accepted time and keeps historical evidence IDs |
| T15 | Geçti | denies absent, entity, unbound and stale endpoints |
| T16 | Geçti | preserves direct history after expiry, revocation or lost evidence |
| T17 | Geçti | quarantines two- and three-member cycles |
| T18 | Geçti | reports forks and simultaneous contradictions without order bias |
| T19 | Geçti | separates explicit conflicts from proposals and different test conditions |
| T20 | Geçti | reports direct impacts once without altering the measurement or cascading |
| T21 | Geçti | selects only trusted current records and resolved edges |
| T22 | Geçti | forget requests plan only, removal hides payloads at every cut |
| T23 | Geçti | validates strict versioned JSON, IDs, observations and custom predicates |
| T24 | Geçti | İki temiz ortam koşusu, tam Vitest (files ve mcp dahil), build ve 21 Playwright testi. desktop.spec.ts gerçek dosya, atomik kayıt ve eski sürümle yazma reddini doğruladı. |

## Teknik kararlar, sapmalar ve kalan riskler

Kapsam sapması yok. Hatalı revizyon zinciri tüm girdiyi reddeder. Çözülemeyen uç ve belirsiz zaman güvenilir seçimi engeller. Aynı hassasiyette sınırlar dahil, from açık başlangıç, kapsam eşitliği tamdır. Varsayılan politika her alıntının güncel olmasını ve aynı kesitte olumlu dış değerlendirme bulunmasını gerektirir. Onay ve doğrulama değişiklikleri yeni revizyonla temsil edilir. Kabul anındaki kesit yeniden hesaplanır. Eski karar için otomatik geri alma yoktur. Etki yalnız doğrudan komşulukla sınırlıdır.

Sağlanan geçmiş eksikse çekirdek eksik olayların varlığını keşfedemez. Kaynak sağlığı ve yetki beyanları dış girdidir. Büyük veri kapasitesi ölçülmedi. P004 için kalıcı kimlik, referans bütünlüğü, geçmişin eksiksiz saklanması ve katalog izolasyonu açıktır. P009 öncesinde güvenilir kontrollerin kim tarafından, hangi yetkiyle oluşturulduğu ve erişim sınırları tasarlanmalıdır. Unutma planı fiziksel silme, yedek temizliği veya dış sağlayıcı garantisi vermez. Bu sonuçlar tam ürün kabulü veya güvenlik sertifikasyonu değildir.

## Bağımsız inceleme arşivi

`teslimler/FOLIO-P003.zip` içinde 16 dosya bulunur. Fark dosyası P001/P002 çalışmalarını içeren yerel başlangıca göredir.

| Grup | Dosyalar |
| --- | --- |
| Yeni kaynaklar | `src/core/lifecycle-model.ts`, `src/core/lifecycle-state.ts`, `src/core/lifecycle.ts` |
| Yeni test | `tests/lifecycle.test.ts` |
| Yeni belgeler | `docs/FOLIO-P003.md`, `docs/FOLIO-P003-RESULT.md` |
| Yalnız P003 bölümü eklenen dosya | `docs/memory/STATUS.md` |
| Değişmeyen kaynaklar | `src/core/knowledge.ts`, `src/core/relations.ts` |
| Değişmeyen testler | `tests/knowledge.test.ts`, `tests/relations.test.ts` |
| Değişmeyen belgeler | `docs/FOLIO-P001.md`, `docs/FOLIO-P001-RESULT.md`, `docs/FOLIO-P002.md`, `docs/FOLIO-P002-RESULT.md` |
| Değişiklik farkı | `FOLIO-P003.patch` |
