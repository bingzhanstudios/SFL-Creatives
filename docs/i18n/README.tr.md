<p align="center">
  <img src="../../app/web/assets/abertura.webp" alt="Safelayer Creatives©" width="100%">
</p>

<p align="center">
  <a href="https://github.com/sfl-creatives/atualizacoes/releases/latest"><img alt="Version" src="https://img.shields.io/github/v/release/sfl-creatives/atualizacoes?label=version&style=flat-square&labelColor=0b0b0c&color=c6ff00"></a>
  <a href="../../LICENSE"><img alt="GPL-3.0" src="https://img.shields.io/badge/license-GPL--3.0-8b5cf6?style=flat-square&labelColor=0b0b0c"></a>
  <a href="https://github.com/sfl-creatives/SFL-Creatives/actions/workflows/instaladores.yml"><img alt="Installers" src="https://img.shields.io/github/actions/workflow/status/sfl-creatives/SFL-Creatives/instaladores.yml?label=installers&style=flat-square&labelColor=0b0b0c"></a>
  <img alt="Electron" src="https://img.shields.io/badge/Electron-44-informational?style=flat-square&labelColor=0b0b0c">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-no%20framework-informational?style=flat-square&labelColor=0b0b0c">
  <img alt="Free" src="https://img.shields.io/badge/price-free-8b5cf6?style=flat-square&labelColor=0b0b0c">
</p>

<p align="center">
  <a href="README.en.md">English</a> | <a href="README.ja.md">日本語</a> | <a href="README.zh-CN.md">简体中文</a> | <a href="README.zh-TW.md">繁體中文</a> | <a href="README.ko.md">한국어</a> | <a href="README.es.md">Español</a> | <a href="README.fr.md">Français</a> | <a href="README.it.md">Italiano</a> | <a href="README.vi.md">Tiếng Việt</a> | <a href="../../README.md">Português</a> | <a href="README.th.md">ไทย</a> | <b>Türkçe</b>
</p>

# Safelayer Creatives©

