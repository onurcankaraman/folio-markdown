# FOLIO-P004.2 — Memory Integrity / Kalıcı Hafıza Bütünlüğü

**Revizyon:** 1.0  
**Durum:** Kullanıcı onaylı mimari kararlar üzerinden geliştirmeye hazır  
**Ön koşul:** P001, P002, P003, P003.1 ve yerel kapsamda onaylanan P004.1  
**Paket sınırı:** P004'ün ikinci alt paketi  
**Hedef:** Mevcut SQLite hafızasını eksiksiz tarihsel değerlendirme, güvenli bağlam seçimi, atomik hafıza komutları ve kontrollü unutma işlemleriyle güvenilir bir hafıza hizmetine dönüştürmek. Modelden, AI sağlayıcısından ve ağdan bağımsız kalmak.

## 1. Codex yürütme talimatı

Bu belge bir uygulama görevidir. Sadece analiz, mock veya geliştirme planı üretme. Mevcut kodu incele, en küçük yeterli uygulamayı yap, gerçek testleri çalıştır ve kanıtları teslim et.

- Başlangıçta geçerli dal, HEAD, `git status --short`, kaynak ve test dosyalarının SHA-256 değerlerini, özgün teslim arşivlerinin özetlerini kaydet. Yerel değişiklikleri ve mevcut dalı koru. Reset, stash, clean, üzerine checkout, commit, push, release veya uzak CI tetikleme yapma.
- `src/core/knowledge.ts`, `relations.ts`, `lifecycle-model.ts`, `lifecycle-state.ts`, `lifecycle.ts`, `memory/driver.ts`, `paths.ts`, `registry.ts`, `repository.ts`, `schema.ts`, `memory/migrations/001.ts`, `002.ts`, ilgili testler ve P001–P004.1 teknik sözleşmeleri/sonuçlarını oku. P003.1 korumasının varlığını doğrula.
- Başlangıç referansı Codex raporundaki 150/150 birim, 21/21 E2E, başarılı build ve yerel P004.1 A01–A30'dur. Gerçek başlangıç çalıştırmasıyla doğrula; farklılık veya başarısızlığı raporla. Önceki testleri silme/zayıflatma, önceki arşivleri veya teknik sözleşmeleri geriye dönük değiştirme.
- P001–P003.1 saf çekirdekleri SQLite, Electron, dosya sistemi veya yeni bağımlılığa bağlama. Mevcut veri formatları, fonksiyon davranışları ve P004.1'in ham API sözleşmeleri normal kayıtlar için geriye uyumlu kalmalı. Yeni güvenli hizmeti ayrı modüllerde kur; gerekli depolama iç değişikliklerini açıkla.
- P004.1'de seçilen `node:sqlite`, DELETE journal, `synchronous=FULL`, `foreign_keys=ON`, `trusted_schema=OFF`, parametreli SQL ve utility/worker sınırı korunur. Electron/Node yükseltme veya yeni bağımlılık yok. Renderer, preload, MCP, editör, dosya izinleri ve `baseHash` davranışı değişmez. Gerçek profil veya müşteri verisiyle deneme yapma.
- Windows/Linux çalışma zamanı henüz NOT_RUN. macOS arm64 yerel kapsam ile dağıtım onayını ayrı tut. Paketlenmiş runtime'da gerçek yeni hizmeti smoke test et; bu da UI entegrasyonu veya yayın onayı değildir.

## 2. Onaylanan 16 karar ve izlenebilirlik

| ID | Karar | Bu pakette beklenen karşılık |
|---|---|---|
| D01 | Hibrit olay modeli | Revizyon, olay, gözlem, kontrol kaydı ve geçmiş birlikte |
| D02 | Tek otoritatif hafıza | Kanonik JSON + doğrulanmış projeksiyon; türetilmiş sonuç otorite değil |
| D03 | Atomik hafıza işlemleri | Ortak generation CAS ve tek transaction |
| D04 | Eksiksiz snapshot | Workspace'in tam geçmişi tek okuma kesitinde |
| D05 | Çifte doğrulama | SQLite, projeksiyon ve P003.1 createSnapshot |
| D06 | Güvenli bağlam | Ayrı güvenli API; ham sorgu ajan bağlamı değil |
| D07 | Belirsizlikte güvenli davranış | Eksik/çelişkili girdilerde fail closed |
| D08 | Güven sınırı | Kaydedilmiş trusted/authority beyanı gerçek yetki değildir |
| D09 | Revizyon güvenliği | PRIOR_LIFECYCLE_REVIEW ve tarihsel bağlar korunur |
| D10 | Kontrollü unutma | Talep, engelleme, etki, purge, doğrulama |
| D11 | Çok kaynaklı bilgi | Kalan kanıt ve içerik ayrı değerlendirilir; otomatik güven yok |
| D12 | Yedek sınırı | Eski kopyaların yönetimi P004.3; burada risk görünür |
| D13 | Ölçeklenebilirlik | Tam snapshot referans; kısmi optimizasyon P006 |
| D14 | Geriye uyumluluk | P001–P004.1 sözleşmeleri ve regresyonları |
| D15 | Model bağımsızlığı | AI, embedding, ağ, harici hizmet yok |
| D16 | Kapsam disiplini | Portability, MCP, UI, öğrenme, arama motoru yok |

