# Folio Context · P003 yaşam döngüsü sözleşmesi

[Sürüm ve doğrulama](../src/core/lifecycle-model.ts) · [Durum hesabı](../src/core/lifecycle-state.ts) · [Değerlendirme](../src/core/lifecycle.ts) · [Sentetik örnekler](../tests/lifecycle.test.ts)

## Girdiler ve API

`createSnapshot(input)` katı, sürümlü bir anlık görüntü döndürür. `serializeSnapshot(snapshot)` ve `parseSnapshot(json)` aynı doğrulamayı uygular. JSON bir aktarım sözleşmesidir. Bilinmeyen alan, sürüm veya politika, geçersiz zaman, kimlik çakışması ve yapısal zincir hatasında tüm girdi reddedilir. Bozuk JSON SyntaxError, şema hataları ZodError, referans veya katalog hataları açıklamalı Error üretir. Zarf üretmek silme ve paylaşma izni vermez. Ham JSON kaldırma talepleri dahil girdinin tamamını taşır.

Aşağıdaki örnekte kanıt veya dış kontrol bulunmadığı için güvenilir seçim boştur.

```json
{
  "schemaVersion": 1,
  "policy": "strict",
  "context": {"state":"known","scopes":[{"dimension":"project","value":"A"}]},
  "effectiveAsOf": "2026-12-01",
  "knownAsOf": "2026-12-05T12:00:00Z",
  "revisions": [{
    "ref":{"kind":"knowledge","id":"D","revision":"alpha"},
    "change":{"kind":"initial"},
    "observedAt":"2026-12-05T08:00:00Z",
    "payload":{
      "id":"D","kind":"decision","claim":"Yerel doğrulama kullanılacak.",
      "context":{"state":"known","scopes":[{"dimension":"project","value":"A"}]},
      "provenance":{"origin":"user"},"verification":"unverified","evidence":[]
    }
  }],
  "events":[{
    "id":"evt1","ref":{"kind":"knowledge","id":"D","revision":"alpha"},
    "type":"activate","origin":"user","reason":"Yürürlük teyidi",
    "recordedAt":"2026-12-05T10:00:00Z","effectiveAt":"2026-12-01"
  }],
  "observations":[],"checks":[],"customTypes":[],"forget":[],"tombstones":[]
}
```

```ts
import { parseSnapshot, serializeSnapshot } from './src/core/lifecycle-model';
import { evaluateLifecycle, selectCurrentContext } from './src/core/lifecycle';

const snapshot = parseSnapshot(json);
const result = evaluateLifecycle(snapshot);
result.history[0].lifecycle; // active
result.history[0].reasons; // APPROVAL_MISSING, NO_SUPPORTING_EVIDENCE ve diğerleri
selectCurrentContext(snapshot).current; // []
evaluateLifecycle({ ...snapshot, knownAsOf: '2026-12-03T12:00:00Z' }).history; // []
const copy = parseSnapshot(serializeSnapshot(snapshot));
```

## Revizyonlar

Her revizyonda ref, change ve payload zorunludur. Ref üçlüsü kayıt türü (knowledge veya relation), mantıksal id ve opak revision değerinden oluşur. Sonuçlardaki bağlantı anahtarı `key(ref)` bu üçlünün JSON dizisi biçimidir. Olay kimliği ve belge sürümü ayrı alanlardır. Payload kimliği eşleşmelidir. [P001](FOLIO-P001.md) ve [P002](FOLIO-P002.md) oluşturucuları payload'u doğrular. Tek açık customTypes dizisi P002 kurallarına tabidir. Özel türe adına bakarak yaşam döngüsü anlamı yüklenmez.

- initial ilk kaydı, legacy geçmişi eksik kaydı gösterir. `legacySnapshot(kind, payload, revision)` verilen kimlikle bir zarf oluşturur. Zaman veya sıra üretmez. Doğrulama anlık görüntü oluşturulurken yapılır.
- Düzeltme ve üstveri değişikliği için örneğin `{"kind":"correction","previous":"alpha","effectiveAt":"2026-12-06"}` kullanılır. metadata aynı alanları alır. Önceki revizyon aynı tür ve id altında aranır. Onay ve doğrulama değişiklikleri de yeni revizyonla kaydedilir. Anlamı değişen karar ve bağımsız ölçüme ayrı id sağlamak çağırana aittir.
- Tek kök ve tek ardıl gerekir. Yinelenen üçlü, eksik önceki kayıt, döngü ve karşılaştırılabilir yürürlük tarihlerinin ters sırası hatadır. Bilinen ve yürürlüğe girmiş düzeltme önceki sürümü seçimden çıkarır. Bekleyen düzeltme eskiyi erkenden kaldırmaz. Sıra çözülemiyorsa ilgili zincir inceleme bekler.
- İlişkide `binding: {source:"r1",target:"r2"}` P002 uçlarının revizyonlarını verir. Eksik bağ, eski sürüm, entity veya çözülemeyen uç güvenilir seçim sağlamaz. Çekirdek varlıkları eşleştirmez.

