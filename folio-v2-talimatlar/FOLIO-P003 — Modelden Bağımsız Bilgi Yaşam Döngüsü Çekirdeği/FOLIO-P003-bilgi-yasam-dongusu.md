# FOLIO-P003 — Modelden Bağımsız Bilgi Yaşam Döngüsü Çekirdeği

| Alan | Değer |
| --- | --- |
| Paket | FOLIO-P003 |
| Revizyon | 1.0 |
| Durum | 12 ürün prensibi kullanıcı tarafından onaylandı; geliştirmeye hazır |
| Ön koşul | P001 ve P002 kapsam kabulü |
| Ürün | Folio Context |
| Sınır | Saf TypeScript alan çekirdeği; dış dünyaya erişim veya kalıcı depolama yok |
| Referans | FOLIO-P002.zip içindeki kaynak, testler ve teknik sözleşmeler |

## 1. Görev ve çalışma kuralları

P001 bilgi birimleri ve P002 ilişkileri üzerine, hangi bilginin hangi zaman ve kapsamda kullanılabileceğini belirleyen deterministik, model bağımsız bir yaşam döngüsü katmanı **uygula, test et ve belgele**. Sadece analiz veya plan oluşturup durma. P003 mevcut kayıtları saklayan ya da dosyalardan gerçekleri keşfeden bir sistem değil; çağıranın sağladığı yapılandırılmış bilgi, olay, kaynak gözlemi ve politika girdilerini değerlendiren saf çekirdektir.

- Önce `git status`, dal, mevcut diff ve izlenmeyen dosyaları incele. P001 ve P002 teslimleri commit edilmemiş olabilir. Bunları ve kullanıcıya ait diğer yerel değişiklikleri koru. Reset, clean, stash, zorla checkout, dosya üzerine yazma veya dal değiştirme ile kayıp oluşturma. Mevcut çalışma ağacında devam et.
- `src/core/knowledge.ts`, `src/core/relations.ts`, `tests/knowledge.test.ts`, `tests/relations.test.ts`, `docs/FOLIO-P001.md`, `docs/FOLIO-P002.md` ve iki sonuç raporunu oku. Yerel gerçek sözleşme farklıysa geriye uyumluluğu önceliklendir; farklılığı raporla.
- Var olan TypeScript, Zod ve Vitest altyapısını kullan. Yeni bağımlılık, model, embedding, ağ çağrısı, sunucu, DB, IPC, UI veya arka plan servisi ekleme.
- Editör, kaynak koruma, güvenli dosya erişimi, atomik kayıt, dış değişiklik kontrolü, merge, geçmiş, kurtarma ve stdio MCP `baseHash` mekanizmalarına dokunma.
- P001/P002 testlerini, belgelerini ve özgün ZIP teslimlerini değiştirme. Gerekirse yeni ek dışa aktarımlar yap; mevcut API davranışını değiştirme. Gereksiz refactoring yapma.
- Commit, push, release veya uzak CI işlemi yapma. P004 ve sonraki paketlere başlama.

## 2. Onaylanan ürün prensipleri

1. Çok boyutlu durum: Onay, doğrulama, zamansal geçerlilik ve kanıt sağlığı ayrı değerlendirilir.
2. Tarihsel hafıza: Bilgi değişiklikleri kullanıcı izinleri kapsamında izlenebilir; geçmiş sorgular desteklenebilir.
3. Sessiz üzerine yazma yok: Anlamlı değişiklikler revizyon veya yeni bilgi olarak temsil edilir.
4. Kontrollü yerine geçme: `SUPERSEDES` tek başına eski bilgiyi iptal etmez; kapsam, yetki ve geçerlilik değerlendirilir.
5. Zamansal doğruluk: Olay, öğrenme, kayıt ve yürürlük tarihleri karıştırılmaz.
6. Kaynak kaybı ayrımı: Dosyanın silinmesi bilginin yanlış veya iptal edilmiş olduğunu kanıtlamaz.
7. Kontrollü yayılım: Kaynak veya bilgi değişikliği ilişkileri incelemeye açabilir; otomatik toplu geçersizleştirme yapılmaz.
8. Çelişki ve döngü güvenliği: Çelişkili kararlar ve yerine geçme döngüleri sessizce çözümlenmez.
9. Unutma hakkı: Kullanıcı kalıcı hafızadaki bilgi ve türetilmiş içerikleri kaldırabilmelidir; fiziksel uygulama sonraki paketlere bırakılır.
10. Deterministik değerlendirme: Yapılandırılmış girdiler AI olmadan değerlendirilebilir.
11. Geriye uyumluluk: P001 ve P002 sözleşmeleri korunur; yeni yaşam döngüsü katmanı mevcut kayıtları bozmaz.
12. Kapsam disiplini: P003 saf yaşam döngüsü çekirdeğidir; depolama, izleme veya AI entegrasyonu içermez.

## 3. Mevcut sözleşme ve riskler

İncelenen P002 tesliminde:

