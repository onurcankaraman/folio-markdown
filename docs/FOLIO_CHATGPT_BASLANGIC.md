# Folio ve yapay zekâ ajanları için yerel bağlam katmanı

Bu konuşmaya Folio hakkında sıfırdan başlıyoruz. Aşağıda mevcut ürün, Codex ile değerlendirdiğim fikir ve açık kararlar var. Bu fikri önce seninle tartışmak, netleşen kararlarla daha sonra Codex’e dönmek istiyorum.

## Folio bugün ne yapıyor?

Folio, Electron, React ve TypeScript ile geliştirdiğim, yerel Markdown dosyalarını okuma ve görsel düzenleme için kullanılan bir masaüstü uygulaması. Okuma, görsel düzenleme, Markdown kaynağı ve bölünmüş görünüm sunuyor. Tablolar, CSV/TSV, LaTeX formülleri, Mermaid diyagramları, sekmeler, klasör ağacı ve klasörde arama/değiştirme özellikleri var. PDF, bağımsız HTML ve ZIP çıktısı alabiliyor. Yerel dosya işlemlerinde atomik kayıt, dış değişiklik kontrolü, birleştirme, geçmiş ve kurtarma taslakları bulunuyor. Bir hesap veya uygulama sunucusu gerektirmiyor.

Depoda ayrıca kaynak kodundan derlenerek çalışan yerel bir stdio MCP sunucusu var. Yapay zekâ istemcileri bu sunucuyla bir klasördeki Markdown belgelerini listeleyebiliyor, okuyabiliyor, arayabiliyor ve yazabiliyor. Var olan belgeye yazmak için son okumadan gelen `baseHash` gerekiyor. Şu anki sunucu masaüstü paketine dahil edilmiyor. PDF ve Office dosyalarını bilgi kaynağı olarak indeksleme, semantik arama ve ilişki grafı aşağıdaki fikir kapsamında değerlendiriliyor. Uygulamadaki PDF özelliği bugün dışa aktarma için kullanılıyor.

Depoda v1.0.0 etiketi var. Codex’in 9 Aralık 2026’daki yerel incelemesinde 63 birim testi ve üretim derlemesi geçti. Uzak CI ve yayın durumu, uçtan uca testler ve platform kurulumları bu incelemede doğrulanmadı.