## Zaman, olaylar ve güven

effectiveAsOf yürürlük kesitidir. knownAsOf saat dilimli bilgi kesitidir. Payload içindeki occurredAt olay zamanını, provenance.recordedAt köken kaydını belirtir. Folio'nun öğrenme anı revizyonun observedAt değeridir. Daha sonra öğrenilen revizyonlar görünmez. Öğrenme anı verilmezse HISTORY_INCOMPLETE ile yalnız inceleme amaçlı gösterilir. Tarihsel kesinlik veya arşiv tamlığı iddiası yoktur.

Olaylarda benzersiz id, ref, type, origin (source/user/model), reason, recordedAt ve effectiveAt gerekir. Kaynak gözlemleriyle olaylar aynı id alanını paylaşır. Kayıt anı bilgi kesitini aşan olay uygulanmaz. activate ve revoke arasından etkili son işlem değerlendirilir. Eş zamanlı karşıt işlemler EVENT_CONFLICT üretir. review inceleme ister. accept aşağıdaki ayrı karardır. Aktivasyon onay veya doğrulama vermez. Reddedilmiş kayıt yürürlükte olsa da seçilmez.

Günler takvim günü, saat dilimli anlar UTC zaman çizgisi üzerinden karşılaştırılır. İki sınır dahildir. Gün ve an karışırsa sıra tahmin edilmez. from tek başına ileriye açık başlangıçtır. Yalnız until verilirse bitişten sonra expired, aksi halde açık aktivasyon yoksa unknown döner. Açık aktivasyon geçerlilik sınırlarını aşmaz. Yerel saat, dosya zamanı ve dizi sırası kullanılmaz.

Her dış kontrol `{ref, context, effectiveAsOf, knownAsOf, trusted, conditions?}` biçimindedir. Tam olarak aynı revizyon, kapsam ve iki kesit için en az bir kontrol ve hepsinde trusted=true gerekir. Kapsam çiftleri sırasız eşit olmalıdır. Çelişkili boyut veya unknown belirsizdir. Serbest koşullar varsa tüm eşleşmelerde conditions=satisfied gerekir. unsatisfied dışlar, unknown veya eksik değer incelemeye ayırır. Kontroller çağıranın güven sınırından gelir. Kimlik, erişim yetkisi ve içerik doğruluğu sınanmaz.

## Kanıt ve etki

Gözlem `{id, source, observedAt, status}` biçimindedir. source P001 sürümlü Markdown kaynağıdır. kind, ref ve version birebir eşleşir. SHA-256 onaltılık harf büyüklüğünden bağımsızdır. Version ile hash birbirine çevrilmez. Belge düzeyinde en son bilinen canlı durum current, changed, missing veya inaccessible olabilir. Aynı anda karşıt durumlar mixed, gözlem yokluğu unchecked olur. archived ayrı bir erişim bilgisidir ve canlı eşleşme sağlamaz.

Her alıntı için rol, durum ve gözlem kimlikleri döner. En az bir supports ve tüm kanıtlarda current gerekir. Kısmi kayıp da inceleme gerektirir. questions destek sağlamaz. Dosya okunmaz, alıntı doğrulanmaz ve değişen sürüme taşınmaz. Kaynak kaybı yaşam döngüsünü kendi başına değiştirmez.

impacts dizisinde revision, trigger ve reason ile doğrudan etki gösterilir. Etkilenen uç üzerinden gelen/giden ilişkilerde via tetikleyici revizyon anahtarıdır. Tetikleyici kaynak gözlemi, olay veya düzeltme anahtarıdır. Aynı etki tek kez döner. Komşu bilgilerin değeri ve onayı değiştirilmez. Çok adımlı yayılım yapılmaz.

## Yerine geçme ve çatışmalar

Yalnız yerleşik SUPERSEDES için kaynak yeni, hedef eski karardır. accept olayında ref ilişki revizyonudur. Ek alanları gösteren örnek aşağıdadır.