P004 üst mimarisinin 24 kararı yürürlüktedir. P004.2 onların yerine geçmez. P004.3 açık paket, güvenli import/export, yedek/restore ve portable mod; P005 kaynak okuma; P006 arama ve optimize edilmiş graf; P009 gerçek ajan yetkilendirmesi; P010 izleme; P011 UI; P012 dağıtım/kalite kapsamındadır.

## 3. Mevcut uygulamanın bağlayıcı teknik gerçekleri

P004.1 teslim arşivindeki gerçek sözleşmeler esas alınmıştır:

- `registry(profile,'create'|'open')`, `catalog.open(id)` ve `Workspace = ReturnType<typeof repository>`; ayrı Workspace SQLite, merkezi içeriksiz katalog, managed varsayılan, portable henüz temsil seviyesinde. Şema `application_id=0x464f4c4d`, `user_version=2` (katalog v1). `inspect` SQLite DDL tanımlarını da kesin karşılaştırır. Migrasyon gerekirse header kontrolü, expected DDL, initialize, inspect, migrate, openExisting ve testleri birlikte ele al; v1/v2 giriş yollarını koru.
- `batch(expected, commands, signal?)` mevcut komutları: root/source/rebind/version/locator/entity/type/append. Tek yazıcı koordinasyonu, `BEGIN IMMEDIATE`, workspace generation ve `expectedHead` birlikte uygulanır. `rawExact`, `rawRegistry`, `rawNeighbors`, `integrity`, `generation` ve `close` mevcuttur. Ham komşuluk tarihsel ve reddedilmiş ilişkileri döndürür. 1–100 limit, deterministik BINARY id/rev sırası, offset ve symmetric tekilleştirme normal kayıtlar için değişmez.
- `records` + `revisions.body` kanonik zarf; `endpoints`, `evidence`, kolonlar projeksiyondur. `signals` event/observation ortak ID alanı; `acceptance_bindings` bağlanmış ilişki uçlarına FK; `controls` check/tombstone; `forget_requests` format/ref. P004.1'de bu son tablolar genel olay/unutma API'sine bağlı değildir; doğrudan SQL test fixture'ı üretim yazma API'si sayılmaz. Cascade yoktur.
- `RevisionRef={kind:'knowledge'|'relation',id,revision}`; tuple `key()`/`logical()` kullan; ayraçlı birleşimle kimlik çakışması yaratma. `Revision` payload, observedAt?, binding?, change(initial/legacy veya correction/metadata + previous/effectiveAt) taşır. P003 tek kök, tek ardıl zinciri ister. Relation binding opak bilgi revizyon kimlikleridir. `SourceReference` kanıt sürümü ile bilgi revizyonu farklıdır. Kaynak sürümü `{version}` veya `{sha256}`; hash karşılaştırması lowercase, JSON özgün değerini korur.
- `Snapshot` v1, strict, `effectiveAsOf`, `knownAsOf`, `context`, `revisions`, `events`, `observations`, `checks`, `customTypes`, `forget`, `tombstones`. `Event` activate/revoke/review/accept; accept yalnız SUPERSEDES, bağ, kapsam, tarih ve isteğe bağlı authority. `observations` kaynak sürümü + observedAt + current/changed/missing/inaccessible/archived. `checks` revizyon ve tam kesite bağlı trusted/conditions; P003 v1 check'te bağımsız kayıt zamanı yok. `forget` yalnız Markdown kind/ref ile requested/removed, tombstone revizyon referansıdır. `createSnapshot`, `evaluateLifecycle`, `selectCurrentContext` mevcut saf davranışlarını koru.
- P003.1 `requireLifecycleReview` eski revoke veya kabul edilmiş/eksik tarihli supersession sonrası ardıllarda `PRIOR_LIFECYCLE_REVIEW` üretir; sıradan activate/olumlu check bunu aşmamalı. Özgün olay ve revizyonu kaybetmeden koru. `selectCurrentContext` yalnız uygun kayıtları seçer; ham değerlendirici history/review/impacts/forgetPlan da döndürür, bunlar ajan çıktısı değildir.
- P003 `compare` karma gün/saat hassasiyetinde undefined döndürür; offset ve kesirli zaman semantiğini koru. SQL ORDER BY veya mtime'dan kronolojik anlam üretme. As-of kesitler çağıran tarafından açıkça verilmeli; otomatik Date.now kullanımıyla deterministik çekirdeği bozma.

## 4. Hedef mimari ve API sınırı

```text
Future UI / MCP / internal callers (bu pakette bağlantı yok)
       | dar, güvenli domain API
Memory Integrity Service (yeni; trusted utility/worker)
  |-- Memory Commands / revision & event validation
  |-- Full Snapshot Builder / Integrity Validator
  |-- Trust Input Boundary / Context Gate
  |-- Forget Planner / Block / Purge / Verify
       | aynı transaction koordinatörü
P004.1 Storage Repository & node:sqlite
       | Workspace başına SQLite
P001–P003.1 saf çekirdekleri: hizmet bunları çağırır; ters bağımlılık yok
```

