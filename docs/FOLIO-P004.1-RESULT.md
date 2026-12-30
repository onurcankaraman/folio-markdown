# P004.1 · Yerel depolama doğrulama raporu

13 Aralık 2026 · `feat/folio-p001-bilgi-cekirdegi` · HEAD `2e1a045` · macOS 27.2.1 arm64 · Apple M4, 24 GiB

**Yerel karar PASS.** macOS arm64 üzerinde mevcut node:sqlite kullanılabildi. Windows x64 ve Linux x64 NOT_RUN. Platformlar arası dağıtım onayı verilmedi. [Teknik sözleşme](FOLIO-P004.1.md) ve [test kanıtları](p004.1/tests.txt).

## Kapsam ve başlangıç

Başlangıçta izlenen dosyalarda fark yoktu. P001–P003.1 kaynakları, testleri, belgeler, yerel çalışma rehberleri, hafıza, talimatlar ve teslimler commit edilmemişti. Karşılaştırma yerel P003.1 dahil çalışma ağacına göre yapıldı. [Başlangıç SHA-256 listesi](p004.1/baseline.sha256) için `shasum -a 256 -c docs/p004.1/baseline.sha256` 24/24 OK. Dört özgün ZIP dahil önceki çekirdekler ve testler, proje bağımlılıkları, Electron main/files/mcp korundu. E2E'nin ürettiği üç ekran görüntüsü başlangıç hâline getirildi. Yeni bağımlılık, native modül, lisans veya build ayarı değişikliği yok. Node ve Electron yükseltilmedi. Uzak CI, commit, push, paket yayını yok.

Yeni kod `memory/` içinde driver, paths, registry, repository, schema ve migrations/001 ile 002 modülleridir. `tests/storage-fixture.ts` ve `tests/storage.test.ts` sentetik doğrulama sağlar. `scripts/storage/` altındaki probe.cjs, smoke.mjs, lock.cjs, benchmark.ts ve bench.mjs sürücü, çökme ve ölçüm araçlarıdır. Bu rapor, teknik sözleşme, `docs/p004.1/` altındaki beş kanıt dosyası ve `docs/memory/STATUS.md` içindeki yeni bölüm belge değişiklikleridir.

## Sürücü karar kapısı

| Ortam | Electron | Node | SELECT sqlite_version() | FTS5 | Durum |
| --- | --- | --- | --- | --- | --- |
| Host macOS arm64 | — | 26.13.1 | 3.54.1 | Evet | PASS |
| Geliştirme utility | 45.0.0 | 24.22.0 | 3.53.4 | Evet | PASS |
| Paketlenmiş Folio.app utility | 45.0.0 | 24.22.0 | 3.53.4 | Evet | PASS |
| Windows x64 NSIS/portable | — | — | — | — | NOT_RUN · yerel Windows yok |
| Linux x64 AppImage/deb | — | — | — | — | NOT_RUN · yerel Linux yok |

`node scripts/storage/smoke.mjs` Playwright Electron ile geliştirme uygulamasını ve depoda mevcut `release/mac-arm64/Folio.app/Contents/MacOS/Folio` çalıştırılabilir dosyasını ayrı geçici profillerde açtı. Uygulamada app.isPackaged kontrol edildi. Aynı probe utilityProcess.fork ile çalıştı. Başka hedeflerde ikinci argüman olarak kurulu uygulama executable yolu verilir. Mevcut paket değişmedi. Test modülü haricen çalıştırıldı. Yeni dağıtım paketi, imza, yükleyici veya paket içi yeni özellik kurulumu sınanmadı.

[Runtime çıktısı](p004.1/runtime.json) process.versions, compile_options (host 51, utility 49), ana süreç ve utility sürümlerini içerir. DatabaseSync, prepared statement, JSON, gerçek FK ihlali, rollback, yeniden açma, backup ve kopyanın integrity/FK kontrolü geçti. FTS5 yalnız geçici yetenek testi. Üç ortamda journal_mode=delete, synchronous=2, foreign_keys=1. Tek yazıcılı temel WAL kullanmaz. WAL yama veya checkpoint varsayımı yapılmadı. Migrasyon gerçek DB kilidi altında VACUUM INTO kullanır.

