# Folio proje hafızası

## Ürün amacı

Folio, yerel Markdown belgelerini sözdizimi bilmeden okumak ve görsel olarak düzenlemek için geliştirilen bir masaüstü uygulaması. Belgeler dosya sisteminde kalır ve başka Markdown araçlarıyla paylaşılabilir. Uygulama hesap veya uygulama sunucusu gerektirmez.

Ürünün temel vaadi, görsel düzenleme kolaylığını Markdown kaynağı üzerindeki denetimle birleştirmek. Aynı belge okuma, görsel, kaynak ve bölünmüş görünümde açılır. Görsel düzenleyici değişmeyen kaynak parçalarını korumaya çalışır. Formül, diyagram, tablo ve yerel görseller teknik belgeleri kaynak moduna geçmeden düzenlemeyi kolaylaştırır.

## Bugünkü kapsam ve geliştirme yönü

- Belge düzenleme ve paylaşım kapsamında sekmeler, klasör ağacı, klasörde arama/değiştirme, CSV/TSV, LaTeX matematiği, 16 Mermaid türünde temel düzenleme ve PDF/HTML/ZIP aktarımı bulunur.
- Dosya üzerindeki çalışma atomik yazma, dış değişiklik denetimi, üç yönlü birleştirme, kurtarma taslakları ve kayıt geçmişiyle desteklenir.
- Git geçmişindeki yön, ilk sürüm ve indirme sitesinin ardından günlük kullanım ayrıntılarını iyileştirmek. Tam üretim kabulüne giden işlerin durumu [teslimat kontrolünde](../TESLIMAT_KONTROLU.md) izlenir. Bu kayıt ürün yol haritasına yeni taahhüt eklemez.
- Folio MCP, bir klasörle sınırlı ayrı bir stdio aracı. Markdown listeler, okur, arar ve yazar. Mevcut belgeye yazmak için okumadan dönen `baseHash` gerekir. Uygulama paketlerinden çıkarılır ve kaynak kodundan derlenerek çalıştırılır. Kök `.mcp.json` ise geliştirme arayüzünü incelemeye yarayan Playwright MCP’yi tanımlar.

## Kod haritası

| Alan | Başlangıç noktası |
| --- | --- |
| Belge, sekme ve düzenleme akışları | [App.tsx](../../src/App.tsx), [components](../../src/components), [history.ts](../../src/core/history.ts) |
| Kaynak ile görsel model arasında dönüşüm | [markdown.ts](../../src/core/markdown.ts). Remark tabanlı ayrıştırma, Tiptap görsel modeli ve değişmeyen bloklar için kaynak dilimleri. Kaynak editörü CodeMirror kullanır. |
| Masaüstü ve tarayıcı ayrımı | [platform.ts](../../src/platform.ts), [preload.cts](../../electron/preload.cts), [main.ts](../../electron/main.ts). React arayüzü masaüstünde preload/IPC üzerinden dosya işlemlerine erişir. |
| Disk, ek varlıklar ve arşiv | [files.ts](../../electron/files.ts), [assets.ts](../../electron/assets.ts), [archive.ts](../../electron/archive.ts) |
| Formül, diyagram ve yakınlaştırma | [MathDialog.tsx](../../src/components/MathDialog.tsx), [DiagramDialog.tsx](../../src/components/DiagramDialog.tsx), [useDocumentZoom.ts](../../src/hooks/useDocumentZoom.ts) |
| Folio MCP | [mcp.ts](../../electron/mcp.ts). Yazmada masaüstüyle ortak atomik kayıt yardımcılarını kullanır. |
| Dağıtım | [package.json](../../package.json), [site](../../site), [GitHub Actions](../../.github/workflows). Electron Builder paketleri üretir, GitHub Pages tanıtım ve indirme sitesini barındırır. |

## Hafızayı kullanma

Claude için giriş [CLAUDE.md](../../CLAUDE.md), Codex için giriş [AGENTS.md](../../AGENTS.md). İkisi aynı proje kurallarını ve hafıza dosyalarını kullanır. Kalıcı ürün ve mimari bilgilerini burada, değişen dal ve doğrulama bilgilerini [STATUS.md](STATUS.md) içinde tut. Test ayrıntıları, yayın prosedürleri ve kabul kriterleri için ilgili mevcut belgeleri güncelle.
