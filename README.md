<div align="center">

<img src="docs/screenshots/hero-banner.jpg" alt="T50M Pro Label Studio banner" width="100%" />

# T50M Pro Label Studio

**A fast, offline-first mobile label designer & thermal printer app for the SUPVAN / Katasymbol T50M Pro.**  
Design crisp 203 DPI labels with text, QR codes, and monochrome icons — then print straight from your phone over **Bluetooth LE** or from your computer over **USB (WebHID)**.

![React](https://img.shields.io/badge/React-19-111315?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-111315?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-111315?style=flat-square&logo=vite&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Offline%20Ready-D84A1B?style=flat-square)
![Backend](https://img.shields.io/badge/Backend-None%20(100%25%20Client--Side)-111315?style=flat-square)

</div>

---

## Screenshots

<p align="center">
  <img src="docs/screenshots/editor-mobile.jpg" alt="Mobile label editor preview" width="44%" />
  &nbsp;&nbsp;&nbsp;
  <img src="docs/screenshots/laundry-icons.jpg" alt="Laundry and garment care icon library" width="44%" />
</p>

<p align="center">
  <sub><b>Left:</b> Portrait-first live label studio &nbsp;•&nbsp; <b>Right:</b> 62 monochrome 203 DPI icons including 22 Laundry &amp; Care symbols</sub>
</p>

---

## Why T50M Pro Label Studio?

No vendor app account. No cloud uploads. No bloat. Just open it on your phone, tap **Install**, and print labels in seconds — even completely offline.

- **Direct Hardware Printing** — Connects straight to a **SUPVAN / Katasymbol T50M Pro** via **Web Bluetooth (BLE)** on Android Chrome, **WebHID** (or WebUSB fallback) on desktop Chrome/Edge, or the built-in **Virtual T50M Pro** simulator.
- **Exact 203 DPI Raster Preview** — Renders at 8 dots/mm with live density thresholding (`light` / `medium` / `dark`), speed control, copy count, invert mode, and automatic overflow warnings.
- **Stack-Based Label Composer** — Add, reorder, duplicate, and inspect **Text**, **QR Code**, and **Icon** blocks with millimeter-accurate sizing and alignment.
- **Smart QR Code Builder** — Generate scannable QR codes from **Key/Value Fields**, **vCard Contacts**, **Wi-Fi Credentials**, or **Plain Text** with selectable error correction (`L` / `M` / `Q` / `H`).
- **62 Crisp Thermal Icons** — Built-in monochrome `24×24` line-art library tailored for small thermal prints across **7 categories**:
  - **Laundry (22)** — Machine Wash, `30°C` / `40°C` / `60°C`, Gentle Wash, Hand Wash, Do Not Wash, Bleach / Non-Chlorine / No Bleach, Iron Low / Medium / High / Do Not Iron, Tumble Dry / Low / No Tumble Dry, Line Dry, Dry Flat, Dry in Shade, Dry Clean / No Dry Clean
  - **Logistics**, **Handling**, **Safety**, **Hardware**, **Office** (40 additional industrial & everyday symbols)
- **Saved & Recent Labels (On-Device)** — Auto-saves your active draft, stores up to **50 saved labels** and **20 recent prints** in your phone's local storage.
- **Installable Offline PWA** — Installs onto your home screen, opens full-screen without browser bars, caches assets locally, and prints over Bluetooth with no internet connection.

---

## Install on Your Phone (Android)

1. Open your deployed **GitHub Pages** URL in **Google Chrome** on Android:
   ```text
   https://<your-username>.github.io/<your-repo-name>/
   ```
2. Tap the **Install** banner (or tap Chrome's **⋮** menu → **Install app** / **Add to Home screen**).
3. Launch **T50M Studio** from your home screen.
4. Turn on your **T50M Pro**, tap the printer status badge in the app, and choose **Bluetooth LE**.

> **Tip:** Web Bluetooth requires **HTTPS** and a Chromium browser (**Google Chrome** recommended on Samsung & Android devices).

---

## Compatibility

| Platform | Browser | Transport | Status |
| :--- | :--- | :--- | :--- |
| **Android 10+ / Samsung** | Google Chrome | Web Bluetooth (BLE) | Tested on real T50M Pro hardware |
| **macOS / Windows / Linux** | Chrome / Edge | USB (WebHID / WebUSB) | Supported |
| **Any Browser** | Modern Desktop/Mobile | Virtual T50M Pro | Preview & testing without hardware |
| **iOS / Safari** | Safari | Preview / Design only | Web Bluetooth not supported by iOS Safari |

---

## Host Your Own Copy (Free on GitHub Pages)

This repo includes a pre-configured GitHub Actions workflow (`.github/workflows/deploy.yml`) that builds and deploys automatically with **zero server costs**.

1. **Fork or push** this repo to a **public** GitHub repository on `main`.
2. Go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. Open the **Actions** tab and run **Deploy to GitHub Pages** (it also runs automatically on every push to `main`).
4. Grab your permanent HTTPS URL from **Settings → Pages** and install it on your phone.

Need detailed screenshots/troubleshooting steps? See [`GITHUB_PAGES_GUIDE.md`](GITHUB_PAGES_GUIDE.md).

---

## Local Development

```bash
npm install
npm run dev      # Start dev server on http://localhost:3000
npm run lint     # TypeScript check (tsc --noEmit)
npm run build    # Production static build -> dist/
```

Vite automatically adapts its `base` path, PWA manifest (`start_url`, `scope`, icons), service worker scope, and QR share URL when deployed to a GitHub Pages subfolder (`/<repo-name>/`) or root domain (`/`).

---

## Hardware Protocol Notes

Under the hood, the built-in driver (`src/services/supvanProtocol.ts`) handles real T50M Pro / T5080 quirks directly in the browser:

- **BLE Framing (`T5080BtDriver`)**: Uses `7E 5A 0C 00 10 01 AA` 16-byte command frames and 512-byte LZMA data frames streamed in 128-byte chunks (with 20-byte MTU fallback) and `acksDataFrames: false` for BLE compatibility.
- **USB / WebHID (`T5080Driver`)**: Uses `C0 40` vendor frames over 64-byte HID reports (Vendor ID `0x1820`).
- **LZMA Dictionary**: Uses a browser-safe ESM LZMA encoder configured with an **8 KB dictionary** (`5D 00 20 00 00`) required by T50M Pro firmware (default larger dictionaries are rejected by the printer).
- **Column Bit Packing**: Packs printhead raster columns **LSB-first** (`1 << (y & 7)`) for accurate, unmirrored thermal output.
- **Diagnostics**: Built-in protocol probe and expandable diagnostic log inside the **Printer & RFID Roll** sheet.

---

## Privacy & Data Storage

- **100% client-side** — no backend server, no analytics, no accounts, no cloud sync.
- Saved labels, recent history, and the current draft are stored strictly inside your device's browser `localStorage` (tied to the app's URL).
- All label rasterization, QR generation, and LZMA compression run locally on your device.

---

## Disclaimer

- This is an independent community-built utility and is **not** affiliated with, endorsed by, or sponsored by **SUPVAN** or **Katasymbol**.
- The **Laundry** icons are freshly drawn monochrome line symbols following widely understood garment-care conventions; they are **not** licensed copies of trademarked GINETEX / ISO 3758 artwork.