## Komutlar ve bulgular

| Komut | Başlangıç | Son |
| --- | --- | --- |
| `npm test` | 8 dosya, 121/121 | 9 dosya, 150/150 |
| `npm run build` | PASS | PASS |
| `npm run test:e2e` | 21/21, 15,9 sn | 21/21, 20,6 sn |
| `npm test -- tests/storage.test.ts` | Mevcut değildi | 29/29 |
| `env -i PATH="$PATH" HOME="$HOME" npm_config_offline=true NO_COLOR=1 npm test -- tests/storage.test.ts tests/lifecycle.test.ts --reporter=verbose` | Mevcut değildi | 63/63, 34 yaşam döngüsü ve 29 depolama testi |

Önceki 121 testin tamamı korundu. P003.1'in yedi vakası ve T13 dahil. Çekirdek testlerinde API anahtarı, model ve servis kullanılmadı. npm offline kullanıldı, ağ işletim sistemi düzeyinde engellenmedi. Playwright yalnız yerel test sunucusunu kullandı. Ayrı benchmark tip kontrolü `node_modules/.bin/tsc --ignoreConfig --noEmit --target es2022 --module esnext --moduleResolution bundler --types node --skipLibCheck --strict scripts/storage/benchmark.ts` geçti.

İlk smoke denemesinde işlem test pencere kapanışını bekledi. Yalnız ilgili geçici test süreçleri sonlandırıldı ve mevcut paket testindeki pencere kapatma yöntemiyle tekrar çalıştırıldı. İlk A07 testinde katalog iki kez kapatıldığında IO_ERROR oluştu. Kapatma tekrarlanabilir hâle getirildi. Geliştirme sırasındaki tamamlanmamış test import'ları TS6133, bağımsız tip kontrolünün ilk çağrısı TS5112 verdi. Kullanımlar tamamlandı ve ayrı kontrol --ignoreConfig ile tekrarlandı. Son yerel zorunlu kontrollerde FAIL yok. Vite 1500 kB üstü parçalar ile MathDialog ve DiagramDialog dinamik içe aktarma uyarılarını yineledi.

## A01–A30 yerel kabul matrisi

A05–A28 ve A30 için [Vitest dosyasındaki](../tests/storage.test.ts) aynı önekli testler ve yukarıdaki storage.test.ts komutu kullanılır. Bir test birden fazla satırı kapsayabilir. Diğer satırlar açıkça belirtilen süreç ve ölçüm komutlarına dayanır.

| ID | Sonuç | Kanıt |
| --- | --- | --- |
| A01 | PASS | npm test, build ve test:e2e başlangıç/son karşılaştırması |
| A02 | PASS | smoke.mjs development, disk ve utility sürücü denemesi |
| A03 | PASS (yerel) | smoke.mjs packaged, diğer işletim sistemleri NOT_RUN |
| A04 | PASS | env -i koşusu, 63/63. Ağ izolasyonu iddiası yok |
| A05 | PASS | reopens immutable records after rename |
| A06 | PASS | metadata catalog, içerik tabloları ve sentetik iddia yok |
| A07 | PASS | lost catalog, pending registration ve kayıp dosyanın yeniden yaratılmaması |
| A08 | PASS | isolates equal names and IDs, yanlış DB kimliği |
| A09 | PASS | multiple root permissions, erişilemeyen kök ayrı |
| A10 | PASS | temporary profile, kaynak klasörü ve .gitignore aynı |
| A11 | PASS (yerel) | traversal, UNC, symlink, journal yönlendirmesi, canlı dosya değişimi. Windows junction/ACL NOT_RUN |
| A12 | PASS | distinct sources with same hash |
| A13 | PASS | typed versions, hash case, stable locator after rebind |
| A14 | PASS | malformed JSON, claim, köken ve bilinmeyen alan |
| A15 | PASS | legacy, bağlı/bağsız özel ilişki ve kayıpsız zarf |
| A16 | PASS | eksik sürüm, locator, uç, entity ve P001 subject reddi |
| A17 | PASS | typed refs, yanlış uç revizyonuna binding reddi |
| A18 | PASS | immutable type catalog, simetrik tek satır ve sıralı sayfa |
| A19 | PASS | duplicate, self, gap, wrong kind, ters zaman ve fork |
| A20 | PASS | v1 fixture, ortak sinyal id, binding, kontrol ve forget FK'leri |
| A21 | PASS | iki bağlantının aynı eski generation/head yazımı ve iç içe yazıcı engeli |
| A22 | PASS | SQL, doğrulama, iptal ve enjekte edilen exception sonrası sıfır kısmi kayıt |
| A23 | PASS | lock.cjs gerçek subprocess SIGKILL ve kirli sayfalarla reopen |
| A24 | PASS | gerçek BUSY, başarısız COMMIT, tekrar yazma ve salt okunur bağlantı. Fiziksel disk dolması NOT_RUN |
| A25 | PASS | yapay v1, bozuk yedek, DDL hatası, rollback, otomatik yükseltme ve tekrar açma |
| A26 | PASS | gelecek, yabancı ve bozuk dosyada byte karşılaştırması |
| A27 | PASS | projection uyuşmazlığı, bozuk body, yanlış head ve locator |
| A28 | PASS | bound parameter, maskeli hata, dar handle. Renderer/MCP bağlantısı ayrıca kaynak incelemesiyle kontrol edildi |
| A29 | PASS | bench.mjs host ve packaged, S/M sonuçları ve indeks planları aşağıda |
| A30 | PASS | rejected history reopen, önceki dosyaların SHA-256 kontrolü |

