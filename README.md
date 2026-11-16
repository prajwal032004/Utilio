# UTLIO

> **100% Client-Side, Privacy-First Web Utilities & AI Media Studio**  
> Over 1,540+ browser-based tools for PDFs, image editing, local AI enhancements, scientific conversions, developer utilities, and calculations. Zero data uploaded to any server.

<p align="center">
  <img src="./banner.jpg" alt="UTLIO Dashboard & Feature Showcase" width="100%" />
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

---

## 📦 Production Build & Deployment

UTLIO compiles into a **100% static distribution** in the `out/` folder.

### 1. Build the Distribution
```bash
# Optional: Set your production canonical origin before building
export NEXT_PUBLIC_SITE_URL="https://yourdomain.com"

# Build all 1,540+ static routes and copy WASM/AI models
npm run build
```

This generates the complete static site inside the **`out/`** directory.

### 2. Preview Locally
```bash
node scripts/preview-static.mjs
```
Serves `out/` at `http://127.0.0.1:4187` matching production directory routing.

---

## 🌐 Web Server Configuration Rules

For maximum reliability in production, observe the following web server requirements:

1. **Serve Over HTTPS:** Modern browser capabilities (Web Workers, Cache Storage API, Web Crypto, WebAssembly SIMD) require a secure context.
2. **Directory Index Resolution:** Enable directory index files (`/tools/my-tool/` must serve `/tools/my-tool/index.html`).
3. **DO NOT Universal-Rewrite to `/index.html`:** Every tool route is pre-rendered static HTML with dedicated OpenGraph and SEO tags. Do not treat UTLIO as a single-page SPA rewrite.
4. **Caching Headers:**
   * **Immutable Assets:** Cache `/_next/static/*`, `/ocr-assets/*`, and `/ai-models/*` with `Cache-Control: public, max-age=31536000, immutable`.
   * **HTML & Service Worker:** Cache `*.html` and `sw.js` with `Cache-Control: no-cache, must-revalidate`.

### Nginx Example Configuration
```nginx
server {
    listen 443 ssl http2;
    server_name yourdomain.com;

    root /var/www/utlio/out;
    index index.html;

    # Immutable caching for hashed Next.js assets, WASM & AI models
    location ~* ^/(_next/static|ocr-assets|ai-models|pdf-assets|portrait-engine)/ {
        expires 1y;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    # Revalidation for Service Worker and HTML documents
    location ~* \.(html|json)$|/sw\.js$ {
        expires -1;
        add_header Cache-Control "no-cache, must-revalidate";
    }

    # Clean directory index resolution
    location / {
        try_files $uri $uri/ =404;
    }
}
```

### Cloudflare Pages / Vercel / Netlify
* **Build Command:** `npm run build`
* **Output Directory:** `out`
* **Framework Preset:** Next.js (Static Export)

---

## 📄 License & Notices
* Project source code is licensed under the repository's main terms.
* Bundled AI models (U²-Net, ESPCN, MI-GAN) and font libraries maintain their respective open-source licenses. Refer to `out/third-party-notices.txt` for all third-party attributions.
