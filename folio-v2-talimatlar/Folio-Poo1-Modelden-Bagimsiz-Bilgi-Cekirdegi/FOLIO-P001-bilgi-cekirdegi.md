# FOLIO-P001 — Modelden bağımsız bilgi çekirdeği

**Paket türü:** Geliştirme görevi · **Revizyon:** 1.0 · **Durum:** Uygulamaya aday  
**Kapsam:** Folio'nun mevcut Markdown editörünü bozmadan, ilerideki yerel proje hafızasının ilk test edilebilir alan modelini oluşturmak.  
**Bağımlılık:** Folio'nun mevcut yerel kaynak kodu. Harici AI hizmeti veya yeni altyapı gerektirmez.

## 1. Codex'e görev

Folio deposunda çalışan kıdemli bir TypeScript geliştiricisi olarak hareket et. Önce mevcut kodu, testleri, dosya/sürüm/izin mekanizmalarını ve yerel çalışma ağacını incele. Ardından bu paketin kapsamındaki model bağımsız bilgi çekirdeğini **uygula ve test et**. Sadece bir mimari öneri raporu hazırlayıp durma. Kapsam dışındaki kararları kendiliğinden kesinleştirme.

Mevcut kullanıcı değişikliklerini koru; ilgisiz refactoring, uzak depo işlemi, yayın, lisans değişikliği, commit veya push yapma. Mevcut proje konvansiyonlarını izle. Dosya ve modül konumlarını depodaki gerçek yapıya göre belirle; aşağıdaki kavramları birebir sınıf veya tablo isimlerine çevirmek zorunda değilsin.

## 2. Ürün bağlamı ve korunacak davranışlar

Folio bugün Electron, React ve TypeScript ile geliştirilmiş, yerel Markdown belgelerini okuyan ve düzenleyen masaüstü uygulamasıdır. Var olan editör, atomik kayıt, dış değişiklik kontrolü, geçmiş, kurtarma ve stdio MCP davranışları korunmalıdır. Mevcut MCP'nin `baseHash` tabanlı yazma kontrolü zayıflatılmamalıdır.

Yeni yön: Folio, kaynakları izlenebilir, farklı AI ajanlarının kullanabileceği yerel proje hafızası sağlayacaktır. Bu paket sadece temel bilgi modelini hayata geçirir; tamamlanmış bir proje hafızası özelliği veya yeni kullanıcı ekranı vaat etmez.

## 3. Tasarım prensipleri / karar sınırı

Kullanıcının açık gereksinimi: Folio'nun çekirdeği herhangi bir AI sağlayıcısı veya embedding modeline zorunlu olarak bağımlı olmayacaktır. Model değiştiğinde kanıtlar ve kalıcı anlamlı bilgiler kaybolmamalıdır. Yerel ve model bağımsız çalışma korunmalıdır.

Bilgi modeli tartışmasında benimsenen yön (bu paketin çalışma varsayımı; fiziksel mimari kararı değildir):

- Temel anlam birimi, tek başına değerlendirilebilen ve anlamı bozulmadan daha fazla bölünemeyen iddiadır. Koşullar, birimler ve kapsam bu anlamın parçasıdır.
- Belge, kaynak parçası ve anlamlı iddia aynı nesne değildir. Orijinal metin korunur; iddia kaynak yerine geçmez.
- Kaynak beyanı, model çıkarımı, kullanıcı beyanı ve doğrulama farklı kavramlardır.
- Bir bilgi birimi birden fazla kaynak konumuna bağlanabilir. Çok sayıda kaynak aynı iddiayı tekrar edebilir; bağımsız kanıt sayısı olduğu varsayılmaz.
- Bilgi kapsamı, zaman, iddia türü ve doğrulama durumu ayrı temsil edilebilir. Bilinmeyen değerler tahmin edilmez; bilinmeyen kapsam, evrensel kapsam anlamına gelmez.
- Birbiriyle karşıt ifadeler otomatik silinmez, birleştirilmez veya kesin gerçek kabul edilmez.
- İlişkiler ileride kanıt ve köken bilgisine sahip olacaktır. Bu pakette ilişki motoru uygulanmaz.
- Veri yapısı belgelenebilir ve standart JSON'a kayıpsız çevrilebilir olmalıdır. Bu, kalıcı depolama formatının JSON olarak seçildiği anlamına gelmez.

## 4. Yapılacak işler

### 4.1 Mevcut yapıyı kontrol et

Mevcut doküman kimliği, dosya hash'i, kaynak konumu, sürüm ve test altyapısının hangi bölümlerinin yeniden kullanılabileceğini tespit et. Başlangıç test durumunu kaydet. Aynı işi yapan paralel bir dosya yönetim altyapısı kurma.

### 4.2 Saf bilgi alan modelini oluştur

