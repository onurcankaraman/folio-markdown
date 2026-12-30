# FOLIO-P004.2 · Yerel doğrulama sonuçları

14 Aralık 2026 · feat/folio-p001-bilgi-cekirdegi · 2e1a045ce9b13ff2ab366527133788e2a75e7433 ve commit dışındaki P004.1 çalışma ağacı. [Sözleşme](FOLIO-P004.2.md) · [Başlangıç](p004.2/initial.txt) · [Final ve test adları](p004.2/final.txt)

## Kapsam

macOS arm64, Apple M4, 24 GiB. Host Node 26.13.1 ve SQLite 3.54.1. Mevcut paketlenmiş Electron 45.0.0 içinde Node 24.22.0 ve SQLite 3.53.4. Bağımlılık ve lisans envanterinde değişiklik yok. npm ci, sürüm yükseltme, paket üretimi, yayın ve uzak CI yapılmadı. Yeni kaynaklar yalnız iç utility için. Testler geçici dizinlerde sentetik veriyle çalıştı.

| Komut | Başlangıç | Final |
| --- | --- | --- |
| npm test | PASS 150/150 | PASS 194/194 |
| npm run build | PASS | PASS |
| npm run test:e2e | PASS 21/21 | PASS 21/21 |
| node_modules/.bin/vitest run --reporter=verbose | NOT_RUN | PASS 194/194 |

P004.1 A01–A30'un önceki runtime ve kapasite sonuçları yerel referanstır. Başlangıçta storage.test.ts dahil tam regresyon koşuldu. Son ölçümde yeni paketlenmiş utility ve ham benchmark ayrıca çalıştı. Eski probe ve release üretimi tekrarlanmadı. Vite büyük chunk ve MathDialog/DiagramDialog dinamik import uyarıları sürüyor. E2E'nin yeniden yazdığı üç ekran görüntüsü başlangıç byte'larına döndürüldü.

## Kabul matrisi

U, npm test altında tests/integrity.test.ts test adının başındaki ilgili A kodudur. Aynı kodun tüm örnekleri [final.txt](p004.2/final.txt) içinde tek tek listelenir. S, aynı komutta tests/storage.test.ts dosyasıdır. B ve P aşağıdaki benchmark ve paketlenmiş utility komutlarıdır.