API adları öneridir; repo yapısına uyarlayabilirsin. En az şu yetenekleri açık tipli ve dokümante edilmiş olarak sun: `applyMemoryCommands(expectedGeneration, commands, trustedExecutionContext, signal?)`, `buildFullSnapshot(cut)` (yalnız iç denetim), `evaluateMemory(cut, trustedExecutionContext)`, `selectTrustedContext(cut, trustedExecutionContext)`, `requestForget`, `planForget`, `applyForget`, `verifyForget`. İlgili sonuçlar workspace id + generation + cut + yapılandırılmış durum/hata taşımalı. Snapshot ve ham kayıtlar privileged internal yüzeydir; gelecekteki renderer/MCP'ye hazır güvenli çıktı olarak sunma. Raw DB/SQL/driver handle dışarı açma. Hizmet bağlantıyı kendi workspace sınırından alır; çağıranın gönderdiği path/DB handle veya başka workspace id üzerinden yetki devri yok. Hata/log içeriğine claim, quote, dosya yolu, hassas SQL parametresi ve serbest metin kopyalama.

## 5. Atomik domain yazmaları ve şema evrimi

- Mevcut command setini güvenli iç uygulamada yeniden kullan; yeni command'lar olay, kaynak gözlemi, dış güven kontrolü, unutma/tombstone için dar şemalı ayrı işlemler olsun. Atomik batch kaynak, entity, özel tür, bilgi, ilişki, revizyon, event ve gözlemi birlikte kaydedebilsin. Referanslar aynı workspace içinde mevcut veya aynı batch'te uygun sırada olmalı. SQL değerleri parametreli, DDL yalnız sabit migration kodu.
- Bir `BEGIN IMMEDIATE` altında generation doğrula, beklenen head'i kontrol et, değişiklikleri uygula, commit öncesi bütün domain aday kesitini doğrula, tek generation artışı ile commit et. Yeni servis içinde `batch()` açıp ikinci transaction ile olay yazma; mevcut transaction sahibi/işlem yürütücüsünü içeride ortaklaştır. Hata, cancel, stale generation, SQL, disk veya semantik hata tümünü rollback eder. Başarı yalnız commit sonrası. İç içe/reentrant işlem reddi ve cross-process BUSY korunur. Sinyal senkron SQL'i kesemez; sınır noktalarında denetlenir.
- Normal revizyon/olaylar append-only; duplicate id aynı içerik olsa bile sessiz overwrite yok. `signals` event/observation ortak benzersiz id; `controls` ve `forget_requests` için yinelenen/çelişen kayıt davranışını açık tanımla; olumlu ve olumsuz bağımsız check'leri tek satıra indirme. Kabul binding'ini relation'ın kayıtlı bağlarıyla tam eşleştir; event.authority ref/context/binding/effectiveAt uyumsuzluğunu reddet veya güvenilirliği olmayan olarak açıkça karantinaya al. Yetki olmadan pozitif accept/activate güvenilir sonuç üretmez. Revocation gibi negatif/koruyucu kayıtları yok sayarak yeniden etkinleştirme yapma.
- P003 modelinin mevcut doğrulamasını yeniden kullan; P003 `createSnapshot` tek başına her DB referansını doğrulamaz. Olay/gözlem/kontrol/unutma JSON zarflarını ve projeksiyonlarını ayrı doğrula, event/ref/source/version/control/acceptance_bindings ile bütün alanların birebir karşılığını denetle. Özellikle eksik acceptance binding satırı, duplicate check, yetkisiz katalog, eksik tombstone target ve sahte kaynak aliası. Geçersiz tarih ve cross-workspace referans reddedilir. Root allowed/disabled kaydı yetki değil metadata'dır.
- Şema değişikliği gerekiyorsa önerilen yeni Workspace sürümü v3; eski 001/002 tanımlarını değiştirmeden yeni migration ekle. Merkezi katalog şeması gereksiz değişmesin. v1→v2→v3 ve v2→v3, migration ön yedek doğrulaması, rollback, yeniden açma ve gelecekteki sürüm reddi testleri. P004.1 eski sentetik v2 fixture içindeki lifecycle satırları güvenilir yetkiye otomatik terfi etmez. Varsayılan yeni şema, explicit version fixture davranışını ve normal API dönüşlerini belgeleyerek koru. Göç mümkün değilse sessiz silme/boş DB yok; blokaj raporla.
- Purge için gereken minimal kontrol/engel kayıtları ve güven kontrolünün kaydedilme zamanı/bağlamı gibi ek metadata P003 v1 payload'ına yeni alan eklemek yerine storage katmanında ayrı, sürümlü biçimde saklanabilir. Kanonik geçmiş ve ilişkisel projeksiyon her zaman aynı transaction'da. Cache veya materialized current flag otoritatif olamaz.

## 6. Tam snapshot ve bütünlük kapısı