- `KnowledgeUnit` ve `KnowledgeRelation` ortak `knowledgeFields` kullanır: `id`, `context`, `conditions?`, `provenance`, `validity?`, `approval?`, `verification`, `evidence`.
- `approval` yalnızca `approved | rejected` veya yok; `verification` `unverified | verified`. Verified beyanı için en az bir `supports` kanıtı gerekir. Bu gerçek doğruluk veya yetki garantisi değildir.
- `context` bilinmeyen veya `known` ve en az bir `dimension/value` çifti içeren yapı. `conditions` serbest metinlerdir. Bilinmeyen kapsam evrensellik değildir.
- `provenance.origin`: `source | user | model`; `creatorId` ve saat dilimli `recordedAt` isteğe bağlı. `KnowledgeUnit.occurredAt` tarih veya an olabilir. İlişki uçları `{kind: 'knowledge' | 'entity', ref}` şeklindedir; uç varlığı henüz kontrol edilmez.
- `validity` tarih veya saat dilimli ISO anı kabul eder. Her iki tarih aynı hassasiyetteyse sıra kontrol edilir; karışık hassasiyetin sırası tahmin edilmez. Geçerlilik yokluğu süresiz yürürlük kanıtı değildir.
- Kanıtlar `role: 'supports' | 'questions'`, özgün `quote` ve sürümlü Markdown adresi taşır. `address.source` içinde `kind: 'markdown'`, `ref` ve `revision` (`version` veya `sha256`); satır aralığı 1 tabanlı ve iki uç dahil, `heading` isteğe bağlı.
- P002 `createRelationCatalog`, `createKnowledgeRelation`, `serializeKnowledgeRelation`, `parseKnowledgeRelation`, `queryRelations` API'lerini sunar. 13 yerleşik tür ve özel katalog vardır. `queryRelations` bütün koleksiyonu doğrular, varsayılan olarak reddedilmiş/önerilmiş ve tarihsel kayıtları da döndürür; zamanı yorumlamaz. Bu sözleşme korunmalıdır.
- P002 `SUPERSEDES` ilişkisi kaynak (yeni) → hedef (eski) yönündedir. Kendine bağlantı reddedilir; çok düğümlü döngü değerlendirmesi yoktur. `CONTRADICTS` simetriktir. İlişki uçları revizyon değil mantıksal referans taşır.

| Açık risk | P003 yaklaşımı | Sonraya kalan |
| --- | --- | --- |
| Eski/reddedilmiş ilişkilerin bağlama girmesi | Ayrı güvenli güncel bağlam uygunluk değerlendirmesi | MCP'ye bağlama P009 |
| `verified` ile onayın karıştırılması | Boyutları koru, ayrı gerekçe üret | Gerçek kimlik/yetki denetimi P009 öncesi |
| Kaynak/sürüm ve uç varlığı | Verilen anlık görüntüyü değerlendir; çözülmeyen ucu engelle | P004/P005 gerçek referans ve kaynak çözümleme |
| Yerine geçme döngüsü ve çatallanma | Tespit, belirsizlik, sessiz kazanan yok | Otomatik anlamsal keşif P007/P008 |
| Ayrı özel katalogların çakışması | Tek açık katalog girdisi; yerleşik anlamı değiştirme | Katalog birleştirme/izolasyon P004 |
| Her sorguda tam koleksiyon doğrulama | Bir değerlendirme çalışmasında ortak doğrulama ve indeksler; döngüsüz sonlanma | Büyük veri performansı P004/P006 |

## 4. Uygulanacak alan modeli

Önerilen yerleşim `src/core/lifecycle.ts` ve gerekirse küçük saf yardımcı modüllerdir. İsimler öneridir; davranışlar zorunludur. Mevcut katı P001/P002 şemalarına yeni zorunlu alan ekleme. P003, yeni bir yan kayıt (sidecar) / zarf sözleşmesi kullanmalıdır. `createKnowledgeUnit` ve `createKnowledgeRelation` üzerinden orijinal doğrulama kurallarını yeniden kullan. Eski kayıtlar mevcut serileştirme fonksiyonları ile okunup yazılabilmelidir.

### 4.1 Kimlik ve revizyon

- Kayıt türü (`knowledge` veya `relation`), mantıksal kimlik ve opak revizyon kimliği bir arada tek bir revizyonu adresler. Aynı id'nin farklı türlerde kullanımı mümkündür. Revizyon kimliği bir sıralama sayısı veya dosya hash'i olarak varsayılmaz.
- Bir revizyon, P001/P002 payload'unun kayıpsız bir anlık görüntüsünü temsil eder; kaynak kanıtındaki belge revizyonu ile bilgi kaydı revizyonu farklı kavramlardır. Kimlik payload ile eşleşmelidir.
- Açık önceki revizyon referansı veya açık revizyon olayı, aynı mantıksal kayıt için bağlantıyı belirtir. İçerik benzerliği, dosya mtime'ı, dizi sırası veya daha yüksek numara otomatik revizyon seçimine neden olmaz.
- Düzeltme/metadata revizyonu ile anlam değişikliği ayrıdır. Örneğin yazım düzeltmesi aynı id'nin yeni revizyonu olabilir; farklı bir mimari karar yeni id ve `SUPERSEDES` ilişkisi gerektirir; yeni ölçüm bağımsız bilgi olarak kalabilir. Çekirdek anlam eşitliğini kendisi keşfetmez; değişiklik türü çağırandan gelir.
- Aynı revizyon kimliğiyle çelişen içerik, eksik önceki revizyon, kendine referans, revizyon döngüsü veya belirsiz birden çok revizyon başı sessizce kabul edilmez. İlgili kayıt için açık hata veya karantina/uygun değil sonucu üret. Girdiyi değiştirme.
- P001/P002'de revizyonu belirtilmemiş kayıtlar için açık legacy anlık görüntü uyarlaması sağla; kayıt tarihi veya revizyon sırası uydurma. Geçmiş bilgisi yoksa bilinmiyor olarak göster. Kalıcı kimlik üretimi ve tüm çalışma alanında benzersizlik P004 kapsamıdır.

### 4.2 Zaman ve yaşam döngüsü olayları

Her olayda benzersiz olay id, tipli kayıt/revizyon referansı, olay türü, kaydedilme anı (`recordedAt`, saat dilimli ISO anı), varsa etkili olma zamanı (`effectiveAt`) ve köken/gerekçe yer almalıdır. Gerekli olan alanın eksikliği belirgin hata veya değerlendirme belirsizliği üretmeli. Aynı id ile farklı olay reddedilmeli. Olaylar yeni koleksiyon/değerlendirme sonucu oluşturmalı; mevcut kayıtları mutasyona uğratmamalı.

Desteklenecek en az olay/işlem aileleri (isimleri örnektir): revizyonun kaydı, açık etkinleştirme veya yürürlük teyidi, iptal (`revoke`), yerine geçmenin kabul edilmesi, kaynak sağlık gözlemi, yeniden inceleme ihtiyacı, doğrulama/onay değişikliği (yeni revizyon veya açık izlenebilir olay olarak). Bunlar bir komutun gerçekten yetkili veya uygulanmış olduğunu garanti etmez. Açık iptal ile `approval: rejected` farklıdır. Reddedilmiş kayıt otomatik olarak iptal edilmiş sayılmaz.

