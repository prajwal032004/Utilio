<p align="center">
  <a href="https://utilio-six.vercel.app/">
    <img src="./docs/banner.png" alt="UTLIO — Your everyday toolkit. 1,543 private browser tools for PDFs, images, local AI and conversions." width="100%" />
  </a>
</p>

<h1 align="center">UTLIO</h1>

<p align="center">
  <b>100% client-side, privacy-first web utilities and AI media studio.</b><br/>
  1,543 browser-based tools for PDFs, image editing, local AI, scientific conversions, developer utilities and calculations.<br/>
  Nothing is uploaded to a server.
</p>

<p align="center">
  <a href="https://utilio-six.vercel.app/"><img alt="Live site" src="https://img.shields.io/badge/live-utilio--six.vercel.app-7853ef?style=for-the-badge&logo=vercel&logoColor=white"></a>
  <img alt="Tools" src="https://img.shields.io/badge/tools-1%2C543-211c33?style=for-the-badge">
  <img alt="Privacy" src="https://img.shields.io/badge/uploads-zero-3fb6c9?style=for-the-badge">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-000?style=for-the-badge&logo=nextdotjs">
</p>

<p align="center">
  <a href="https://utilio-six.vercel.app/"><b>Open UTLIO →</b></a> ·
  <a href="https://utilio-six.vercel.app/directory/">Browse all tools</a> ·
  <a href="#-more-free-tools-from-the-same-maker">More from the maker</a>
</p>

---

## 🖥️ Website Interface Template & Layout Showcase

Below is the layout architecture and visual overview of how the UTLIO web application is organized:

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│  [ UTLIO ]       🔍 Search 1,540+ tools (Ctrl + K)          ⭐ Bookmarks  ⚙️ Settings  │
├────────────────────────────────────────────────────────────────────────────────────────┤
│  CATEGORY CHIPS:                                                                       │
│  [📄 PDF Tools]  [🎨 Image & AI Studio]  [🎬 Media]  [📐 Converters]  [💻 Dev Tools]  │
├────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                        │
│  🔥 FEATURED INTERACTIVE STUDIOS                                                       │
│  ┌─────────────────────────┐ ┌─────────────────────────┐ ┌──────────────────────────┐ │
│  │ 📄 PDF Workspace        │ │ 🪄 AI Background Studio │ │ 👤 Portrait AI Retouch   │ │
│  │ Merge, Split, OCR, Sign │ │ U²-NetP / U²-Net Neural │ │ MediaPipe Face Landmarks │ │
│  │ Convert to/from Office  │ │ In-Browser Inpainting   │ │ Teeth & Skin Smoothing   │ │
│  │ [ Launch Editor → ]     │ │ [ Remove Background → ] │ │ [ Open Portrait Lab → ]  │ │
│  └─────────────────────────┘ └─────────────────────────┘ └──────────────────────────┘ │
│                                                                                        │
│  📂 BROWSE DIRECTORY & CATEGORIES (1,543 Tools Across 100+ Categories)                 │
│  ┌──────────────────────────────────────────────────────────────────────────────────┐  │
│  │  📄 Document & PDF Engine (138 Tools)                                             │  │
│  │  • Merge, Split, Rotate, Extract, Reorder, Compress, Password Protect, Watermark │  │
│  │  • Client-Side OCR: Tesseract WASM (English, Hindi, Kannada, Marathi)             │  │
│  │  • Office Document Conversion: PDF ⇄ DOCX, XLSX, PPTX                             │  │
│  ├──────────────────────────────────────────────────────────────────────────────────┤  │
│  │  🎨 Image & Local AI Engine (43 Tools)                                            │  │
│  │  • AI Background Removal (U²-Net), Blur, Gradient, and Product Backdrop Studio    │  │
│  │  • Super-Resolution (3× ESPCN Neural Upscaling), MI-GAN Inpainting, Mosaic Style │  │
│  │  • Multi-Layer Canvas Compositor, EXIF Metadata Stripper, Palette Generators      │  │
│  ├──────────────────────────────────────────────────────────────────────────────────┤  │
│  │  📐 Science, Engineering & Conversion Engines (1,360+ Tools)                      │  │
│  │  • Mechanics: Force, Torque, Momentum, Pressure, Viscosity, Density, Mass Flow   │  │
│  │  • Electromagnetism: Resistance, Conductance, Capacitance, Inductance, Flux       │  │
│  │  • Thermodynamics: Heat Capacity, Flux, Expansion, Thermal Resistance             │  │
│  │  • Math & Geometry: Descriptive Statistics, Trigonometry, Combinatorics, Matrices │  │
│  ├──────────────────────────────────────────────────────────────────────────────────┤  │
│  │  💻 Developer & Data Tools                                                        │  │
│  │  • JSON Validator/Formatter, Base64 Encoder/Decoder, URL Components, Hash Tools   │  │
│  │  • Text Case Converters, Whitespace Trimmers, Line Editors, Unicode Inspectors    │  │
│  └──────────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                        │
├────────────────────────────────────────────────────────────────────────────────────────┤
│  ⚡ 100% Client-Side Processing • 🔒 Zero Server Storage • 📶 Full Offline PWA Support  │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 🌟 What Is in UTLIO?