- Tam Workspace snapshot'ını tek `BEGIN` read transaction, tek connection ve tek generation altında oluştur. Farklı `rawExact/rawRegistry` çağrılarıyla bağımsız kesitleri birleştirme. Bütün revizyonları (head değil), event, observation, check, custom types, forget, tombstone ve kaynak/bağ referanslarını getir. P003'ün tarihsel replay'i için olayları SQL'de as-of ile erken kesme; P003 kendi iki zaman eksenini uygular. Kalıcı purge sonrası yalnız gerçekten kalan, yapısal olarak tutarlı geçmişi kullan; eksik kısım gizlenmez.
- Aynı kesitte workspace id, şema, SQLite integrity/FK, katalog, bütün revizyonların kanonik JSON/projeksiyon eşitliği, zincir, head, predecessor, endpoint/evidence, signals/controls/acceptance_bindings/forget projeksiyonlarını denetle. Beklenen satırlar ile gerçek satırlar iki yönde karşılaştırılır; ham sorgunun dönmeyen bozuk projeksiyonunu da yakala. Sayı/generation/anahtar seti gibi kanıtlar aynı işlemde alınsın. İç snapshot builder'a serbest partial arrays kabul ettirme. `createSnapshot()` çalıştır; hatada içeriği dönmeden INTEGRITY_ERROR veya tanımlı güvenli hata. Eksik sonucu tam sanma.
- Bu tam snapshot referans implementasyonudur. Bütün veriyi yükleme maliyetini ölç; her ham exact lookup'a aynı taramayı zorunlu kılma. P006'da optimized partial closure bu referansla karşılaştırılacak. Tam snapshot'ın kaynağına dair metadata ve completeness/coverage durumu P003 v1 dış zarfında bulunur; snapshot schemaVersion=1 değişmez.
- Snapshot bütünlüğü, önceden kaydedilmiş olması gereken ama hiçbir zaman yazılmamış olayı veya ayrıcalıklı yerel saldırganın tutarlı biçimde değiştirdiği geçmişi tek başına ispat edemez. Atomik uygulama yolu, arıza testi ve dış güven kontrolüyle sınırlandır. Kriptografik audit garantisi iddia etme.

## 7. Güven ve güncel bağlam kapısı

- `evaluateMemory` mevcut P003.1 değerlendiricisini kullanır. `selectTrustedContext` P003.1 uygun kayıtlarından ancak ek izin, güven kaynağı, unutma/engel ve bütünlük kontrolleri geçenleri sunar. Varsayılan trusted executor/policy yoksa olumlu güvenli bağlam yok. `approval`, `verification`, `origin`, `trusted`, `authority.allowed` ve root permission, tek başına yetki veya gerçek kaynak doğrulaması sayılmaz. Güvenilir iç execution context normal JSON komutlarından ayrıdır; çağıranın `trusted:true`/actorId göndermesiyle kurulamaz. Gerçek kullanıcı/ajan authentication P009'a kalır; testlerde ayrı, açıkça sentetik policy sağlayıcısı kullan.
- Olumlu dış güven kontrolü workspace, revizyon, scope/conditions, effectiveAsOf, knownAsOf ve ilgili kabul olayı/bağına bağlı olmalı. P003 check'lerinde recordedAt yoktur: storage'da kontrolün gerçek kaydedilme anını ve değerlendirme kökenini ayrı kaydet; tarihsel kesite sonradan girilmiş check'i yalnız kullanıcı geçmiş tarih yazdı diye sokma. Kabul olayının orijinal kesitine ait doğrulanmış değerlendirme o kesitte mevcut olmalı; daha sonraki olumlu kontroller eski kabulü otomatik ispat etmez. Zamanı/kaynağı bilinmeyen legacy kontrol güvenli bağlam için olumlu yetki değildir. Trusted provider'ın değerlendirme girdisi ile user-supplied payload ayrımını sözleşmede göster.
- Ham snapshot olay geçmişini korur. Güvenli değerlendirme sırasında yetkisi kanıtlanmamış accept/activate/check/observation beyanını pozitif otorite olarak kullanma. P003.1 geçmiş replay'inde kabulü yeniden üretemiyorsan onun eski hedefini ve correction/metadata ardıllarını review/exclude tut; yalnız yetkisiz authority alanını çıkartıp eski kararı yanlışlıkla aktif bırakma. Negatif kanıt, iptal, review, kabul çatallanması ve belirsizlik koruyucu etkisini yitirmemeli. Bu, yeniden etkinleştirme protokolü değildir.
- Kaynak gözlemi dosya okuma/quote doğrulaması anlamına gelmez. P005 öncesi gerçek source resolver yoksa sentetik/explicit trusted input olarak etiketle. Aktif kaynak kökü ve kaynağın gerçek erişim izni için dış policy kararı yoksa güvenli seçimde ihtiyatlı ol. Fiziksel yol, raw JSON, diğer workspace metadata'sı veya redacted kaynak içeriği normal context output'unda bulunmasın. Güvenilirlik kararı generation + cut ile etiketlenir; cached/stale sonuç yeniden doğrulanmadan sunulmaz. İptal/unutma sonrası elde tutulmuş context'i tekrar servis etme; gelecekteki UI/MCP tüketiminde de freshness kontrolü gerekir.
- P003.1'deki time/scope/conflict/revision semantics birebir korunur. Güncel bağlam yalnız eligible; review/history raporu ayrı privileged yüzey. Ek veto nedenleri P003 reason enum'unu değiştirmeden dış sonuç zarfında açıklanır. Boş güvenli sonuç ile başarısız değerlendirme ayrı sonuçtur. Relation ancak kendi ve gerekli uçlarının context gate'i geçtiği durumda sunulabilir; bloklanmış uçtan dolaylı sızıntı yok. Yeni otomatik inference, graph traversal veya yetkili yeniden etkinleştirme ekleme.

## 8. Kontrollü unutma — request, block, plan, purge, verify

Unutma, dosya kaybı (`missing`) veya kaynak değişikliği (`changed`) ile aynı değildir. Kullanıcı kaynak dosyasını silerse karar otomatik iptal edilmez. P004.2 kaynak dosyasına dokunmaz. Unutma yalnız Folio'nun aktif kalıcı hafızası ve mevcut türetilmiş verisi üzerinde uygulanır; yedekler P004.3, dış kopyalar Folio kontrolü dışında.

### 8.1 Talep ve derhal engelleme

