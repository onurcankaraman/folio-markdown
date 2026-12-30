# FOLIO-P002 — Modelden Bağımsız Sinaps ve İlişki Çekirdeği

| Alan | Değer |
| --- | --- |
| Paket | FOLIO-P002 |
| Revizyon | 1.0 |
| Durum | Kullanıcı tarafından onaylanan prensipler; geliştirmeye hazır |
| Ön koşul | FOLIO-P001 kapsam kabulü |
| Ürün | Folio Context |
| Sınır | Saf TypeScript alan çekirdeği; ilişki keşfi ve muhakeme yok |

## 1. Görev ve çalışma kuralları

Folio'nun mevcut bilgi çekirdeği üzerine tipli, yönü belirli, kanıtlanabilir, modelden bağımsız ilişki kayıtlarını ve bunların temel sorgulama sözleşmesini **uygula, test et ve belgele**. Yalnızca analiz veya plan üretip durma. Bu paket bir GraphRAG uygulaması, otomatik ilişki keşif motoru veya kullanıcıya sunulmuş tamamlanmış bilgi grafı değildir.

- Önce `git status`, mevcut dal, diff ve P001 teslimatlarını kontrol et. P001'in yerel, henüz commit edilmemiş değişiklikleri bulunabilir. Bunları koru; temizleme, stash, reset, checkout veya dal değiştirme yoluyla kaybetme. P001'i içeren çalışma ağacında devam et; yeni dal ancak mevcut değişiklikleri güvenle taşıyabiliyorsan ve çalışma akışına uygunsa oluşturulabilir. Ayrı commit oluşturma zorunluluğu yoktur.
- `src/core/knowledge.ts`, `tests/knowledge.test.ts`, `docs/FOLIO-P001.md` ve `docs/FOLIO-P001-RESULT.md` dosyalarını incele. Yerel gerçek sözleşme ile bu paket arasında fark varsa geriye uyumluluğu koru ve farkı raporla.
- Mevcut editör, kaynak koruma, atomik kayıt, dosya izinleri, geçmiş, kurtarma, dış değişiklik denetimi ve stdio MCP `baseHash` davranışlarını değiştirme.
- Var olan TypeScript/Zod/Vitest altyapısını kullan. Yeni bağımlılık, ağ, model, veritabanı veya arka plan servisi ekleme. Gereksiz refactoring yapma.
- Commit, push, release, CI ayarı ve uzak depo işlemi yapma. Sonraki paketlere kendiliğinden başlama.

## 2. Onaylanan ürün prensipleri

1. Bağlantı ve gerçeklik ayrımı: Benzerlik, doğrulanmış ilişki değildir.
2. Tipli ilişkiler: Her anlamlı sinaps tanımlı bir ilişki türüne sahiptir.
3. Yönlü ve simetrik ilişkiler: Mantıksal özellikler korunur.
4. Kanıt ve köken: İlişkinin kendisi de kanıtlanabilir bir bilgi nesnesidir.
5. Model bağımsızlığı: Mevcut ilişkiler herhangi bir AI modeli olmadan okunabilir ve sorgulanabilir.
6. Genişletilebilirlik: Kullanıcı özel ilişki türleri tanımlayabilir.
7. Belirsizlik: Önerilen ve doğrulanmış ilişkiler ayrı tutulur.
8. Tek güven puanı yok: Alaka, kanıt, doğrulama ve geçerlilik birbirinden ayrılır.
9. Kapsam ve zaman: İlişkinin geçerli olduğu koşullar temsil edilebilir.
10. Kontrollü geliştirme: P002 yalnızca ilişki çekirdeğini oluşturur. Otomatik keşif sonraki paketlere bırakılır.

## 3. P001 ile geriye uyumluluk (zorunlu)

P001'in teslim edilen sözleşmesi aşağıdaki yapıyı kullanır:

- `KnowledgeUnit`, `SourceReference`, `Evidence` ve `createKnowledgeUnit`, `serializeKnowledgeUnit`, `parseKnowledgeUnit` dışa aktarımları.
- `KnowledgeUnit.id`: çağıranın belirlediği stabil, boş olmayan mantıksal kimlik. `claim`, açık metin `kind`, isteğe bağlı `entity: { ref }`.
- `context`: `{ state: 'unknown' }` veya `{ state: 'known', scopes: [{ dimension, value }, ...] }`. Bilinmeyen kapsam evrensellik değildir.
- `provenance`: `origin: 'source' | 'user' | 'model'`, isteğe bağlı `creatorId`, `recordedAt`.
- `approval` isteğe bağlı `approved | rejected`; `verification` zorunlu `unverified | verified`. Doğrulanmış bilgi için en az bir `supports` kanıtı gerekir. Onay ve doğrulama aynı şey değildir.
- `validity`: isteğe bağlı `from` ve/veya `until`; verilen nesnede en az bir sınır. Tarih veya saat dilimli ISO anı; gün ile an karıştığında sıralama tahmin edilmez.
- `Evidence`: `role: 'supports' | 'questions'`, ham `quote`, Markdown `address`. Adreste sürümlü kaynak (`version` veya `sha256`), 1 tabanlı iki ucu dahil satır aralığı, isteğe bağlı `heading` bulunur.
- Şemalar katıdır. Boş metin, hatalı adres, bilinmeyen şema alanları ve geçersiz JSON reddedilir. Ham kanıt metninin boşluk ve satır sonları korunur.

P002 bu alan anlamlarını tekrar kullanmalıdır. Gerekirse P001'deki özel şemaları ortak saf modüle çıkarmak veya ek dışa aktarımlar sağlamak mümkündür; bunu en küçük, geriye uyumlu değişiklikle yap. İkinci ve zamanla farklılaşacak bir `Evidence`, `Context`, `Provenance` veya `Validity` sözleşmesi yaratma. Mevcut P001 JSON kayıtlarına yeni zorunlu alan ekleme, mevcut alanları yeniden adlandırma, geçerli kayıtları geçersiz kılma veya mevcut doğrulama garantilerini gevşetme. P001 testlerini değiştirmeden geçir; ortak şema çıkarımı yapıldıysa ek uyumluluk testi ekle.

## 4. Kavramsal ayrım: Association / Relation / Verification

| Kavram | Anlam | P002 sınırı |
| --- | --- | --- |
| Association | Aynı konu, ortak varlık veya metinsel benzerlik gibi arama ipucu | Anlamlı ilişkiden ayrı tutulur. Aday bulma algoritması ve association deposu bu pakette yok. |
| Relation | Kaynak uçtan hedef uca yönelen, türü tanımlı ilişki iddiası | Alan modeli, doğrulama, JSON ve doğrudan sorgular uygulanır. |
| Verification | İlişkinin kanıtla desteklenmesinin kontrol edildiğine ilişkin kayıt durumu | P001 ile uyumlu biçimsel temsil; gerçek kaynak kontrolü ve yetki doğrulaması yok. |

Bir ilişki önerisinin kaydedilmesi, doğruluğunu kanıtlamaz. `unverified` öneri/inceleme bekleyen ilişkiyi ifade eder. `verified` alanı bu pakette yalnızca çağıranın beyan ettiği doğrulama durumudur; gerçek yetki veya kanıt doğruluğu garantisi değildir. En az bir destekleyen kanıt bulunması zorunludur fakat tek başına yeterli doğrulama sayılmaz. İki uçtaki bilgi birimlerinin doğrulanmış olması da aralarındaki ilişkinin doğrulanmış olduğu anlamına gelmez.

## 5. Uygulanacak alan modeli

İsimler öneridir; mevcut proje konvansiyonlarına uy. Aşağıdaki davranışlar zorunludur.

### 5.1 İlişki uçları

