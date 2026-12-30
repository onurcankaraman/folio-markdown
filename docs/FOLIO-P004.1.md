# Folio Context · P004.1 yerel depolama sözleşmesi

[Sonuçlar](FOLIO-P004.1-RESULT.md) · [İç giriş noktası](../memory/registry.ts) · [Depo işlemleri](../memory/repository.ts) · [Testler](../tests/storage.test.ts)

## Çalışma sınırı

Depolama bağımlılığı `memory/` içinden saf P001–P003.1 modüllerine doğrudur. SQLite sürücüsü [driver.ts](../memory/driver.ts) içinde açılır. Electron'da yalnız utility process veya Node iş parçacığında çalıştırılmalıdır. Electron ana olay döngüsündeki açma reddedilir. Senkron işler aynı yalıtılmış işlemde sırayla yürütülür. Testler doğrudan Node'da da çalışır. Renderer, preload, MCP ve editör depoya bağlı değildir. İç sürücü ve migration yardımcıları uygulama veya ajan API'si değildir.

Hazır uygulama verisi dizini güvenilir ana süreçten gelir. Folio mevcut portable profil kurallarını ve FOLIO_DATA_DIR seçimini uyguladıktan sonra app.getPath('userData') sonucunu kullanır. P004.1 bu seçimi tekrar yapmaz. Gerçek profile kendiliğinden veritabanı eklemez. Denemeler geçici profil kullanır.

## Katalog ve sahiplik

`registry(profile, 'create')` yeni katalog için özel oluşturma, `registry(profile, 'open')` var olan katalog içindir. Profil mutlak yerel dizin olmalıdır. Dosya yoksa open hata verir. `workspaces/catalog.sqlite` yalnız id, etiket, pending/ready ve managed/portable konum kipini tutar. Yönetilen yol id üzerinden belirlenir. Root izinleri Workspace dosyasındadır. Etiketler belge içeriği için kullanılmamalıdır.

- create(label) rastgele UUID ile pending kaydını commit eder. Ardından `workspaces/<uuid>/memory.sqlite` dosyasını oluşturup doğrular ve ayrı katalog işleminde ready yapar. İki dosya arasında ortak atomiklik yoktur.
- list() bekleyen kayıtları da döndürür. Yalnız bilinen kimlik için register(id,label) geçerli yerel DB'yi kimlik ve şema kontrolünden sonra açıkça kaydeder veya pending durumunu tamamlar. Katalog kaybında önce yeni boş katalog açıkça oluşturulur. Tarama yoktur. Pending dosyası yoksa kendiliğinden yaratılmaz. Geçersiz veya yarım dosyalar operatör incelemesine bırakılır.
- rename etiketi değiştirir. open(id) yalnız ready ve managed için Workspace bağlantısı verir. Her bağlantının ve kataloğun close() çağrısı ayrıdır. Kapanıştan önce devam eden işi bitirin. Portable yalnız şemada konum seçeneğidir.

## Örnek iç kullanım

```ts
import { registry } from './memory/registry';

const catalog = registry(approvedProfile, 'create');
try {
  const id = catalog.create('Demo');
  const db = catalog.open(id);
  try {
    const generation = db.batch(0, [
      {op:'root', id:'r', binding:approvedSourceRoot, permission:'allowed'},
      {op:'source', id:'s', kind:'markdown', root:'r', path:'docs/a.md'},
      {op:'version', source:'s', revision:{version:'v1'}},
      {op:'locator', kind:'markdown', ref:'old/a.md', source:'s'}
    ]);
    db.batch(generation, [{op:'append', revision:validatedInitialRevision, expectedHead:null}]);
    const raw = db.rawExact(validatedInitialRevision.ref);
  } finally { db.close(); }
} finally { catalog.close(); }
```

Tüm batch komutları sıralı, katı ve parametrelidir. Gerekli kök, kaynak, sürüm, locator, entity, özel tür ve uç kayıtları referanslarından önce gelmelidir. root kaydı bir yerel konum ve allowed/disabled beyanıdır. Gerçek izin, erişilebilirlik veya belge okuması sağlamaz. source kimliği Workspace içinde çağıranın belirlediği sabit değerdir. rebind mevcut id için root ve göreceli yolu açıkça değiştirir. Eski locator korunur. Başka bir locator eklenebilir. Aynı hash iki id'yi birleştirmez. Sürüm türü version veya sha256 olarak ayrılır. SHA-256 karşılaştırması küçük harfe çevrilir. JSON özgün biçimini korur.

## Veri modeli ve bütünlük

SQL tanımları [001](../memory/migrations/001.ts) ve [002](../memory/migrations/002.ts) içindedir. Şema katı SQLite tabloları kullanır. Her DB kendi yabancı anahtar alanıdır. Cascade silme yoktur.