| ID | Durum | Test veya kanıt | Gözlem |
| --- | --- | --- | --- |
| A01 | PASS | Regresyon tablosu ve lifecycle.test.ts | Önceki 150 ve P003.1 yedi koruma testi dahil |
| A02 | PASS | P rich, B rich | Disk, commit, kapanış, tekrar açılış ve verify |
| A03 | PASS | U A03 A04 isolates identical local workspaces | Model veya servis çağrısı yok. OS ağ izolasyonu uygulanmadı |
| A04 | PASS | U A03 A04, S A08 | Aynı isim, tür ve kimlikle yerel referans zorunlu |
| A05 | PASS | U A05 A11 atomic reopen | Tek generation ve v1 geçmiş |
| A06 | PASS | U A06, A10 | Semantik ve SQL hataları geriye alındı |
| A07 | PASS | U A07, S A21 | İki bağlantı, stale head, kayıp yanıt tekrarı |
| A08 | PASS | U A08, A30, S A23–24 | İptal, gerçek kilit, read-only IO ve süreç ölümü |
| A09 | PASS | U A09 shared signal IDs | Duplicate reddi ve iki çelişkili check |
| A10 | PASS | U A10 invalid reference ve strict tombstone | Sahte alias, sürüm, endpoint, binding, authority, hedef |
| A11 | PASS | U A05 A11 | Elle kurulan snapshot, ters sıra, legacy ve P003 replay |
| A12 | PASS | U A12 reader holds one generation | Açık okuma sırasında başka bağlantı COMMIT yapamadı |
| A13 | PASS | U A13 A14, U A13 attested payload, U A36 | JSON, uç, kanıt, binding, katalog ve sinyal sapması |
| A14 | PASS | U A14 | Predecessor, kontrol, olay, kanıt ve ledger kaybı |
| A15 | PASS | U A15 A16 migrate v1/v2, S A25 | İçerik ve ön kopya, legacy güveni kapalı |
| A16 | PASS | U A16, S A25–26 | DDL fault, bozuk yedek, belirsiz eski talep ve yabancı/gelecek dosya |
| A17 | PASS | U A17 A18 offset | Offset, alt milisaniye, karma hassasiyet |
| A18 | PASS | U A18 late checks, U A17 A18 | Geç kontrol kabulü kanıtlamadı, gelecek gözlem ve iptal geçmişe girmedi |
| A19 | PASS | U A19 A20 rejects forged execution context | Sahte actor ve güven bayrakları yetki vermedi |
| A20 | PASS | U A20 A21, U A09 | Sentetik izin, eksiklik, çelişki ve olumsuz karar |
| A21 | PASS | U A21 scope ve disabled root | Koşullar, kapsam, eksik veya değişmiş kanıt, reddedilmiş bilgi |
| A22 | PASS | U A22 A23 normal correction | Normal karar güncellendi, geçmiş korundu |
| A23 | PASS | U A23 | Eski revoke ve supersession ardıllarında PRIOR_LIFECYCLE_REVIEW |
| A24 | PASS | U A24 cycle, fork, contradiction ve unproven competing acceptance | Yetkisiz rakip dahi otomatik kazanan yaratmadı |
| A25 | PASS | U A25 pending privacy, strict tombstone | Yetki, yeniden açma ve eski kesit |
| A26 | PASS | U A26 rebind history, U A25 A26 | Alias, tipli sürümler, eski konum ve bağımsız eşit hash |
| A27 | PASS | U A27 pending privacy | Karma zincir kapalı, bağımsız safe görünür |
| A28 | PASS | U A28 purge removes live canaries, removed conflict | FK ve canlı tablo taraması, ilişki zincirleri |
| A29 | PASS | U A29 | Eski karar ve düzeltmesi ile çatışma uçlarında kalıcı engel |
| A30 | PASS | U A30 stale plan ve metadata review | SIGKILL, iptal, COMMIT BUSY, yeniden plan ve retry |
| A31 | PASS | U A31 | Eski batch, exact, neighbors, id, alias, yol ve bağlı uçlar |
| A32 | PASS | U A32 | Reopen, bağımsız verify ve rastgele canary |
| A33 | PASS | U A33, S A25 | Özgün dosya ve sentetik kopya duruyor |
| A34 | PASS | U A34 deterministic freshness | Aynı kesit aynı seçim, iptal sonrası yeni generation ve uç denetimi |
| A35 | PASS | U A35 work limit, B ve P | 257 kabulde WORK_LIMIT, S/M ölçümleri aşağıda |
| A36 | PASS | U A36, comparison.txt ve ZIP doğrulaması | Dar yüzey, önceki çekirdek SHA, bağımsız patch uygulaması |

## Deney yöntemi ve sınırlar

```sh
node scripts/storage/run42.mjs
node scripts/storage/run42.mjs '' scripts/storage/memory-benchmark.ts
node scripts/storage/run42.mjs release/mac-arm64/Folio.app/Contents/MacOS/Folio
node scripts/storage/run42.mjs release/mac-arm64/Folio.app/Contents/MacOS/Folio scripts/storage/memory-benchmark.ts
```

B ayrı Node alt sürecinde çalışır. P var olan paket içinde geçici Vite bundle'ını utilityProcess.fork ile başlatır ve app.isPackaged kontrolü yapar. Yeni kodun ürün paketine eklendiğini göstermez. [Host ham](p004.2/host-benchmark.json) · [Utility ham](p004.2/packaged-benchmark.json) · [Host hafıza](p004.2/host-memory.json) · [Utility smoke](p004.2/packaged-memory.json)

