<p align="center">
  <img src="assets/header.svg" alt="System-Probe v1.3 animated terminal banner" width="900">
</p>

<h1 align="center">System-Probe <code>v1.4</code></h1>

<p align="center">
  <strong>Python 3 edition — real host telemetry on a local terminal dashboard.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-1.4.0-00ff41?style=for-the-badge&amp;logo=semver" alt="Version 1.4.0">
  <img src="https://img.shields.io/badge/PWA-installable-0FF?style=for-the-badge&amp;logo=pwa" alt="PWA installable">
  <img src="https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&amp;logoColor=white&amp;style=for-the-badge" alt="Python 3.10+">
  <img src="https://img.shields.io/badge/dependencies-stdlib%20only-0052CC?style=for-the-badge" alt="Stdlib only">
  <img src="https://img.shields.io/badge/localhost-127.0.0.1%3A8000-00ff41?style=for-the-badge" alt="Localhost 8000">
</p>

<p align="center">
  <a href="../README.md">← Back to System-Probe root</a> ·
  <a href="../v1.2/README.md">Next.js v1.2 →</a>
</p>

> [!NOTE]
> The animated header is a self-contained SVG (sweeping scanline, blinking cursor, pulsing status and live bars) — no external JS required.

---

## 📑 Contents

- [✨ Features](#-features)
- [🗂️ Project Structure](#️-project-structure)
- [🚀 Getting Started](#-getting-started)
- [📡 API](#-api)
- [🔒 Privacy](#-privacy)

---

## ✨ Features

Unlike the browser-sandboxed Angular (v1.1) and Next.js (v1.2.1) editions, the Python version reads **full host PC info and live status** directly from the OS and serves them on a terminal-style local web dashboard. Uses only the Python standard library; [`psutil`](https://pypi.org/project/psutil/) is optional and unlocks CPU/process/partition/network-I/O/sensor details.

- **🖥️ Compute & OS:** Logical & physical CPU cores, CPU model/frequency/load/per-core usage, load average, OS name/release/version/architecture/bitness, hostname, user, Python version, display resolution, GPU vendor/renderer/driver.
- **🧠 Memory & Storage:** RAM type (DDR4/DDR5/LPDDR via SMBIOS/CIM), speed, form factor, module names/slots, RAM total/used/available/free in GB and load %, swap total/used in GB and load %, per-partition total/used/free in GB with load, all-drives total/used/free space, disk read/write totals & operation counts.
- **📡 Network:** Public & local IP, ISP/ASN, city/region/country/postal, network interfaces (MAC, IPv4/IPv6, link status/speed/duplex/MTU), traffic bytes/packets/errors/drops, active connection count.
- **📍 Geo Tracker:** Approximate coordinates and timezone derived from the public IP lookup.
- **🔋 Power Cell:** Battery level (rounded + raw), power state, charging status, human-readable OS time to full/remaining, level-trend charge rate (%/min) and estimated time when the OS does not expose it, voltage/energy/power draw when available.
- **📊 System Status:** Online state, local/UTC time, timezone, boot time & uptime, CPU/RAM/disk load percentages, process & thread counts, collector mode, temperature & fan sensors (when exposed by the OS).
- **🔄 Re-scan:** Refresh all telemetry on demand from the UI.
- **📲 PWA Install:** Manifest, icons, service worker (app-shell caching; live `/api/*` always hits the server) and `[INSTALL APP]` button where supported.

---

## 🗂️ Project Structure

```text
v1.3/
├── assets/
│   └── header.svg            # Animated v1.4 terminal banner
├── app.py                    # Stdlib HTTP server + host telemetry collectors
├── static/
│   ├── index.html            # Terminal dashboard markup + PWA meta
│   ├── style.css             # Terminal/cyberpunk styling
│   ├── app.js                # /api/specs fetch, render, re-scan & PWA install
│   ├── manifest.webmanifest  # PWA manifest
│   ├── sw.js                 # Service worker (offline app shell)
│   └── icon-192.png / icon-512.png
├── run.bat / run.sh          # Python detection + launch at :8000
├── .gitignore                # __pycache__/, *.py[cod], .venv/
└── README.md                 # You are here
```

---

## 🚀 Getting Started

### ⚡ Quick start (recommended)

- **Windows:** double-click `run.bat`
- **macOS / Linux:** `bash run.sh` (or `chmod +x run.sh && ./run.sh`)

Both launchers check for Python, start the local server at **`http://127.0.0.1:8000/`**, and open your browser automatically. Press `Ctrl+C` to stop.

### 🛠️ Manual setup

```bash
python app.py
```

> [!TIP]
> Optionally install `pip install psutil` for richer cross-platform RAM and battery readings. The app works without it.

---

## 📡 API

| Endpoint | Description |
| --- | --- |
| `GET /` | Terminal dashboard UI |
| `GET /api/specs` | Fresh telemetry as JSON (`compute`, `memory`, `storage`, `network`, `location`, `battery`, `status`, `version`) |
| `GET /api/battery` | Lightweight battery status + trend estimate (polled every 30s by the UI) |

---

## 🔒 Privacy

The server binds to `127.0.0.1` only, so the dashboard is reachable solely from your own machine. Hardware/OS data stays local; the single outbound request goes to `ipapi.co` for public IP and approximate geolocation.