| Tablo | Kural |
| --- | --- |
| workspace | Tek satır, kimlik ve monoton generation. Şema sürümü ayrıdır. |
| roots, sources, versions, locators | Root ve göreceli konum, bağımsız source id, tipli sürüm, özgün kind/ref eşlemesi. |
| entities, types | Açık varlıklar ve P002 kataloğu. Yerleşik anlamlar denetlenir. Aynı özel id yeniden yazılmaz. |
| records, revisions | (kind,id) ve (kind,id,rev) bileşik anahtarları. Head için ertelenmiş FK, previous için aynı kayda FK. one_root ve successor benzersiz kısmi indeksleri. |
| endpoints | İlişki revizyonu ve side başına bir satır. Knowledge için kayıt ve varsa bound revizyon FK'si, entity için ayrı FK. Entity'ye bilgi binding'i verilmez. |
| evidence | Revizyon ve sıfır tabanlı ordinal, rol, locator ve açık kaynak sürümü. Alıntı ve satırlar JSON'dadır. |
| signals | v1 event/observation ortak id alanı, tipli kayıt veya kaynak sürümü FK'si. |
| acceptance_bindings | Sinyalin ilişki revizyonuna ve aynı revizyonun bağlı uçlarına bileşik FK. |
| controls, forget_requests | v1 check/tombstone için revizyon, forget için locator FK'si. Serbest alanları kayıpsız JSON taşır. |

P003 revizyon zarfı dar bir Zod şemasıyla, payload P001/P002 oluşturucularıyla doğrulanır. Kimlik eşitliği ve önceki revizyon denetimi zorunludur. Bağ yoksa üretilmez. Legacy için gözlem tarihi uydurulmaz. Önceki effectiveAt daha ilerideyse karşılaştırılabilir tarihlerde ekleme reddedilir. Karışık hassasiyete sıra atanmaz. Özgün saat dilimi ve alıntı boşlukları korunur. SQL sırası yürürlük anlamı taşımaz.

Otoritatif değer revisions.body içindeki doğrulanmış zarftır. Anahtar, zaman, predecessor, ilişki türü, entity, uçlar ve kanıt projeksiyonları tek işlemde üretilir. Ham okuma JSON'u yeniden doğrular ve projeksiyonlarla karşılaştırır. Alan sırası önem taşımaz. Sapma INTEGRITY_ERROR döndürür. integrity() ayrıca SQLite bütünlüğünü, FK'leri, kataloğu ve bütün revizyonları akış halinde tarar. Her açılışta şema, kimlik, SQLite bütünlüğü ve FK denetlenir. Tekil okumada bütün kayıtlar parse edilmez.

Sinyal, kontrol ve unutma tabloları yalnız yapısal temeldir. Testte createSnapshot ile doğrulanmış sentetik girdiler kullanılır. Şema tek başına tüm JSON anlamlarını veya geçmişin eksiksizliğini doğrulamaz. Genel olay yazma, güvenilir snapshot veya unutma işlemi sunulmaz.

## İşlem ve okuma semantiği

Yönetilen yol başına aynı yalıtılmış süreçte tek senkron yazma sahibi vardır. İç içe yazma BUSY döndürür. Diğer bağlantı ve süreçlerde BEGIN IMMEDIATE ile SQLite yazma kilidi kullanılır. busy_timeout 150 ms, uygulama katmanında tekrar deneme yoktur. batch beklenen generation değerini kilit altında okur. İlk head null, ardılın expectedHead ve change.previous değerleri aynı olmalıdır. Aynı revizyon aynı içerikle bile tekrarlanamaz. Fork, eski başlık ve kayıp yanıttan sonra aynı istek conflict üretir. Başarı COMMIT sonrasında tek artmış generation ile döner. Komut sınırlarında ve commit öncesinde AbortSignal denetlenir. Devam eden senkron SQL çağrısına kesme yapılmaz. Hata halinde işlem geri alınır. Rollback başarısız olursa bağlantı kapatılır.

rawExact(ref), rawRegistry() ve rawNeighbors(endpoint,direction,limit,offset) tek okuma işleminde generation ile döner. Ayrı sayfalarda generation değişirse çağıran okumayı yeniden başlatmalıdır. Ham komşuluk, tarihsel ve reddedilmiş revizyonları da kapsar. incoming, outgoing, both ve iki uçtan simetrik sonuç desteklenir. DISTINCT id/rev, BINARY id/rev sırası, 1–100 kayıt ve sıfır tabanlı offset kullanılır. Tek revizyon iki kez dönmez. neighbor indeksi uç türü ve ref ile daraltır. Sık bağlantılı düğümlerde DISTINCT için geçici B-tree maliyeti vardır. Kimlik, predecessor, locator, kanıt ve sinyal indeksleri yardımcıdır. İçerik otoritesi veya FTS arama altyapısı değildir.