UI, Electron IPC, ağ, model SDK'sı ve veri tabanı motorundan bağımsız TypeScript alan mantığı oluştur. En az aşağıdaki kavramları ifade edebilsin:

| Kavram | Sorumluluk |
| --- | --- |
| Source reference | Kaynak kimliği/referansı, kaynak türü, erişilebildiğinde belge sürümü veya içerik hash'i. |
| Evidence | Kaynağın belirli konumu ve dayanak metni; ilgili kaynak sürümüne bağlı, bir iddiayı destekleyen veya sorgulatan kanıt. |
| Entity reference | Bilginin hakkında olduğu nesneye referans; otomatik varlık eşleştirmesi bu pakette yok. |
| Knowledge unit | Stabil mantıksal kimlik, okunabilir iddia, genişletilebilir bilgi türü, bilinen kapsam ve gerektiğinde koşullar, köken ve ilişkili kanıtlar. |
| Context | Proje, sürüm, ortam veya kullanıcıca belirtilen başka kapsam; bilinmeyen kapsamı açıkça temsil edebilmeli. |
| Provenance | Kaynak/oluşturan türü, mevcutsa oluşturan kimliği ve kayıt zamanı; model ile kullanıcı kaynakları ayrılabilmeli. |

Bu pakette başlangıçta karar, gereksinim, ölçüm, kural, varsayım, gözlem/olgu beyanı ve çıkarım gibi örnekleri temsil edebil. Bunlar nihai ontoloji değildir. Bilinmeyen/yeni türlerin kaybolmadan temsil edilmesine olanak sağla.

Bir bilgi kaydı için kanıt yoksa kayıt açıkça kanıtsız/öneri olarak temsil edilebilsin; kaynak veya kullanıcı beyanı var diye otomatik doğrulanmış olmasın. Çıkarım doğrulaması, yetkili onayı ve bilginin geçerliliğini tek bir güven puanında birleştirme. Zaman alanlarını sadece biliniyorsa kullan; kayıt zamanı ile iş/karar zamanı ve geçerlilik zamanı birbirinin yerine geçmesin.

### 4.3 Kaynak adresi sözleşmesini oluştur

İlk örnekler mevcut Markdown belgeleri üzerinden çalışsın. Markdown kaynak adresi, erişilebilir kaynak referansı + içerik sürümü/hash + satır aralığı ve varsa başlık bağlamıyla ifade edilebilsin. Satır aralığının başlangıç/bitiş konvansiyonunu dokümante et. İddia üzerinde dönüştürülmüş metin bulunsa da kanıt metnini iddia metniyle değiştirme.

İleride PDF sayfası, XLSX sayfası/hücre aralığı, DOCX bölüm ve PPTX slayt adresleri desteklenebilecek biçimde kaynak adresi soyutlamasını açık tut; **bu formatların ayrıştırıcılarını şimdi ekleme**. Dosya taşıma, otomatik kimlik uzlaştırma ve silme politikaları bu pakette çözülmeyecektir.

### 4.4 Doğrulama ve modelden bağımsız kullanım

Alan modelini oluşturma, doğrulama, okunabilir biçimde serileştirme ve tekrar okuma işlemlerini gerçekleştirecek en küçük saf işlevleri ekle. Standart yerel çalışma ortamı dışında yeni servis gerektirme. Geçersiz zorunlu alanlar, biçimsel olarak hatalı kaynak konumları ve çelişkili iç durumlar açık hatalarla karşılanmalı. Buna karşın eksik kapsam/ölçüm birimi/kanıt, kesin gerçek veya karşılaştırılabilir ölçüm uydurarak doldurulmamalı.

Bir belgenin kaynak içeriğine gerçekten uyup uymadığını kontrol eden mekanizma ancak mevcut dosya okuma altyapısı üzerinden güvenle yapılabiliyorsa dar bir testle eklenebilir. Aksi halde biçimsel doğrulamanın, kaynak içeriğini veya gerçek dünyadaki doğruluğu kanıtlamadığı açıkça belirtilmelidir.

### 4.5 Testler ve kısa teknik belge

Sentetik verilerle aşağıdaki kabul senaryolarını kapsayan birim testleri ekle. Mevcut repo konvansiyonuna uygun kısa bir belgeyle kavramları, alanların zorunluluğunu, belirsizlikleri ve serileştirme sözleşmesini açıkla. Test fixture'ları gerçek müşteri içeriği barındırmamalıdır.

## 5. Kabul senaryoları