- Stabil, tipli referans ile uçları göster. İlk çekirdek, bilgi birimi kimliğine referansı ve P001'deki varlık referansına karşılık gelen opak varlık referansını ayırt edebilsin (ör. `kind: 'knowledge' | 'entity'` ve `ref`).
- Kimlikler metin/claim, dosya yolu veya embedding vektörü ile kendiliğinden eşleştirilmez. Aynı metinsel kimliğin farklı uç tiplerinde aynı nesneyi temsil ettiği varsayılmaz.
- P002 bağımsız kayıt doğrulamasında uçların gerçekten var olup olmadığını bilemez. Bu sınırı belgeleyip, uç çözümleme ve referans bütünlüğünü P004'e bırak. Bir koleksiyon açıkça sağlanırsa saf, yan etkisiz çözümleme kontrolü yapılabilir; eksik ucu otomatik üretme. Kimlik alanı/çalışma alanı izolasyonu P004/P009 öncesinde güvenlik garantisi olarak sunulmaz.
- Bir ilişkiye başka bir ilişkinin uç olarak bağlanması, n-ary/hypergraph ve otomatik varlık uzlaştırma bu pakette zorunlu değildir. İlişkinin kendi kimliği ve kanıtları ileride bu genişlemeye izin vermelidir.

### 5.2 İlişki kaydı (Knowledge Relation / Synapse)

| Alan / kavram | Beklenen davranış |
| --- | --- |
| Kimlik (`id`) | Çağıranın verdiği stabil, boş olmayan ilişki kimliği; otomatik birleştirme yok. |
| Tür (`type`) | Tanımlı ilişki türü kimliği; aşağıdaki katalogla çözümlenir. |
| Kaynak / hedef uç | Tipli referanslar; yön korunur. |
| Bağlam (`context`) | P001 ile aynı bilinen/bilinmeyen kapsam modeli. Uçlardan otomatik miras alınmaz. |
| Kanıt (`evidence`) | P001 ile aynı kanıt yapısı; ilişkinin kendisini destekleyen veya sorgulatan alıntılar. Uçların kanıtları otomatik kopyalanmaz. |
| Köken (`provenance`) | P001 ile aynı köken modeli; oluşturan ve kayıt zamanı biliniyorsa korunur. |
| Doğrulama (`verification`) | `unverified` veya `verified`; verified için en az bir supports kanıtı. |
| Onay (`approval`) | İsteğe bağlı, P001 ile aynı anlam; doğrulama yerine geçmez. |
| Geçerlilik (`validity`) | İsteğe bağlı P001 geçerlilik aralığı; bilinmeyen sınırlar uydurulmaz. |
| Koşullar / açıklama | İsteğe bağlı, boş olmayan okunabilir metinler; ilişkinin yorumunu veya koşulunu korumak için. |

Alaka (relevance), sorguya bağlı ilerideki bir sıralama özelliğidir; bu pakette kalıcı zorunlu puan veya skor hesaplama yoktur. Kanıt sayısı, kullanım sıklığı, model adı, approval ve verification birleştirilerek tek bir confidence/trust skoru üretilmez. İlişki geçerlilik aralığı, doğrulama, onay ve uçların kendi durumları ayrı kalır. `verified` olmak ilişkinin bugün yürürlükte olduğunu veya her sorguya uygun olduğunu göstermez.

### 5.3 İlişki türü kataloğu

Başlangıçta aşağıdaki küçük, model bağımsız yerleşik katalog sağlanmalıdır. Bu bir uygulama sözlüğüdür; ilişki türleri otomatik çıkarım kuralları değildir. Yön her zaman kaynak → hedef olarak okunur.

| Tür | Yön özelliği | Kaynak → hedef anlamı |
| --- | --- | --- |
| `SUPPORTS` | Yönlü | Kaynak, hedef iddiayı destekler. |
| `CONTRADICTS` | Simetrik | Kaynak ile hedef, tanımlı kapsam/koşullarda birbiriyle çelişir. |
| `DERIVED_FROM` | Yönlü | Kaynak bilgi, hedef dayanak bilgiden türetilmiştir. |
| `JUSTIFIED_BY` | Yönlü | Kaynak kararın gerekçesi hedef bilgidir. |
| `SUPERSEDES` | Yönlü | Kaynak kayıt, hedef kaydın yerine geçer (kapsam ve geçerlilik ayrıca değerlendirilir). |
| `SATISFIES` | Yönlü | Kaynak, hedef gereksinim/kuralı karşılar. |
| `VIOLATES` | Yönlü | Kaynak, hedef gereksinim/kuralı ihlal eder. |
| `IMPLEMENTS` | Yönlü | Kaynak uygulama, hedef gereksinim veya kararı gerçekleştirir. |
| `DEPENDS_ON` | Yönlü | Kaynak, hedefe bağımlıdır. |
| `AFFECTS` | Yönlü | Kaynak, hedefi etkiler. |
| `PART_OF` | Yönlü | Kaynak, hedefin parçasıdır. |
| `PRECEDES` | Yönlü | Kaynak, hedef olaydan önce gerçekleşir. |
| `EQUIVALENT_TO` | Simetrik | Kaynak ve hedef, ilgili kapsamda aynı anlamı ifade eder. |