[Kaynak kodu ve README](https://github.com/onurcankaraman/folio-markdown) · [Folio web sitesi](https://onurcankaraman.github.io/folio-markdown/)

## Aklımdaki fikir

ChatGPT, Codex ve Claude Code ile çalışırken bir proje hakkında aynı kararları ve belgeleri farklı konuşmalarda tekrar aktarmam gerekiyor. Folio’nun mevcut özelliklerini koruyarak bu araçların ihtiyaç anında başvurabileceği ortak bir proje hafızası oluşturabilir miyim?

Kullanıcının seçtiği klasörlerdeki MD, TXT, PDF, DOCX, PPTX ve XLSX gibi dosyaları okuyabilecek, gerekirse bu klasörleri otomatik izleyebilecek bir yapı düşünüyorum. Bir dosya değiştiğinde, taşındığında ya da silindiğinde Folio’nun bildiği bilgiler de buna göre güncellenmeli. Ajan MCP üzerinden soru sorduğunda ilgili bilgiyi, ilişkileri ve kaynaklarıyla birlikte alabilmeli.

Aklımdaki benzetme beyindeki sinapslar. RAG’in (bilgi getirerek yanıt üretme) bulduğu belge parçaları, yani chunk’lar, bir başlangıç noktası olabilir. Folio’nun asıl yapmasını istediğim şey, parçalarda geçen varlık, karar, kural, gereksinim ve ölçümler arasındaki ilişkiyi çıkarmak. Örneğin bir kararın hangi gereksinime dayandığını veya hangi yeni ölçümle çeliştiğini bilmek istiyorum. Benzerlik, ilişki adayı bulmaya yarar. İlişkinin kendisini ise türü, yönü ve kaynak kanıtıyla ifade etmek gerekiyor.

## Örnek kullanım

Ajana “Bu sürümü müşteri pilotuna çıkarabilir miyiz?” diye soruyorum.

| Örnek kaynak | Bulgu | İlişki |
| --- | --- | --- |
| Kabul kriterleri PDF’si, s. 12 | Başarı oranı en az %99,5 olmalı | Pilot ön koşulunu tanımlar |
| Test sonuçları XLSX’i, `Kabul!F18` | Güncel ölçüm %98,7 | Ölçüm ön koşulun altında kalır |
| Proje karar kaydı, Markdown | Eşik sağlanana kadar pilot bekletilecek | Kararı gereksinime ve ölçüme bağlar |

Bu örnek kurgusal. Beklediğim sonuç, ajanın üç kaynaktan gelen bilgiyi birleştirebilmesi, cevabı gerekçelendirmesi ve beni ilgili sayfa, hücre veya başlığa götürebilmesi. Yeni ölçüm dosyası geldiğinde ajanın eski ölçümü güncel sanmaması da önemli.

## Codex ile konuşulan tasarım önerisi

- Belge alımı sırasında parçalar kaynak adresini korur. PDF’de sayfa, DOCX’te bölüm, PPTX’te slayt, XLSX’te sayfa ve hücre aralığı gibi. Görüntü tabanlı PDF’ler için OCR ayrı bir adım olabilir.
- Açık referanslar, ortak kimlikler, anahtar kelimeler ve embedding benzerliği ilişki adaylarını daraltabilir. Sonra model veya kurallar bu adaylar için `dayanır`, `doğrular`, `çelişir` veya `yerine_geçer` gibi ilişkiler önerebilir. Böylesi bir yaklaşım tüm parça çiftlerini karşılaştırma maliyetini önler.
- Bilgi grafında ilişkiyi destekleyen belge bölümü, sürüm ve tarih saklanabilir. Önerilen ve kullanıcı tarafından doğrulanan ilişkilerin durumları ayrı izlenebilir. Kaynak değiştiğinde ona dayanan ilişkiler yeniden değerlendirilebilir.
- Sorguda anahtar kelime ve semantik arama ilk adayları bulur. Graf, ilgili birkaç bağlantı boyunca aramayı genişletir. MCP, ajana kısa bir bağlam paketi ve açılabilir kaynak adresleri sunar. Microsoft GraphRAG’in yerel araması benzer bir yöntem kullanıyor. [GraphRAG — Local Search](https://microsoft.github.io/graphrag/query/local_search/)
- Yerel Codex ve Claude Code mevcut stdio yaklaşımına uygun adaylar. ChatGPT masaüstü ve web için bağlantı seçenekleri kullanılan yüzeye göre ayrıca doğrulanmalı. İndeks bilgisayarda kalabilir. Ajana döndürülen alıntılar ise kullanılan modele aktarılabilir. Bu yüzden klasör izni ve içerik paylaşma izni ayrı kararlar.

## Gartner bağlantısı

Fikir, Gartner’ın “Top 10 Strategic Technology Trends for 2027” içindeki **Trend 4 — AI Context Platforms** başlığından da beslendi. Paylaştığım iki slaytın özeti aşağıda. Bu dosyayı anlamak için görselleri ayrıca yüklemek gerekmiyor.

- **Semantik:** Varlıkların, kuralların, metriklerin ve ilişkilerin makine tarafından anlaşılabilir hâle gelmesi. Folio’da bunun karşılığı belge kaynaklı bilgi grafı olabilir.
- **Operasyonel durum:** Ajanın güncel koşulları bilmesi. Folio önce izlenen dosyaların güncel durumunu sunabilir. Canlı iş ve sistem durumu için issue tracker, CI veya başka kaynaklara bağlantı gerekir.
- **Kaynak izlenebilirliği:** Bilginin, kararın ve eylemin nereden geldiğinin takip edilmesi. Folio’da belge sürümü, kaynak konumu ve ilişkiyi kimin onayladığı burada değer yaratır.
- İkinci slayt aşamalı olgunlaşma, tanımlı kurallar ile ajanların ürettiği karar izlerinin ayrı yönetimi, iş birimleri ve BT arasında sürekli sahiplik ve bilgi mühendisliği yetkinliğini vurguluyor. Bunlar kurumsal kapsamı düşünürken referans noktaları.

Codex’te oluşan ilk görüş, Folio’nun **kişisel ve proje bazlı, yerel öncelikli bir AI bağlam katmanı** olarak bu trende hitap ettiği yönünde. Kurumsal ürün iddiası için canlı veri kaynakları, erişim yönetimi, bilgi sahipliği ve denetim gibi ek yetenekler değerlendirilmeli. Slayttaki %80’e kadar doğruluk artışı ve %60’a kadar maliyet düşüşü Gartner öngörüsü. Folio için ölçülmüş bir sonuç bulunmuyor. [Gartner — AI Context Platforms](https://www.gartner.com/en/articles/ai-context-platforms-agentic-ai-value-gap)

## Buradan nasıl devam etmek istiyorum?

İlk olarak bu fikrin hangi kullanıcı ve proje türünde gerçekten değer yaratacağını tartışalım. Özellikle **hangi soruların yanıtı ilişki grafıyla anlamlı biçimde iyileşir** ve kullanıcı bu farkı günlük işinde nasıl görür? Sıradan aramayla çözülebilecek sorularla, karar–gereksinim–ölçüm gibi birden çok belgeyi bağlamayı gerektiren soruları somut örneklerle inceleyelim.

İlk doğrulama önerisi, gerçek bir proje klasöründe aynı soru setini iki yöntemle denemek. Birinde anahtar kelime ve semantik arama, diğerinde aynı aramaya ek olarak ilişki grafı. İki yöntemde aynı modeli ve bağlam bütçesini kullanarak cevap doğruluğu, kaynak doğruluğu, eski bilgi ve çelişki tespiti, gecikme ve maliyeti karşılaştırabiliriz.

İlk kullanıcı grubu, ilk desteklenecek formatlar, ilişki türleri, yerel veya bulut model tercihi, ChatGPT bağlantı yolu ve mimari henüz açık. Benim amacım önce ürün fikrini ve en güçlü kullanım senaryosunu netleştirmek. Konuşmada somut bir karar oluşursa, Codex’e geri taşıyabileceğim şekilde gerekçesiyle kısa bir not hâline getirelim.
