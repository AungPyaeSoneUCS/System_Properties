# System-Probe

**ng-sys-telemetry**

A specialized web-based diagnostic dashboard built with **Angular**. The goal is to "crawl" and display hardware and network specifications of the host machine through the lens of the browser's sandboxed APIs.

## Live Demo

The latest version of the System-Probe is live and accessible at:
[https://nyan-lin-tun.github.io/System-Probe/](https://nyan-lin-tun.github.io/System-Probe/)

## Features

- **Compute & OS:** CPU logical core count, OS platform/architecture, GPU renderer (WebGL), screen resolution.
- **Memory & Storage:** Approximate device RAM, JS heap usage/limit, origin storage quota and usage.
- **Network Identity:** Public IP, ISP/ASN, city/country lookup, downlink speed, RTT and effective connection type.
- **Geolocation:** Optional latitude/longitude and accuracy (requests browser permission).
- **Power Cell:** Battery level and charging status where the Battery Status API is supported.
- **Re-scan:** Refresh all telemetry from the UI at any time.

## Technical Stack

- **Framework:** Angular (v21+)
- **Platform:** GitHub Pages
- **Key APIs:** `Navigator`, `Performance`, `StorageManager`, `WebGL`, `Geolocation`, `Battery Status`, `Network Information`, `ipapi.co`

## Architecture

The application follows a service-oriented architecture:
- **TelemetryService** (`src/app/services/telemetry.ts`): Handles data polling and async fetches.
- **DisplayComponent** (`src/app/components/display/`): High-density grid UI (Terminal/Cyberpunk aesthetic).

## Getting Started

### Quick start (recommended)

Double-click the launcher for your operating system. It checks for Node.js, installs dependencies on first run, starts the dev server, and opens the app in your browser:

- **Windows:** `run.bat`
  ```bat
  run.bat
  ```
- **macOS / Linux:** `run.sh`
  ```bash
  ./run.sh
  ```
  If the script is not executable, run `chmod +x run.sh` first, or invoke it with `bash run.sh`.

The app will be available at `http://localhost:4200/`. Press `Ctrl+C` in the terminal to stop the server.

### Manual setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/nyan-lin-tun/System-Probe.git
   cd System-Probe
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Run the development server:**
   ```bash
   npm start
   ```
   (Equivalent to `npx ng serve`; add `-- --open` to open the browser automatically.)

4. **Open the application:**
   Navigate to `http://localhost:4200/` in your browser. The app will automatically reload if you change any of the source files.

### Build & deploy

```bash
npm run build      # Production build into dist/
npx ng deploy      # Deploy to GitHub Pages (angular-cli-ghpages)
```

## Privacy & Security

**System-Probe** is designed with privacy in mind:
- **Local Execution:** All hardware and browser specification data (CPU, Memory, GPU) is queried locally via standard Web APIs (`Navigator`, `Performance`, `WebGL`).
- **No Data Exfiltration:** This data is displayed *only* in your browser window and is not sent to any backend server.
- **External Requests:** The only external network request is to the `ipapi.co` API to retrieve your public IP address and approximate network location for display.
- **Permissions:** Precise geolocation is only read if you grant browser permission; denying it leaves location fields as `N/A`.

## Browser Support

This application relies on modern Web APIs. For the best experience, use the latest version of:
- Google Chrome / Chromium-based browsers (Edge, Brave)
- Mozilla Firefox
- Safari (Some hardware, battery and network information features may vary)

## License

This project is licensed under the [GPL-3.0 License](LICENSE).

## Contributors

- [Gemini](https://gemini.google.com/) - Main Contributor