- Explicit trusted user-operation boundary zorunlu; sıradan bilgi batch'i veya ajan metni unutmayı başlatamaz. `requestForget` workspace, kararlı source id, bilinen tüm locator aliasları, request id, generation ve yetki bağını doğrular. P003 `forget` kind/ref yapısı yalnız Markdown'ı desteklediğinden şimdilik Markdown kaynakları üzerinde uçtan uca unutma yap; bilinmeyen türü başarılı sayma. Bir source'un bütün bilinen sürümleri ve eski/yeni locator'ları dahil; salt aynı hash başka kaynağı otomatik unutmaya sokmaz.
- Talep commit edildiği anda kalıcı block durumu etkinleşir. Pending talep kapat/aç sonrası da normal güncel, tarihsel, arama adayına dönüşebilecek güvenli çıktılarda içeriği engeller; as-of tarihi eski olsa bile privacy block atlanamaz. P003 v1 `requested` yalnız plan oluşturur, tek başına context'i filtrelemez; bu nedenle storage/service gate zorunlu. Normal API hata/log/plan yanıtı da hassas metin içermez. Ham bakım erişimi dış kullanıcı/ajan API'si değildir; pending/removed içeriğinin normal rawExact/rawNeighbors aracılığıyla yanlışlıkla servis edilmesini engelle veya ayrı kapalı maintenance capability'ye zorla. Etkilenmeyen ham davranışlar aynı kalır.

### 8.2 Etki planı

- Tek tutarlı kesitte source id → locator/versions → kanıtlar → bilgi ve ilişki revizyonları → bütün mantıksal zincirler → bağlı event/check/observation/acceptance binding ve uçlar → bilinen türetilmiş kayıtlar. Sadece latest/head'i tarama; silinecek eski revision da içerik taşır. İlişki kanıtı, source'a özgü quote/claim/conditions/explanation, source ref/path ve metadata dikkate alınır. Affected closure tamamlanana kadar gate fail closed; sınırsız traversal veya eksik plan üzerinden purge yok. Plan kimliği/generation/fingerprint + sayılar + neden + kapsam; kullanıcıya ham içerik döndürme.
- Sadece unutulan kaynağın desteklediği içerik kaldırma adayı. Başka kaynak desteği varsa otomatik olarak temiz sayılmaz: claim, quote veya provenance unutulan kaynağın özgün bilgisini içerebilir. Güvenli varsayılan bütün etkilenen mantıksal zinciri bloke etmek ve purge kapsamına almak; kalan bağımsız kaynaklar ve onların etkilenmeyen kayıtları korunur. Bilginin korunması ancak açıkça yeniden oluşturulmuş, unutulan içeriği içermediği güvenilir şekilde değerlendirilmiş ve yalnız izinli bağımsız kanıtlara dayalı yeni kimlikli bilgiyle mümkün. P004.2 otomatik metin redaction/AI re-learning yapmaz. Yeniden oluşturma yoksa bu kısıt açıkça raporlanır; yeni güvenli bilgi eski kararın yetkisini devralmaz.
- Bir zincirin ortasından revizyon silerek predecessor/acceptance geçmişini kırma; purge en küçük güvenli tutarlı closure üzerinde çalışır (gerekirse bütün mantıksal kayıt zinciri ve bağlı ilişki zincirleri). Silinen kararın yerine geçen ilişki veya iptal/çelişki kanıtı da silinecekse, kalan eski kararlar/ardıllar yeniden aktif olamaz. Kalan ilişkili kayıtlar için kalıcı review/barrier sakla; ilişki uçlarının temizlenmesi supersession/conflict veto'sunu düşürmesin. Bağlantılı silme/engel kapsamı kesin belirlenemiyorsa workspace güvenli context'i kapat ve inceleme iste; sessizce kazanan seçme. Bağımsız ilgisiz kayıtları otomatik toplu iptal etme.

### 8.3 Kaldırma