UTLIO is built around a single foundational guarantee: **your data never leaves your device**. Everything runs entirely inside the browser using HTML5 Canvas, WebAssembly (WASM), Web Workers, and ONNX Runtime Web.

### 1. 📄 Advanced PDF Studio (138 Tools)
* **Visual Document Assembly:** Drag-and-drop page reordering, merging multiple PDFs, splitting by ranges, extracting sheets, and rotating.
* **Client-Side OCR:** Optical character recognition powered by **Tesseract.js WASM** with pre-bundled neural models for English, Hindi, Kannada, and Marathi.
* **Office & Document Conversion:** Convert to and from Microsoft Word (`docx`), Excel (`exceljs`), and PowerPoint (`pptxgenjs`) with custom font kits.
* **Security & Inspection:** Password encryption, permission removal, document metadata inspection, accessibility audits, and digital signature checks.
* **Presentation & Reader:** Distraction-free browser reader with fullscreen presentation modes.

### 2. 🎨 AI Image Studio & Portrait Lab (43 Tools)
* **Local Neural Background Removal:** Powered by **U²-NetP** and full **U²-Net** ONNX models executed locally via ONNX Runtime Web.
* **Portrait Enhancement:** **MediaPipe Face Landmarker** identifies facial mesh coordinates for teeth whitening, eye brightening, skin smoothing, and cosmetic retouching.
* **Neural Super-Resolution & Inpainting:** 3× ESPCN neural upscaling and MI-GAN canvas region fill.
* **Layer Compositor:** Multi-layer visual canvas studio with blend modes, crop, resize, filters, tone adjustments, and format conversion (PNG, JPEG, WEBP, TIFF).

### 3. 🎬 Audio & Video Media (2 Tools)
* Client-side audio waveform trimmer.
* High-precision video frame extractor and snapshot generator.

### 4. 📐 1,360+ Scientific, Engineering & Mathematical Utilities
* Over **100 categories** of high-precision unit conversions and mathematical formulas.
* Physics, electromagnetics, fluid dynamics, chemistry, radiobiology, optics, acoustics, photometry, coordinate geometry, descriptive statistics, financial interest, and shared expense calculators.

### 5. 💻 Developer & Text Helpers
* Encoding/Decoding: Base64, Hex, URL encoding, Unicode normalization.
* Data formatting: JSON minify/beautify, CSV/TSV table parsing, CSS color space conversion.
* Text manipulation: Casing, regex matching, slugification, typography punctuation.

---

## 🛡️ Privacy & Technical Architecture

```text
[ User File / Data ]
       │
       ▼ (Browser Sandbox)
┌─────────────────────────────────────────────────────────┐
│ WebAssembly & Web Workers                               │
│  ├── PDF.js + pdf-lib          (Document manipulation)  │
│  ├── Tesseract.js (WASM)       (Local multilingual OCR) │
│  ├── ONNX Runtime Web          (Neural AI inference)    │
│  └── Canvas2D & WebGL          (Pixel processing)       │
└─────────────────────────────────────────────────────────┘
       │
       ▼ (Saved directly to user's disk)
[ Output Export File ]
```

* **Zero Server Requirement:** There is no backend API, Python runtime, or database. 
* **Offline-First PWA:** Full service worker (`sw.js`) caches the application shell, font subsets, WASM binaries, and model weights for offline execution.
* **Local Persistence:** Bookmarks, recents, and device theme settings are stored strictly in browser `localStorage`.

---

## 🚀 Quick Start & Development

