# System-Probe v1.2 (Next.js Edition)

A Next.js 16 / React 19 re-implementation of the System-Probe diagnostic dashboard, versioned as **v1.2.0**. It keeps the terminal/cyberpunk UI and the same browser-sandboxed telemetry collection as the Angular version, with a few extra rows (User Agent, heap limit, storage usage, Save-Data).

## Quick start

- **Windows:** double-click `run.bat`
- **macOS / Linux:** `bash run.sh` (or `chmod +x run.sh && ./run.sh`)

Both scripts install dependencies on first run and start the dev server at `http://localhost:3000/`, opening your browser automatically.

### Manual setup

```bash
npm install
npm run dev
```

Open `http://localhost:3000/`.

### Production build

```bash
npm run build
npm run typecheck
npm start
```

## Features

- **Compute & OS:** CPU logical cores, platform/architecture, GPU renderer (WebGL), screen resolution, user agent.
- **Memory & Storage:** Approximate device RAM, JS heap used/total/limit, origin storage quota and usage.
- **Network:** Public IP, ISP/ASN, city/country, downlink, RTT, effective type, Save-Data.
- **Geolocation:** Optional coordinates and accuracy (browser permission required).
- **Power Cell:** Battery level and charging status where supported.
- **Re-scan:** Refresh telemetry on demand.

## Privacy

All hardware/browser data is queried locally via standard Web APIs and displayed only in your browser. The only external request is to `ipapi.co` for public IP and approximate network location. Geolocation is read only if you grant permission.