- `applyForget` yalnız onaylanmış plan ve doğru generation ile; yeni kayıt/alias oluşmuşsa stale plan reddi, yeniden planla. Bir atomik write transaction içinde dependency/FK sırasına uygun explicit delete veya güvenli tutarlı temsil uygula. Canonical payload içindeki unutulacak veri, kanıt/projeksiyonlar, olay reason/origin, kontrol, gözlem, source/path/locator/version ve varsa mevcut türetilmiş kopyalar üzerinden temizlenir. Paylaşılan root/entity/type gibi kayıtların başka kullanımını koru; kaldırılan içerikle ilişkili hassas serbest metadata varsa incele/bloke et. P003 v1 tombstone hedefi silindikten sonra yeni dangling FK yaratma; P004.1 `controls` / `forget_requests` FK'lerinin bunu tek başına karşılamadığını hesaba kat.
- Silme sonrası minimal, içeriksiz kalıcı suppression/forget ledger'ı ve gerekiyorsa kalan kayıt review engeli sakla. İsim/claim/quote/path/reason veya ham payload arşivleme. Kaynak ve kayıt kimlikleri kullanıcı metni içerebileceğinden düz metin yerine domain-separated, kararlı digest gibi içerik taşımayan eşleme kullan; digest anonimlik veya gizlilik garantisi değildir. Workspace sınırı, request durumu ve generation gibi asgari metadata belgelenir. İleride P004.3 restore sırasında taşınabilir politika olarak kullanılabilmesi için format/version tanımla; bugün export/restore yapma. Tombstone/forget state'i silinen satırı hayali placeholder ile P003'e geri eklememeli. Tam snapshot yalnız retained history + ayrı omission/barrier metadata; artık kaldırılan geçmiş sorgusu için tam geçmiş iddiası yok.
- Eski `batch` yolu da aynı workspace transaction sınırında pending/removed ledger'ı kontrol etsin. Eski id, bilinen source/locator aliası, yeni source version veya eski relation/ref ile unutulmuş içeriği normal yazma üzerinden geri sokma. Kaldırılan bilginin yeniden oluşturulmasını ancak yeni ve gerçekten izinli kaynak ile açık güvenli işlem belirleyebilir; otomatik watcher/restore yetkisi yok. Tanınmayan alias/serbest metinde aynı içeriğin başka adla yeniden girişini model olmadan garanti edemeyiz; bu sınır açık. Source'un hash eşitliği tek başına diğer bağımsız source'u engellemez.
- Purge başarısızlığında önceki block kalıcı kalır; kısmi silme yok, retry/replan açıkça gerekli. Sonuçta removed yalnız aktif hafızadaki denetimler geçtikten sonra; pending/blocked/purged/verification failed gibi durumlar belgelensin. `verifyForget` bağımsız normal okuma, snapshot/context ve DB ilişkisel/JSON canlı satır kontrollerini yapar; testlerde benzersiz sentetik canary metni ile tüm ilgili tabloları denetle. Gerçek fiziksel güvenli silme iddia etme. SQLite freelist, journal, SSD, OS snapshots ve şifresiz pre-migration yedekleri kalabilir; uygun `secure_delete`/bakım seçeneklerini değerlendir fakat bu kapsamda geri alınamaz disk silme garantisi verme. Yedeklerin konum/sorumluluk durumunu içerik sızdırmadan raporla; kendiliğinden yedek silme veya belge silme yapma.

## 9. Güvenlik ve arıza koşulları

P004.1 denetiminde açık kalan konular bu pakete şu şekilde bağlanır:

| Risk | P004.2 tedbiri | Kalan sınır |
|---|---|---|
| Eksik tarihsel kayıt | Tek transaction tam snapshot + domain/FK doğrulaması | Haricen tahrif edilmiş geçmişin kanıtı yok |
| Eksik/bozuk komşuluk projeksiyonu | Bütün satırların iki yönlü eşleşmesi | P006 optimize sorgu eşdeğerliği |
| Ham unutulmuş içeriğin sızması | Block ve purge ledger, normal erişim gate'i | Dış kopyalar/backup P004.3 |
| Ajanın kendisine yetki vermesi | Ayrı trusted internal context, varsayılan deny | Gerçek authentication P009 |
| Yüksek bağlantı ve tekrar değerlendirme | Tam snapshot ölçümü, iş sınırı, safe error | P006 optimizasyon |
| Şifresiz migration kopyası | Hassas yedek uyarısı, silme garantisi yok | P004.3 ve şifreli mod |
| Windows/Linux doğrulaması yok | Yerel sonuç ayrı, NOT_RUN açık | P012 öncesi platform doğrulaması |

Ayrı süreç kill/crash ve busy testleri gerçek arıza ile fault injection ayrımıyla raporlansın. Write/forget commit öncesi iptal, commit sonrası kayıp yanıt, tekrar deneme ve stale generation testleri. `StorageError` mevcut code'ları korunur; yeni hata/engel kodları additive ve içeriksiz. Gelecekteki sürüm, yabancı DB, dosya değiştirme/symlink sınırı P004.1 ile aynı. Aynı OS hesabında DB'ye doğrudan erişebilen kötü niyetli programlara karşı tam güvenlik iddia etme. Şifreleme, raw SQL dış arayüzü ve IPC açma yok.

## 10. Kapasite ve referans eşdeğerliği

- P004.1 S=1.000 bilgi/5.000 ilişki, M=10.000/50.000 ve ek revizyonlar fixture'larını kullan. Bu pakette tam snapshot, tam bütünlük, evaluateLifecycle, selectTrustedContext, atomik domain batch ve forget plan/purge için gerçek S/M ölçümleri (reproducible seed, warm/cold açıklaması). Ayrıca accepted SUPERSEDES, revoke, correction, check, observation, conflict ve çok kaynaklı unutma içeren ayrı zengin veri kümesi. Yalnız bütün ilişkileri reddedilmiş fixture ile lifecycle maliyetini temsil etme. Kesit/olay dağılımı ve kaynak sayısını raporla.
- Ölçüm için süre p50/p95/max, örnek sayısı, RSS/peak RSS yöntemi, DB boyutu, kilitlenme süresi, çıktı sayısı, hata sayısı, runtime ve donanım. S/M tam snapshot ve değerlendirme için mümkünse en az 10 tekrar; uzun sürerse gerçekleşen örnek sayısını ve gerekçeyi raporla. Süre/record/iş sınırı aşıldığında partial sonucu trusted diye dönme; ölçüm ve güvenli hata ver. Bütün işlem utility/worker sınırında. P004.1 p95 hedefleri yalnız eski ham işlemlere aittir; S/M ham benchmark regresyonunu aynı yöntemle karşılaştır. P004.2 tam lifecycle için henüz SLA yok; yeni hedef uydurma, gerçek darboğazı raporla. L/XL isteğe bağlı, çalıştırılmadıysa NOT_RUN.
- Kontrollü fixture'da DB snapshot semantik olarak elle oluşturulmuş tam P003 v1 snapshot ile eşdeğer olmalı. Güvenli gate'in ek veto sebepleri ayrı karşılaştırılır. Snapshot'ın deterministic sırası ve aynı generation/cut/decision girdisiyle sonuç eşitliği; revision/event/check/observation listelerinin sırasını değiştirerek sınama. Bilgi/ilişki içeriklerini yalnız geçerli, unutulmamış hallerde kayıpsız round-trip test et.