Yaratıcılar için efektlerden oluşan ücretsiz ve açık kaynaklı paket: Safelayer Cut (video), Stroke (görsel), Motion ve Mark (marka kiti). Abonelik yok, bağışlarla sürdürülüyor. Bugün **Safelayer Cut** kullanıma hazır; diğer üçü hazırlanıyor. `app/` içinde, **Windows** (`.exe`) **ve Linux** (AppImage ve `.deb`) için bir **masaüstü yazılımıdır**; Mac test aşamasındadır. Web sürümü yoktur. Yükleyiciler ve sürüm notları [sfl-creatives/atualizacoes](https://github.com/sfl-creatives/atualizacoes/releases) adresindedir.

Safelayer, projenin kendi markasıdır. **Bingzhan Studio®** yazılımıdır; düzenlemeyi iyileştiren yazılımlar ve Bingzhan oyunlarının içinde yazılım özellikleri geliştiren **AUREA Studio** ekibi tarafından yapılmıştır. **Sahibi:** Renato Sousa.

**Durum:** aktif  
**Teknoloji:** framework'süz HTML, CSS ve JavaScript (Canvas 2D, WebGL2 ve WebCodecs)  
**Uygulama:** Electron (`app/`)

<details>
<summary><b>İçindekiler</b></summary>

- [Nedir](#nedir)
- [Nasıl çalıştırılır](#nasıl-çalıştırılır)
- [Yapı](#yapı)
- [Üçüncü taraf kodu](#üçüncü-taraf-kodu)
- [Lisans](#lisans)

</details>

> [!NOTE]
> Bu, **kod** deposudur. Uygulamayı indirmek, bir sorun bildirmek ya da özellik önermek için [yükleyiciler deposuna](https://github.com/sfl-creatives/atualizacoes) gidin. Bizimle kod yazmak için [aracın bağlamını](../../CONTEXTO.md) ve [katkı rehberini](../../CONTRIBUTING.md) okuyun. Kod yorumları, commit'ler ve iç belgeler Portekizcedir.

## Nedir

Bir başlangıç ekranı (launcher) her yazılımı kendi penceresinde açar. Her şey kullanıcının bilgisayarında çalışır: önizleme ekran kartında çizilir ve yapay zekâ da yerelde çalışır.

- **Safelayer Cut (video):** kanallar içeren zaman çizelgesi, her klipte efektler ve görünümler (neon, tüp, CRT, VHS, glifler, termal, yarım ton), geçişler, anahtar kareler, kement ile dekupaj ve yapay zekâ ile nesne dekupajı, otomatik altyazı ve çeviri, metinle düzenleme, yeşil perde, Arka planı kaldır, karışım modları, `.cube` LUT ve sesli MP4 dışa aktarma (H.264, H.265, AV1)
- **Hafif kopyalar (proxy):** her videonun bilgisayarda hazırlanan hafif bir kopyası olur, böylece önizleme takılmadan oynar ve atlar; dışa aktarma orijinali kullanır
- **Safelayer Stroke, Motion ve Mark (hazırlanıyor):** PNG ve SVG çıktılı görsel efektleri, anahtar karelerle efekt animasyonu ve 3D logolu marka kiti
- Hesap yok, bulut yok, reklam yok ve telemetri yok; Portekizce, İngilizce ve İspanyolca

## Nasıl çalıştırılır

    cd app
    npm install         # bir kez
    npm start           # uygulamayı açar
    npm run dist        # app/dist içinde .exe dosyalarını üretir
    npm run dist:linux  # app/dist içinde AppImage ve .deb üretir
    npm run publicar    # sürümü yayımlar (bkz. app/README.md)

## Yapı

- `app/main.js`: pencereler, `app://` protokolü, menü, sistem tepsisi ve güncellemeler; `app/preload.js`: ekranlarla köprü
- `app/scripts/`: başlatma, üçüncü taraf kitaplıkları kopyalama (`vendor.js`), notlar ve yayımlama
- `app/web/launcher.html` ve `src/launcher.js`: banner, haberler ve güncellemelerle başlangıç ekranı
- `app/web/video.html` ve `src/nle/`: Safelayer Cut (`app.js` arayüz ve oynatma, `projeto.js` model ve anahtar kareler, `render.js` birleştirme, `objeto.js` yapay zekâ ile dekupaj, `quadros.js` kare okuma)
- `app/web/src/`: `gl.js` tabanlı GPU efektleri (`neon.js`, `tubo.js`, `crt.js`, `vhs.js`, `glifos.js`, `termico.js`…), CPU efektleri (`threshold.js`, `halftone.js`, `relevo.js`…), MP4 kaydı (`mp4.js`), menüler (`menu.js`, `menubar.js`) ve metinler (`i18n.js`); sürüm notları `patches.js` içinde
- `app/web/assets/`: yazı tipleri (OFL), simgeler ve görseller
- `CONTEXTO.md`: aracın ne olduğu, kodun nasıl çalıştığı, görsel kurallar ve değişmemesi gerekenler

## Üçüncü taraf kodu

- **transformers.js** (Hugging Face, Apache-2.0) ve **ONNX Runtime Web** (Microsoft, MIT): yapay zekâyı çalıştırır. `app/scripts/vendor.js` tarafından lisanslarıyla birlikte `app/web/vendor/transformers/` içine kopyalanır.
- Yalnızca biri ilk kez kullandığında indirilen yapay zekâ modelleri: altyazı için **Whisper** (OpenAI, MIT, onnx-community ONNX dönüşümü), çeviri için **NLLB-200** (Meta, Xenova dönüşümü), Arka planı kaldır için **MODNet** (Xenova) ve nesne dekupajı için **EdgeTAM** (Meta, Apache-2.0, onnx-community dönüşümü).
- **Motion** (motion.dev, MIT): başlangıç ekranı banner animasyonu, `app/web/vendor/motion/` içinde.
- **Three.js** (MIT): Mark'ın 3D'si, `app/web/vendor/three/` içinde.
- **FilmCraft** (ArtCraft / storytold, MIT veya Apache-2.0): `app/web/src/nle/legendas.js` (SRT ve WebVTT okuma), `projeto.js` (geçişler ve ripple kırpma) ve `app.js` (işaretçi CSV'si) içine JS olarak aktarılan fikirler ve kurallar. Rust kodu kopyalanmadı; yorumlar kaynağı belirtir.

## Lisans

Kod, [GPL-3.0](../../LICENSE) lisansıyla açıktır. Ad, logolar ve görseller lisansın parçası değildir: [MARCAS.md](../../MARCAS.md) dosyasına bakın. Üçüncü taraf kodu her birinin kendi lisansına tabidir (yukarıda).
