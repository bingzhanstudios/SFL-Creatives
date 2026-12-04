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
  <a href="README.en.md">English</a> | <a href="README.ja.md">日本語</a> | <a href="README.zh-CN.md">简体中文</a> | <a href="README.zh-TW.md">繁體中文</a> | <b>한국어</b> | <a href="README.es.md">Español</a> | <a href="README.fr.md">Français</a> | <a href="README.it.md">Italiano</a> | <a href="README.vi.md">Tiếng Việt</a> | <a href="../../README.md">Português</a> | <a href="README.th.md">ไทย</a> | <a href="README.tr.md">Türkçe</a>
</p>

# Safelayer Creatives©

효과로 만든, 크리에이터를 위한 무료 오픈 소스 제품군입니다. Safelayer Cut(동영상), Stroke(이미지), Motion, Mark(브랜드 키트). 구독 없이 후원으로 운영됩니다. 지금 사용할 수 있는 것은 **Safelayer Cut**이며, 나머지 셋은 준비 중입니다. `app/`에 있는 **Windows**(`.exe`)**와 Linux**(AppImage와 `.deb`)용 **데스크톱 소프트웨어**이고, Mac은 테스트 중입니다. 웹 버전은 없습니다. 설치 파일과 릴리스 노트는 [sfl-creatives/atualizacoes](https://github.com/sfl-creatives/atualizacoes/releases)에 있습니다.

Safelayer는 이 프로젝트의 자체 브랜드입니다. **Bingzhan Studio®**의 소프트웨어로, 편집을 더 좋게 만드는 소프트웨어와 Bingzhan 게임 안의 소프트웨어 기능을 만드는 **AUREA Studio** 팀이 만들었습니다. **소유자:** Renato Sousa.

**상태:** 활발히 개발 중  
**스택:** 프레임워크 없는 HTML, CSS, JavaScript(Canvas 2D, WebGL2, WebCodecs)  
**앱:** Electron(`app/`)

<details>
<summary><b>목차</b></summary>

- [소개](#소개)
- [실행 방법](#실행-방법)
- [구조](#구조)
- [서드파티 코드](#서드파티-코드)
- [라이선스](#라이선스)

</details>

> [!NOTE]
> 여기는 **코드** 저장소입니다. 앱을 내려받거나 문제를 보고하거나 기능을 제안하려면 [설치 파일 저장소](https://github.com/sfl-creatives/atualizacoes)로 가세요. 함께 개발하려면 [도구 소개](../../CONTEXTO.md)와 [기여 가이드](../../CONTRIBUTING.md)를 읽어 주세요. 코드 주석, 커밋, 내부 문서는 포르투갈어입니다.

## 소개

시작 화면(런처)이 각 프로그램을 자체 창으로 엽니다. 모든 것이 사용자의 컴퓨터에서 실행됩니다. 미리 보기는 그래픽 카드로 그리고, AI도 로컬에서 실행됩니다.

- **Safelayer Cut(동영상):** 트랙이 있는 타임라인, 클립마다 효과와 룩(네온, 브라운관, CRT, VHS, 글리프, 열화상, 망점), 트랜지션, 키프레임, 올가미 누끼와 AI 개체 누끼, 자동 자막과 번역, 텍스트 기반 편집, 그린 스크린, 배경 제거, 혼합 모드, `.cube` LUT, 소리를 포함한 MP4 내보내기(H.264, H.265, AV1)
- **가벼운 사본(프록시):** 모든 동영상은 컴퓨터에서 가벼운 사본이 만들어져, 미리 보기가 끊김 없이 재생되고 이동합니다. 내보낼 때는 원본을 씁니다
- **Safelayer Stroke, Motion, Mark(준비 중):** PNG와 SVG로 내보내는 이미지 효과, 키프레임으로 만드는 효과 애니메이션, 3D 로고가 있는 브랜드 키트
- 계정 없음, 클라우드 없음, 광고 없음, 텔레메트리 없음. 포르투갈어, 영어, 스페인어 지원

## 실행 방법

    cd app
    npm install         # 처음 한 번
    npm start           # 앱 열기
    npm run dist        # app/dist에 .exe 만들기
    npm run dist:linux  # app/dist에 AppImage와 .deb 만들기
    npm run publicar    # 버전 게시(app/README.md 참고)

## 구조

- `app/main.js`: 창, `app://` 프로토콜, 메뉴, 시스템 트레이, 업데이트. `app/preload.js`: 화면과의 다리
- `app/scripts/`: 실행, 서드파티 라이브러리 복사(`vendor.js`), 노트, 게시
- `app/web/launcher.html`과 `src/launcher.js`: 배너, 뉴스, 업데이트가 있는 시작 화면
- `app/web/video.html`과 `src/nle/`: Safelayer Cut(`app.js` 인터페이스와 재생, `projeto.js` 데이터 모델과 키프레임, `render.js` 합성, `objeto.js` AI 누끼, `quadros.js` 프레임 읽기)
- `app/web/src/`: `gl.js`를 바탕으로 한 GPU 효과(`neon.js`, `tubo.js`, `crt.js`, `vhs.js`, `glifos.js`, `termico.js` 등), CPU 효과(`threshold.js`, `halftone.js`, `relevo.js` 등), MP4 녹화(`mp4.js`), 메뉴(`menu.js`, `menubar.js`), 텍스트(`i18n.js`). 릴리스 노트는 `patches.js`
- `app/web/assets/`: 글꼴(OFL), 아이콘, 아트워크
- `CONTEXTO.md`: 도구가 무엇인지, 코드가 어떻게 동작하는지, 디자인 규칙, 바꾸면 안 되는 것

## 서드파티 코드

- **transformers.js**(Hugging Face, Apache-2.0)와 **ONNX Runtime Web**(Microsoft, MIT): AI를 실행합니다. `app/scripts/vendor.js`가 라이선스와 함께 `app/web/vendor/transformers/`로 복사합니다.
- 누군가 처음 쓸 때만 내려받는 AI 모델: 자막용 **Whisper**(OpenAI, MIT, onnx-community의 ONNX 변환본), 번역용 **NLLB-200**(Meta, Xenova의 변환본), 배경 제거용 **MODNet**(Xenova), 개체 누끼용 **EdgeTAM**(Meta, Apache-2.0, onnx-community의 변환본).
- **Motion**(motion.dev, MIT): 시작 화면 배너 애니메이션. `app/web/vendor/motion/`에 있습니다.
- **Three.js**(MIT): Mark의 3D. `app/web/vendor/three/`에 있습니다.
- **FilmCraft**(ArtCraft / storytold, MIT 또는 Apache-2.0): JS로 옮긴 아이디어와 규칙이 `app/web/src/nle/legendas.js`(SRT와 WebVTT 읽기), `projeto.js`(트랜지션과 리플 트림), `app.js`(마커 CSV)에 있습니다. Rust 코드는 복사하지 않았으며, 주석에 출처를 적었습니다.

## 라이선스

코드는 [GPL-3.0](../../LICENSE)으로 공개되어 있습니다. 이름, 로고, 아트워크는 라이선스에 포함되지 않습니다. [MARCAS.md](../../MARCAS.md)를 참고하세요. 서드파티 코드는 각자의 라이선스를 따릅니다(위 참고).