| ID | Senaryo | Beklenen sonuç |
| --- | --- | --- |
| P001-T01 | “PostgreSQL kullanılacaktır” karar kaydı | Okunabilir iddia ve bilgi türü kaydedilir; orijinal Markdown kaynak adresi ve sürüm bilgisi ayrı tutulur. |
| P001-T02 | “1000 eşzamanlı kullanıcı altında, yerel ağda, ortalama cevap süresi 200 ms altında olmalı” | Yük, ortam, ölçüm türü, eşik ve birim korunur; tek bir anlamlı gereksinim olarak temsil edilebilir. Otomatik metin çıkarımı zorunlu değildir. |
| P001-T03 | Aynı iddiaya iki belge referansı | İki kanıt da korunur; tekrar sayısı doğruluk veya güven artışı olarak hesaplanmaz. |
| P001-T04 | A projesinde Redis kullanılacak, B projesinde kullanılmayacak | Kayıtlar ayrı kalır; birleştirme veya otomatik çelişki kararı yapılmaz. |
| P001-T05 | Aynı projede karşıt iki karar | İkisi de saklanabilir/temsil edilebilir; biri kendiliğinden silinmez veya üstün sayılmaz. |
| P001-T06 | Kullanıcı beyanı, ajan çıkarımı ve kaynak metni | Kökenleri ayırt edilebilir; hiçbiri sırf oluşturuldu diye doğrulanmış kabul edilmez. |
| P001-T07 | Bilinmeyen kapsam, tarih, birim veya eksik kanıt | Belirsizlik korunur. Bilinen olmayan değer üretilmez; kanıtsız bilgi doğrulanmış gibi sunulmaz. |
| P001-T08 | JSON serileştirme ve geri okuma | Kimlik, koşullar, kapsam, kanıt, köken ve doğrulama anlamı kayıpsız korunur. |
| P001-T09 | Yeni veya bilinmeyen bilgi türü | Veri kaybolmadan temsil edilebilir; bilinen yanlış türe zorlanmaz. |
| P001-T10 | Hatalı Markdown satır aralığı veya eksik zorunlu iddia | Doğrulama anlamlı hata verir; sahte kaynak veya iddia üretilmez. |
| P001-T11 | Ağ, API anahtarı ve AI modeli olmadan alan testleri | Tüm yeni çekirdek testleri çalışır; AI SDK'sı, embedding veya dış hizmet gerekmemektedir. |
| P001-T12 | Mevcut Folio regresyon testleri ve üretim derlemesi | Mevcut davranış korunur. Çalıştırılan komutlar ve gerçek sonuçlar raporlanır. |

## 6. Kesinlikle bu pakette yapılmayacaklar

- SQLite, Neo4j, vektör veritabanı veya başka bir fiziksel kalıcı depolama motoru seçmek/eklemek; migration veya üretim indeks şeması kurmak.
- RAG, embedding, LLM entegrasyonu, otomatik bilgi çıkarımı, bilgi grafı oluşturma veya sinaps algoritması geliştirmek.
- Yeni UI, grafik ekranı, MCP araçları veya ajanların bilgi yazma izinlerini eklemek.
- PDF/Office parser, OCR, klasör izleyici veya yeni dosya türü desteği eklemek.
- Kaynak otoritesi, bilgi birleştirme, yaşam döngüsü, silme/unutma, güven puanı ya da ilişki ontolojisi hakkında nihai ürün politikası belirlemek.

Kapsamı tamamlamak için zorunlu olmayan yeni bağımlılık ekleme. Gerçekten engelleyici bir tasarım kararı varsa mevcut davranışı koru, mümkün olan kapsamı tamamla ve kalan kararı raporla.

## 7. Tamamlanma ve teslim

- Alan modeli ve saf işlevler depoda uygulanmış olmalı.
- Yeni birim testleri ve mevcut testler çalıştırılmalı. README'deki komutlar ve mevcut script'ler üzerinden gerçek test ve derleme sonucu raporlanmalı. Çalıştırılamayan testler nedenleriyle yazılmalı.
- Değişen dosyalar, mevcut davranışa etkiler, eklenen bağımlılıklar (yoksa yok), alınan teknik mikro kararlar ve açık riskler belirtilmeli.
- Uygun bir dokümantasyon konumunda `FOLIO-P001-RESULT.md` adlı kısa sonuç kaydı bırak. Şu başlıkları içersin: özet, uygulanan kapsam, kabul senaryolarının geçti/kaldı/çalıştırılmadı tablosu, test/derleme komutları ve sonuçları, değişen dosyalar, sapmalar, açık kararlar.
- Kapsam dışındaki işleri sonraki paket olarak öner; kendiliğinden başlatma. Uzak depoya gönderim veya yayın yapma.

**Paket kapanış kuralı:** P001 sonuçları görülmeden sonraki paketlerin bağımlı tasarım kararları kesinleştirilmez. Bu çalışma saf bir alan çekirdeği üretir; kullanıcıya görünür hafıza, kalıcı kayıt ve otomatik bilgi çıkarımı daha sonraki paketlerin konusudur.