- Olay zamanı (`occurredAt`), kaynak/provenance kayıt zamanı, Folio'nun öğrenme zamanı (`observedAt` veya eşdeğeri), yaşam döngüsü olayı kayıt zamanı ve yürürlük zamanı ayrı kavramlardır. Bilinmeyenler için uydurma tarih üretme; `Date.now()` ile doldurma.
- Tarihsel değerlendirme iki açık ekseni desteklemelidir: `effectiveAsOf` (hangi tarihte geçerli?) ve `knownAsOf` (o ana kadar hangi bilgi/olay/gözlem biliniyordu?). İkisi de çağıran tarafından verilir; `knownAsOf` saat dilimli an olmalıdır. Daha sonra öğrenilmiş olaylar geçmişe ilişkin sorguda yalnızca bilgi kesiti izin veriyorsa kullanılır. Bilgi kesiti bilinmiyorsa veya kaydın öğrenme tarihi eksikse geçmiş bilgi iddiası kurma.
- Eski payload'lar veya olaylar yoksa tarihi yeniden icat etme. Sonuçta tarihsel kapsamın eksik olduğunu belirt. Geçmiş sorgu desteği, mevcut olay ve revizyon dizilerinin değerlendirilmesidir; depolama garantisi değildir.
- Tüm değerlendirmeler açık zaman girdilerine bağlı ve yerel makine saat diliminden bağımsız olmalı. Aynı girdi aynı sonucu vermeli. Saat dilimli anları gerçek zaman çizgisinde kıyasla (ISO metin sırasına göre değil). Gün-gün kıyası takvim günü olarak yapılır. Önerilen P003 politikası: aynı hassasiyette `from` ve `until` dahil; an-gün karışık kıyasta açık bir takvim politikası verilmedikçe `unknown`/belirsiz dön. İsteğe bağlı takvim politikası uygulanacaksa açıkça UTC veya belirli saat dilimi olarak belgelenmeli, gün sınırları test edilmeli; yerel saat dilimi sessizce kullanılmamalı. İlk sürüm için karışık kıyasın belirsiz bırakılması yeterlidir.
- Eksik sınır tek başına olumsuz/olumlu yürürlük kararı değildir. Örneğin yalnızca `until` olması henüz sona ermemiş olmayı gösterebilir ama başlangıç bilinmez; etkinlik için açık yürürlük kanıtı/politika gerekir. `from` ile ileriye açık bir aralık, aksi bir yaşam döngüsü olayı yoksa açıkça belgelenmiş politika altında değerlendirilebilir. P001/P002'nin tarihsiz kayıtları varsayılan olarak `active` ilan edilmemeli.
- Olayların girdi sırası sonuç belirlememelidir. Aynı etkili zamanda çelişen olayların iş sırası belirsizse açık çelişki sonucu üret; lexicographic id veya son gelen kazanır yaklaşımı kullanma.

### 4.3 Çok boyutlu durum sonucu

En az şu bağımsız boyutları ve makinece okunabilir gerekçeleri sun:

| Boyut | Beklenen değerler / anlam |
| --- | --- |
| Approval | `unapproved` (mevcut approval yok), `approved`, `rejected` |
| Verification | `unverified`, `verified` — kayıt beyanı, gerçek yetki garantisi değil |
| Lifecycle | `unknown`, `scheduled`, `active`, `superseded`, `expired`, `revoked` |
| Evidence health | `unchecked`, `current`, `changed`, `missing`; ek olarak `inaccessible`, `mixed` ve `none` veya eşdeğer ayrıntılı sonuçlar |
| Review | İnceleme gerekiyor mu, nedenleri ve ilgili kayıt/kanıt/olay id'leri |
| Conflict | Çözümlenmemiş açık çelişki, döngü, çatallanma veya belirsiz kapsam; normal durumdan ayrı |
| Eligibility | `eligible`, `review_required`, `excluded` veya eşdeğer; neden kodları, kullanılan politika ve zaman kesiti |

Bu değerler türetilmiş değerlendirme sonucudur; P001/P002 payload'una yazılmaz. Bir kayıt `verified` + `rejected` + `active` olabilir; güncel bağlam için reddedilmiş olduğundan dışlanır. Doğrulanmış fakat eski kayıt tarihsel sorularda ayrı görünür. Aynı anda birden çok engel varsa tüm gerekçeleri koru. Çatışan yaşam döngüsü olaylarını tek bir durum ile gizleme; belirsizlik/çelişki ayrıca dönmelidir.

Örnek neden kodları: `APPROVAL_REJECTED`, `VERIFICATION_UNCONFIRMED`, `TIME_UNKNOWN`, `TIME_FUTURE`, `TIME_EXPIRED`, `SOURCE_CHANGED`, `SOURCE_MISSING`, `SOURCE_INACCESSIBLE`, `NO_SUPPORTING_EVIDENCE`, `SCOPE_UNKNOWN`, `SCOPE_MISMATCH`, `CONDITION_UNRESOLVED`, `ENDPOINT_UNRESOLVED`, `SUPERSESSION_UNAUTHORIZED`, `SUPERSESSION_CYCLE`, `SUPERSESSION_FORK`, `CONFLICT_UNRESOLVED`, `HISTORY_INCOMPLETE`. Kesin isimler uygulama sözleşmesinde belirlenebilir. İnsan tarafından okunabilir açıklama ekle; gerekçe yalnızca serbest metin olmasın.

## 5. Kanıt sağlığı ve kaynak kaybı

Gerçek dosya okuma yok. Kaynak sağlık girdisi, çağıranın verdiği sürüme ve gerekiyorsa belirli adres/alıntıya bağlı gözlemdir. En az kaynak ref, kind, beklenen belge revizyonu, gözlem zamanı ve durum taşımalıdır. Adres seviyesinde gözlem varsa ilgili satır aralığı/alıntı kimliği ile bağlanmalıdır. Bir dosyanın sürümünün eşleşmesi, tek başına alıntının gerçekliğini doğrulamaz; sağlık ve alıntı doğruluğu farklıdır. P003 dosya yolu çözmez ve hash hesaplamaz.

