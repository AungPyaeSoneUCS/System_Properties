<p align="center">
  <img src="assets/header.svg" alt="System-Probe v1.3 animated terminal banner" width="900">
</p>

<h1 align="center">System-Probe <code>v1.3</code></h1>

<p align="center">
  <strong>Python 3 edition — real host telemetry on a local terminal dashboard.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-1.3.0-00ff41?style=for-the-badge&amp;logo=semver" alt="Version 1.3.0">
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

Unlike the browser-sandboxed Angular (v1.0) and Next.js (v1.2) editions, the Python version reads real host properties directly from the OS and serves them on a terminal-style local web dashboard. Uses only the Python standard library; [`psutil`](https://pypi.org/project/psutil/) is optional and enriches memory/battery reporting when installed.

- **🖥️ Compute & OS:** CPU logical cores, OS/system/release/architecture, GPU renderer, hostname.
- **🧠 Memory & Storage:** Total & available RAM (`psutil`, Win32 API, `/proc/meminfo`, `sysctl`) and disk total/used/free.
- **📡 Network:** Public IP, ISP/ASN, approximate city/country, local IP and hostname.
- **📍 Geo Tracker:** Approximate coordinates derived from the public IP lookup.
- **🔋 Power Cell:** Battery level and charging state where available.
- **🔄 Re-scan:** Refresh telemetry on demand from the UI.

---

## 🗂️ Project Structure

```text
v1.3/
├── assets/
│   └── header.svg            # Animated v1.3 terminal banner
├── app.py                    # Stdlib HTTP server + host telemetry collectors
├── static/
│   ├── index.html            # Terminal dashboard markup
│   ├── style.css             # Terminal/cyberpunk styling
│   └── app.js                # /api/specs fetch, render & re-scan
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
| `GET /api/specs` | Fresh telemetry as JSON (`compute`, `memory`, `network`, `location`, `battery`, `version`) |

---

## 🔒 Privacy

The server binds to `127.0.0.1` only, so the dashboard is reachable solely from your own machine. Hardware/OS data stays local; the single outbound request goes to `ipapi.co` for public IP and approximate geolocation.