StorageError.code aileleri NOT_FOUND, WORKSPACE_MISMATCH, UNSAFE_PATH, ACCESS_DENIED, SCHEMA_UNSUPPORTED, VALIDATION_FAILED, REFERENCE_MISSING, REVISION_CONFLICT, BUSY, IO_ERROR, INTEGRITY_ERROR, DRIVER_UNAVAILABLE ve CANCELLED değerleridir. Çağıran içeriği ve SQL parametreleri hata metnine kopyalanmaz. Ham SQL, bağlantı ve extension yükleme dışarıya açılmaz.

## Dayanıklılık ve geri dönüş

Katalog application_id 0x464f4c43, sürüm 1. Workspace 0x464f4c4d, sürüm 2. DELETE rollback journal ve FULL (2) kullanılır. Tek yazıcıda WAL ihtiyacı yoktur. WAL, checkpoint ve canlı WAL kopyası yoktur. Journal commit sonunda kaldırılır. Gerçek sürümler ve bağlantı ayarları [runtime kanıtında](p004.1/runtime.json) bulunur.

Açma öncesinde dosya başlığı, kimlik ailesi, journal biçimi ve üst sürüm kontrol edilir. Mevcut yabancı şema dönüştürülmez. Beklenen SQL tanımları tam karşılaştırılır. V1 → v2 denemesi üretim geçmişi olmayan sentetik bir yükseltmedir. [Migrasyon kodu](../memory/schema.ts) yazma kilidi altında ikinci salt okunur bağlantıyla VACUUM INTO kullanır. Önceden ayrılmış dar izinli bağımsız kopya aynı dizinde memory.sqlite.pre-v2-UUID adıyla kalır. Kopyanın kimliği, sürümü, generation, integrity_check ve foreign_key_check doğrulanır. Hata yükseltmeyi durdurur. DDL ve user_version birlikte commit edilir. V2 tekrar açıldığında yükseltme yapılmaz.

Hata sonrası ilk adım bağlantıları kapatıp eski sürümü ve veriyi kontrol etmektir. Bozuk kopya kullanılmaz. Teknik geri dönüş için doğrulanmış kopya ayrı güvenli dizinde önceki şema okuyucusuyla salt okunur incelenir. Canlı verinin üstüne otomatik yazılmaz. Kopyalar hassas ve şifresizdir. Ürün geri yükleme akışı yoktur.

## Güvenlik sınırı

[Konum kontrolü](../memory/paths.ts) güvenilir mevcut profil kökünü kanonikleştirir. Yönetilen alt dizinler, UUID, dosya, journal ve bağlantı kimliği denetlenir. Sembolik bağlantı, çoklu hard link, UNC, drive-relative, tanınan bulut yolları, bazı ağ dosya sistemi türleri ve WAL yan dosyaları reddedilir. Yeni dizinler 0700, dosyalar 0600 istenir. Var olan profil izinlerini değiştirmez. Kaynak yolları yalnız metadata olarak saklanır. Göreceli adreslerde ters eğik çizgi, kaçış, mutlak yol, boş bileşen, sürücü ve özel aygıt adları reddedilir. Aynı fiziksel belgeye işaret eden harf veya Unicode farklılıkları birleştirilmez.

Profil seçimini yapan taraf yerel ve senkronize edilmeyen bir dizin sağlamalıdır. Mount, junction, ağ ve eşitleme sağlayıcılarının tamamı otomatik tanınamaz. Aynı işletim sistemi hesabındaki saldırganın denetim ile açma arasındaki tüm yarışları engellenemez. Windows ACL ve başka platform davranışı bu Mac'te doğrulanmadı. Şifreleme veya kriptografik özgünlük güvencesi yoktur.

## D01–D24 izlenebilirliği

| Karar | P004.1 karşılığı |
| --- | --- |
| D01 | İçeriksiz katalog ve ayrı DB |
| D02 | Çoklu roots |
| D03 | Gömülü SQLite |
| D04 | Host ve Electron utility karar kapısı |
| D05 | JSON ve FK projeksiyonları, bütüncül kayıt P004.2 |
| D06 | Saf çekirdekler değişmedi |
| D07 | Source, konum ve sürüm ayrı |
| D08 | İşlemsel batch ve rollback |
| D09 | Yazıcı sahibi, generation ve head CAS |
| D10 | Sürümlü DDL, güvenli ret ve ön yedek |
| D11 | Aktarım P004.3 |
| D12 | Yönetilen profil |
| D13 | Portable yalnız metadata, taşıma P004.3 |
| D14 | Workspace'e bağlı handle ve yerel FK |
| D15 | Yardımcı indeksler, arama P006 |
| D16 | Okuma kesiti, bütüncül snapshot P004.2 |
| D17 | Migrasyon kopyası, kullanıcı kurtarma P004.3 |
| D18 | Unutma temeli, uygulama sonraki alt paketlerde |
| D19 | İç parametreli API, IPC ve import yok |
| D20 | Şifresiz sınır açık |
| D21 | S/M ölçümleri ve sorgu planları |
| D22 | Model, servis ve yeni kurulum yok |
| D23 | Canlı bulut eşitlemesi desteklenmez |
| D24 | Yalnız Storage Foundation |