- `current`: bildirilen kaynak/sürüm eşleşiyor. `changed`: bildirilen güncel sürüm farklı. `missing`: kaynak yok olarak bildirilmiş. `inaccessible`: erişim hatası/izin nedeniyle varlığı veya içeriği bilinmiyor. `unchecked`: uygun gözlem yok. Bunlar çağıranın verisi olup gerçek dünyayı P003 kontrol etmez.
- Kaynak veya sürüm aynı ada sahip diye başka bir kanıtla eşleştirme; `version` ve `sha256` birbirine dönüştürülmez. Hash kıyası yapılıyorsa 64 haneli hex için büyük/küçük harf davranışı belgelenir. Gelecekteki gözlemler `knownAsOf` öncesinde kullanılmaz. Aynı zamanda karşıt sağlık gözlemi varsa belirsizlik dön.
- Her kanıtın `supports`/`questions` rolü ve sağlığı ayrı korunur. Güncel bir `questions` kanıtı destekleyici kanıt yerine geçmez. Birden çok kanıtın varlığı bağımsızlık veya doğruluk puanı değildir.
- Bir kaynak değişmişse, ilgili eski alıntı veya iddia otomatik olarak yeni belge sürümüne taşınmaz; yeniden kanıtlandırma gerekir. Bir kaynak silinmişse iddiayı otomatik yanlış, revoked, expired veya superseded yapma.
- Bir destek kaynağının kaybı diğer geçerli kanıtları silmez. Kısmi sağlık `mixed`/ayrıntılı sonuç olarak görünür. Tüm destekler erişilemez, kontrolsüz veya değişmişse güncel güvenilir bağlama girmemeli. Varsayılan ihtiyatlı politika kısmi destek kaybını da incelemeye ayırabilir; seçilen kural belgelenmeli ve test edilmeli.
- Bir eski sürüm arşivde mevcut olsa bile bugünkü kaynakla eşleştiğini söyleme. Tarihsel kaynak erişilebilirliği ile güncel sürüm eşleşmesini ayrı değerlendir. Arşivleme ve içerik saklama kullanıcı politikasının konusu; P003 kendi kendine kaynak kopyalamaz.

## 6. Kapsam ve koşul denetimi

- Mevcut `context` ve `conditions` alanlarının anlamlarını koru. Kapsam kıyasını yapılandırılmış çiftlerle deterministik yap. `unknown`, boş/eksik kapsam, farklı değerler ve çelişkili boyutlar için sessiz eşdeğerlik yok.
- P002 sorgusu verilen çiftlerin bulunmasını yeterli sayar. P003'te bir kaydın belirli bir değerlendirme bağlamında güvenilir kullanımına ve supersession'a izin vermek ayrı bir karardır. Varsayılan olarak tam ve çelişkisiz kapsam eşleşmesi (çift kümelerinin eşitliği, sıra önemsiz) ile ilerle. Daha geniş/dar kapsamın birbirini kapsadığına dair otomatik ontolojik çıkarım yok. Aynı boyut için birden fazla farklı değer açık çoklu-kapsam semantiği kararlaştırılana kadar belirsiz kabul edilmelidir. Bu yalnızca P003 değerlendirme politikasıdır; geçerli eski P001/P002 kayıtları reddedilmez veya yeniden yazılmaz.
- Serbest metin koşullarını doğal dille yorumlama. Koşul varsa çağıranın güven sınırından gelen açık yapılandırılmış çözüm (satisfied/unsatisfied/unknown veya eşdeğeri) olmadan kesin uygunluk veya yerine geçme sonucu üretme. Koşul çözümünü kayıt/revizyon ve değerlendirme bağlamına bağla. Koşulun yokluğu bilinmeyen kapsamı evrensel yapmaz.
- Kapsam uyuşmazlığını bir çelişki olarak göstermeden önce kapsamları ayır. P003 proje erişim yetkisini kurmaz; aynı proje metninin eşleşmesi yetkilendirme değildir.

## 7. Kontrollü SUPERSEDES

`SUPERSEDES` P002'de bir ilişki iddiasıdır; yeni kaydın eski kaydı gerçekten yürürlükten kaldırması ayrı bir yaşam döngüsü kararıdır.

### 7.1 İşleme koşulları

Yerine geçme işlemi yalnızca aşağıdaki girdiler açıkça mevcut ve tutarlıysa uygulanabilir:

1. P002 ilişki tipi tam olarak yerleşik `SUPERSEDES`, yönü kaynak (yeni) → hedef (eski). Her iki uç `knowledge`; gerçek kayıtlar çağıranın verdiği anlık görüntüde çözülebiliyor. İlişki ve iki uç belirli revizyonlara bağlanmış; mantıksal id'ye bağlı eski kararın sonraki revizyonuna otomatik aktarım yok.
2. İlişki `approved` ve `verified`, destekleyen kanıt var, ilgili kanıt sağlığı ve kapsam/koşul değerlendirmesi yeterli. Reddedilmiş veya inceleme bekleyen ilişki yürürlük değiştiremez. Kaynak ve hedefin durumları ayrı korunur; yeni kararın yürürlüğe girişi için açık kanıt/politika gerekir. Bilgi birimleri P003'te birbirini otomatik doğrulamaz.
3. Çağıranın güven sınırından sağlanan açık bir kabul/uygulama olayı ve yetki değerlendirme sonucu mevcut. Bu sonuç ilişki revizyonu, iki uç revizyonu, kapsam ve yürürlük zamanı ile bağlı olmalı. `provenance.origin: user`, `creatorId`, `approval` veya `verified` tek başına yetki değildir. Eksik/olumsuz yetki girdisi değişiklik uygulamaz. P003 kullanıcı kimliğini doğrulamaz, yetki vermez; güvenilir girdinin nasıl oluşturulacağı P009 öncesi tasarlanacaktır. Örnek testlerde yetki girdisi sentetik fixture'dır; bu API doğrudan ajana açılmaz.
4. Yürürlük zamanı belirli ve değerlendirme kesitinde etkili; yeni karar o yürürlük zamanında etkin olabilecek durumda. Gelecek tarihli onay eskiyi erkenden kaldırmaz. Eski kararın farklı tarih veya kapsamda kalan kullanımı korunur.
5. Uygulanabilir olaylar kümesinde döngü, birden çok çelişkili ardıl, eksik revizyon veya diğer çözümlenmemiş çelişki bulunmamalı.