### Prerequisites
* **Node.js**: `v22.16.0` or higher
* **npm**: `v10` or higher

### Installation
```bash
# Clone and enter the project directory
cd utlio

# Install exact dependency tree
npm ci
```

### Local Development
```bash
npm run dev
```
Starts Next.js local development server with asset pre-generation. Visit `http://localhost:3000`.

### Running Verification & Tests
UTLIO includes full regression suites verifying responsive layouts, accessibility, keyboard navigation, and the offline cache shell:
```bash
# Run complete site verification test suite
node scripts/verify-site.mjs

# Run AI and media engine benchmarks
node tests/ai-models-browser.mjs
node tests/background-browser.mjs
node tests/portrait-ai.mjs
```

### Open Graph images & banners
Every page ships its own 1200×630 social card (home, directory, 131 categories, 1,543 tools and the info pages), generated at build time by [`scripts/og.ts`](./scripts/og.ts):
```bash
npm run og       # regenerate out/og/** after next build (runs automatically in npm run build)
npm run banner   # regenerate docs/banner.png and docs/social-preview.png
```
To use the GitHub social preview, upload `docs/social-preview.png` under **Settings → General → Social preview**.

### Typography
* **Manrope** and **DM Sans** for the interface.
* **Instrument Serif** (Google Fonts) for italic accents in headlines.
* **MyCustomFont**, Prajwal's own handwriting, for small lowercase notes. The font was made with [Font Studio](https://fontstudio-website.vercel.app/).

---

## 🧰 More free tools from the same maker

If UTLIO is useful, these free tools work the same way: no account, no paywall and privacy first.

| | Tool | What it does | Use it when… |
| :---: | --- | --- | --- |
| <a href="https://billuxe-website.vercel.app/"><img src="./public/sites/billuxe.svg" alt="" width="40" height="40" /></a> | **[Billuxe](https://billuxe-website.vercel.app/)** | Designs invoices, quotes, receipts and purchase orders from 60 editable templates. GST is worked out as you type, and the PDFs are print-ready. | You need to bill a client with a document that looks professional. |
| <a href="https://compress-studio-pi.vercel.app/"><img src="./public/sites/compress-studio.svg" alt="" width="40" height="40" /></a> | **[Compress Studio](https://compress-studio-pi.vercel.app/)** | Compresses JPG, PNG, WebP, AVIF, MP4 and MOV files in your browser. No upload, no sign-up, no watermark. | A photo or video is too large to email, upload or publish. |
| <a href="https://fontstudio-website.vercel.app/"><img src="./public/sites/font-studio.svg" alt="" width="40" height="40" /></a> | **[Font Studio](https://fontstudio-website.vercel.app/)** | Turns a photo or scan of your handwriting into a real, installable font (TTF, OTF, WOFF, WOFF2). Includes glyph editing with Bézier curves, spacing, kerning and a font tester. Free, MIT-licensed, and processed on your device. | You want your own handwriting as a font for Word, Figma, Canva or a website. UTLIO's handwritten notes use a font made this way. |
| <a href="https://postcraft-plum.vercel.app/"><img src="./public/sites/postcraft-plum.svg" alt="" width="40" height="40" /></a> | **[Postcraft Plum](https://postcraft-plum.vercel.app/)** | Composes well-designed emails from 14 hand-built templates (welcome, newsletter, invoice, password reset and more) with a live desktop and mobile preview, raw HTML and custom CSS. Sends through **your own** Gmail, Outlook, Yahoo, Zoho, iCloud, Fastmail or custom SMTP account. No tracking pixels or link rewriting. | You need to send a polished one-off email or newsletter without signing up for an email-marketing platform. |
| <a href="https://crawlora-website.vercel.app/"><img src="./public/sites/crawlora.svg" alt="" width="40" height="40" /></a> | **[Crawlora](https://crawlora-website.vercel.app/)** | A free, open-source SEO audit tool. Crawls up to 50 pages and runs 120+ checks across metadata, Open Graph, structured data, performance (Lighthouse), accessibility (axe-core, WCAG 2.2), security and AI-search readiness. Each finding comes with copy-ready fixes and a prioritised action plan. Also available as a CLI, a GitHub Action and an MCP server. | You've launched a site and want to know what to fix for search engines, social sharing and accessibility. |

---

<div align="center">

### Made by Prajwal

</div>
