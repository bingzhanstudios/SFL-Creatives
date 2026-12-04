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
  <a href="README.en.md">English</a> | <a href="README.ja.md">日本語</a> | <a href="README.zh-CN.md">简体中文</a> | <a href="README.zh-TW.md">繁體中文</a> | <a href="README.ko.md">한국어</a> | <a href="README.es.md">Español</a> | <a href="README.fr.md">Français</a> | <a href="README.it.md">Italiano</a> | <b>Tiếng Việt</b> | <a href="../../README.md">Português</a> | <a href="README.th.md">ไทย</a> | <a href="README.tr.md">Türkçe</a>
</p>

# Safelayer Creatives©

Bộ công cụ miễn phí và mã nguồn mở dành cho người làm sáng tạo, được tạo nên từ các hiệu ứng: Safelayer Cut (video), Stroke (hình ảnh), Motion và Mark (bộ nhận diện thương hiệu). Không cần đăng ký trả phí, duy trì nhờ quyên góp. Hiện đã có **Safelayer Cut**; ba phần mềm còn lại đang được chuẩn bị. Đây là **phần mềm cho Windows** (`.exe`) **và Linux** (AppImage và `.deb`), bản Mac đang thử nghiệm, nằm trong `app/`. Không có phiên bản web. Bộ cài đặt và ghi chú phiên bản nằm tại [sfl-creatives/atualizacoes](https://github.com/sfl-creatives/atualizacoes/releases).

Safelayer là thương hiệu riêng của dự án. Phần mềm của **Bingzhan Studio®**, do nhóm **AUREA Studio** thực hiện, nhóm làm phần mềm để cải thiện việc biên tập và tạo tính năng phần mềm bên trong các trò chơi của Bingzhan. **Chủ sở hữu:** Renato Sousa.

**Trạng thái:** đang hoạt động  
**Công nghệ:** HTML, CSS và JavaScript không dùng framework (Canvas 2D, WebGL2 và WebCodecs)  
**Ứng dụng:** Electron (`app/`)

<details>
<summary><b>Mục lục</b></summary>

- [Đây là gì](#đây-là-gì)
- [Cách chạy](#cách-chạy)
- [Cấu trúc](#cấu-trúc)
- [Mã của bên thứ ba](#mã-của-bên-thứ-ba)
- [Giấy phép](#giấy-phép)

</details>

> [!NOTE]
> Đây là kho **mã nguồn**. Để tải ứng dụng, báo lỗi hoặc đề xuất tính năng, hãy đến [kho bộ cài đặt](https://github.com/sfl-creatives/atualizacoes). Để lập trình cùng chúng tôi, hãy đọc [bối cảnh của công cụ](../../CONTEXTO.md) và [hướng dẫn đóng góp](../../CONTRIBUTING.md). Chú thích trong mã, commit và tài liệu nội bộ được viết bằng tiếng Bồ Đào Nha.

## Đây là gì

Một màn hình bắt đầu (launcher) mở từng phần mềm trong cửa sổ riêng. Mọi thứ chạy trên máy tính của người dùng: bản xem trước được vẽ bằng card đồ họa, và AI cũng chạy cục bộ.

- **Safelayer Cut (video):** dòng thời gian với các track, hiệu ứng và look trên từng clip (neon, ống tia, CRT, VHS, glyph, nhiệt, bán sắc), chuyển cảnh, khung hình chính, cắt bằng lasso và tách đối tượng bằng AI, phụ đề tự động và dịch thuật, biên tập qua văn bản, phông xanh, Xóa nền, chế độ hòa trộn, LUT `.cube` và xuất MP4 (H.264, H.265, AV1) kèm âm thanh
- **Bản nhẹ (proxy):** mỗi video được tạo một bản sao nhẹ ngay trên máy, để bản xem trước phát và nhảy vị trí mà không bị giật; khi xuất dùng bản gốc
- **Safelayer Stroke, Motion và Mark (đang chuẩn bị):** hiệu ứng hình ảnh xuất PNG và SVG, tạo chuyển động cho hiệu ứng bằng khung hình chính, và bộ nhận diện thương hiệu với logo 3D
- Không tài khoản, không đám mây, không quảng cáo và không thu thập dữ liệu sử dụng; có tiếng Bồ Đào Nha, tiếng Anh và tiếng Tây Ban Nha

## Cách chạy

    cd app
    npm install         # một lần
    npm start           # mở ứng dụng
    npm run dist        # tạo các tệp .exe trong app/dist
    npm run dist:linux  # tạo AppImage và .deb trong app/dist
    npm run publicar    # phát hành phiên bản (xem app/README.md)

## Cấu trúc

- `app/main.js`: cửa sổ, giao thức `app://`, menu, khay hệ thống và cập nhật; `app/preload.js`: cầu nối với các màn hình
- `app/scripts/`: khởi chạy, sao chép thư viện bên thứ ba (`vendor.js`), ghi chú và phát hành
- `app/web/launcher.html` và `src/launcher.js`: màn hình bắt đầu, với banner, tin tức và cập nhật
- `app/web/video.html` và `src/nle/`: Safelayer Cut (`app.js` giao diện và phát lại, `projeto.js` mô hình dữ liệu và khung hình chính, `render.js` kết hợp hình ảnh, `objeto.js` tách đối tượng bằng AI, `quadros.js` đọc khung hình)
- `app/web/src/`: hiệu ứng GPU dựa trên `gl.js` (`neon.js`, `tubo.js`, `crt.js`, `vhs.js`, `glifos.js`, `termico.js`…), hiệu ứng CPU (`threshold.js`, `halftone.js`, `relevo.js`…), ghi MP4 (`mp4.js`), menu (`menu.js`, `menubar.js`) và văn bản giao diện (`i18n.js`); ghi chú phiên bản trong `patches.js`
- `app/web/assets/`: phông chữ (OFL), biểu tượng và hình ảnh nghệ thuật
- `CONTEXTO.md`: công cụ là gì, mã hoạt động ra sao, các quy tắc hình ảnh và những gì không được thay đổi

## Mã của bên thứ ba

- **transformers.js** (Hugging Face, Apache-2.0) và **ONNX Runtime Web** (Microsoft, MIT): chạy AI. Được `app/scripts/vendor.js` sao chép vào `app/web/vendor/transformers/`, kèm giấy phép bên cạnh.
- Các mô hình AI, chỉ được tải về vào lần đầu có người dùng: **Whisper** (OpenAI, MIT, bản chuyển đổi ONNX của onnx-community) cho phụ đề, **NLLB-200** (Meta, bản chuyển đổi của Xenova) cho dịch thuật, **MODNet** (Xenova) cho Xóa nền và **EdgeTAM** (Meta, Apache-2.0, bản chuyển đổi của onnx-community) cho tách đối tượng.
- **Motion** (motion.dev, MIT): hoạt ảnh banner của màn hình bắt đầu, trong `app/web/vendor/motion/`.
- **Three.js** (MIT): phần 3D của Mark, trong `app/web/vendor/three/`.
- **FilmCraft** (ArtCraft / storytold, MIT hoặc Apache-2.0): ý tưởng và quy tắc được chuyển sang JS trong `app/web/src/nle/legendas.js` (đọc SRT và WebVTT), `projeto.js` (chuyển cảnh và cắt tỉa ripple) và `app.js` (CSV điểm đánh dấu). Không sao chép mã Rust nào; các chú thích ghi rõ nguồn gốc.

## Giấy phép

Mã nguồn được mở theo giấy phép [GPL-3.0](../../LICENSE). Tên, logo và hình ảnh nghệ thuật không thuộc giấy phép: xem [MARCAS.md](../../MARCAS.md). Mã của bên thứ ba tuân theo giấy phép riêng của từng bên (ở trên).