S ve M deterministik sıra ile 1.000/10.000 karar, 5.000/50.000 ilişki, 100/1.000 ek revizyon. P004.1 k0 yoğun düğümü ve mod 7 simetrik ilişki dağılımı aynı. Hafıza koşusunda iki Markdown kaynağı, i mod 10 ile kanıt dağılımı, olay yok. Her iki ölçekte ham bütünlük ayrıca integrityMs alanında. Snapshot sütunu hizmetin tam SQLite, FK, projection ve P003 bütünlük kontrolünü içerir. lifecycle salt evaluateLifecycle, evaluate ve select baştan okuma dahil. B'nin zengin fixture'ı ile P smoke iki kaynak, on revizyon, bir kabul, bir iptal, bir correction, bir çatışma, karma kanıt, on check ve iki current gözlem içerir. Kesit 2026-03-01 ve 12:00Z, project=A. Uygulanmış kabul sayısı bir, güvenli sonuç üç, purge sonrası tek bağımsız sonuç. Her koşu yeni disk DB, aynı bağlantıda ilk ve sıcak örnekler birlikte, OS cache boşaltılmadı. Bazı ölçümler başka yerel doğrulamalarla çakıştı. Tek makinede gözlenen fark nedensellik veya SLA kanıtı değildir.

## Tam hafıza ölçümü

Süreler ms. n=1 işlemler tek gerçek mutasyonun gözlemidir. Tx, harness içinde başarılı BEGIN dönüşünden COMMIT dönüşüne sürelerin p95 değeridir. SQLite'ın exclusive evresini ayırmaz. Saf lifecycle transaction açmaz. Çıktı batch/request/purge/verify için generation, plan için revizyon, diğerlerinde sonuç sayısıdır. JSON her örneğin RSS baytını ve process.resourceUsage().maxRSS KiB değerini içerir. Tepe aynı süreçte birikimlidir.

| Ölçek | İşlem | n | p50 | p95 | Maks | Tx p95 | Çıktı | Hata |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Zengin | batch | 1 | 12.51 | 12.51 | 12.51 | 12.35 | 1 | 0 |
| Zengin | snapshot | 10 | 1.50 | 1.93 | 1.93 | 1.80 | 10 | 0 |
| Zengin | lifecycle | 10 | 0.30 | 1.50 | 1.50 | 0.00 | 3 | 0 |
| Zengin | evaluate | 10 | 1.75 | 2.49 | 2.49 | 2.36 | 10 | 0 |
| Zengin | select | 10 | 1.53 | 1.84 | 1.84 | 1.75 | 3 | 0 |
| Zengin | request | 1 | 3.83 | 3.83 | 3.83 | 3.73 | 2 | 0 |
| Zengin | plan | 3 | 1.35 | 1.36 | 1.36 | 1.29 | 8 | 0 |
| Zengin | purge | 1 | 3.19 | 3.19 | 3.19 | 3.06 | 3 | 0 |
| Zengin | verify | 1 | 0.76 | 0.76 | 0.76 | 0.65 | 3 | 0 |
| S | batch | 1 | 531.02 | 531.02 | 531.02 | 530.87 | 1 | 0 |
| S | snapshot | 10 | 292.34 | 542.39 | 542.39 | 542.11 | 6100 | 0 |
| S | lifecycle | 10 | 51.32 | 58.40 | 58.40 | 0.00 | 0 | 0 |
| S | evaluate | 10 | 345.64 | 357.19 | 357.19 | 357.04 | 6100 | 0 |
| S | select | 10 | 347.91 | 357.28 | 357.28 | 357.14 | 0 | 0 |
| S | request | 1 | 622.71 | 622.71 | 622.71 | 622.48 | 2 | 0 |
| S | plan | 3 | 318.95 | 328.07 | 328.07 | 327.91 | 2907 | 0 |
| S | purge | 1 | 564.95 | 564.95 | 564.95 | 564.69 | 3 | 0 |
| S | verify | 1 | 194.73 | 194.73 | 194.73 | 194.55 | 3 | 0 |
| M | batch | 1 | 5171.93 | 5171.93 | 5171.93 | 5171.64 | 1 | 0 |
| M | snapshot | 10 | 2846.39 | 3102.03 | 3102.03 | 3101.89 | 61000 | 0 |
| M | lifecycle | 10 | 506.18 | 772.58 | 772.58 | 0.00 | 0 | 0 |
| M | evaluate | 10 | 3353.75 | 4914.23 | 4914.23 | 4914.06 | 61000 | 0 |
| M | select | 10 | 3343.19 | 3370.27 | 3370.27 | 3370.11 | 0 | 0 |
| M | request | 1 | 5981.31 | 5981.31 | 5981.31 | 5981.07 | 2 | 0 |
| M | plan | 3 | 3144.85 | 3178.44 | 3178.44 | 3178.24 | 29097 | 0 |
| M | purge | 1 | 6217.72 | 6217.72 | 6217.72 | 6217.48 | 3 | 0 |
| M | verify | 1 | 1919.82 | 1919.82 | 1919.82 | 1919.62 | 3 | 0 |
| Utility | batch | 1 | 12.17 | 12.17 | 12.17 | 12.04 | 1 | 0 |
| Utility | snapshot | 10 | 1.11 | 1.66 | 1.66 | 1.56 | 10 | 0 |
| Utility | lifecycle | 10 | 0.29 | 1.50 | 1.50 | 0.00 | 3 | 0 |
| Utility | evaluate | 10 | 1.42 | 2.06 | 2.06 | 1.96 | 10 | 0 |
| Utility | select | 10 | 1.32 | 1.58 | 1.58 | 1.52 | 3 | 0 |
| Utility | request | 1 | 3.72 | 3.72 | 3.72 | 3.64 | 2 | 0 |
| Utility | plan | 3 | 1.18 | 1.53 | 1.53 | 1.41 | 8 | 0 |
| Utility | purge | 1 | 2.96 | 2.96 | 2.96 | 2.87 | 3 | 0 |
| Utility | verify | 1 | 0.73 | 0.73 | 0.73 | 0.63 | 3 | 0 |

