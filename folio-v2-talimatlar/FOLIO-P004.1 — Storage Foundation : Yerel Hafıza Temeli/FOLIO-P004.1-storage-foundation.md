# FOLIO-P004.1 — Storage Foundation / Yerel Hafıza Temeli

**Revizyon:** 1.0  
**Durum:** Kullanıcı tarafından onaylanan mimari kararlar üzerinden geliştirmeye hazır  
**Ön koşul:** P001, P002, P003 ve P003.1; P003.1 düzeltmesi dahil  
**Paket sınırı:** P004'ün üç alt paketinden birincisi  
**Hedef:** Folio'nun mevcut saf TypeScript bilgi çekirdeklerine bağımlılık eklemeden, yerel, işlemsel ve sürümlü SQLite depolama temelini kurmak.

## 1. Codex için yürütme talimatı

Bu belge bir uygulama görevidir; yalnızca analiz veya plan üretmek yeterli değildir. Mevcut çalışma ağacını, Electron/Node sürümlerini, build ve paketleme yapılandırmasını, test altyapısını, dosya güvenliği yardımcılarını ve önceki paketleri incele. En küçük yeterli uygulamayı gerçekleştir. Testleri çalıştır ve kanıtları raporla.

- Başlangıçta `git status --short`, geçerli dal, HEAD, ilgili dosyaların ve özgün teslim ZIP'lerinin SHA-256 değerlerini kaydet. Kullanıcının mevcut commit edilmemiş değişikliklerini koru. Reset, stash, checkout ile üzerine yazma, clean, commit, push, release, uzak CI tetikleme yapma.
- `src/core/knowledge.ts`, `relations.ts`, `lifecycle-model.ts`, `lifecycle-state.ts`, `lifecycle.ts`, ilgili testler ve `docs/FOLIO-P001.md`, `docs/FOLIO-P002.md`, `docs/FOLIO-P003.md`, `docs/FOLIO-P003.1-RESULT.md` dosyalarını yerel depoda oku. P003.1'in düzeltmesinin mevcut olduğunu doğrula. Önceki sözleşmeleri geriye dönük değiştirme.
- Mevcut 121 birim ve 21 E2E testi son bildirilen referans sonuçlardır; başlangıç durumunu gerçek çalıştırmayla doğrula. Sayılar değişmişse nedeni raporla; başarısız başlangıç testlerini gizleme veya düzeltme adı altında kapsam dışı değişiklik yapma.
- Mevcut editör, kaynak koruma, atomik Markdown kayıt, merge, geçmiş, kurtarma, dosya izinleri ve MCP `baseHash` davranışları korunmalıdır. P001–P003.1 çekirdeklerine SQLite, Electron veya dosya sistemi import'u ekleme. Yeni modülleri ayrı tut. Özgün önceki paket arşivlerine dokunma.
- AI modeli, embedding, RAG, ağ bağlantısı, harici sunucu, kullanıcı hesabı veya Docker kurulumu zorunlu olmayacak. Testler gerçek müşteri verisi yerine geçici dizinler ve sentetik kayıtlar kullanmalı.
- Sürücü uyumluluğu engeli varsa aşağıdaki karar kapısını uygula; başka teknolojiye kendiliğinden geçme. Çalıştırılmayan veya başarısız kontrolleri geçti sayma. P004.2/P004.3'e başlama.

## 2. Onaylanan kararlar ve alt paket sınırları

Aşağıdaki 24 karar ürün seviyesinde onaylanmıştır. Hepsinin bu alt pakette tamamlanması istenmez.

| ID | Karar | Uygulama sınırı |
|---|---|---|
| D01 | İçeriksiz merkezi katalog + bağımsız Workspace hafızaları | P004.1 |
| D02 | Workspace birden çok izinli kaynak kökü içerebilir | P004.1 |
| D03 | Gömülü SQLite kalıcı hafıza | P004.1 |
| D04 | Öncelik `node:sqlite`, gerçek Electron uyumluluğuna bağlı | P004.1 karar kapısı |
| D05 | İlişkisel bütünlük alanları + kayıpsız JSON | P004.1 şema, P004.2 bütüncül kayıt |
| D06 | P001–P003.1 motor bağımsızlığı | Tüm alt paketler |
| D07 | Kaynak kimliği, konum ve içerik hash'i ayrı | P004.1 katalog; dosya çözümleme P005/P010 |
| D08 | Atomik işlemler, sessiz kayıp yok | P004.1 |
| D09 | Tek kontrollü yazma koordinatörü, beklenen revizyon | P004.1 temel/CAS, P004.2 yaşam döngüsü |
| D10 | Sürümlü şema, migrasyon, uyumsuz sürüm koruması, geri yükleme | P004.1 migrasyon emniyeti; P004.3 kullanıcı kurtarma |
| D11 | Açık ZIP/JSON/JSONL aktarım | P004.3 |
| D12 | Varsayılan yönetilen yerel hafıza | P004.1 |
| D13 | İsteğe bağlı taşınabilir hafıza | P004.1 konum temsili; P004.3 taşıma |
| D14 | Workspace'ler arası erişim varsayılan kapalı | P004.1 |
| D15 | Kalıcı hafıza ve indeks ayrımı | P004.1 sınır; P006 indeksler |
| D16 | Eksiksiz ve tutarlı P003 snapshot | P004.1 şema/okuma sınırı; P004.2 güvenilir snapshot |
| D17 | Tutarlı yedek ve doğrulanmış geri yükleme | P004.1 migrasyon ön yedeği; P004.3 ürün özelliği |
| D18 | Unutma, türetilmiş veri ve yedek politikaları ayrı | P004.1 kayıt temeli; P004.2/P004.3 uygulama |
| D19 | Dar IPC, parametreli SQL, güvenilmeyen import | P004.1 iç API güvenlik sınırı; P004.3 import, P009/P011 IPC bağlantısı |
| D20 | Şifreleme ilk sürümde zorunlu değil | P004.1 sürücü sınırı; şifreli mod sonraya |
| D21 | İndeksli erişim ve ölçülebilir kapasite | P004.1 temel benchmark; P006 sınırlı graf sorgusu |
| D22 | Harici servis veya AI zorunluluğu yok | Tüm alt paketler |
| D23 | Aktif DB için canlı çok cihazlı bulut senkronizasyonu yok | Tüm alt paketler |
| D24 | Üç denetlenebilir alt paket | P004.1, P004.2, P004.3 |

