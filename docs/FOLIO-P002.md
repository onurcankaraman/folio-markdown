# Folio Context · P002 ilişki sözleşmesi

[Kaynak](../src/core/relations.ts) · [Testler](../tests/relations.test.ts) · [P001](FOLIO-P001.md)

Bir benzerlik arama ipucu olabilir. İlişki ise çağıranın açıkça belirttiği, kendi kanıtları olan bir iddiadır. Çekirdek benzerlik hesaplamaz, ilişki keşfetmez ve karar vermez.

## Kayıt ve doğrulama

`createKnowledgeRelation(input, customTypes?)` bir `KnowledgeRelation` döndürür. Zorunlu `id` çağıranın verdiği sabit kimliktir. `type` katalogda bulunmalıdır. `source` ve `target` uçlarında `kind` (knowledge veya entity) ve opak `ref` birlikte kimlik oluşturur. Aynı tip ve aynı referans için CONTRADICTS, SUPERSEDES ve PRECEDES reddedilir. Diğer türlerde kendine bağlantı engellenmez.

P001 ile ortak zorunlu alanlar şunlardır.

- `context` bilinmiyorsa `{"state":"unknown"}`, biliniyorsa `state: "known"` ve boş olmayan `scopes` dizisi verilir.
- `provenance.origin` source, user veya model olur. İsteğe bağlı creatorId ve saat dilimli recordedAt kaydı kimin ne zaman oluşturduğunu belirtir.
- `evidence` boş olabilir. Her öğe supports veya questions rolünü, özgün quote metnini ve sürümlü Markdown adresini taşır. Satırlar 1 tabanlıdır ve iki sınır dahildir. Uçlardan kapsam, kanıt veya durum alınmaz.
- `verification` unverified veya verified olur. Verified beyanı en az bir supports gerektirir. Alıntı varlığı doğrulama durumunu değiştirmez.

İsteğe bağlı `approval` (approved, rejected) ve `validity` (from ve/veya until) birbirinden ve doğrulamadan bağımsızdır. P001 gün ve saat dilimli an kuralları aynen uygulanır. `conditions` metin dizisi, `explanation` açıklama metnidir. Boş metinlere izin verilmez.

## Katalog

`createRelationCatalog(customTypes?)` her çağrıda yeni bir salt okunur Map görünümü verir. Okuma yönü kaynak → hedeftir.

| Kimlik | Yön | Anlam |
| --- | --- | --- |
| SUPPORTS | Yönlü | Hedefi destekler |
| CONTRADICTS | Simetrik | İki uç belirtilen koşullarda çelişir |
| DERIVED_FROM | Yönlü | Hedeften türetilmiştir |
| JUSTIFIED_BY | Yönlü | Gerekçesi hedeftir |
| SUPERSEDES | Yönlü | Hedefin yerine geçer |
| SATISFIES | Yönlü | Hedef gereksinimi karşılar |
| VIOLATES | Yönlü | Hedefi ihlal eder |
| IMPLEMENTS | Yönlü | Hedefi gerçekleştirir |
| DEPENDS_ON | Yönlü | Hedefe bağımlıdır |
| AFFECTS | Yönlü | Hedefi etkiler |
| PART_OF | Yönlü | Hedefin parçasıdır |
| PRECEDES | Yönlü | Hedeften önce gerçekleşir |
| EQUIVALENT_TO | Simetrik | İki uç ilgili kapsamda eşdeğerdir |

Özel türler boşluksuz ve boş olmayan bir id, okunabilir name ve açık direction (directed veya symmetric) ister. Eşleşme harfe duyarlıdır. Kırpma ve normalizasyon yapılmaz. Örneğin supports ayrı bir özel tür olabilir. Yerleşik veya yinelenen kimlikler reddedilir. Adın benzerliği yönü belirlemez.

## JSON ve kullanım

`serializeKnowledgeRelation(record, customTypes?)` aşağıdaki biçimde iki boşluk girintili JSON üretir. `parseKnowledgeRelation(json)` ilişki ve tanımların tamamını birlikte döndürür. Yerleşik türlerde de customTypes dizisi gerekir ve boş olabilir. Her iki işlemde kayıt, zarf ve katalog doğrulanır. Bilinmeyen alanlar ZodError, çözülemeyen veya yinelenen kimlikler Error, bozuk JSON SyntaxError üretir.

```json
{
  "customTypes": [
    { "id": "team:paired", "name": "Eşleştirilmiş", "direction": "symmetric" }
  ],
  "relation": {
    "id": "REL-04",
    "type": "team:paired",
    "source": { "kind": "knowledge", "ref": "D-01" },
    "target": { "kind": "entity", "ref": "module-a" },
    "context": { "state": "unknown" },
    "provenance": { "origin": "user" },
    "verification": "unverified",
    "evidence": []
  }
}
```

```ts
const { relation, customTypes } = parseKnowledgeRelation(json);
const matches = queryRelations([relation], {
  endpoint: relation.target, direction: 'outgoing'
}, customTypes); // Simetrik REL-04, özgün sırada.

const decision = createKnowledgeRelation({
  id: 'REL-01', type: 'JUSTIFIED_BY',
  source: { kind: 'knowledge', ref: 'D-01' },
  target: { kind: 'knowledge', ref: 'R-01' },
  context: { state: 'known', scopes: [
    { dimension: 'project', value: 'A' }, { dimension: 'version', value: 'v2.0' }
  ] },
  provenance: { origin: 'source' }, verification: 'verified',
  evidence: [{ role: 'supports', quote: 'Çevrimdışı kullanım için yerel doğrulama seçildi.',
    address: { source: { kind: 'markdown', ref: 'a.md', revision: { version: '2' } },
      startLine: 3, endLine: 3 } }]
});
queryRelations([decision], {
  endpoint: decision.target, direction: 'incoming', type: 'JUSTIFIED_BY',
  verification: 'verified', scopes: [{ dimension: 'project', value: 'A' }]
}); // D-01 → R-01
```

## Doğrudan sorgu ve sınırlar

`queryRelations(records, query, customTypes?)` tek bir katalogla çalışır. Filtre dışında kalanlar dahil tüm kayıtları doğrular. Yinelenen kayıt kimliği hatadır. Farklı kimlikli aynı veya ters uçlu beyanlar ve karşıt iddialar girdi sırasında ayrı kalır. Girdi değişmez.

- Zorunlu endpoint için outgoing kaynak, incoming hedef, varsayılan both iki uçtan biriyle eşleşir. Simetrik türler her yönde iki uçtan da bulunur. Her kayıt bir kez ve özgün uçlarıyla döner.
- İsteğe bağlı type, verification, approval ve scopes birlikte uygulanır. Boş olmayan scopes dizisindeki her dimension/value çifti birebir bulunmalıdır. Ek kapsam serbesttir. Bilinmeyen kapsam yalnızca kapsam filtresi yoksa dönebilir.
- Varsayılan sonuçlar reddedilmiş ve öneri durumundaki kayıtları da içerir. Geçerlilik tarihleri yorumlanmaz. Skor, ters ilişki, geçişli sonuç, eşdeğerlik birleştirmesi veya otomatik durum değişikliği üretilmez.

Uç varlığı, küresel benzersizlik, çalışma alanı izolasyonu, yetki, belge sürümü ve alıntının gerçekliği denetlenmez. Bu işlemler dosya veya ağ erişimi yapmaz. JSON yalnızca taşıma sözleşmesidir.
