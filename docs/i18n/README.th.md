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
  <a href="README.en.md">English</a> | <a href="README.ja.md">日本語</a> | <a href="README.zh-CN.md">简体中文</a> | <a href="README.zh-TW.md">繁體中文</a> | <a href="README.ko.md">한국어</a> | <a href="README.es.md">Español</a> | <a href="README.fr.md">Français</a> | <a href="README.it.md">Italiano</a> | <a href="README.vi.md">Tiếng Việt</a> | <a href="../../README.md">Português</a> | <b>ไทย</b> | <a href="README.tr.md">Türkçe</a>
</p>

# Safelayer Creatives©

ชุดโปรแกรมฟรีและโอเพนซอร์สสำหรับครีเอเตอร์ ที่สร้างจากเอฟเฟกต์: Safelayer Cut (วิดีโอ), Stroke (ภาพ), Motion และ Mark (ชุดแบรนด์) ไม่มีค่าสมาชิก ดำเนินงานด้วยเงินบริจาค ตอนนี้เปิดให้ใช้แล้วคือ **Safelayer Cut** ส่วนอีกสามโปรแกรมอยู่ระหว่างเตรียม เป็น**ซอฟต์แวร์เดสก์ท็อปสำหรับ Windows** (`.exe`) **และ Linux** (AppImage และ `.deb`) โดย Mac อยู่ระหว่างทดสอบ โค้ดอยู่ใน `app/` ไม่มีเวอร์ชันเว็บ ตัวติดตั้งและบันทึกประจำเวอร์ชันอยู่ที่ [sfl-creatives/atualizacoes](https://github.com/sfl-creatives/atualizacoes/releases)

Safelayer เป็นแบรนด์ของโปรเจกต์เอง เป็นซอฟต์แวร์ของ **Bingzhan Studio®** สร้างโดยทีม **AUREA Studio** ซึ่งทำซอฟต์แวร์เพื่อให้การตัดต่อดีขึ้นและสร้างฟีเจอร์ซอฟต์แวร์ในเกมของ Bingzhan **เจ้าของ:** Renato Sousa

**สถานะ:** กำลังพัฒนา  
**เทคโนโลยี:** HTML, CSS และ JavaScript ไม่ใช้เฟรมเวิร์ก (Canvas 2D, WebGL2 และ WebCodecs)  
**แอป:** Electron (`app/`)

<details>
<summary><b>สารบัญ</b></summary>

- [คืออะไร](#คืออะไร)
- [วิธีรัน](#วิธีรัน)
- [โครงสร้าง](#โครงสร้าง)
- [โค้ดของบุคคลที่สาม](#โค้ดของบุคคลที่สาม)
- [สัญญาอนุญาต](#สัญญาอนุญาต)

</details>

> [!NOTE]
> นี่คือคลังของ**โค้ด** หากต้องการดาวน์โหลดแอป แจ้งปัญหา หรือเสนอฟีเจอร์ ไปที่[คลังตัวติดตั้ง](https://github.com/sfl-creatives/atualizacoes) หากต้องการเขียนโค้ดกับเรา อ่าน[บริบทของเครื่องมือ](../../CONTEXTO.md)และ[คู่มือการร่วมพัฒนา](../../CONTRIBUTING.md) คอมเมนต์ในโค้ด คอมมิต และเอกสารภายในเป็นภาษาโปรตุเกส

## คืออะไร

หน้าจอเริ่มต้น (ลอนเชอร์) จะเปิดแต่ละโปรแกรมในหน้าต่างของตัวเอง ทุกอย่างทำงานบนคอมพิวเตอร์ของผู้ใช้: ภาพตัวอย่างวาดด้วยการ์ดจอ และ AI ก็ทำงานในเครื่องเช่นกัน

- **Safelayer Cut (วิดีโอ):** ไทม์ไลน์แบบหลายแทร็ก เอฟเฟกต์และลุคในทุกคลิป (นีออน, จอหลอดภาพ, CRT, VHS, กลิฟ, ภาพความร้อน, ฮาล์ฟโทน) ทรานซิชัน คีย์เฟรม การตัดด้วยบ่วงบาศและการตัดวัตถุด้วย AI ซับไตเติลอัตโนมัติและการแปล การตัดต่อผ่านข้อความ ฉากเขียว ลบพื้นหลัง โหมดผสม LUT `.cube` และส่งออก MP4 (H.264, H.265, AV1) พร้อมเสียง
- **สำเนาแบบเบา (พร็อกซี):** ทุกวิดีโอจะมีสำเนาแบบเบาที่สร้างบนคอมพิวเตอร์ เพื่อให้ภาพตัวอย่างเล่นและกระโดดได้โดยไม่สะดุด ส่วนการส่งออกใช้ไฟล์ต้นฉบับ
- **Safelayer Stroke, Motion และ Mark (อยู่ระหว่างเตรียม):** เอฟเฟกต์ภาพที่ส่งออกเป็น PNG และ SVG แอนิเมชันเอฟเฟกต์ด้วยคีย์เฟรม และชุดแบรนด์พร้อมโลโก้ 3D
- ไม่ต้องมีบัญชี ไม่มีคลาวด์ ไม่มีโฆษณา และไม่มีการเก็บข้อมูลการใช้งาน มีภาษาโปรตุเกส อังกฤษ และสเปน

## วิธีรัน

    cd app
    npm install         # ครั้งเดียว
    npm start           # เปิดแอป
    npm run dist        # สร้างไฟล์ .exe ใน app/dist
    npm run dist:linux  # สร้าง AppImage และ .deb ใน app/dist
    npm run publicar    # เผยแพร่เวอร์ชัน (ดู app/README.md)

## โครงสร้าง

- `app/main.js`: หน้าต่าง, โพรโทคอล `app://`, เมนู, ถาดระบบ และการอัปเดต; `app/preload.js`: สะพานเชื่อมกับหน้าจอต่าง ๆ
- `app/scripts/`: เริ่มรัน คัดลอกไลบรารีของบุคคลที่สาม (`vendor.js`) บันทึก และเผยแพร่
- `app/web/launcher.html` และ `src/launcher.js`: หน้าจอเริ่มต้น พร้อมแบนเนอร์ ข่าว และการอัปเดต
- `app/web/video.html` และ `src/nle/`: Safelayer Cut (`app.js` อินเทอร์เฟซและการเล่น, `projeto.js` โมเดลข้อมูลและคีย์เฟรม, `render.js` การรวมภาพ, `objeto.js` การตัดวัตถุด้วย AI, `quadros.js` การอ่านเฟรม)
- `app/web/src/`: เอฟเฟกต์ GPU บนพื้นฐาน `gl.js` (`neon.js`, `tubo.js`, `crt.js`, `vhs.js`, `glifos.js`, `termico.js`…), เอฟเฟกต์ CPU (`threshold.js`, `halftone.js`, `relevo.js`…), การบันทึก MP4 (`mp4.js`), เมนู (`menu.js`, `menubar.js`) และข้อความ (`i18n.js`); บันทึกประจำเวอร์ชันใน `patches.js`
- `app/web/assets/`: ฟอนต์ (OFL) ไอคอน และอาร์ตเวิร์ก
- `CONTEXTO.md`: เครื่องมือนี้คืออะไร โค้ดทำงานอย่างไร กฎด้านภาพ และสิ่งที่ห้ามเปลี่ยน

## โค้ดของบุคคลที่สาม

- **transformers.js** (Hugging Face, Apache-2.0) และ **ONNX Runtime Web** (Microsoft, MIT): ใช้รัน AI คัดลอกโดย `app/scripts/vendor.js` ไปที่ `app/web/vendor/transformers/` พร้อมสัญญาอนุญาตวางไว้ข้างกัน
- โมเดล AI ที่ดาวน์โหลดเฉพาะครั้งแรกที่มีคนใช้: **Whisper** (OpenAI, MIT, เวอร์ชันแปลงเป็น ONNX ของ onnx-community) สำหรับซับไตเติล, **NLLB-200** (Meta, เวอร์ชันแปลงของ Xenova) สำหรับการแปล, **MODNet** (Xenova) สำหรับลบพื้นหลัง และ **EdgeTAM** (Meta, Apache-2.0, เวอร์ชันแปลงของ onnx-community) สำหรับการตัดวัตถุ
- **Motion** (motion.dev, MIT): แอนิเมชันแบนเนอร์ของหน้าจอเริ่มต้น อยู่ใน `app/web/vendor/motion/`
- **Three.js** (MIT): งาน 3D ของ Mark อยู่ใน `app/web/vendor/three/`
- **FilmCraft** (ArtCraft / storytold, MIT หรือ Apache-2.0): แนวคิดและกฎที่พอร์ตมาเป็น JS ใน `app/web/src/nle/legendas.js` (อ่าน SRT และ WebVTT), `projeto.js` (ทรานซิชันและการตัดแต่งแบบ ripple) และ `app.js` (CSV ของมาร์กเกอร์) ไม่ได้คัดลอกโค้ด Rust มา คอมเมนต์ระบุที่มาไว้

## สัญญาอนุญาต

โค้ดเปิดเผยภายใต้สัญญาอนุญาต [GPL-3.0](../../LICENSE) ชื่อ โลโก้ และอาร์ตเวิร์กไม่ได้อยู่ในสัญญาอนุญาต: ดู [MARCAS.md](../../MARCAS.md) โค้ดของบุคคลที่สามเป็นไปตามสัญญาอนุญาตของแต่ละราย (ด้านบน)
