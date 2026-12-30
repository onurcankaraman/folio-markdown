# Folio Context · P004.2 kalıcı hafıza bütünlüğü

[Sonuç ve kabul matrisi](FOLIO-P004.2-RESULT.md) · [Hizmet](../memory/service.ts) · [Güven politikası](../memory/gate.ts) · [Unutma](../memory/forget.ts)

## İç kullanım ve yetki

Yalnız güvenilen utility veya worker, onaylanmış yerel profil ile `registry(profile, mode, policy?)` kurar. Katalogdaki ready ve managed Workspace için `catalog.memory(id)` bağımsız bağlantı sahibi oluşturur. Katalog, ham Workspace ve hizmet ayrı kapatılır. Hiçbiri DB handle vermez. Hizmet işlemleri başka id veya yol seçemez. Root ve source komutlarındaki konumlar kayıt verisidir. Dosyalar okunmaz. UI, MCP, preload ve renderer bağlanmadı.

`Policy` güvenilir kurucunun sağladığı kod ve nesne kimliğidir. `capability` yalnız aynı nesne referansı ile eşleşir. JSON kopyası, actor, origin, approval, verification, allowed veya trusted beyanı geçiş sağlamaz. `now()` depolama zamanını UTC offset içeren bir an olarak verir. Politika kurulmazsa kayıt saati sistem saatinden gelir ve olumlu yetki yoktur. Güvenilir saat ile issuer kimliğinin korunması iç sağlayıcının sorumluluğudur. Test sağlayıcısı bilinçli olarak sentetik, sabit saatlidir. Bu arayüzü kullanıcı girdisinden kurmayın.

`allow({workspace,generation,operation,value})` ayrı bir kopya alır. Yalnız tam true kabul edilir. attest için komut ve hedef revizyon, gözlemde kaynak sürümü verilir. Sağlayıcı bu değerleri kendi bağımsız değerlendirmesiyle karşılaştırmalıdır. Özellikle check için kapsam, koşullar, iki zaman ve revizyonu, accept için olay, bağ, yetki ve zamanları kontrol eder. read, kesit ile kayıt kanıtını yeniden denetler. source, gerçek erişimi kaynak, locator bilgisi ve kesit üzerinden ayrıca onaylar. request, purge, metadata ve tombstone ayrı kullanıcı işlemleridir. Ortak metadata için dış inceleme yapılmadan onay verilmemelidir. Kimlik doğrulama P009, gerçek belge ve alıntı doğrulaması P005 kapsamındadır.

## API

```ts
const memory = catalog.memory(id)
try {
  const written = memory.applyMemoryCommands(generation, commands, capability, signal)
  const context = memory.selectTrustedContext(cut, capability)
  if (context.generation !== written.generation) throw Error('REVISION_CONFLICT')
} finally {
  memory.close()
}
```

| Giriş | Sonuç ve sınır |
| --- | --- |
| applyMemoryCommands(expected, commands, cap?, signal?) | committed, workspace, generation. Eski Command türlerine event, observation, check ve tombstone eklendi. Yeni gövdeler P003 v1 elemanlarıdır. |
| buildFullSnapshot(cut) | İç denetim. status, workspace, generation, snapshot ve coverage. Bekleyen talep dahil hassas geçmiş içerir. |
| evaluateMemory(cut, cap?) | İç değerlendirme. evaluation içindeki P003 history, current, review, impacts ve forgetPlan ayrıcalıklıdır. Dış kapıdan geçen current üst zarftadır. |
| selectTrustedContext(cut, cap?) | status ok, workspace, generation, cut, vetoes ve dar current. Bilgi ref ve claim, ilişki ref, type, source, target, binding taşır. Ham JSON, quote, kaynak yolları, olay açıklaması veya geçmiş döndürülmez. Serbest claim ve kimlikler kendiliğinden anonimleşmez. |
| requestForget(expected, requestId, sourceId, cap, signal?) | pending, workspace, generation ve token. Tek bekleyen istek. |
| planForget(requestId) | workspace, generation, token, counts, scope, reason, fingerprint. İçeriksiz bakım planı. |
| applyForget(approvedPlan, cap, signal?) | Plan yeniden hesaplanır, bütün alanlar ve yetki karşılaştırılır. Başarılı commit sonrası removed. |
| verifyForget(requestId, cut, cap?) | Bağımsız okuma transaction'ında retained snapshot, canlı kimlikler, projeksiyon ve context yeniden denetlenir. verified, workspace, generation, cut, backups ve physicalDeletion=false. |