### 7.2 Zincir, çatallanma ve geri alma

- Kabul edilmiş A → B → C zincirinde A, B'nin; B, C'nin yerine geçmiştir. Doğrudan olay kayıtlarını koru; yeni `SUPERSEDES` kenarı üretme. C'nin durumu ilgili zaman kesitinden hesaplanır. Zincir çözümü otomatik genel graf muhakemesi değildir.
- A → B → A veya daha uzun döngülerde belirli döngü üyelerini/etkilenen kayıtları raporla; hiçbirini sessizce kazanan yapma. Döngü içeren işlemler eskiyi otomatik iptal etmez, ilgili güncel bağlam güvenli olarak engellenir.
- Aynı hedef için birbirinin yerini aldığı kanıtlanmamış iki farklı etkin ardıl varsa çatallanma/çelişki dön; son kayıt kazanmaz. Aynı revizyon çifti için tekrarlanan uyumlu olaylar durum etkisini katlamamalı; çelişen olaylar görünür olmalı. İki bağımsız kapsamı otomatik aynı çatallanma olarak sınıflandırma.
- Bir kez geçerli biçimde uygulanmış yerine geçme işlemi tarihsel olaydır. Sonradan yeni kararın süresinin bitmesi, iptali veya ilişkinin kaynak kaybı eski kararı kendiliğinden canlandırmaz. Tarihsel kabulün kanıtı bugün bozulmuşsa inceleme gerekçesi üret; geçmiş olayı sessizce yok sayma. Uygulama anındaki kararın hangi girdilerle kabul edildiği referanslarla korunmalı; bugün sağlanan kaynak sağlığı geçmişteki sağlık gözleminin yerine yazılmaz.
- Eski kararı yeniden yürürlüğe almak ancak açık yeni bir yaşam döngüsü kararı ile mümkün olabilir. Bu pakette karmaşık geri alma protokolü zorunlu değildir; otomatik canlanma yasaktır, açık yeni kayıt/olay yolu ve sınırı belgelenmelidir.

## 8. Çelişkiler ve kontrollü yayılım

### 8.1 Çelişki değerlendirmesi

P002 `CONTRADICTS` simetrik ilişki iddiasını kullan. P003 serbest metinlerde yeni çelişki keşfetmez ve `SATISFIES`/`VIOLATES` ilişkilerini ölçümden hesaplamaz. Açık, güvenilir, aynı kapsam ve ilgili zaman kesitindeki karşıtlıklar çözümlenmemiş çatışma olarak işaretlenir. Önerilen/kanıtı belirsiz karşıtlıklar inceleme adaylarıdır; doğrulanmış çatışma olarak sunulmaz. `SATISFIES` ve `VIOLATES` aynı tipli uçlar, revizyon, kapsam ve değerlendirme koşullarında birlikte etkinse bunları da açık karşıtlık olarak raporla; farklı test koşullarını birleştirme. Eksik karşıtlık kaydı çelişki olmadığını kanıtlamaz. Hiçbir karşıt kayıt otomatik silinmez. `EQUIVALENT_TO` otomatik birleştirme, `CONTRADICTS` geçişli çıkarım yapmaz.

### 8.2 İnceleme etkisi

- Verilen kaynak değişikliği/kaybı gözlemleri ile bunlara kanıt olarak bağlanan bilgi ve ilişkilerin yeniden değerlendirilmesi gereken revizyonlarını belirle.
- Bilgi revizyonu veya durum değiştiğinde, P002 uç referansları üzerinden doğrudan gelen/giden ilişkileri inceleme adayı olarak belirle. Özellikle `JUSTIFIED_BY`, `DERIVED_FROM`, `SATISFIES`, `VIOLATES`, `IMPLEMENTS`, `DEPENDS_ON`, `SUPERSEDES` için gerekçe üret. Bilginin değişmesi komşu bilgiyi otomatik yanlış yapmaz.
- Örnek: kabul kriteri %99,5 → %99,9 değişirse önceki ölçümün değeri değişmez; `SATISFIES` ilişkisi ve karar dayanakları incelemeye alınır. Yeni sonucu hesaplamak P008'in konusudur.
- İlk sürüm doğrudan etki listesini üretmekle sınırlı kalabilir. Birden çok adım istenirse yalnızca açıkça belgelenmiş ilişki yönleri ve derinlik/adet sınırı ile, ziyaret edilen tipli referansları izleyerek sonlanmalı. Zorunlu gereksinim sınırsız yayılım değildir. Kısmi/limitli sonuçlar belirtilmeli. Varsayılan olarak tüm ağda toplu invalidation, onay iptali, yeni kenar veya otomatik yeniden doğrulama yok.
- Çıktı etkilenen revizyon/ilişki referansları, neden kodu ve tetikleyici gözlem/olay referansını taşır. Girdiyi değiştirme. Aynı olay tekrar değerlendirildiğinde yinelenen etki veya farklı bir sonuç üretme.

## 9. Güncel bağlam uygunluğu ve tarihsel kullanım

Mevcut `queryRelations` ham sorgudur. **Aynı API'yi ve varsayılan davranışını koru.** Ayrı yaşam döngüsü sorgu/değerlendirme API'si oluştur (ör. `evaluateLifecycle`, `selectCurrentContext`, `evaluateHistoricalContext`, `planReviewImpact`). Bunlar örnek adlardır.

Önerilen ihtiyatlı varsayılan güncel bağlam politikası:

