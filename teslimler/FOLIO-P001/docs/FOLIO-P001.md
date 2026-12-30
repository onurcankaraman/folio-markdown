# P001 bilgi kaydı sözleşmesi

[TypeScript modeli](../src/core/knowledge.ts) tek bir iddiayı doğrular. [Sentetik örnekler](../tests/knowledge.test.ts) alanların birlikte kullanımını gösterir. Çekirdek dosya açmaz, yetki vermez ve kayıt saklamaz.

## Zorunlu alanlar

- `id` çağıranın verdiği sabit mantıksal kimliktir. Metin, dosya yolu veya içerik özeti değiştiğinde çekirdek yeni kimlik üretmez. Benzersizlik ve eşleştirme bu katmanın dışında kalır.
- `claim` okunabilir iddiadır. `kind` açık bir metindir. Örneğin `decision`, `requirement`, `measurement`, `rule`, `assumption`, `observation`, `inference` veya yeni bir tür kullanılabilir.
- `context` ya `{"state":"unknown"}` ya da `state: "known"` ile en az bir `{dimension, value}` içeren `scopes` dizisidir. Proje, sürüm, ortam ve kullanıcı boyutları birlikte verilebilir. Eksik kapsam evrensellik bildirmez.
- `provenance.origin` kaynak beyanı için `source`, kullanıcı için `user`, model için `model` olur. `creatorId` ve kayıt anı `recordedAt` isteğe bağlıdır.
- `evidence` dizisi boşsa kayıt kanıtsızdır. `verification` açıkça `unverified` veya `verified` olmalıdır. Bu sürümde doğrulanmış kayıtta en az bir destekleyen alıntı aranır. Alıntılar tek başına doğrulama sağlamaz. Tekrar sayısı, bağımsızlık ve karşıt kararlar değerlendirilmez.

## Kaynak adresi

Her kanıtta `role` (supports veya questions), özgün `quote` ve `address` gerekir. Alıntının boşlukları ve satır sonları korunur. Genel kaynak referansında `ref` ve `kind` zorunludur. Markdown kanıtında `address.source` ayrıca bir sürüm gerektirir.

```json
{
  "source": { "ref": "docs/a.md", "kind": "markdown", "revision": { "version": "v2" } },
  "startLine": 3,
  "endLine": 4,
  "heading": "Veritabanı"
}
```

Satırlar 1’den başlar, iki uç dahildir. Tek satırda uçlar eşittir. Başlık isteğe bağlıdır. Sürüm yerine `revision.sha256` ile Folio’nun dosya baytlarından aldığı 64 haneli onaltılık özet verilebilir. Kaynağı çözmek çağırana aittir. Electron oturum yetkisi kalıcı belge kimliği sayılmaz. Yeni biçimler kendi adres şemalarıyla eklenebilir. Doğrulama yalnızca biçimseldir. Erişim, sürüm eşleşmesi, satırların varlığı, alıntının doğruluğu ve iddianın gerçekliği sınanmaz.

## İsteğe bağlı alanlar ve JSON

`entity.ref` konuyu, `conditions` metin dizisi koşulları belirtir. `measurement` verilirse `metric` ve karşılaştırma işaretini de koruyabilen metinsel `value` gerekir. Bilinmeyen `unit` atlanır. Dönüşüm veya kıyas yapılmaz.

`approval` (approved veya rejected) onayı, `occurredAt` olay zamanını, `validity` en az bir sınırla (from, until) geçerliliği belirtir. Anlar saat dilimli ISO 8601 biçimindedir. Olay ve sınırlar yalnızca takvim günü de olabilir. Gün ve an farklı hassasiyetteyse sıra tahmin edilmez.

`createKnowledgeUnit` oluşturur ve doğrular. `serializeKnowledgeUnit` yeniden doğrulayıp iki boşluk girintili standart JSON döndürür. `parseKnowledgeUnit` JSON’u okuyup aynı şemayı uygular. Eksik isteğe bağlı alanları atlayın. Boş metinler, null ve tanımsız şema anahtarları reddedilir. Alan hataları ZodError içinde konumlarıyla döner. Bozuk JSON SyntaxError üretir. JSON burada veri alışverişi içindir.