## Çökme, kilit ve migrasyon

A23 ayrı Node sürecinde BEGIN IMMEDIATE başlattı. Beş sayfalık cache ile 3.000 geçici kayıt ve değiştirilmiş generation yazdı. Dolu journal ve başka bağlantıda BUSY gözlendikten sonra SIGKILL gönderildi. Yeniden açılışta generation 1, önceki payload ve SQLite bütünlüğü korundu, geçici tablo satırı sayısı sıfırdı. A24 ayrı okuma kilidiyle COMMIT aşamasını engelledi. Generation 0 kaldı ve tekrar deneme 1 ile tamamlandı. Elektrik kesintisi veya donanım arızası simüle edilmedi.

A25 geçici, yapay v1 fixture üzerinde yedek sonrası ve DDL sonrası deterministik hata enjekte etti. Önceki sürüm ve entity korundu. Başarılı yükseltme ve tekrar çağrı sonunda üç ayrı ön kopya salt okunur açıldı, her birinde v1, kimlik, integrity, FK ve içerik doğrulandı. Ayrı testte bozuk kopya yükseltmeyi durdurdu. Açık register sonrası sağlam ön yedekle yükseltme kökü korudu. Gerçek eski ürün verisi veya kullanıcı geri yüklemesi kullanılmadı.

## S/M kapasite

`node scripts/storage/bench.mjs` ve `node scripts/storage/bench.mjs release/mac-arm64/Folio.app/Contents/MacOS/Folio` aynı Vite ile derlenen geçici TypeScript girişini Node ve paketlenmiş utility içinde çalıştırdı. [Host ham ölçümler](p004.1/host-benchmark.json) · [Paketlenmiş ham ölçümler](p004.1/packaged-benchmark.json).

Tek koşu, sıcak OS cache, seed sonrası yeni bağlantı. Komut üretimi seed süresine dahil değildir. Tek batch gerçek Zod, projeksiyon ve COMMIT maliyetini içerir. S için 1.000 bilgi, 5.000 ilişki ve 100 ek revizyon, M için 10.000 bilgi, 50.000 ilişki ve 1.000 ek revizyon kullanıldı. Dört kaynak komutu dahildir. Yaklaşık yarı ilişki yoğun düğümden çıkar. Sayfalarda 100 sonuç, 0–1.900 arasında değişen offset, both ve kararlı sıralama kullanıldı. Her seviye için 200 exact, 200 sayfa, 100 ayrı tek revizyon commit'i ölçüldü. Ayrı iki revizyonlu, iki olaylı sentetik fixture süresi createSnapshot, doğrudan SQL ekleme ve geri okumayı kapsar. Olay yazımı üretim servisi değildir.