| Durum | Sonuç |
| --- | --- |
| Reddedilmiş, yürürlükten kaldırılmış, yerine geçilmiş, sona ermiş veya henüz yürürlüğe girmemiş | `excluded` |
| Zaman/kapsam/koşul bilinmiyor, kaynağın sağlığı yeterli değil, doğrulama/otorite girdisi eksik, açık çatışma, revizyon/ilişki ucu çözümsüz | `review_required` (güvenilir güncel seçime dahil değil) |
| Açık yürürlük, kapsam ve koşul uygun; güvenilir girdiler doğrulama/onay kriterlerini karşılıyor; destek kanıtı güncel; çözülmemiş çatışma yok | `eligible` (verilen politika ve girdiler altında) |

- İlk sürümde güvenilir güncel seçim için `approved` + `verified` ve yeterli dış değerlendirme girdisi gerektiren ihtiyatlı politika uygula. Her olgu/ölçümün yetkili bir onayı olmak zorunda değildir; ileride tür bazlı politikalar eklenebilir. Bu karar P001/P002 kayıtlarının geçerliliğini değiştirmez; tarihsiz/onaysız kayıtlar arama ve inceleme görünümünde kalır. Eksik değerlendirme girdisinde sırf payload `verified` olduğu için güvenilir bağlama dahil etme.
- Güven sınırı ayrı: `eligible` yalnızca sunulan girdi/politika altında hesaplanan uygunluktur; içerik doğruluğu, gerçek yetki, kaynak gerçekliği veya tüm çelişkilerin keşfedildiği garantisi değildir. Bir dış değerlendirme/kontrol girdisi kullanıyorsan belirli revizyon, kapsam ve zaman kesitine bağla. Çağıranın kendi beyanı olarak kalan alanlar açıkça belirtilmeli. Bu API'leri dış ajanların yetkilendirme aracı olarak kullanma.
- İlişkinin uygunluğu kendi boyutları ve çözülmüş uçlarıyla değerlendirilir. Uç kayıtları uygunsuz, tarihsel veya inceleme durumundaysa ilişki güncel güvenilir seçime sızmamalı; eski bilgiyi açıklayan tarihsel ilişkiler ayrı görünümde tutulabilir. `SUPERSEDES` olayını değerlendiren iç işlem ile genel güncel bağlam filtresini birbirine karıştırma: hedefin superseded olması kabul edilmiş tarihsel işlemin kendisini iptal etmez.
- Ham, inceleme, güncel güvenilir ve tarihsel sonuçları açıkça ayır. Tarihsel görünümde eski/reddedilmiş kayıtlar durumları ve gerekçeleriyle sunulabilir; geçmişte de uygun olup olmadıkları ancak iki zaman ekseniyle değerlendirilebilir. Kaynağa erişim/saklama politikasına saygı zorunludur; kaldırılmış veriyi yeniden üretme.
- Eleme gerekçeleri ve kullanılan kesitler test edilebilir şekilde dönmeli. Uygun kayıt yoksa boş liste + açıklama; doğrulanmamış kayıtlarla sessizce doldurma. Sonuç, indeksin kapsamadığı dünyaya ilişkin kesin karar değildir.

## 10. Unutma hakkı — yalnızca kavramsal sınır ve saf planlama

P003 fiziksel silme yapmayacaktır. Kaynak kaybı, arşivleme ve açık unutma talebi üç farklı olay/işlemdir. İstenirse ayrı bir saf etki planlayıcısı uygulanabilir; asgari olarak sözleşme ve test edilebilir durum/etki temsili gereklidir:

- Açık unutma isteği ile kaynak referansını, ilgili kanıtları, bilinen revizyonları ve yalnızca o kaynağa dayanan ilişkili bilgileri inceleme/kaldırma adayı olarak belirle. Başka bağımsız dayanakların varlığını otomatik varsayma; destekli/karışık kayıtları yeniden değerlendirme adayı yap.
- Unutma talebi yürürlük iptali anlamına gelmez. Uygulanmış kaldırma/tombstone girdisi söz konusuysa, ilgili kaldırılmış içerik mevcut veya tarihsel bağlam çıktısında yeniden sunulmamalı. Kullanıcının talebi tek başına fiziksel silmenin tamamlandığı anlamına gelmez.
- Girdilerin kapsamadığı türevler, kopyalar, arşivler, önbellek, yedek ve harici sağlayıcılara aktarılmış veriler hakkında silme garantisi verme. P004/P005/P006/P009/P010 için gerekli silme/yeniden indeksleme ve dış aktarım sınırlarını belgele. Fiziksel güvenli silme ve retention kararı açık kalır.

## 11. Veri sözleşmesi ve API nitelikleri

- P003'e özel yeni zarf/olay modelleri için açık bir sözleşme sürümü (örn. `schemaVersion: 1`) kullan; mevcut P001/P002 JSON formatlarını sürümlemek amacıyla değiştirme. Bu P004 kalıcı depolama şeması değildir. Gelecekteki bilinmeyen P003 şema sürümlerini sessizce yorumlama.
- Yeni modellerin Zod veya eşdeğer mevcut mekanizma ile katı biçimsel doğrulaması, kayıpsız JSON dönüşümü ve anlamlı hata yolları bulunmalı. Tarih, revizyon, olay ve kayıt kimliği çakışmaları kontrol edilmeli. Serbest metin/kanıt alıntıları, koşullar ve eski alan anlamları korunmalı. Özel ilişki kataloğu açık girdi olarak taşınmalı.
- Mantıksal referans ile revizyon referansı, olay id ile kayıt id, belge revizyonu ile bilgi revizyonu karıştırılmamalı. Uçların yalnızca verilen anlık görüntüde çözümlenmesi tam çalışma alanı referans bütünlüğü garantisi değildir.
- Saf API: açık snapshot, olaylar, kaynak gözlemleri, kapsam/koşul değerlendirmesi, güven/yetki girdisi, katalog, zaman kesitleri ve politika alır. Bir değerlendirme çalışmasında ortak girdileri mümkün olduğunca bir kez doğrula ve tipli id'lerle indeksle; döngü tespiti sonlanmalı. Benchmark veya sınırsız kapasite iddiası yok. Sonuç sırası kararlı, girdi sırası karar belirleyici olmamalı.
- Yeni sözleşme P004 tarafından ileride saklanabilir; dosya yolu, tablo, DB migration, global id stratejisi, workspace erişimi, olay günlüğünün fiziksel saklama biçimi veya transaction kararı alma.