**P004.1 teslimi:** runtime uyumluluğu, Workspace/registry, kaynak kimliği, şema, iç depolama API'si, işlemler, yapısal referans bütünlüğü, migrasyon ve temel kapasite ölçümleri.

**P004.2:** eksiksiz snapshot üretimi ve güvenilir yaşam döngüsü entegrasyonu, bütüncül olay/revizyon kayıtları, unutma/silme uygulaması ve güvenli bağlam seçimi. **P004.3:** açık aktarım formatı, taşınabilir modun gerçek etkinleştirilmesi, tutarlı kullanıcı yedeği/geri yükleme ve güvenilmeyen arşivler. P004.1, P004'ün tümü tamamlanmış anlamına gelmez.

## 3. Mevcut sözleşme: değiştirilemeyecek dayanaklar

P003 ve P003.1 teslim arşivlerinin gerçek kaynaklarından:

- `KnowledgeUnit` ve `KnowledgeRelation`: ortak `knowledgeFields`; `id`, `context`, `conditions?`, `provenance`, `validity?`, `approval?`, `verification`, `evidence`. `claim`, `kind`, isteğe bağlı `entity`, `measurement`, `occurredAt` bilgiye; `type`, `source`, `target`, `explanation?` ilişkiye özgü. Katı Zod şemalarını genişletme. Mevcut `createKnowledgeUnit` / `createKnowledgeRelation` doğrulamalarını kullan.
- `SourceReference`: `ref`, `kind`, isteğe bağlı `revision` (`{sha256}` veya `{version}`). Markdown kanıtı ise sürümü zorunlu kılar; `startLine`, `endLine` bir tabanlı/dahil; `heading?`; `quote`, `role: supports | questions`. Kaynak sürümü bilgi revizyonuyla aynı değildir. Hash eşleşmesi kaynak içeriğinin gerçek doğrulanması değildir.
- `RelationEndpoint`: `{kind: 'knowledge' | 'entity', ref}`. Aynı id metni farklı türlerde bulunabilir. 13 yerleşik tür ve `createRelationCatalog(customTypes)` korunur. Özel türler `{id,name,direction}`; yerleşikler değiştirilemez; simetrik kayıt ters kopya gerektirmez. `queryRelations` ham doğrudan sorgudur, güvenilir güncel bağlam seçici değildir.
- `RevisionRef`: `{kind: 'knowledge' | 'relation', id, revision}`. `key` ve `logical` JSON tuple tabanlıdır; kimlikleri ayraçlarla birleştirerek çakışma yaratma. `Revision` payload, `observedAt?`, `binding?: {source,target}`, `change` (`initial`, `legacy`, `correction|metadata` + `previous`, `effectiveAt`) taşır. P003 tek kök ve tek ardıl zinciri bekler. `binding` sadece ilişki içindir; kaynak/hedef bilgi revizyonlarının opak kimlikleridir. Eksik binding'i kendiliğinden doldurma.
- `Snapshot` v1, `policy: strict`, `effectiveAsOf`, `knownAsOf`, `context`, `revisions`, `events`, `observations`, `checks`, `customTypes`, `forget`, `tombstones` taşır. `events` ve `observations` id uzayı ortaktır. `events`: `activate|revoke|review|accept`; accept binding, context ve isteğe bağlı authority taşır. `checks` belirli kesite/revizyona bağlı dış güven/koşul girdisidir; kullanıcı veya model beyanı yetki değildir. `forget` kaynak referansı bazlı `requested|removed`, `tombstones` revizyon referanslarıdır. `createSnapshot`, `serializeSnapshot`, `parseSnapshot`, `evaluateLifecycle`, `selectCurrentContext` mevcut davranışlarını korur.
- P003.1: önceki revoke veya kabul edilmiş supersession sonrası correction/metadata ardılları `PRIOR_LIFECYCLE_REVIEW` nedeniyle güvenilir seçim dışında kalır. Sıradan activate, güncel kanıt veya trusted kontrolü bu korumayı aşamaz. Eksik geçmişi veritabanı kendiliğinden tamamlayamaz.
- Zaman değerlerini özgün ISO biçimiyle kayıpsız sakla. Gün hassasiyeti ve saat dilimli an farklıdır. P003 `compare` semantiğini koru; SQL metin sıralamasını UTC kronolojisi veya karışık hassasiyet sırası olarak kullanma. Son revizyonu id'nin alfabetik sırasına veya dosya mtime'ına göre seçme.

## 4. Sürücü karar kapısı — önce gerçek runtime

Önce mevcut lockfile ve Electron build ayarlarından hedefleri çıkar. `node:sqlite` tercihi doğrudan Node CLI'da çalışıyor diye onaylanmaz.

