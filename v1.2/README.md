<p align="center">
  <img src="assets/header.svg" alt="System-Probe v1.2 animated terminal banner" width="900">
</p>

<h1 align="center">System-Probe <code>v1.2</code></h1>

<p align="center">
  <strong>Next.js edition of the terminal-style diagnostic dashboard.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-1.2.1-00ff41?style=for-the-badge&amp;logo=semver" alt="Version 1.2.1">
  <img src="https://img.shields.io/badge/PWA-installable-0FF?style=for-the-badge&amp;logo=pwa" alt="PWA installable">
  <img src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&amp;logoColor=white&amp;style=for-the-badge" alt="Next.js 16">
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&amp;logoColor=black&amp;style=for-the-badge" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&amp;logoColor=white&amp;style=for-the-badge" alt="TypeScript">
</p>

<p align="center">
  <a href="../README.md">← Back to System-Probe root</a> ·
  <a href="../v1.3/README.md">Python v1.3 →</a>
</p>

> [!NOTE]
> The animated header is a self-contained SVG (sweeping scanline, blinking cursor, pulsing status and live bars) — no external JS required.

---

## 📑 Contents

- [✨ Features](#-features)
- [🗂️ Project Structure](#️-project-structure)
- [🚀 Getting Started](#-getting-started)
- [🔒 Privacy](#-privacy)

---

## ✨ Features

A Next.js 16 / React 19 re-implementation of the System-Probe dashboard with the same terminal/cyberpunk UI and expanded browser-sandboxed telemetry:

- **🖥️ Compute & OS:** Logical cores, platform/architecture/bitness, device model, client brands, GPU vendor/renderer/WebGL version, screen & available resolution, color depth, pixel ratio, orientation, touch points, timezone, languages, user agent.
- **🧠 Memory & Storage:** Approximate device RAM (browser-reported), RAM type note (DDR4/DDR5 is OS-only; see Python v1.3), JS heap used/total/free/limit/load %, origin storage quota/used/free shown in GB plus raw bytes, usage %, storage persistence and cross-origin isolation.
- **📡 Network:** Online status, public IP, ISP/ASN, city/region/country/postal, IP timezone & coordinates, downlink, RTT, effective type, connection type, Save-Data.
- **📍 Geolocation:** Coordinates, accuracy and permission state (browser permission required).
- **🔋 Power Cell:** Battery level (rounded + raw), power state, charging flag, human-readable time to full/remaining, OS charge/discharge time, live level-trend rate (%/min) with estimated time when the browser masks it, battery & wake-lock API support.
- **📊 System Status:** Frame rate (FPS), page uptime, DOM/load timing, DNS/TCP/TLS/TTFB, viewport, secure context, cross-origin isolation, cookies, DNT, color scheme, reduced motion, mobile.
- **🔄 Re-scan:** Refresh all telemetry on demand.
- **📲 PWA Install:** Manifest, icons, service worker (app-shell caching) and `[INSTALL APP]` button in Chromium browsers.

> [!NOTE]
> Browser sandboxing hides OS-level metrics (CPU load, physical cores, disk partitions, temperatures). For full host PC info and status, see the [Python v1.4 edition](../v1.3/README.md).

---

## 🗂️ Project Structure

```text
v1.2/
├── assets/
│   └── header.svg            # Animated v1.2 terminal banner
├── app/
│   ├── globals.css           # Terminal/cyberpunk styling
│   ├── layout.tsx            # Root layout & metadata
│   └── page.tsx              # Renders <Display />
├── components/
│   ├── Display.tsx           # 'use client' dashboard + refresh/install buttons
│   └── PwaRegister.tsx       # Service worker registration
├── lib/
│   └── telemetry.ts          # Typed browser API + ipapi.co collection
├── public/                   # PWA manifest, icons & service worker
├── next.config.ts            # Turbopack root scoped to v1.2
├── package.json              # version 1.2.1 (dev / build / start / typecheck)
├── package-lock.json
├── run.bat / run.sh          # Auto-setup + launch at :3000
├── tsconfig.json
└── README.md                 # You are here
```

---

## 🚀 Getting Started

### ⚡ Quick start (recommended)

- **Windows:** double-click `run.bat`
- **macOS / Linux:** `bash run.sh` (or `chmod +x run.sh && ./run.sh`)

Both scripts install dependencies on first run and start the dev server at **`http://localhost:3000/`**, opening your browser automatically. Press `Ctrl+C` to stop.

### 🛠️ Manual setup

```bash
npm install
npm run dev
```

### 📦 Production build

```bash
npm run typecheck
npm run build
npm start
```

---

## 🔒 Privacy

All hardware/browser data is queried locally via standard Web APIs and displayed only in your browser. The single outbound request goes to `ipapi.co` for your public IP and approximate network location. Geolocation is read only if you grant permission.