## 12. Kabul senaryoları (24 zorunlu senaryo)

Her satır için somut sentetik fixture ve otomatik test veya uygun regresyon kanıtı üret. Bir test birden çok senaryoyu kapsayabilir; test adedi ile kabul senaryosu adedini karıştırma. Başarısız/çalıştırılamayan senaryoyu geçti olarak işaretleme.

| ID | Senaryo ve beklenen sonuç |
| --- | --- |
| P003-T01 | Orijinal P001/P002 JSON, API, 24 çekirdek testi (10+14) ve ham `queryRelations` davranışı değişmez; ham sorguda eski/reddedilmiş ilişki bulunabilir. |
| P003-T02 | `verified` + `rejected` + zamansal active ayrı temsil edilir; güvenilir güncel seçimden dışlanır. Onaysız, doğrulanmamış ve tarihsiz legacy kayıt active/eligible olarak uydurulmaz. |
| P003-T03 | Tarih/tarih ve an/an sınırları, tam başlangıç/bitiş, ileri tarih ve sona erme; offset'leri farklı aynı an eşit; süreç saat dilimi sonucu değiştirmez. |
| P003-T04 | Tarih/an karışımı veya eksik başlangıç için açık politika yoksa belirsiz; P001/P002'nin geçerli karışık tarih kayıtları bozulmaz. Geçersiz yeni P003 zaman girdisi reddedilir. |
| P003-T05 | İki zaman ekseni: 1 Aralık olayı 5 Aralık öğrenilmişse 3 Aralık bilgi kesitinde görünmez, sonraki kesitte geçmiş olay olarak görünür. Öğrenme zamanı eksikse tarihsel kesinlik iddiası yok. |
| P003-T06 | Aynı id'nin düzeltme revizyonu ile yeni karar ve bağımsız yeni ölçüm ayrılır. Eski payload korunur; girdi mutasyonu yok. |
| P003-T07 | Aynı revizyon id ile farklı içerik, eksik predecessor, revizyon döngüsü ve belirsiz iki baş sessizce çözülmez. Girdi sırası değişse de karar değişmez. |
| P003-T08 | Güncel kaynak gözlemi, değişmiş sürüm, missing, inaccessible, unchecked birbirinden ayrılır. Aynı ref farklı revision ile kanıt sessizce güncellenmez. |
| P003-T09 | İki destekten biri kaybolduğunda diğer destek korunur; yalnızca questions kanıtı uygunluk sağlamaz. Tüm destek kaybında güvenilir güncel seçim engellenir. |
| P003-T10 | Kaynak kaybı, doğrulanmış bilgiyi yanlış/iptal edilmiş yapmaz. Eski arşiv sürümü mevcut olsa bile güncel sürüm eşleşmesi varsayılmaz. Gelecekteki sağlık gözlemi geçmiş bilgi kesitine sızmaz. |
| P003-T11 | Bilinen eş kapsam, farklı proje/sürüm, eksik/unknown kapsam, aynı boyutta farklı değer ve çözülmemiş serbest metin koşulu; kapsam ve koşul belirsizliği yanlış supersession veya çatışma üretmez. |
| P003-T12 | Önerilen/verified fakat onaysız, reddedilmiş veya destek/sağlık girdisi yetersiz SUPERSEDES eskiyi iptal etmez. |
| P003-T13 | Onaylı/doğrulanmış SUPERSEDES için gerçek yetki girdisi yoksa eskiyi iptal etme; `origin:user` ve `creatorId` yetki sayılmaz. Kabul girdisi farklı revizyon/kapsama aitse uygulanmaz. |
| P003-T14 | Tam girdili, yetki değerlendirmesi olumlu, aynı kapsamda ve etkili SUPERSEDES eski revizyonu superseded olarak gösterir. Gelecek tarihli işlem eskiyi erkenden iptal etmez. |
| P003-T15 | SUPERSEDES uçları eksik, yanlış tipte veya belirli revizyona bağlanmamışsa değişiklik yok; entity uçlarını knowledge olarak yorumlama. |
| P003-T16 | A→B→C kabul edilmiş zincirinde doğrudan olaylar korunur; yeni ilişki oluşturulmaz. Yeni kararın expiry/revoke veya sonradan kaynak kaybı eskiyi otomatik canlandırmaz. |
| P003-T17 | İki ve üç düğümlü SUPERSEDES döngüsü sonlanarak tanılanır; döngü üyeleri/etkilenen kayıtlar güncel güvenilir seçimden engellenir, sessiz kazanan yok. |
| P003-T18 | Aynı hedef için iki çözümlenmemiş ardıl ve eş zamanlı karşıt olaylar deterministik çatallanma/çelişki üretir; id/dizi sırasına göre kazanan seçilmez. Farklı kapsamlar otomatik aynı çatallanma olmaz. |
| P003-T19 | Açık CONTRADICTS simetrik olarak ele alınır; önerilen karşıtlık ile doğrulanmış çatışma ayrılır. Aynı kapsam/revizyonda SATISFIES ve VIOLATES birlikteyse görünür; farklı koşullarda otomatik çatışma yok. |
| P003-T20 | Kaynak değişince ona bağlı bilgi ve ilişkiler; gereksinim revizyonu değişince doğrudan kenarlar incelemeye çıkar. Eski ölçüm değişmez, kenarlar otomatik iptal edilmez. Döngülü komşulukta sonlanma, tekrar girdisinde kararlılık. |
| P003-T21 | Güvenilir güncel seçim sadece tüm politika koşullarını karşılayan kayıtları ve uygun uçlu ilişkileri içerir; ham/tarihsel/inceleme görünümü ayrı. Kaynak veya yetki girdisi eksikse boş güvenilir seçim + nedenler. |
| P003-T22 | Kaynak kaybı, arşiv ve açık unutma farklı temsil edilir; kaldırıldığı bildirilen içerik tarihsel/güncel çıktıdan sızmaz; çok kaynaklı içerik yeniden değerlendirilir; fiziksel silme iddiası yok. |
| P003-T23 | P003 zarf/olay JSON roundtrip, katı alan kontrolü, sürüm tanıma, yinelenen id ve çelişkili olay/gözlem güvenliği; özel katalog davranışı korunur; bilinmeyen özel türlerden yaşam döngüsü çıkarımı yok. |
| P003-T24 | Yeni bağımlılık yok; saf çekirdek ağ/model/DB/dosya erişimi yapmadan çalışır. Tam birim testleri, üretim derlemesi, Playwright/Electron regresyonu ve mevcut dosya/MCP güvenliği korunur. |