## 11. Zorunlu kabul senaryoları (36)

Her satır için gerçek test adı, komut, sonuç, kanıt ve varsa sınır; PASS/FAIL/NOT_RUN. Test sayısı kabul senaryosu sayısından farklı olabilir; her davranış gerçek doğrulama ister. Yapay trust fixture'ı gerçek kullanıcı yetkilendirmesi sayılmaz.

| ID | Senaryo | Beklenen sonuç |
|---|---|---|
| A01 | Başlangıç ve final regresyon | P001–P004.1 normal sözleşmeleri, P003.1 7 test, build/E2E korunur |
| A02 | Yerel runtime ve paketlenmiş utility smoke | Yeni memory service disk üzerinde gerçek çalışır; diğer platformlar NOT_RUN olabilir |
| A03 | Model/ağ/servis olmadan | AI anahtarı/model yokken çalışma; OS ağ izolasyonu uygulanmadıysa sınır |
| A04 | Workspace'ler aynı ID/type/alias | Çapraz erişim veya bağlama yok |
| A05 | Atomik bilgi+relation+event+observation | Tek generation/commit; kapat/aç sonrası tümü var |
| A06 | Batch ortasında semantik/SQL hata | Hiçbir kısmi kayıt veya generation artışı yok |
| A07 | Stale head/generation, iki bağlantı | Tek başarı, diğer conflict/busy; fork yok |
| A08 | Kill/cancel/IO/commit failure | Tam rollback veya önceki commit korunur; sahte başarı yok |
| A09 | Duplicate event/observation ve check çatışması | Ortak ID reddi; çelişen kontroller sessiz overwrite olmaz |
| A10 | Hatalı ref/version/endpoint/accept binding | Atomik reddi, hayali kaynak/bağ oluşturulmaz |
| A11 | Tam snapshot ve referans eşdeğerliği | Bütün collection'lar/legacy dahil semantik eşit; key ve JSON kayıpsız |
| A12 | Eşzamanlı writer ve snapshot | Tek generation, karışık okuma yok; writer busy olabilir |
| A13 | Bozuk JSON veya projeksiyon | Integrity fail; eksik endpoint/evidence/binding ve signals kontrolü |
| A14 | Eksik predecessor/event/control veya yapısal bozukluk | Saptanabilen eksiklikte fail closed; tespit edilemeyen dış tahrif sınırı açık |
| A15 | v1/v2 migration ve tekrar açma | İçerik korunur, yeni sürüm doğru; legacy trusted otomatik terfi etmez |
| A16 | Migration rollback/yabancı/gelecek şema | Orijinal korunur, ön yedek doğrulanır, sessiz reset yok |
| A17 | Zaman/offset/kesir ve karışık hassasiyet | P003 compare semantiği; iki zaman ekseni korunur |
| A18 | Gelecekte öğrenilmiş bilgi/olay/gözlem/check | Geçmiş knownAsOf'a sızmaz; geç girilen check eski kabulü ispatlamaz |
| A19 | Approval/verified/trusted/authority sahte girdisi | Harici JSON beyanı güvenli bağlam yetkisi olamaz |
| A20 | Trusted policy sentetik olumlu fixture | Gerçekten uygun kayıt döner; eksik/olumsuz/çelişkili dış girdide dönmez |
| A21 | Scope/conditions/kanıt değişimi | Unknown/mismatch/missing/rejected kayıt güncel güvenli seçimde yok |
| A22 | Normal correction/metadata ve history | Aktif normal bilgi güncellenir, özgün geçmiş korunur |
| A23 | Superseded/revoked correction ve ardışık revizyon | PRIOR_LIFECYCLE_REVIEW korunur; olumlu kontrollerle bile reactivation yok |
| A24 | Yetki/replay eksik kabul, cycle/fork/contradiction | Yeni veya eski karar yanlış kazanan olmaz; gerekli veto/review |
| A25 | Unutma request, yetkisiz istek ve reopen | Yetkisiz reddi; yetkili talep anında block, restart/as-of ile aşılmaz |
| A26 | Alias ve source version closure | Tüm bilinen alias/sürümler etkilenir; aynı hash'li bağımsız source korunur |
| A27 | Çok kaynaklı hassas bilgi | Kalan kanıt otomatik temiz sayılmaz; bağımsız bilgi korunur, etkilenen zincir bloke |
| A28 | Purge ve bağlı revision/event/edge closure | Canlı JSON/quote/metadata temiz; FK/zincir ve retained snapshot tutarlı |
| A29 | Unutma sırasında supersession/conflict kaybı | Kalan eski karar/ardıllar yeniden bağlama giremez; kalıcı barrier |
| A30 | Stale forget plan ve purge fault/kill | Yeniden plan gerekir; rollback sonrası pending block devam eder |
| A31 | Unutma sonrası normal raw/güvenli erişim ve eski batch | Hassas kayıt sızmaz; eski id/alias ile tekrar giriş reddi |
| A32 | Purge verification ve reopen | Sentetik canary canlı DB/normal context'te yok; minimal ledger var, fiziksel silme iddiası yok |
| A33 | Yedek/orijinal dosya sınırı | Kaynak dosya ve yedekler kendiliğinden silinmez; açık retention/restore riski |
| A34 | Deterministik gate ve freshness | Aynı kesit aynı sonuç; eski generation sonucu tekrar servis edilmez; relation uçları uygun |
| A35 | S/M gerçek ölçümler ve iş sınırı | Tam snapshot/lifecycle/forget ve P004.1 ham erişim regresyon ölçümü; aşımda partial trusted yok |
| A36 | Kapsam/güvenlik yüzeyi | Yeni renderer/MCP/SQL yüzeyi, ağ/AI/bağımlılık yok; öncekilerin SHA ve patch bütünlüğü |