| Ölçek | DB bayt | Peak RSS MiB | Purge revizyon |
|---|---:|---:|---:|
| Zengin | 237568 | 82.9 | 8 |
| S | 8347648 | 293.1 | 2907 |
| M | 83136512 | 1222.9 | 29097 |
| Utility | 237568 | 95.4 | 8 |

M'de belirleyici maliyet tüm kayıtların SQLite ve JSON denetimi ile tekrar P003 doğrulamasıdır. İlk geliştirme koşusunda M purge yaklaşık 19,1 saniyeydi. Uçların knowledge ve bound alanlarına FK indeksi eklendikten sonra son koşuda 6,22 saniye ölçüldü. Bu kontrollü bir indeks izolasyon deneyi değildir. Uzun senkron işlemler UI iş parçacığına alınmamalıdır.

## Önceki ham erişim karşılaştırması

Önceki p95 değerleri docs/p004.1 altındaki ham JSON'lardan. Aynı benchmark.ts, tek kaynak, seed sonrası yeni bağlantı, 200 exact, 200 komşuluk sayfası ve 100 ayrı küçük commit. Komşuluk sayfası 100 kayıt, offset 0–1900. ms cinsinden aday p95 eşikleri 20/100/100. Bu eşikler tam hizmete uygulanmadı.

| Ortam | Ölçek | İşlem | Önceki p95 | Yeni p50 | Yeni p95 | Maks | Fark % | Hata |
|---|---|---|---:|---:|---:|---:|---:|---:|
| host | S | exact | 0.136 | 0.115 | 0.149 | 0.410 | +9.5 | 0 |
| host | S | neighbors | 6.401 | 5.994 | 6.404 | 7.094 | +0.0 | 0 |
| host | S | smallCommit | 0.737 | 0.537 | 0.759 | 1.508 | +3.0 | 0 |
| host | M | exact | 0.140 | 0.115 | 0.139 | 0.333 | -0.2 | 0 |
| host | M | neighbors | 27.288 | 25.718 | 28.196 | 34.525 | +3.3 | 0 |
| host | M | smallCommit | 0.679 | 0.544 | 0.722 | 1.401 | +6.3 | 0 |
| packaged | S | exact | 0.127 | 0.074 | 0.101 | 0.391 | -19.8 | 0 |
| packaged | S | neighbors | 4.573 | 4.046 | 4.504 | 5.245 | -1.5 | 0 |
| packaged | S | smallCommit | 0.588 | 0.461 | 0.588 | 1.307 | +0.0 | 0 |
| packaged | M | exact | 0.073 | 0.077 | 0.098 | 0.297 | +34.5 | 0 |
| packaged | M | neighbors | 26.188 | 27.773 | 31.221 | 32.937 | +19.2 | 0 |
| packaged | M | smallCommit | 0.590 | 0.510 | 0.697 | 1.414 | +18.2 | 0 |

