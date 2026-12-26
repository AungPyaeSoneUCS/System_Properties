# System-Probe v1.3 (Python Edition)

A **Python 3** edition of the System-Probe diagnostic dashboard, versioned as **v1.3.0**. Unlike the browser-sandboxed Angular (v1.0) and Next.js (v1.2) editions, the Python version reads real host properties directly from the OS and serves them on a local terminal-style web dashboard.

Uses only the Python standard library — no required third-party packages. If [`psutil`](https://pypi.org/project/psutil/) is installed (`pip install psutil`), memory and battery reporting are enriched automatically.

## Quick start

- **Windows:** double-click `run.bat`
- **macOS / Linux:** `bash run.sh` (or `chmod +x run.sh && ./run.sh`)

Both launchers check for Python, start the local server at `http://127.0.0.1:8000/`, and open your browser automatically. Press `Ctrl+C` to stop.

### Manual setup

```bash
python app.py
```

Then open `http://127.0.0.1:8000/`. Use the `[RE-SCAN SYSTEM]` button to refresh telemetry, or fetch raw JSON from `/api/specs`.

## Features

- **Compute & OS:** CPU logical cores, OS/platform/architecture/release, GPU renderer, hostname.
- **Memory & Storage:** Total and available RAM (via `psutil`, Win32 API, `/proc/meminfo`, or `sysctl`), disk total/used/free for the home directory.
- **Network:** Public IP, ISP/ASN, approximate city/country, local IP and hostname.
- **Geo Tracker:** Approximate coordinates derived from the public IP lookup.
- **Power Cell:** Battery level and charging state where available.

## Privacy

The server binds to `127.0.0.1` only, so the dashboard is reachable solely from your own machine. Hardware/OS data stays local; the only outbound request is to `ipapi.co` for public IP and approximate geolocation.