Tür tanımı en az sabit tür kimliği, okunabilir ad/açıklama ve `directed` / `symmetric` yön semantiğini içermelidir. Yerleşik türlerin yön semantiği özel kayıtlarla değiştirilemez. Kullanıcı tarafından tanımlanan türlerin, saf bir katalog API'si veya veri nesnesi üzerinden eklenmesini ve JSON ile taşınabilmesini sağla; kullanıcı arayüzü gerekmez. Özel kimliklerin yerleşik kimliklerle çakışmasını ve aynı katalogdaki yinelenen tanımları açık hatayla reddet. Büyük/küçük harf ve özel kimlik kurallarını açıkça dokümante et; gizli normalizasyon veya tür yeniden adlandırması yapma.

Özel tür için yönün açıkça tanımlanması gerekir. Özel bir türün adı benzer diye yerleşik tür gibi davranma. Bilinmeyen/çözümlenmemiş türle gelen kayıt, geçerli bir semantik ilişki olarak kabul edilmez; açık hata veya açıkça çözümlenmemiş sonuç üret. Dışa aktarılan özel ilişki kayıtları için gerekli tür tanımını birlikte taşıyabilecek bir JSON sözleşmesi belgeleyip test et. Sessiz veri düşürme, varsayılan yön veya varsayılan yerleşik tür kullanma yok.

**Mantıksal sınır:** Simetri dışında otomatik mantıksal özellik (transitivity, inverse predicate, equivalence closure vb.) uygulanmayacak. `DEPENDS_ON` yolu, `SUPERSEDES` zinciri veya `EQUIVALENT_TO` bağlantıları yeni kesin ilişki veya kayıt birleştirme üretmez. `CONTRADICTS` geçişli değildir. Bir `SUPERSEDES` kaydı P001 bilgisinin durumunu değiştirmez. Katalog, ilerideki mantıksal politika kararları için açık kalır.

### 5.4 Yapısal doğrulama ve kayıt bütünlüğü

- P001 tarzında saf oluşturma/doğrulama, serialize ve parse API'leri ekle (örn. `createKnowledgeRelation`, `serializeKnowledgeRelation`, `parseKnowledgeRelation`); özel tür tanımlarının nasıl sağlandığı açık olmalı. JSON içeriğini tekrar aynı şemayla doğrula.
- Eksik kimlik/tür/uç, boş zorunlu metin, geçersiz kapsam/tarih/kanıt, yanlış kaynak adresi ve beklenmeyen alanlar anlamlı hatalarla reddedilmeli. Hatalı JSON sessizce kabul edilmemeli.
- Aynı tipli ve aynı kimlikli uca yönelen `CONTRADICTS`, `SUPERSEDES` ve `PRECEDES` kayıtlarını yapısal olarak reddet. Diğer türlerin self-loop politikası hakkında genel mantıksal varsayım yapma. Döngü tespiti, alan-kural uyumluluğu ve uç türü ontolojisi sonraki paketlere aittir.
- İlişki kimliği ile iki uç arasındaki ilişki örüntüsünü ayır. Farklı kimlikli, aynı uç ve türdeki kayıtlar farklı kapsam, köken veya kanıta sahip olabilir. Otomatik silme/birleştirme yok. Bir sorgu koleksiyonunda aynı kayıt kimliği birden fazla kez bulunuyorsa belirsizliği açık hata ile bildir; son gelenle ezme yok. Kalıcı ve küresel kimlik benzersizliği henüz garanti edilmez.
- Karşıt ilişki iddiaları ve farklı kaynaklardan gelen kanıtlar birlikte temsil edilebilmeli. `SATISFIES` ve `VIOLATES` aynı uçlarda bulunduğunda biri kendiliğinden seçilmemeli.
- Gerçek kaynak çözümleme, alıntı doğruluğu, belge sürümü eşleşmesi ve doğrulayan kişinin yetkisi bu pakette kontrol edilmez; P001'deki biçimsel doğrulama sınırı korunur. Herhangi bir ağ veya dosya erişimi yapma.