## 12. Teslimatlar

- `docs/FOLIO-P004.2.md`: gerçek API, veri sözleşmesi, migration/şema ve D01–D16 izlenebilirliği; trust boundary, time/generation, snapshot completeness, fail closed, purge/ledger formatı, deletion barrier ve sınırlamalar. P004.1 API'sindeki additive değişiklikleri ve kararlarını ayrı göster. Gelecek P004.3 restore sözleşmesi için gereken minimal policy/ledger alanlarını belgeleyip gerçek export/restore geliştirme.
- `docs/FOLIO-P004.2-RESULT.md`: başlangıç/son test sayıları, 36 kabul matrisi, bağımlılık ve lisans durumu, platform/runtime, S/M ham ölçüm, önceki regression sonuçları, fault/crash/migration ve purge kanıtları, test fixture güven sınırı, gerçek kaynak/yetki ve fiziksel silme limitleri, kalan riskler ve mikro kararlar. PASS/FAIL/NOT_RUN ayrımı. Windows/Linux için dağıtım onayı yok.
- `docs/memory/STATUS.md`: önceki formatı koru, P004.2 sonuçları ve açık P004.3/P006/P009 devirleri.
- `teslimler/FOLIO-P004.2.zip` + `.zip.sha256`: değişen/yeni kaynaklar, testler, migration, sentetik fixture, teknik sözleşme, sonuç raporu, raw benchmark/runtime/test kanıtları ve P004.1 başlangıç çalışma ağacına uygulanabilir patch. Önceki kaynak ve arşiv SHA karşılaştırmaları. Patch'i ayrı başlangıç kopyasına uygulayıp dosyaları byte düzeyinde karşılaştır; yeni dosyalar dahil. ZIP içi SHA256SUMS ve arşiv testi. Gerçek profile DB'si, müşteri dosyası, secret, kişisel yol ayrıntısı, node_modules, binary, canlı DB/journal, gerçek hassas log veya unutulmuş içeriği arşive koyma.
- Mevcut repo test/build/E2E komutlarını (`npm test`, `npm run build`, `npm run test:e2e` veya gerçek karşılıkları), yeni memory/forget/snapshot testlerini, packaged smoke ve benchmark'ı çalıştır. Önceki arşivlere dokunma. Çalıştırılamayan testleri geçti sayma.

## 13. Kesinlikle kapsam dışı

P004.3 aktarım/restore ve portable modun etkinleştirilmesi, canlı çok cihazlı sync, eski yedeklerin otomatik silinmesi, güvenli fiziksel disk silme, SQLCipher/şifreli mod, gerçek dosya okuma/izleme, yeni format desteği, otomatik semantik çıkarım ve redaction, FTS/embedding/RAG, P006 kısmi snapshot optimizasyonu, MCP/renderer/IPC entegrasyonu, gerçek dış ajan authentication/RBAC, yetkili yeniden etkinleştirme protokolü, yeni AI veya harici servis. Kullanıcı arayüzü değişikliği yok. P004.2 tamamlanması ürünün otomatik öğrenme veya yayın kabulü değildir.

## 14. Teknik mikro kararlar ve bitirme kuralı

Bu pakette onaylı ilkeleri uygulamaya çevirmek için seçilen mikro kararlar: tek transaction'da tam snapshot + ayrı completeness zarfı; storage sürümü gerekiyorsa v3; dış güven kayıtlarının zaman/köken metadata'sı; default deny ve pozitif yetki ile koruyucu veto ayrımı; Markdown kaynak unutma; request anında durable block; tam mantıksal zincir ve bağımlılık closure'ı ile ihtiyatlı purge; çok kaynaklı içerik için otomatik koruma yerine yeniden değerlendirme; içeriksiz suppression ledger ve geçmiş silindiğinde yeniden etkinleşmeyi engelleyen kalıcı barrier. Bunlar nihai güvenlik, import/restore veya yetkili reactivation tasarımı değildir. Veri kaybı riski nedeniyle güvenli bağımlılık closure'ı kanıtlanamıyorsa purge'ü durdur ve açık blokaj bildir; FK'leri devre dışı bırakarak veya geçmişi uydurarak zorunlu testi geçirme.

**Bitirme kuralı:** Yalnız P004.2'yi uygula, test et, kanıtları teslim et. Başarısız veya NOT_RUN kontrolleri ve kapsam sınırlarını bildir. P004.3'e geçme; bağımsız inceleme ve kullanıcı onayını bekle. Commit, push veya release yapma.