1. Gerçek Electron ana/worker/utility çalışma ortamında (seçilen ayrı işlemde) `node:sqlite` yükleme, disk üzerinde DB oluşturma, prepared statement, transaction/rollback, reopen, foreign key, JSON desteği ve tutarlı yedekleme yeteneği için tekrarlanabilir smoke testi yaz. Host Node ile Electron `process.versions` ve `SELECT sqlite_version()` değerlerini ayrı raporla. Kullanılan SQLite sürümü, `PRAGMA compile_options`, FTS5 erişimi (ileriki paket için keşif) ve seçilen driver API'lerini kaydet. FTS5 eksikliği bu pakette zorunlu arama özelliği olmadığı için tek başına başarısızlık değildir.
2. Geliştirme runtime'ı yanında gerçek paketlenmiş uygulamada aynı DB smoke testini çalıştır. Mevcut hedef macOS/Windows/Linux ve mimarileri repo üzerinden doğrula. Yerel macOS arm64 mümkünse çalıştır; diğer platformları gerçek çalıştırmadıysan `NOT_RUN` olarak belirt. Sadece cross-build çalıştırmak native runtime doğrulaması değildir. Platform testlerini çalıştırılabilir hale getir; kullanıcı onayı olmadan uzak CI tetikleme. Tüm platform uyumluluğu doğrulanana kadar dağıtım onayı verme.
3. `node:sqlite` mevcut hedefte gerçekten uyumluysa onu seç; ilave npm bağımlılığı ekleme. Uyumlu değilse sürücü arayüzünü ve başarısızlık kanıtını teslim et, `better-sqlite3` için ABI/rebuild, lisans, paketleme, güvenlik ve SQLite sürümü değerlendirmesini sun. Bu alternatif için kullanıcı onayı olmadan yeni native bağımlılık veya Electron/Node yükseltmesi yapma. Bellek içi sahte sürücüyle kalıcı depolama kabulünü geçme.
4. SQLite WAL tercih edilirse gerçek motor sürümünde WAL-reset veri bozulması hatasının düzeltildiği doğrulanmalı (resmi SQLite sayfası: 3.51.3 ve sonrası, düzeltme backport'ları 3.44.6 ve 3.50.7; vendor patch varsa kanıtla). Sürüm/patch doğrulanamıyorsa P004.1 için rollback journal (`DELETE`) + `synchronous=FULL` güvenli varsayılanı kullan; WAL etkinleştirme. WAL uygun olsa dahi tercih gerekçesini ve checkpoint/yan dosya davranışını belgeleyerek seç. Journal ve synchronous ayarlarını gerçek bağlantıda doğrula; `OFF` veya `MEMORY` ile dayanıklılığı feda etme. Bu yeni teknik mikro karar, onaylanan SQLite ve veri bütünlüğü prensiplerinin uygulamasıdır.
5. Driver sınırı dar ve gerçekçi olsun (aç/kapat, parametreli sorgu, transaction, migration için gereken tutarlı kopya); birden fazla motor uygulama. DB erişimi renderer'da değil Node yetkili biriminde olmalı. Senkron driver işlemleri gerçek uygulamanın UI/main olay döngüsünü bloklamamalı; worker/utility process veya eşdeğer uygun izolasyonun smoke kanıtını üret. P004.1 arka plan servisi, yeni genel IPC veya MCP yüzeyi açmaz.

## 5. Workspace, merkezi katalog ve dosya sınırları

- Workspace kimliği kararlı, opak ve benzersizdir. İsim/konum değişimi kimliği değiştirmez. UUID benzeri güvenli yerel kimlik üretimi kullanılabilir. Aynı isim farklı kimlik olabilir. DB içinde kendi Workspace id'si ve şema sürümü bulunmalı; katalog ile açılan DB kimliği eşleşmezse işlem reddedilmeli.
- Merkezi katalog yalnızca Workspace kimliği, etiket, yönetilen depolama konumu, yerel ayarlar ve açık izinli kaynak kökü kayıtlarına işaret eden metadata taşımalı; iddialar, alıntılar, kanıt payload'ları, ilişkiler ve arama indeksi içermemeli. Kataloğun kendisi de yerel ve şema sürümlü olmalı. Merkezi katalog kaybı bağımsız Workspace DB'nin kaybı değildir. Bilinen güvenli yerel konumdan explicit yeniden kayıt işlemi mümkün olmalı; otomatik tüm disk taraması yapma.
- Varsayılan yönetilen konum mevcut Folio data-dir/portable profil kurallarına uygun, kullanıcı tarafından seçilmiş uygulama veri kökü altında `workspaces/<id>/memory.sqlite` veya eşdeğer bir düzen. Mevcut `FOLIO_DATA_DIR` ve portable profil semantiğini incele; gerçek kullanıcı profiline test yazma. Uygulama veri kökünü kaynak klasörün içinde kendiliğinden oluşturma. Proje klasörüne `.folio` yazma, `.gitignore` değiştirme. Taşınabilir konum modu metadata ile temsil edilebilir; aktifleştirme, transfer ve yedek formatı P004.3.
- Bir Workspace birden çok Root ID'ye sahip olabilir. Root fiziksel konumu yerel binding'dir, kalıcı kaynak kimliği değildir. Aynı klasör farklı Workspace'lerde yalnız açık kayıt ile bulunabilir; içerik otomatik paylaşılmaz. İzin kaydı ve fiziksel erişilebilirlik farklıdır. P004.1 kaynak okumaz; root kaydı otomatik dosya izni veya ajan erişimi vermez.
- DB handle workspace'e bağlıdır. Çağıran sağladığı rastgele path ile DB açamaz; onaylı yönetilen yol ve kimlik üzerinden aç. Mutlak/göreceli traversal, symlink, junction ve Windows UNC/drive-relative kaçışlarını olabildiğince platforma uygun canonicalization ile engelle; case-insensitive dosya sistemlerini dikkate al. Açma/oluşturma arasında path değişimi riskini belgeleyip doğrula; aynı işletim sistemi hesabındaki kötü niyetli süreçlere karşı mutlak güvenlik iddiasında bulunma. Güvenilmeyen ağ/paylaşımlı dosya sistemi veya bulut senkronize aktif DB kullanımını destekleme; otomatik tespit her zaman mümkün değildir, saptanabilenleri reddet ve sınırı bildir.
- Katalog ve Workspace DB ayrı transaction alanlarıdır. İki dosyada birden atomiklik varsayma. Oluşturma/yeniden kayıt akışında yarıda kalmış `pending`/orphan durumunu kurtarılabilir şekilde ele al; geçerli DB'yi silerek katalog tutarsızlığı düzeltme. Katalog kayıp DB'yi sessizce sıfırdan yaratmamalı.

## 6. Şema ve kayıt bütünlüğü

Aşağıdaki tablo grupları kavramsal zorunluluklardır; isimler ve fiziksel normalizasyon Codex'in belgelenmiş mikro kararı olabilir. Gereksiz framework/ORM yok. Şema metadata, SQLite `application_id`/`user_version` veya eşdeğeri ve sürüm kontrolü ile Folio'ya ait olmayan DB'leri ayırt et.

| Kayıt ailesi | Temel ilişki ve kural |
|---|---|
| Workspace metadata / roots | DB kimliği, root kimliği, binding metadata, izin durumu |
| Sources / source versions | Kararlı kaynak kimliği, kind, root id, göreceli path, sürüm türü ve değeri; hash içerik özelliğidir, kimlik değildir |
| Source locator bindings | P001 `(kind,ref)` ve sürüm adresini kayıpsız çözmeye yarayan açık Workspace içi eşleme; gerçek belge doğrulaması değildir |
| Entity registry | P001/P002 entity ref için açık, tipli yerel kayıt; yalnız ref/kimlik ve gerekirse metadata, eksik entity'yi ilişkiden uydurma |
| Logical records / revisions | `(kind,id)` ve `(kind,id,revision)` bileşik kimlik; immutable payload; önceki revizyon FK'si; tek kök ve tek ardıl; observed/effective zamanları aynen sakla |
| Relation types | Workspace'e özel katalog; yerleşik türler P002 ile aynı; var olan type anlam/yön değişikliğini sessizce yapma |
| Relation endpoint projections | Kaynak/hedef kind+ref; mantıksal hedefin varlığı; binding varsa her iki bilgi revizyonunun ilgili uçla eşleşmesi |
| Evidence projections | Bilgi/ilişki revizyonu ve ordinal/role; özgün payload'daki quote/adres korunur; tanımlı kaynak ve sürüme bağlanır |
| Lifecycle record foundations | Events, observations, checks, forget, tombstones için P003 v1 alanlarını kayıpsız saklayabilecek sürümlü şema ve anahtarlar; bütüncül kayıt/snapshot servisi P004.2 |
| Transaction metadata | Workspace başına monoton commit generation veya eşdeğer tutarlı kesit işareti; şema değişiminden ayrı |

### 6.1 Kanonik veri ve indeksler

- P001/P002 doğrulayıcılarının ürettiği JSON ve P003 revizyon zarfının özgün alanları korunur. Bir kayıt için JSON payload otoritatif anlam kaynağıdır; id, predecessor, uçlar, kaynak adresleri ve sorgu alanları bu doğrulanmış girdiden türetilmiş ilişkisel projeksiyonlar olarak aynı transaction içinde yazılır. Bu alanlar farklı bir API üzerinden bağımsız düzenlenemez. SQL okumalarında payload/projeksiyon uyuşmazlığı tespit edilirse güvenilir kayıt dönme; veri bütünlüğü hatası üret. JSON anahtar sırası semantik değişiklik sayılmaz.
- `NOT NULL`, `CHECK`, `UNIQUE`, uygun bileşik PK/FK ve her bağlantıda `PRAGMA foreign_keys=ON` (gerçekten açık olduğu test edilmeli) kullan. Nullable alanlarda SQLite unique NULL davranışına güvenme; revizyon kökü için uygun unique partial index veya eşdeğer transaction kontrolü. FK ve gerekli indeksler sorgulanabilir olmalı.
- Entity uçlarını knowledge uçlarıyla karıştırma. Aynı id metninin farklı türleri ayrı kalır. Polimorfik uçlar için gerçek FK uygulanabilirliği yoksa tür bazlı tablolar veya eksiksiz transaction doğrulaması + negatif testler kullan; sadece JSON içine yazıp bırakma. Başka Workspace'e FK, kayıt veya katalog taşması olmaz.
- Kaynak kimliği aynı içerikli iki ayrı belgeyi birleştirmemeli. Belge sürümlerinde `version` ile `sha256` farklı tipte değerlerdir. SHA-256 hexadecimal case normalizasyonu karşılaştırmada belgelenebilir ama payload değişmez. Root/relative path eşlemelerinde `..`, boş/absolut yol, platforma özel kaçışlar reddedilir; bu işlem içerik okumaz. Path yeniden binding işlemi explicit olmalı. Eski `(kind,ref)` ile kalıcı source id eşleşmesi açık olmalı, eski payload'ları dönüştürme. Kaynak veya sürümü eksik kanıt bu paketin strict kayıt API'sinde açık hata ile reddedilir; doğrulanmış içerik üretilmiş sayılmaz.
- Kanıt, önceki revizyon, ilişki ucu ve tarihsel olay referansları için cascade delete ile geçmişi sessizce silme. Fiziksel silme ve güvenli unutma P004.2/P004.3'tür. Ham veri okuma yalnız iç test/servis sınırındadır. P004.1 kullanıcıya ham unutulmuş içerik export'u veya güvenilir güncel bağlam sunmaz.
- Kalıcı kayıtlar ile yeniden üretilebilir indeksleri kavramsal ve API düzeyinde ayır. P004.1 kimlik, revizyon, root, source ve komşuluk için gerekli B-tree indeksleri kurar. FTS, embedding, graf gezinti/önbellek motoru geliştirme. İndekslerden veri kaynağı olarak yararlanma.

### 6.2 Minimal iç depolama API'si

Adlar öneridir, davranışlar zorunlu: katalog create/register/list/open/close, Workspace create/open/close, root/source/version/locator/entity kaydı, custom relation type kaydı, tipli bilgi/ilişki revizyonunun atomik eklenmesi ve exact-id okuması, kontrollü batch, beklenen revizyon kontrolü, indeksli ham komşuluk erişimi (veya yalnız komşuluk repository altyapısı; benchmark için gerekli), schema/integrity raporu.

- P001/P002 doğrulama fonksiyonlarını yeniden kullan; P003 revizyon zarfı için uyumlu doğrulama yap. `createSnapshot` tüm koleksiyonun referans doğrulaması için fixture ve ileriki entegrasyon oracle'ı olarak kullanılır. P004.1'in dar batch doğrulaması P003'ün tüm yaşam döngüsü semantiğini uyguladığını iddia etmemeli. Tam geçmiş gerektiren olay/check kayıtlarını P004.2 dışı genel yazma API'si olarak açma; şema ve sentetik round-trip fixture testi yeterli. Olay ve gözlemlerde ortak id uzayı, binding ve check/tombstone referansları şemada veya transaction kontrollerinde korunmalıdır. `createSnapshot` kontrolünden geçmek gerçek kaynak/otorite ve bütün geçmişin mevcut olduğunu kanıtlamaz.
- Uygun olmayan veri bir transaction'ın tamamını reddetmeli; kısmi kayıt kabulü veya sessiz upsert yok. İlk seed fixture'ları gerekli referansları sıralı veya tek transaction içinde eklemeli. Legacy kayıtların bilgi/olay geçmişini uydurma.
- İç exact lookup ve komşuluk sorgusunu `raw`/`structural` olarak işaretle; `queryRelations` davranışını değiştirme. Reddedilmiş ve tarihsel ilişkiler ham kayıtta bulunabilir. Ajan bağlamı API'si oluşturma. Güven/onay alanları veri olarak korunur, yetki verilmiş sayılmaz.

## 7. Atomik işlem, koordinatör ve hata davranışı

- Workspace başına tek yetkili yazma koordinatörü. P004.1 tek uygulama süreci içindeki writer queue/owner'ı ve ayrı süreçten eşzamanlı erişime karşı DB düzeyindeki korumayı test eder. Salt bellek kilidi yeterli değildir. Transaction başlangıcında gerekli kilidi al (`BEGIN IMMEDIATE` veya eşdeğeri); beklenen revizyonu/başlığı ve generation'ı aynı transaction içinde karşılaştır. İki ayrı SQLite bağlantısının stale aynı başlıktan yazmasında birinin reddedilmesi gerekir. İkinci süreç için açık busy/conflict veya kontrollü tekrar deneme; sınırsız retry yok. Commit sonrası yanıt kaybolursa tekrar çağrı eski revizyonu sessizce ezmemeli.
- Append-only revizyon. Aynı revision id ile farklı payload reddedilir. Aynı payload tekrarının idempotent kabulü veya duplicate olarak reddi açıkça belgelenir; ikisinde de yeni kayıt ve değişiklik kaybı yok. Yeni revision önceki head'i açıkça belirtir. Fork oluşumu, kök çoğalması, predecessor yokluğu, self-loop ve yanlış tür/kimlik reddedilir. Gerçek zaman sırası P003 karşılaştırma kurallarıyla korunur.
- Başarı yalnız COMMIT sonrasında bildirilir. Doğrulama hatası, constraint, disk I/O, busy, işlem ortasında fırlatılan hata veya cancellation rollback üretmeli; failed commit sonrasında connection state temizlenmeli. Uygulama kapanışında kaynaklar serbest kalmalı. DB açılmadan önce yanlış/bozuk dosya durumunda hata ver; otomatik truncate/reset/recreate yapma.
- En az şu hata ailelerini makinece ayrıştırılabilir kod veya tip olarak sun: NOT_FOUND, WORKSPACE_MISMATCH, ACCESS_DENIED/UNSAFE_PATH, SCHEMA_UNSUPPORTED, VALIDATION_FAILED, REFERENCE_MISSING, REVISION_CONFLICT, BUSY, IO_ERROR, INTEGRITY_ERROR, DRIVER_UNAVAILABLE (isimler öneridir). Log'larda iddia, alıntı, SQL bind içeriği, token veya hassas yol sızdırma; gerektiğinde redakte et.
- Okuma işlemlerinde birden çok tablodan birlikte sonuç gerekiyorsa tek read transaction/consistent generation kullan. P004.2 için gerekli kesit sınırı hazırlanır, fakat P003'e kısmi snapshot gönderme. Bir `head` kaydı yalnız revizyon zincirinin son kaydıdır; zamansal olarak geçerli karar anlamına gelmez.

## 8. Migrasyon ve kurtarma temeli

- İlk sürüm şemasını açık numaralı, sıralı ve tekrar çalıştırılabilir migration dosyalarıyla oluştur. Boş DB create ile mevcut DB open ayrılmalı. `user_version` veya eşdeğer kayıt migration ile atomik ilerler. Bilinmeyen/gelecek sürüm, yabancı DB veya yanlış Workspace id'sinde güvenli reddetme; downgrade yok. Var olan DB'yi tanımadan journal veya şema ayarlarını değiştirme.
- Mevcut DB'yi değiştirici migration öncesinde seçilen driver'ın güvenilir backup API'si ya da yazıcıların durdurulduğu ve tutarlı olduğu kanıtlanmış kapalı DB kesiti ile ön yedek oluştur. Açık WAL DB'nin sadece ana dosyasını kopyalama. Kopya bütünlüğü, `integrity_check`, `foreign_key_check`, kimlik ve şema sürümü ile doğrulanmalı. Başarısız yedek alınırsa migration başlamaz. Yedek de hassas veri içerir; güvenli yerel konum ve dar izinler.
- Migration transaction'ı içinde hata enjeksiyonu yap; önceki kayıtlar ve sürüm korunmalı. Oluşturulan yapay eski sürüm fixture'ı ile migration mekanizmasını test et; gerçek üretim geçmişi yoksa uydurma. Başarısız migration sonrası otomatik boş DB açma veya otomatik eski yedek üzerinden kullanıcının yeni verisini ezme yok. P004.1 teknik geri dönüş yolu ve doğrulama testini sağlar; kullanıcı arayüzlü restore/export P004.3.
- Şemayı açılışta ve kontrol noktalarında doğrula; çok büyük DB'de tam integrity taramasının maliyetini ölç ve hata varsa normal veri sunma. Veri dosyasının değiştirilmiş olabileceği ihtimali için uygulama seviyesinde projeksiyon/payload kontrolü; bütünlük checksum'u kimlik doğrulama veya imza değildir.

## 9. Güvenlik ve kapsam disiplini

- Prepared statements ve bağlanan parametreler; dinamik tablo/kolon adı gerekiyorsa sabit allowlist. SQL string birleştirme ile kullanıcı girdisi çalıştırma. DB extension yükleme ve genel SQL konsolu/API açma. DB dosyası veya raw handle renderer/MCP'ye verilmez. Yeni genel amaçlı IPC kanalı açılmaz. İç API'nin girdi doğrulamasını test et.
- İşletim sistemi destekliyorsa veri dizini ve dosyalar için dar izinler (POSIX 0700/0600 veya eşdeğeri). Windows ACL davranışını gerçekte test edilmeden garanti etme. SQLite şifresizdir; aynı OS kullanıcısının dosya okuması engellenmeyebilir. Uygulama yetki sınırı, kriptografik izolasyon değildir. SQLCipher, keychain, şifreli yedek, kendi şifreleme algoritması bu pakette yok.
- Kullanıcının kaynak belgelerine, proje klasörlerine ve Git ayarlarına dokunma. `.folio` dizinini proje altında otomatik yaratma. Hassas hafıza DB, -wal/-shm, yedek, test dump ve gerçek kullanıcı verisi Git teslimine eklenmez. Testler temiz temporary profile'da. ZIP içeriğinde yalnız sentetik fixture ve teknik teslimler.
- P003 forget/tombstone kayıtlarının temsil edilebilmesi, unutma uygulandı demek değildir. P004.1 public export, public raw read, geçmiş sorgu veya geri yükleme özelliği sunmaz. P004.2/P004.3 unutma filtresi, fiziksel uygulama ve yedek politikaları için gereken tasarımı tamamlar; fiziksel güvenli silme garantisi verilmez.

## 10. Performans doğrulaması

Önceden onaylanan kapasite yaklaşımına göre iki zorunlu sentetik veri seviyesi:

| Seviye | Mantıksal bilgi | Mantıksal ilişki |
|---|---:|---:|
| S | 1.000 | 5.000 |
| M | 10.000 | 50.000 |

Her iki seviyede geçerli ve bağlı payload, açık source/version, var olan uçlar, bir miktar geçmiş revizyon ve farklı derece dağılımı üret. Üretim DB API'si üzerinden test et; doğrudan SQL seed ayrı raporlanabilir fakat API'nin doğrulama/yazma maliyetini gizlememeli. Tek bir büyük transaction ile doldurma süresi ile normal küçük commit süresi ayrı ölçülsün. Mümkünse yoğun bağlantılı bir düğüm de dahil et.

- Her seviyede DB ve journal boyutu, başlangıç/seed süresi, reopen, en az 200 exact-id okuma, 200 sayfalı ham komşuluk okuma, 100 küçük atomik yazma; p50/p95, en yüksek süre, işlem sayısı ve hata sayısı. Donanım, OS, runtime/SQLite sürümü, journal/synchronous, sıcak/soğuk cache koşulları, batch/page boyutu, örnek sayısı ve RSS ölçüm yöntemini kaydet.
- Önceki öneri hedefleri: exact lookup p95 <20 ms; doğrudan komşuluk (ör. 100 kayıtlık sınırlı sayfa, sıralaması belirli) p95 <100 ms; küçük transaction p95 <100 ms. Bunlar henüz ölçülmüş SLA değildir. Aşıldığında gerçek sonuçla birlikte neden ve düzeltme önerisi raporlanır; fonksiyonel kabulden ayrı performans durumu gösterilir, hedef tutmadığında koşulsuz performans onayı verme. Birden fazla revizyon/olay içeren fixture ölçümünü dahil et. L/XL (100k/500k ve 1M/5M) bu pakette isteğe bağlıdır; çalıştırılmadıysa açıkça belirt.
- `EXPLAIN QUERY PLAN` veya eşdeğeri ile exact-id, predecessor ve iki yönde komşuluk indekslerinin gerçekten kullanıldığını göster. Her okumada tüm DB'yi JS belleğine alıp Zod ile yeniden parse etme. P004.2 tam snapshot referans yaklaşımı bu gereksinimle çelişmez; o özel işlem ayrı ölçülür. Grafik çok adımlı traversal P006; ham tek adımlı komşuluk sorgusu sınırlı sayfalı ve deterministik sıralı olmalı. Symmetric iki uçtan aynı satırı döndürür, çift sayılmaz.

## 11. Kabul senaryoları (30 zorunlu davranış)

Her satır için otomatik test adı, komut, gerçek sonuç ve varsa sınır yaz. Platform/arıza koşulu yerelde üretilemiyorsa NOT_RUN + neden; kabul edilmiş sayılmaz. Uygulama testi ve statik kontrol ayrıdır.

| ID | Senaryo | Beklenen sonuç |
|---|---|---|
| A01 | Başlangıç ve son regresyon | Mevcut test/build/E2E davranışı korunur; özellikle P003.1 yedi regresyon testi ve T13 |
| A02 | Electron gerçek runtime driver smoke | Disk DB create/write/read/rollback/reopen, driver ve SQLite sürüm kanıtı |
| A03 | Paketlenmiş uygulama runtime smoke | Yerel desteklenen hedefte gerçek packaged runtime çalışır; diğer hedefler matriste NOT_RUN ise öyle kalır |
| A04 | AI/ağ/ek servis gerektirmeyen çalışma | Anahtar, model, servis yokken testler geçer; ağ izolasyonu uygulanmadıysa raporla |
| A05 | Workspace oluştur, yeniden aç | Kimlik sabit, kalıcı kayıtlar korunur |
| A06 | Merkezi katalog içerik ayrımı | İddia/kanıt/ilişki katalogda bulunmaz |
| A07 | Katalog kaybı veya yarım oluşturma | DB korunur, açık yeniden kayıt/kurtarma; sessiz kayıp yok |
| A08 | İki Workspace ve aynı kayıt id'leri | Veri, type catalog, root ve source birbirine sızmaz; yanlış DB id reddedilir |
| A09 | Çoklu kaynak kökü | Bir Workspace birden çok root saklar; izin/konum karışmaz |
| A10 | Yönetilen konum | Kaynak proje ve .gitignore değişmez; geçici test profili kullanılır |
| A11 | Unsafe path / symlink / yanlış root | Klasör dışı erişim veya DB açma reddedilir; platform sınırlamaları raporlanır |
| A12 | Aynı hash, ayrı kaynak | Kaynak id'leri ayrı, sürümler kayıpsız; hash tek başına kimlik olmaz |
| A13 | Kaynak sürümü ve locator | version/sha256 ayrımı, root-relative binding, eski ref ve özgün payload korunur |
| A14 | Bozuk JSON / hatalı şema | Kayıt reddedilir; P001/P002 doğrulama davranışı korunur |
| A15 | Kayıpsız bilgi/ilişki round-trip | Koşullar, kapsam, kanıt, zaman, köken, onay, verification ve özel türler semantik olarak aynı |
| A16 | Eksik kaynak/sürüm veya ilişki ucu | Atomik hata; hayali kaynak/entity oluşturulmaz |
| A17 | Tipli uçlar ve binding | Aynı id'li entity/knowledge ayrımı; yanlış binding veya başka kayıt revizyonu reddedilir |
| A18 | Katalog ve simetrik ilişki | Yerleşik değiştirilemez; özel tür izolasyonu; iki uçtan ham erişim, çift kayıt yok |
| A19 | Revizyon zinciri ve opaque id | Tek kök/ardıl; eksik predecessor, fork, yanlış tip ve duplicate çelişkisi reddedilir |
| A20 | Kaynak/olay/check/tombstone temel şeması | Sentetik P003 v1 fixture ile alanlar ve referanslar kayıpsız temsil edilir; event/observation id çakışması reddedilir |
| A21 | Stale revision ve iki bağlantı yarışı | Bir commit, diğeri conflict/busy; kayıp veya çift head yok |
| A22 | Batch ortasında doğrulama/SQL hatası | Tam rollback; generation ve tüm projeksiyonlar değişmez |
| A23 | Gerçek subprocess kill ve yeniden açma | Commit edilmemiş işlem görünmez, commit edilmiş önceki işlem korunur; bütünlük kontrolü geçer |
| A24 | Disk/IO hatası veya busy | Hata açık; sahte başarı, sonsuz retry veya otomatik DB reset yok. Gerçek veya deterministik fault injection ayrımı belirtilir |
| A25 | Migration ve rollback | Eski fixture yükselir; hata enjeksiyonunda eski sürüm ve içerik korunur; ön yedek doğrulanır |
| A26 | Gelecek şema / yabancı DB / bozuk DB | Mutasyon yok; otomatik boş DB oluşturulmaz |
| A27 | Payload ve ilişkisel projeksiyon uyumsuzluğu | İç bütünlük hatası; güvenilir veri olarak sunulmaz |
| A28 | SQL injection ve yetkisiz yüzey | Girdi veri olarak kalır; renderer/MCP'ye raw SQL/DB handle yok, içerik log sızıntısı yok |
| A29 | S ve M kapasite ölçümleri | Gerçek benchmark ve indeks planı, hedef aşımları açık; tüm kayıtları her lookup'ta yükleme yok |
| A30 | Kapsam sınırı ve tekrar açma | Depolama API'si hamdır; P003 güncel bağlam/snapshot veya forget başarısı iddia edilmez; kapat/aç sonrası tutarlılık, önceki paketler ve arşivler korunur |

## 12. Teslimatlar ve sonuç raporu

Önerilen dosya yerleşimi: Node/Electron yetkili tarafında `memory/` veya mevcut repo mimarisine uygun bir modül; ayrı sürücü, şema/migration, Workspace registry, repository, transaction coordinator, source registry; testler mevcut Vitest/Playwright altyapısında. Saf core dosyalarını değiştirmek yerine yeni modüller. Dosya isimleri Codex tarafından gerekçesiyle seçilebilir.

- `docs/FOLIO-P004.1.md`: gerçek mimari, tablo ve indeks sözleşmesi, kanonik JSON/projeksiyon politikası, API, migration, journal seçimi, path/Workspace güvenlik sınırı, hata sözleşmesi, kapanış ve gelecek paketler. D01–D24 izlenebilirlik matrisi.
- `docs/FOLIO-P004.1-RESULT.md`: başlangıç/son testler, 30 kabul senaryosu matrisi, driver karar kapısı ve gerçek platform matrisi, S/M benchmark ham sonuçları, failure injection ve crash recovery kanıtları, migration ve backup kanıtı, önceki paket SHA-256 karşılaştırması, değişen dosyalar, kalan riskler, mikro kararlar. Ayrı ayrı PASS/FAIL/NOT_RUN; tamamlanmayan hedefleri gizleme. Yeni bağımlılık ve lisans durumu. Yerel testler ile cross-platform yayın onayı ayrılır.
- `docs/memory/STATUS.md`: mevcut doküman biçimini koruyarak P004.1 durumunu ve P004.2/P004.3 açık konularını güncelle.
- `teslimler/FOLIO-P004.1.zip`: değişen/yeni kaynaklar, testler, SQL migration ve sentetik fixture'lar, ilgili package/build config değişiklikleri (varsa), teknik sözleşme, sonuç raporu, benchmark ve smoke test çıktıları, **P003.1 dahil başlangıç çalışma ağacına göre** uygulanabilir değişiklik farkı. Yeni dosyaları patch dışında bırakma; patch'i kopya başlangıç ağacında uygula ve dosyaların eşleştiğini doğrula. Özgün önceki teslim arşivlerini değiştirme. ZIP içindeki dosya listesi ve SHA-256, arşiv bütünlük testi. Gerçek müşteri/veri dosyası, kişisel yol ayrıntıları, secret, node_modules, canlı DB/WAL veya gereksiz binary yok.
- Doğrulama: mevcut `npm test`, `npm run build`, `npm run test:e2e` ve ek driver/smoke/benchmark/migration testleri. Paketlenmiş smoke için gerçek repo komutlarını kullan; başarısız/eksik target'ları listele. Önceki testlerin silinmediğini veya zayıflatılmadığını göster. Mümkünse çevrimdışı çalışma sınamasını ayrıca yap.

## 13. Kesinlikle kapsam dışı

P004.2/P004.3 uygulaması; tam güvenilir snapshot/context API'si; otomatik karar veya ilişki çıkarımı; yetkili yeniden etkinleştirme protokolü; gerçek dosya izleme/parse/arama; FTS5 indeksi, embedding, RAG, AI adaptörleri; MCP değişiklikleri ve dış ajan yetkilendirmesi; gelişmiş kullanıcı UI/IPC; `.folio` paket formatının gerçek import/export'u; fiziksel forget/purge, geçmiş yedeklerin temizlenmesi; SQLCipher ve anahtar yönetimi; çok cihazlı senkronizasyon; kurumsal RBAC; grafik görselleştirme; başka DB motoru implementasyonu. P004.1 gerçek yerel depolama temelidir, tamamlanmış Folio Context değildir.

## 14. Teknik referanslar ve mikro kararlar

Bu bağlantılar uygulama sürümünün gerçekten desteklediği API'leri doğrulamak içindir; en yeni dokümandaki API mevcut Electron'da varsayılmaz.

- Node SQLite: https://nodejs.org/api/sqlite.html
- SQLite foreign key ve pragma: https://sqlite.org/foreignkeys.html ve https://sqlite.org/pragma.html
- SQLite WAL (WAL-reset bug dahil): https://sqlite.org/wal.html
- SQLite online backup: https://sqlite.org/backup.html
- Electron process model / utility process: https://www.electronjs.org/docs/latest/tutorial/process-model ve https://www.electronjs.org/docs/latest/api/utility-process
- Electron native modules / security: https://www.electronjs.org/docs/latest/tutorial/using-native-node-modules ve https://www.electronjs.org/docs/latest/tutorial/security

Bu pakette seçilen teknik mikro kararlar: driver uyumluluğunun gerçek runtime kapısına bağlanması; WAL yama koşulu ve rollback journal fallback; yönetilen DB konumu; strict referans reddi (karantina yerine); doğrulanmış payload'dan aynı transaction'da üretilen ilişkisel projeksiyon; P004.1'de ham iç API ve yaşam döngüsü tablolarının temelinin hazırlanması; sınırlı ölçümlerin aday performans hedefleri olarak tutulması. Bunlar onaylanan D01–D24 kararlarını uygulamaya çevirmek içindir; sonradan kullanıcı onayı olmadan şifreleme, alternatif native sürücü, yeni runtime, senkronizasyon, nihai import formatı veya yeni ajan erişim yüzeyi kararı alınamaz.

**Bitirme kuralı:** Bu alt paketin uygulamasını ve kanıtlarını teslim et. Engelleri açıkça belirt. P004.2'ye geçme; bağımsız inceleme ve kullanıcı onayını bekle. Commit/push/release yapma.