### 5.5 En küçük model bağımsız sorgu sözleşmesi

Saf, bellek içi bir ilişki koleksiyonu üzerinde doğrudan komşuluk sorgusu ekle. Bu depolama motoru, indeks veya graf gezinme algoritması kararı değildir.

- Bir tipli uç için kaynak (`outgoing`), hedef (`incoming`) ve her iki yöndeki (`both`) doğrudan ilişkileri döndürebil.
- Yönlü ilişki yalnızca kayıtlı yönde anlam taşır. Ters yönden erişim, ters anlamda yeni ilişki üretmez.
- Simetrik ilişkide her iki uçtan da ilişkiye erişilebilmeli. Aynı kayıt `both` sorgusunda iki kez dönmemeli; JSON'da kayıtlı orijinal uç sırası korunmalı. Ayrı kimlikli ters sıradaki kayıtlar sessizce birleştirilmez.
- Tür, verification ve approval gibi açık filtreler sun. İsteğe bağlı kapsam filtresi ekle: istenen dimension/value çiftlerinin kayıt içinde açıkça mevcut olduğu kayıtları seç; unknown kapsam varsayılan olarak eşleşmez. Bu yalnızca tam eşleşmedir, kapsamın semantik uyumluluğu veya yetkilendirme değildir.
- Varsayılan sorgu önerileri ve doğrulanmış kayıtları durumlarını gizlemeden döndürebilir; sadece doğrulanmış isteniyorsa filtre gerekir. Bu filtre gerçek kaynak güveni veya güncellik garantisi değildir. Rejected kayıtları sakla ve durumlarını döndür; onay/verification filtreleri bağımsız çalışsın.
- Sonuç sırası belgelenmiş ve aynı girdi için deterministik olsun (girdi sırası yeterli). Girdi kayıtlarını mutasyona uğratma. Geçerlilik tarihlerini otomatik yürürlük kararına çevirmeden olduğu gibi döndür.
- Çok adımlı gezinme, yeni ilişki çıkarma, relevance sıralaması, context packet ve erişim kontrolü bu pakette yapılmayacak.

## 6. Somut örnek (sentetik)

Aynı proje ve v2.0 kapsamında:

- `R-01`: Çevrimdışı çalışma gereksinimi.
- `D-01`: Yerel kimlik doğrulama kullanılacak kararı.
- `D-00`: Daha eski harici kimlik doğrulama kararı.
- `T-01`: Aynı kapsamda doğrulanması gereken test sonucu.

İlişki örnekleri:

| Kimlik | Kaynak | Tür | Hedef | Doğrulama |
| --- | --- | --- | --- | --- |
| REL-01 | D-01 | JUSTIFIED_BY | R-01 | verified (destekleyen kaynak alıntısıyla) |
| REL-02 | D-01 | SUPERSEDES | D-00 | unverified |
| REL-03 | T-01 | SATISFIES | R-01 | unverified |

REL-01'in kanıtı, kararın gereksinime dayandığını söyleyen Markdown bölümüne işaret eder. R-01'in kendi kanıtı REL-01'e otomatik kanıt olmaz. REL-02'nin bulunması D-00'ın yürürlükten kalktığını ispatlamaz; REL-03'ün bulunması gereksinimin karşılandığını ispatlamaz. P002 kayıtları temsil eder ve sorgular; bu kararları vermez.

## 7. Kabul senaryoları