| Ortam | Seviye | İşlem | n | p50 ms | p95 ms | Maks ms | Hata |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| host | S | exact | 200 | 0.109 | 0.136 | 0.361 | 0 |
| host | S | neighbors | 200 | 5.960 | 6.401 | 7.091 | 0 |
| host | S | smallCommit | 100 | 0.496 | 0.737 | 1.256 | 0 |
| host | M | exact | 200 | 0.108 | 0.140 | 0.300 | 0 |
| host | M | neighbors | 200 | 25.996 | 27.288 | 43.019 | 0 |
| host | M | smallCommit | 100 | 0.500 | 0.679 | 1.267 | 0 |
| packaged | S | exact | 200 | 0.070 | 0.127 | 0.375 | 0 |
| packaged | S | neighbors | 200 | 3.882 | 4.573 | 5.779 | 0 |
| packaged | S | smallCommit | 100 | 0.429 | 0.588 | 2.760 | 0 |
| packaged | M | exact | 200 | 0.060 | 0.073 | 0.180 | 0 |
| packaged | M | neighbors | 200 | 24.376 | 26.188 | 27.962 | 0 |
| packaged | M | smallCommit | 100 | 0.431 | 0.590 | 0.953 | 0 |

| Ortam | Seviye | Batch | Başlangıç ms | Seed ms | Reopen ms | Tam denetim ms | Olay fixture ms | DB bayt | Journal bayt | RSS MiB |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| host | S | 6104 | 8.02 | 169.00 | 36.94 | 274.00 | 1.69 | 8089600 | 112136 | 126.1 |
| host | M | 61004 | 4.29 | 1452.16 | 425.75 | 2620.24 | 0.48 | 79843328 | 112168 | 256.2 |
| packaged | S | 6104 | 9.71 | 192.96 | 43.15 | 199.19 | 4.47 | 8089600 | 112136 | 121.7 |
| packaged | M | 61004 | 4.93 | 1574.92 | 423.66 | 1461.01 | 0.39 | 79843328 | 112168 | 224.1 |

Journal seed son komutundan hemen önce örneklendi, tepe boyutu değildir. Commit sonrasında dört koşuda da journal yoktu. RSS işlem sonunda process.memoryUsage.rss() ile alındı. Ham raporda process.resourceUsage().maxRSS (KiB) de var. Aynı süreç S ardından M çalıştırdığından bellek yalnız DB'ye ait değildir. Reopen SQLite ve FK taraması içerir. Tam denetim ayrıca 6.100/61.000 revizyonun JSON ve projeksiyonlarını okur. 100 ek commit sonrası toplam 6.200/61.100 revizyon doğrulandı.

Dört koşuda da aday p95 hedefleri exact 20 ms, sayfa 100 ms, küçük yazma 100 ms altında kaldı. Bu tek donanım ölçümü SLA değildir. EXPLAIN QUERY PLAN çıktılarında exact için sqlite_autoindex_revisions_1, predecessor için successor ve iki yönde neighbor kullanıldı. DISTINCT için geçici B-tree görüldü. Çok büyük bağlantı derecesi ve yüksek offset maliyeti açık. L/XL, soğuk cache ve uzun süreli dayanıklılık NOT_RUN.

## Riskler ve devir

Yalnız macOS arm64 yerel uyumluluğu doğrulandı. Aynı hesapta yol değişim yarışları ve tanınmayan bulut/ağ sistemleri tamamen önlenemez. DB ve ön kopyalar şifresizdir. Gerçek belge, izin veya içerik doğruluğu teyit edilmez. Tek uygulama içindeki senkron sahip ve SQLite kilitleri çok cihazlı senkronizasyon sağlamaz. P004.2 bütüncül kayıt, eksiksiz snapshot, yaşam döngüsü ve unutma uygulamasını, P004.3 taşıma, aktarım ve kullanıcı kurtarmasını ele alabilir. Bu işler başlatılmadı.

İnceleme ZIP'i değişen dosyaları, başlangıç ağacına uygulanabilir FOLIO-P004.1.patch dosyasını ve SHA256SUMS listesini içerir. Önceki paketler bağımsız korunur. Patch ayrı başlangıç kopyasında uygulanıp her dosya byte düzeyinde karşılaştırılır. ZIP'in kendi özeti yanında ayrı dosyadadır.