Cut yalnız effectiveAsOf, knownAsOf ve context alır. Sonuçlar önbelleğe alınmaz. Tüketim anında generation veya yetki değişmişse yeniden seçin. Önceden teslim edilmiş sonuç geri çağrılamaz. Geçerli boş seçim başarılıdır. Hatalar içeriksiz StorageError.code ile fırlatılır. Eski kodlara WORK_LIMIT eklendi. Başarısız değerlendirmede current verilmez.

## Depolama ve geçiş

[003](../memory/migrations/003.ts) Workspace sürümünü 3 yapar. Uygulama kimliği 0x464f4c4d ve katalog v1 sabit. Yeni create varsayılan v3, initialize açık 1/2/3 kabul eder. Eski migrate varsayılan hedefi 2, ham open v1 girişini v2'ye taşır. memory çağrısı v2'yi v3'e geçirir. Her adımda eski şema, header, kimlik, kesin DDL, integrity ve FK kontrol edilir. BEGIN IMMEDIATE sırasında ikinci bağlantı VACUUM INTO ile aynı dizinde özel .pre-vN-UUID ön kopyası oluşturur. Sürüm, kimlik, generation, DDL, bütünlük ve FK doğrulanmadan ilerlemez. Eski sentetik forget_requests satırlarının yetkisi ve kapanışı bilinmediğinden v3 geçişi INTEGRITY_ERROR ile durur. Eski dosya kalır, ham içerik erişimi kapanır. Legacy event ve check gövdeleri otomatik olumlu kanıt edinmez.

Ham catalog.open yüzeyi aynı kalır. Paylaşılan owner ve execute, tek senkron sahip ve BEGIN IMMEDIATE altında çalışır. İç içe giriş BUSY. Silme, kayıt ve talep için expected generation kilit içinde karşılaştırılır. Append expectedHead ister. Sıralı komutlar önce referanslarını oluşturur. Aday durum tam denetimden geçer ve generation bir kez artar. Sinyal işlem ve komut sınırlarında denetlenir, devam eden SQL kesilmez. COMMIT başarısızsa rollback yapılır. Yanıt kaybolursa generation ve durum tekrar okunur. Aynı batch körlemesine tekrarlanmaz.

[Snapshot](../memory/snapshot.ts) tek BEGIN altında SQLite, FK, şema, kayıt başı, predecessor, kanonik JSON, sütun, iki uç, evidence ordinal, sürüm ve kaynak eşlemesini karşılaştırır. Tüm revizyonlar kind/id/rev, sinyaller id, kontroller family/body sırasındadır. Tarih filtresi SQL'e uygulanmaz. Accept yalnız SUPERSEDES üzerinde tam çift binding ve varsa eşleşen authority ile geçer. Her iki acceptance satırı ve toplam sayı denetlenir. Event ve observation ortak id kullanır. Aynı kontrol gövdesi iki kez alınmaz. Ayrı olumsuz ve olumlu check birlikte kalır. Tombstone mevcut revizyon ister. P003 createSnapshot zincir ve zarf kontrolünü tekrarlar.

seals tablosu privacy, registry, history özetlerini ve revizyon sayısını tutar. Ham batch ilgili sayacı ve katalog özetini aynı işlemde günceller. attestations family, sıralanmış gövde özeti, gerçek kayıt anı, issuer veya NULL ve varsa hedef revizyon özetini tutar. Silinen kontrol ve sinyalin kanıtı da silinir. Özetler kazara kayıp ve sapma tespitidir. Hiç yazılmamış bir olay veya tüm tutarlılık değerlerini yeniden yazabilen ayrıcalıklı yerel saldırgan ispatlanamaz.

## Zaman ve güvenilir seçim

P003.1 compare, scope ve iki eksenli replay korunur. Kontrol kendi knownAsOf zamanından sonra kaydedilmişse replay'e girmez. Pozitif current gözlemi, activate ve accept için ayrıca gözlem veya olay anında mevcut dış kanıt gerekir. Sağlayıcının kaynağa ve okumaya izin vermesi zorunludur. Olumsuz kanıtlar, revoke ve review korunur. Yetkisiz olumlu kabulün authority değeri değerlendirme kopyasında kapatılır. Uygulanamayan veya belirsiz kabulde aynı hedefe gelen adayların iki ucu ve mantıksal ardılları da veto edilir. Başarılı kabulde eski hedef zinciri, iptalde iptal edilen zincir geri dönmez. PRIOR_LIFECYCLE_REVIEW saf çekirdekte kalır. Çatışma, döngü ve çatal karantinası ek veto uygular. Her ilişki her iki bağlı bilgi revizyonunun son seçime girmesini gerektirir. POLICY_OR_HISTORY_REVIEW, PRIVACY_LEDGER ve NO_TRUSTED_CONTEXT dış zarf işaretleridir.