Her senaryo bir veya daha fazla gerçek otomatik testle eşleştirilmeli. Bir senaryonun başarılı sayılması, tabloda tarif edilen bütün davranışların doğrulanmasına bağlıdır. Test sayısını yapay olarak artırma. Fixture'lar sentetik olmalı.

| ID | Senaryo | Beklenen sonuç |
| --- | --- | --- |
| P002-T01 | P001 sözleşme regresyonu | Mevcut P001 dışa aktarımları, geçerli JSON fixture'ları, hata davranışları ve önceki testler korunur. |
| P002-T02 | Tipli ve yönlü ilişki | D-01 JUSTIFIED_BY R-01 ilişkisinin kimliği, uç tipleri, türü, yönü ve kapsamı korunur; ters bir semantik ilişki üretilmez. |
| P002-T03 | Simetrik ilişki | CONTRADICTS kaydı iki uçtan da bulunur; `both` tek kaydı döndürür; özgün uç sırası JSON'da değişmez. |
| P002-T04 | İlişki kanıtı | Sürümlü Markdown adresi, `supports/questions`, ham alıntı ve satır sonları korunur; uçlardaki kanıtlar otomatik ilişkiye taşınmaz. |
| P002-T05 | Öneri ve doğrulama | Kanıtsız unverified kayıt geçerlidir; verified + boş veya yalnızca questions kanıtı reddedilir. Destekleyen alıntı bulunması unverified kaydı otomatik verified yapmaz. |
| P002-T06 | Onay, doğrulama, köken ve geçerlilik ayrımı | Onay verification yerine geçmez; user/model/source kökenleri, tarih ve doğrulama bağımsızdır. Skor üretilmez. |
| P002-T07 | Kapsam ve zaman | Farklı proje/sürüm kayıtları ayrı kalır; unknown kapsam eşleşme filtresinde evrensel sayılmaz; P001 tarih kuralları korunur. |
| P002-T08 | Kullanıcı tanımlı tür | Özel tür tanımı ve ilişki, gerekli katalogla kayıpsız JSON gidiş dönüşü yapar. Özel yön davranışı doğru sorgulanır. |
| P002-T09 | Tür kataloğu hataları | Bilinmeyen tür, eksik yön, yinelenen tür kimliği ve yerleşik tür çakışması açıkça ele alınır; varsayılan anlam atanmaz. |
| P002-T10 | Geçersiz kayıtlar | Eksik uç, boş kimlik, hatalı kanıt adresi, geçersiz tarih, tanımsız alan ve bozuk JSON reddedilir. Yasaklı self-loop örnekleri reddedilir. |
| P002-T11 | Kimlik ve kayıt bütünlüğü | Aynı metinsel kimliğe sahip entity/knowledge uçları karışmaz. Farklı ilişki kimlikleri korunur; yinelenen kayıt kimliği sorguda sessizce ezilmez. |
| P002-T12 | Doğrudan sorgu ve filtreler | incoming/outgoing/both, tür, verification, approval ve açık kapsam filtreleri; deterministik sonuç; girdide mutasyon yok. |
| P002-T13 | Karşıt ilişkiler | Aynı uçlar için SATISFIES/VIOLATES veya farklı kaynak beyanları birlikte kalır; otomatik üstünlük ve birleştirme yapılmaz. |
| P002-T14 | Geçişlilik ve yan etki yok | A→B→C bağımlılığından A→C ilişkisi üretilmez; iki çelişki üçüncü çelişki doğurmaz; SUPERSEDES hedef kaydı değiştirmez; EQUIVALENT_TO kimlikleri birleştirmez. |
| P002-T15 | Model ve servis bağımsızlığı | Yeni testler API anahtarı, model, embedding, ağ, harici veritabanı ve servis olmadan çalışır; yeni bağımlılık yoktur. |
| P002-T16 | Mevcut ürün regresyonu | Tam birim testleri, üretim derlemesi ve mevcut Playwright/Electron testleri çalıştırılır; gerçek sonuçlar raporlanır. |

## 8. Kapsam dışı — bu pakette başlatılmayacak işler