```json
{
  "id":"accept-1","type":"accept","origin":"user","reason":"Karar kabul edildi",
  "recordedAt":"2026-12-05T10:00:00Z","effectiveAt":"2026-12-01",
  "ref":{"kind":"relation","id":"ab","revision":"r"},
  "binding":{"source":"r1","target":"r2"},
  "context":{"state":"known","scopes":[{"dimension":"project","value":"A"}]},
  "authority":{
    "ref":{"kind":"relation","id":"ab","revision":"r"},
    "binding":{"source":"r1","target":"r2"},
    "context":{"state":"known","scopes":[{"dimension":"project","value":"A"}]},
    "effectiveAt":"2026-12-01","allowed":true
  }
}
```

Yetki girdisi ilişki, uç revizyonları, kapsam ve yürürlük anıyla eşleşmelidir. Çelişen yetki sonuçlarında kazanan seçilmez. İşlem anının görünümü, effectiveAt ve recordedAt ikilisiyle yeniden hesaplanır. İlişki ve her iki bilgi revizyonu bu kesitte etkin, approved, verified, dış kontrolden geçmiş, kanıtları güncel ve çatışmasız olmalıdır. Bugünkü kontrol geçmişin yerine kullanılamaz. Gelecekteki işlem bekler. Eksik tarihsel girdiler eski kararı güvenilir seçime geri sokmamalıdır.

Uygulanabilir doğrudan işlemlerde döngü ve birbirinin yerini almayan ardıllar aranır. Sorunlu bağlantılar ve bunlara bağlı işlemler karantinaya alınır. Önceden değiştirilmiş bir kaynak daha sonra yeni işlem başlatamaz. applied özgün olay, revizyon anahtarları ve gözlem kimliklerini korur. Tekrarlanan uyumlu olaylar geçmişte ayrı kalır. Zincir yeni kenar üretmez. Sonraki iptal, sona erme veya kaynak kaybı eski kararı canlandırmaz. Eski revizyona activate vermek kabulü geri almaz. Yeniden yürürlüğe koyma ayrı, açık yeni karar ve değerlendirme gerektirir.

CONTRADICTS iki uçta da değerlendirilir. SATISFIES ve VIOLATES için aynı yön, aynı uç revizyonları ve aynı sıralanmamış koşul metinleri aranır. Yeterli karşıt beyanlar CONFLICT_UNRESOLVED, kesinleşmemiş adaylar CONFLICT_CANDIDATE olarak ayrılır. Farklı kapsamlar birleştirilmez. Çatışma bulunmaması gerçek dünyada çelişki olmadığını kanıtlamaz.

## Görünümler ve unutma

P002 queryRelations ham sorgudur. P003 history, iki kesitte görünür revizyonları gerekçeleriyle verir. review inceleme nedenli satırları içerir. current ve selectCurrentContext yalnız eligible kayıtları verir. Reddedilmiş, iptal edilmiş, değiştirilmiş, süresi geçmiş, henüz etkin olmayan veya kapsam/koşul dışı kayıtlar excluded olur. Diğer engeller review_required üretir. İlişki iki uygun uç gerektirir. Sonuçlar tipli anahtara göre kararlıdır. reasons, explanations, conflicts, related ve events kararın incelenmesini sağlar. Boş güvenilir seçim NO_ELIGIBLE_RECORDS döndürür.

forget dizisindeki `{"source":{"kind":"markdown","ref":"a.md"},"state":"requested"}` kaynak sürümlerini kapsayan aday planı üretir. Kanıt indisleri sıfır tabanlıdır. Başka destek görünüyorsa reassess, aksi halde removal_candidate döner. Bu desteklerin bağımsızlığı varsayılmaz. Talep iptal veya fiziksel silme değildir. removed ilgili alıntıyı taşıyan bütün revizyonları, tombstones ise listelenen tipli revizyonları tüm görünüm kesitlerinde gizler. Karışık kaydın temiz sürümü ayrıca sağlanmalıdır.

Bu işlem bilinen bağlantılarla sınırlıdır. Serbest metindeki kopyaları bulmaz. P004/P005 için kayıt ve kaynak çözümleme, P006 için türev ve yeniden indeksleme, P009/P010 için erişim ve dış aktarım sınırları açıktır. Önbellek, yedek, arşiv, harici sağlayıcılar ve güvenli fiziksel silme için garanti verilmez.
