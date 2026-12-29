<p align="center">
  <img src="assets/header.svg" alt="System-Probe animated terminal banner" width="900">
</p>

<h1 align="center">System-Probe</h1>

<p align="center">
  <strong>Browser-sandboxed hardware &amp; network diagnostics — now in three editions.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Angular-21-DD0031?logo=angular&amp;logoColor=white&amp;style=for-the-badge" alt="Angular 21">
  <img src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&amp;logoColor=white&amp;style=for-the-badge" alt="Next.js 16">
  <img src="https://img.shields.io/badge/Python-3-3776AB?logo=python&amp;logoColor=white&amp;style=for-the-badge" alt="Python 3">
  <img src="https://img.shields.io/badge/GitHub%20Pages-live-0052CC?logo=githubpages&amp;logoColor=white&amp;style=for-the-badge" alt="GitHub Pages">
  <img src="https://img.shields.io/github/stars/AungPyaeSoneUCS/System_Properties?style=for-the-badge&amp;logo=github" alt="GitHub stars">
</p>

> [!NOTE]
> The animated header is a self-contained SVG (sweeping scanline, blinking cursor, pulsing status and live bars) — no external JS required.

---

## 📑 Contents

- [🌐 Live Demo](#-live-demo)
- [📦 Versions](#-versions)
- [✨ Features](#-features)
- [🗂️ Project Structure](#️-project-structure)
- [🚀 Getting Started](#-getting-started)
- [🌍 Web Version & Deploy](#-web-version--deploy)
- [🔒 Privacy & Security](#-privacy--security)
- [🧭 Browser Support](#-browser-support)

---

## 🌐 Live Demo

The latest web version of System-Probe is live at:

**[https://aungpyaesoneucs.github.io/System_Properties/](https://aungpyaesoneucs.github.io/System_Properties/)**

It is published from the `gh-pages` branch via GitHub Pages; run `npm run deploy` to publish updates.

---

## 📦 Versions

| Version | Directory | Stack | How to run |
| --- | --- | --- | --- |
| **v1.1** (original, upgraded) | `/` | Angular 21 | `run.bat` / `run.sh` or GitHub Pages |
| **v1.2.1** | [`v1.2/`](v1.2/README.md) | Next.js 16 / React 19 | `v1.2/run.bat` / `v1.2/run.sh` |
| **v1.4** | [`v1.3/`](v1.3/README.md) | Python 3 (stdlib) | `v1.3/run.bat` / `v1.3/run.sh` |

All three editions are installable PWAs (web app manifest, icons, service worker and `[INSTALL APP]` button in supported browsers).

> [!TIP]
> The Angular and Next.js editions read what the browser sandbox exposes. The Python edition queries the host OS directly and serves the results on a local dashboard.

---

## ✨ Features

Every edition collects a full PC profile plus live health/status indicators:

- **🖥️ Compute & OS:** Logical/physical CPU cores, CPU model, frequency, load & per-core usage, load average, OS/platform/version/architecture/bitness, hostname & user, display resolution, GPU vendor/renderer/driver, timezone, languages, client brands, user agent.
- **🧠 Memory & Storage (RAM/Drives):** RAM type (DDR4/DDR5/LPDDR etc.), speed, form factor, module names/slots (Python v1.3), system RAM total/used/available/free in GB and load %, swap used/free, JS heap used/total/free/limit/load % (browser editions), origin storage quota/used/free in GB, disk partitions with filesystem/capacity/total-used-free GB and load, total all-drives space, disk read/write totals & I/O ops.
- **📡 Network Identity:** Public & local IP, ISP/ASN, city/region/country/postal, IP timezone & coordinates, network interfaces (MAC, IPv4/IPv6, link speed, duplex, MTU, up/down), bytes/packets/errors/drops, downlink, RTT, effective type, Save-Data, online status.
- **📍 Geolocation:** Precise coordinates and accuracy (browser permission) or approximate IP geolocation + permission state.
- **🔋 Power Cell:** Battery level (rounded + raw), power state, charging flag, human-readable time to full/remaining, OS-reported charge/discharge time, live level-trend rate (%/min) and estimated time when the OS/browser masks it, voltage/energy/power draw (Python), wake-lock API support.
- **📊 System Status:** Uptime, boot time, local/UTC time, CPU/RAM/disk load percentages, process & thread counts, temperature/fan sensors (where exposed), frame rate, navigation timing (DNS/TCP/TLS/TTFB/load), secure context, cookies, DNT, color scheme.
- **🔄 Re-scan:** Refresh telemetry directly from the UI.
- **📲 PWA Install:** Every edition ships with a web app manifest, icons, a service worker (offline app shell caching) and an in-app `[INSTALL APP]` button where supported by the browser.

> [!IMPORTANT]
> Browser editions (v1.1 Angular / v1.2 Next.js) are sandboxed, so OS-level values such as CPU load, physical cores, disk partitions and temperature are unavailable there; the Python edition (v1.4) queries the host OS directly and reports them.

---

## 🗂️ Project Structure

```text
System-Probe/
├── assets/
│   └── header.svg                 # Animated terminal banner (this README)
├── public/                        # PWA manifest, icons & service worker
│   ├── favicon.ico
│   ├── icon-192.png
│   ├── icon-512.png
│   ├── manifest.webmanifest
│   └── sw.js
├── src/                           # v1.1 — Angular 21 application
│   ├── app/
│   │   ├── components/display/    # Terminal grid UI (+ specs)
│   │   ├── services/telemetry.ts  # Browser API + ipapi.co collection
│   │   ├── app.config.ts
│   │   ├── app.html
│   │   └── app.routes.ts
│   ├── index.html
│   ├── main.ts
│   └── styles.scss
├── v1.2/                          # Next.js 16 / React 19 edition
│   ├── assets/header.svg          # Animated v1.2 banner
│   ├── app/                       # App Router: layout, page, globals.css
│   ├── components/                # Display.tsx + PwaRegister.tsx
│   ├── lib/telemetry.ts           # Browser API + ipapi.co collection
│   ├── public/                    # PWA manifest, icons & service worker
│   ├── next.config.ts
│   ├── package.json               # version 1.2.1
│   ├── README.md
│   ├── run.bat / run.sh
│   └── tsconfig.json
├── v1.3/                          # v1.4 Python 3 edition
│   ├── assets/header.svg          # Animated banner
│   ├── app.py                     # Stdlib HTTP server + host telemetry
│   ├── static/                    # index.html, style.css, app.js, PWA manifest/sw/icons
│   ├── README.md
│   └── run.bat / run.sh
├── .editorconfig
├── .gitignore
├── angular.json
├── package.json                   # Angular scripts + deploy script
├── package-lock.json
├── tsconfig.json / tsconfig.app.json / tsconfig.spec.json
├── README.md                      # You are here
└── Planning.md
```

---

## 🚀 Getting Started

### ⚡ Quick start (recommended)

Double-click the launcher for your OS — it checks the runtime, installs dependencies on first run, starts the server and opens your browser:

| Edition | Windows | macOS / Linux | URL |
| --- | --- | --- | --- |
| v1.1 (Angular) | `run.bat` | `./run.sh` | `http://localhost:4200/` |
| v1.2.1 (Next.js) | `v1.2\run.bat` | `bash v1.2/run.sh` | `http://localhost:3000/` |
| v1.4 (Python) | `v1.3\run.bat` | `bash v1.3/run.sh` | `http://127.0.0.1:8000/` |

If a `.sh` file is not executable, run `chmod +x <script>.sh` first or invoke it with `bash`. Press `Ctrl+C` in the terminal to stop the server.

### 🛠️ Manual setup (Angular v1.0)

```bash
git clone https://github.com/AungPyaeSoneUCS/System_Properties.git
cd System_Properties
npm install
npm start          # npx ng serve -- add -- --open to open the browser
```

Then open `http://localhost:4200/`. The app reloads automatically on source changes.

---

## 🌍 Web Version & Deploy

```bash
npm run build      # Production build into dist/
npm run deploy     # Build & publish to GitHub Pages (gh-pages branch)
```

The deploy script uses `--base-href=/System_Properties/` so assets resolve correctly under the repository path on GitHub Pages.

---

## 🔒 Privacy & Security

- **Local Execution:** Hardware and browser specs (CPU, memory, GPU) are queried locally via standard Web APIs and shown only in your browser — no backend server receives them.
- **Only External Request:** `ipapi.co` is used to look up your public IP and approximate network location.
- **Explicit Permissions:** Precise geolocation is read only if you grant permission; denying it leaves coordinates as `N/A`.
- **Python Edition Bound Locally:** The Python server binds to `127.0.0.1` only and is reachable solely from your own machine.

---

## 🧭 Browser Support

For the best browser-edition experience, use a recent version of:

- Google Chrome / Chromium (Edge, Brave)
- Mozilla Firefox
- Safari (some hardware, battery and network-information APIs may vary)