Referans sınırlar toplam revisions + controls + signals + evidence için 250.000, zincir başına 512, accept 256, event 5.000, revizyon × (1 + farklı kabul zamanı çifti) 300.000, gözlem × max(1, revizyon) 10 milyondur. İlk sınır snapshot için, diğerleri değerlendirme içindir. Aşımda kısmi güvenli çıktı verilmez. Bunlar bellek veya duvar saati garantisi sağlamaz. Senkron P003 yeniden doğrulaması, yüksek derece ve replay maliyeti P006 için referanstır.

## Unutma ve kalıcı engel

Yalnız Markdown. Kaynak kaybı unutma sayılmaz. Bir kaynağın tüm sürümleri, eski ve yeni locator'ları, kanıtı bulunan bütün mantıksal zincirler ve bunlara uçtan bağlı ilişki zincirleri kapsanır. P002'de kayıt ucu yalnız bilgi olabildiği için iki sonlu tarama yeterlidir. Çok kaynaklı zincir bütünüyle kaldırılır. Bağımsız kayıt ve aynı hash'li başka kaynak korunur. Otomatik redaction, metin karşılaştırması ve yeniden öğrenme yoktur. SUPERSEDES, CONTRADICTS, SATISFIES ve VIOLATES kaybolurken kalan bilgi uçları kalıcı inceleme engeli alır. Paylaşılan entity ve özel türler korunur, ilişkili kullanım varsa ek metadata onayı istenir. Root kayıtları paylaşılan konum bilgisidir.

requests v1 alanları token, talep generation, pending/removed ve version. suppression anahtarı token, domain, digest. SHA-256, UTF-8 JSON dizisi üzerinden hesaplanır. İlk öğe folio.memory.v1, sonra domain ve bileşenler gelir. request için workspace ve requestId, source için id, path için root id ve göreli yol, alias için kind/ref, record ve barrier için kind/id, signal için ortak id kullanılır. Workspace ayrımı dosya ve token ile sağlanır. former_paths v3 rebind öncesi yolları özet olarak izler. v2'de kaydedilmemiş eski yollar geri kurulamaz. Hash eşitliği tek başına engel oluşturmaz. Özetler tahmin edilebilir, gizlilik garantisi taşımaz. Gelecek restore bu durumları, sürümü, domain'leri ve engelleri göz ardı etmemelidir.

Talep commit'iyle privacy engeli geçmiş kesitlere de uygulanır. Ham exact NOT_FOUND, neighbors sayfalama öncesi filtre, registry kaynak/sürüm/locator filtresi kullanır. Eski batch ve yeni komutlar engellenmiş kimlik, alias, yol, uç ve sürüm girişini reddeder. Bilinmeyen yeni adlarla serbest metnin tekrar girilmesi engellenemez. Yeniden oluşturma yetkisi tanımlanmadı.

Purge öncesi plan ve closure tekrar doğrulanır. secure_delete ON ile bağlı kanıt, binding, sinyal, kontrol, projection, revizyon, kayıt ve kaynak satırları FK açıkken silinir. Canlı kalanlar ve özetler aynı transaction içinde doğrulanır. Başarısız purge pending kalır. Tekrar planlayın. Ayrı verify hatası başarılı sayılmaz, commit edilmiş silmeyi geri getirmez. coverage retained geçmişin sayısını, pending, omissions ve barriers değerlerini taşır. Omission sayısı kaldırılmış talep sayısıdır. Hayali tombstone eklenmez. Kaynak belge, şifresiz ön yedek, SQLite sayfa/journal kalıntısı, SSD, OS snapshot ve dış kopyalar üzerinde güvenli silme garantisi yoktur. Ön kopyaların sorumluluğu profil sahibindedir. P004.3 yedek ve restore politikası uygulanmadı.

## Karar izleri

| Karar | Uygulama |
| --- | --- |
| D01–D03 | Revizyon ve olay birlikte, tek kanonik gövde, owner ve generation CAS |
| D04–D05 | Tek transaction tam tarama, SQLite ve createSnapshot |
| D06–D08 | Ayrı dar seçim, belirsizlikte veto, dış capability ve kayıt zamanı |
| D09 | Özgün olay bağları ve P003.1 ardıl incelemesi |
| D10–D12 | Talep, engel, plan, purge, verify, çok kaynaklı zincir ve yedek sınırı |
| D13–D14 | Tam referans ölçümü, eski API ve çekirdek regresyonu |
| D15–D16 | Yerel model bağımsız modüller, dış entegrasyon veya sonraki paket yok |