- Otomatik association üretimi, anahtar kelime/embedding benzerliği, AI ile ilişki keşfi, aday sıralaması, otomatik onay ve sinaps güçlendirme.
- RAG, GraphRAG, LLM/embedding entegrasyonu, eğitim, fine-tuning, API anahtarı veya model sağlayıcısı konfigürasyonu.
- SQLite, graph database, kalıcı kayıt, şema migration, kalıcı tür kataloğu, indeks, çalışma alanı kimlik ve erişim politikaları.
- Bilgi yaşam döngüsü, supersession uygulaması, çelişki çözümü, unutma/silme, zaman bazlı aktif görünüm, doğrulama geçmişi ve cascading invalidation (P003 ve ilgili sonraki paketler).
- Kaynak çözümleme, dosya okuma, gerçek kanıt doğrulama, PDF/Office parser, OCR, dosya izleme.
- Ajan yazma/okuma yetkisi, MCP araçları, bağlam paketi, UI, graf ekranı, çok adımlı arama veya muhakeme.
- Otomatik kimlik eşleştirme, ontoloji çıkarımı, ilişki/varlık birleştirme, dış standardın zorunlu benimsenmesi.

## 9. Test, teslimat ve kapanış

1. Başlangıç durumunu ve P001'in çalışma ağacında bulunduğunu kaydet. P001'in raporlanan önceki sonuçları: 73/73 birim, 21/21 Playwright/Electron, başarılı build. Bunlar yeni çalışma için varsayılan geçiş sonucu değildir; yeniden doğrula.
2. Saf TypeScript ilişki çekirdeğini ve uygun ortak şema dışa aktarımlarını ekle; mevcut modül konvansiyonlarına uy (ör. `src/core/relations.ts`, `tests/relations.test.ts`). Yeni bağımlılık ekleme.
3. Hedefli yeni testleri ve `npm test`, `npm run build`, `npm run test:e2e` komutlarını mevcut repo script'lerine göre çalıştır. Ağ erişimi gerektirmeyen çekirdek testlerini ayrıca model/API anahtarı olmadan çalıştır. Gerekli Playwright runtime'ı bulunmuyorsa, engeli ve hangi senaryoların çalıştırılamadığını belirt. Çalıştırılmayan testi geçmiş gibi raporlama.
4. `docs/FOLIO-P002.md` ile ilişki sözleşmesi, tür kataloğu, yön semantiği, özel tür JSON formatı, sorgu davranışı, doğrulama sınırı ve P001 uyumluluğunu belgeleyip sentetik kullanım örnekleri ekle.
5. `docs/FOLIO-P002-RESULT.md` dosyasında: özet, dal/başlangıç commit ve çalışma ağacı durumu, değişen dosyalar, P001 uyumluluğu, T01–T16 geçti/kaldı/çalıştırılmadı tablosu ve test referansları, gerçek komutlar/sonuçlar, bağımlılıklar, teknik mikro kararlar, kapsam sapmaları, açık riskler ve sonraki paketlere devredilecek konular bulunmalı. Repo hafıza/durum kaydı varsa konvansiyona uygun yalnızca ilgili kayıt güncellenebilir.
6. Bağımsız inceleme için değişen yeni dosyaları ve P001'de değişen dosyaları, teknik sözleşmeyi ve sonuç raporunu paylaşılabilir bir teslim listesi olarak belirt. P001'in mevcut yerel değişikliklerini P002'nin kendi değişikliklerinden ayır. Uzak işlem yapma.

**Kapanış şartı:** P002 kapsamındaki bütün kabul senaryoları uygulanıp test edilmeden tamamlandı ilan etme; çalıştırılamayan kontrolleri ve sınırlarını dürüstçe belirt. Bu paket bir ilişki çekirdeği üretir. Kullanıcıya görünür otomatik öğrenen sinaps ağı veya gerçek kaynak doğrulaması sağladığı iddia edilmez.

**Sonraki tartışma:** P003 — bilgi ve ilişki yaşam döngüsü; güncellik, geçersizleşme, kaynak değişikliği, çelişki, supersession, onay/doğrulama geçmişi ve unutma. Kalıcı depolama P004'te ele alınacaktır. P003/P004 tasarımlarını bu pakette kesinleştirme.