Özellikle negatif testler önemlidir. Bir testin yalnızca istisna atmaması, yanlış bilgiyi güvenilir olarak seçmemesi gerektiğini doğrulamaz; uygunluk ve neden kodlarını assert et. Gerekirse hatalı snapshot'ın tamamını reddetmek ile sadece ilgili kaydı karantinaya almak arasındaki tercihi teknik sözleşmede açıkla; güvenli sonuç olmadan sessiz kısmi başarı yok.

## 13. Kapsam dışı

- SQLite/Neo4j/vector DB, kalıcı kayıt, migration, transaction, global kimlik ve katalog birleştirme.
- Dosya izleme, dosya okuma, hash hesaplama, gerçek belge/alıntı doğrulama, kaynak taşıma/yeniden adlandırma çözümlemesi.
- RAG, embedding, LLM, doğal dil ilişkisi keşfi, otomatik bilgi eşleştirme, genel graf çıkarımı, sayısal kural motoru.
- Ajan erişim politikası uygulaması, MCP yeni araçları, gerçek authentication/authorization, çalışma alanı izolasyonu, ağ iletişimi.
- Fiziksel silme, arşiv/retention/backup, şifreleme, dış sağlayıcıdan veri silme.
- UI, otomatik olay üretimi, otomatik background reindex, paketleme ve release.

## 14. Teslimat ve doğrulama

1. Yeni saf TypeScript yaşam döngüsü kaynak dosyaları (öneri `src/core/lifecycle.ts`) ve `tests/lifecycle.test.ts` (gerekirse yardımcı dosyalar).
2. `docs/FOLIO-P003.md`: yeni veri/olay sözleşmeleri, API, zaman sınırı ve kapsam/koşul politikaları, güven sınırı, `SUPERSEDES` kabulü, history/forget davranışı, örnek JSON ve çağrılar; neyin doğrulanmadığı. P001/P002 ile uyumluluk açıkça belgelenmeli.
3. `docs/FOLIO-P003-RESULT.md`: başlangıç dalı/referansı ve yerel değişiklik durumu, değişen dosyalar, uygulanan kararlar, sapmalar, çalıştırılan komutlar ve gerçek test çıktıları, T01–T24 kabul matrisi (kanıt/test adı ile), kalan riskler ve P004/P009'a devir. Sayılar gerçek çalıştırmadan gelmeli.
4. `docs/memory/STATUS.md` mevcutsa yalnızca yeni P003 bölümü ekle. P001/P002 geçmişini koru.
5. `teslimler/FOLIO-P003.zip`: yeni/değişen kaynaklar, testler, teknik sözleşme, sonuç raporu, gerekiyorsa önceki P001/P002 ilgili dosyaları ve değişiklik diff'i. Özgün P001/P002 teslim ZIP'lerini değiştirme. Gizli içerik, API anahtarı, .env, müşteri dokümanı, node_modules veya tüm çalışma alanını dahil etme. Arşiv bütünlüğünü doğrula ve dosya listesini raporla.

Başlangıç referansı Codex'in P002 raporundaki 87/87 birim testi, 21/21 Playwright/Electron ve başarılı build'dir; mevcut ortamda yeniden ölç. Başlangıç farklıysa sebebini araştır ve raporla; sayı tutturmak için test silme veya gevşetme.

Mevcut projedeki komutları doğrulayarak en az `npm test`, `npm run build`, `npm run test:e2e` çalıştır. P003 çekirdek testlerini API anahtarı/model/servis gerektirmeyen temiz yerel ortamda da çalıştır. Ağ erişimi fiilen engellenmediyse yalnızca bu koşulu doğruladığını söyle; ağ izolasyonu testi yapmış gibi raporlama. Derleme uyarılarını ve başarısız testleri gizleme. Başarısız veya çalıştırılamayan kontrolü gerekçesiyle belirt.

**Tamamlanma ölçütü:** P001/P002 sözleşmeleri ve yerel çalışmalar korunmuş, T01–T24 kanıtları sunulmuş, P003 salt çekirdek kapsamı aşılmamış, teknik sözleşme ve sonuç raporu hazır, bağımsız inceleme arşivi doğrulanmış olmalıdır. Paket teslimi tam ürün kabulü veya güvenlik sertifikasyonu değildir. Commit/push/release yapılmaz.

## 15. Tasarım kararlarının sınırı

12 ürün prensibi kullanıcı onaylıdır. Yan kayıt/zarf, açık iki zaman ekseni, karışık hassasiyette belirsizlik, aynı hassasiyette dahil sınırlar, ihtiyatlı tam kapsam eşleşmesi, yetki değerlendirmesinin dış girdi olması, ayrı güvenilir bağlam API'si ve T01–T24 senaryoları bu prensipleri uygulanabilir kılmak için önerilen P003 teknik mikro kararlardır. Fiziksel depolama, genel yetki mimarisi, AI çıkarımı ve alan ontolojisi kesinleştirilmemiştir. Codex eşdeğer güvenli bir API biçimi seçebilir; davranış farklarını gerekçesiyle raporlamalı, ürün prensiplerini gevşetmemelidir.