Tüm ham p95 değerleri eşik altında. Paketlenmiş M'de komşuluk +%19,2 ve küçük commit +%18,2. Exact +%34,5 olmakla birlikte mutlak fark yaklaşık 0,025 ms. Pending/removed ledger bulunan Workspace'te ek özet kontrolü ve filtre öncesi tüm komşu kimliklerinin okunması bu temiz ham fixture'a dahil değildir.

## Arıza, karar ve açık sınırlar

- Gerçek süreç ölümü hem önceki lock.cjs ile kirli transaction'da hem yeni kill42.ts ile gerçek purge dönüşünden hemen önce, son iptal kontrolünde SIGKILL kullanılarak sınandı. İkinci test yeniden açılışta on revizyonu, aynı planı, ham engeli ve başarılı tekrarı doğruladı. BUSY gerçek okuma kilidi, IO_ERROR salt okunur bağlantı ile üretildi. İptal sinyaline sayaç ve migration adımlarına hata enjekte edildi. Commit sonrası yanıt kaybı başarılı sonucun yok sayılıp tekrar denenmesiyle temsil edildi. Gerçek disk dolması, elektrik kesintisi ve donanım arızası NOT_RUN.
- İlk geliştirme koşularında migration testi birden çok yedek arasından yanlış örneği seçti. Ardıl testi düzeltmeyi kabulden önce öğrenilmiş gösterdi. Yedek adı işlem anında sabitlendi, ardıl için daha sonraki knownAsOf kullanıldı. Finalde FAIL yok.
- Yeni sürüm v3, P004.1 ham API'sindeki v1 → v2 davranışı korunarak hizmet girişinde etkinleşir. Eski belirsiz forget fixture'ı otomatik yetki kazanmaz ve geçiş açıkça durur. Tek pending, tüm zincir purge, bekleyen talepte de kalıcı karar engeli ve bağımsız güven sağlayıcısı seçildi. Silme sırasında paylaşılan metadata onayı ayrıca aranır. Önceden yazılmamış veya özetlerle birlikte tahrif edilmiş geçmiş her durumda tespit edilemez.
- Canlı SQLite tabloları rastgele sentetik işaret için tarandı. Kaynak belge ve ayrı kopya kaldı. Fiziksel silme, serbest metinde başka adla yeniden giriş koruması, gerçek erişim ve kimlik doğrulaması garanti edilmez. Ön kopyalar şifresiz ve kullanıcı sorumluluğunda. P004.3 restore politikası, P006 optimizasyonu, P009 kimlik ve yetki bekliyor.
- Windows/Linux, L/XL, soğuk cache, uzun süreli stres, tam ağ izolasyonu ve dağıtım NOT_RUN. macOS arm64 dışında onay veya ürün yayını yok.

## Bağımsız inceleme

[Başlangıç özeti](p004.2/before.sha256), [son özet](p004.2/after.sha256) ve [karşılaştırma](p004.2/comparison.txt) aynı 96 dosyayı kapsar. Değişen dört eski dosya memory/driver.ts, registry.ts, repository.ts ve schema.ts. Önceki beş ZIP, sözleşmeler, saf çekirdekler, eski migration ve testler aynı. Yeni dosyalar ZIP içi SHA256SUMS listesinde. Başlangıç durum çıktısı kanıt dizini oluşturulduktan sonra alındığı için docs/p004.2 satırı da görünür. Dal ve HEAD değişmedi.

FOLIO-P004.2.patch, commit dışındaki P004.1 dosyalarını ve docs/memory/STATUS.md içeren başlangıç ağacına uygulanır. İnceleme arşivini ayrı dizine açın. Orada `shasum -a 256 -c SHA256SUMS` çalıştırın. Başlangıç ağacının bir kopyasında `git apply --check /path/to/FOLIO-P004.2.patch` ve ardından `git apply /path/to/FOLIO-P004.2.patch` kullanın. Değişmeyen kaynak ve fixture dosyaları inceleme kolaylığı için arşivde ayrıca bulunur. Paket içindeki PATCH-CHECK.txt bağımsız başlangıç kopyası ve byte karşılaştırmasının sonucudur.
