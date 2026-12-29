import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

interface UaBrand {
  brand: string;
  version: string;
}

interface UaData {
  platform?: string;
  brands?: UaBrand[];
  mobile?: boolean;
  bitness?: string;
  architecture?: string;
  model?: string;
  platformVersion?: string;
  fullVersionList?: UaBrand[];
}

interface PerformanceMemory {
  jsHeapSizeLimit: number;
  totalJSHeapSize: number;
  usedJSHeapSize: number;
}

interface NetworkInformation {
  downlink?: number;
  rtt?: number;
  effectiveType?: string;
  saveData?: boolean;
  type?: string;
}

interface BatteryManager {
  level: number;
  charging: boolean;
  chargingTime: number;
  dischargingTime: number;
}

interface ExtendedNavigator extends Navigator {
  userAgentData?: UaData;
  deviceMemory?: number;
  connection?: NetworkInformation;
  mozConnection?: NetworkInformation;
  webkitConnection?: NetworkInformation;
  getBattery?: () => Promise<BatteryManager>;
}

export interface ComputeSpecs {
  cores: number | string;
  platform: string;
  arch: string;
  bitness: string;
  model: string;
  brands: string;
  userAgent: string;
  gpuVendor: string;
  gpuRenderer: string;
  webglVersion: string;
  screenResolution: string;
  availResolution: string;
  colorDepth: string;
  pixelRatio: string;
  orientation: string;
  maxTouchPoints: number;
  timezone: string;
  languages: string;
}

export interface MemorySpecs {
  ramReported: string;
  ramType: string;
  jsHeapSizeLimit: string;
  jsHeapTotal: string;
  jsHeapUsed: string;
  jsHeapAvailable: string;
  heapUsagePct: string;
  storageQuota: string;
  storageUsage: string;
  storageFree: string;
  storageUsagePct: string;
  storageQuotaGB: string;
  storageUsageGB: string;
  storageFreeGB: string;
  storagePersisted: string;
  storageCrossOriginIsolated: string;
}

export interface NetworkSpecs {
  ip: string;
  isp: string;
  asn: string;
  city: string;
  region: string;
  country: string;
  postal: string;
  latitude: string;
  longitude: string;
  timezone: string;
  downlink: string;
  rtt: string;
  effectiveType: string;
  connectionType: string;
  saveData: boolean;
  online: boolean;
}

export interface LocationSpecs {
  latitude: number | string;
  longitude: number | string;
  accuracy: number | string;
  status: 'Permission Denied' | 'Unavailable' | 'Locating...' | 'Granted' | 'Idle';
  permission: string;
}

export interface BatterySpecs {
  level: string;
  rawLevel: string;
  powerState: string;
  charging: string;
  chargingTime: string;
  dischargingTime: string;
  timeToFull: string;
  timeRemaining: string;
  chargeRate: string;
  estimateSource: string;
  wakeLock: string;
  apiSupported: string;
  supported: boolean;
}

export interface RuntimeSpecs {
  fps: string;
  pageUptime: string;
  domContentLoaded: string;
  loadTime: string;
  dnsTime: string;
  tcpTime: string;
  tlsTime: string;
  responseTime: string;
  secureContext: string;
  crossOriginIsolated: string;
  cookieEnabled: string;
  doNotTrack: string;
  colorScheme: string;
  reducedMotion: string;
  viewport: string;
  mobile: string;
}

export interface SystemSpecs {
  compute: ComputeSpecs;
  memory: MemorySpecs;
  network: NetworkSpecs;
  location: LocationSpecs;
  battery: BatterySpecs;
  runtime: RuntimeSpecs;
}

@Injectable({
  providedIn: 'root',
})
export class Telemetry {
  private http = inject(HttpClient);
  private lastBatterySample: { level: number; time: number; rate: number | null } | null = null;

  async getSystemSpecs(): Promise<SystemSpecs> {
    const [compute, memory, network, location, battery, runtime] = await Promise.all([
      this.getComputeSpecs(),
      this.getMemorySpecs(),
      this.getNetworkSpecs(),
      this.getGeolocation(),
      this.getBatterySpecs(),
      this.getRuntimeSpecs(),
    ]);

    return { compute, memory, network, location, battery, runtime };
  }

  private getNav(): ExtendedNavigator {
    return navigator as ExtendedNavigator;
  }

  private getComputeSpecs(): ComputeSpecs {
    const nav = this.getNav();
    const uaData = nav.userAgentData;

    let platform = nav.platform || 'Unknown';
    let arch = 'Unknown';
    let bitness = 'Unknown';
    let model = 'Unknown';
    let brands = 'N/A';
    let mobile = 'Unknown';

    if (uaData) {
      platform = uaData.platform || platform;
      arch = uaData.architecture || 'Unknown';
      bitness = uaData.bitness ? `${uaData.bitness}-bit` : 'Unknown';
      model = uaData.model || 'Unknown';
      mobile = uaData.mobile === undefined ? 'Unknown' : uaData.mobile ? 'Yes' : 'No';
      brands = (uaData.brands || [])
        .map((b) => `${b.brand} ${b.version}`)
        .slice(0, 4)
        .join(' | ') || 'N/A';
      if (arch === 'Unknown') {
        if (uaData.brands?.some((b) => b.brand.includes('ARM'))) arch = 'ARM';
        else if (uaData.brands?.some((b) => b.brand.includes('Intel'))) arch = 'x86';
      }
    }

    if (nav.userAgent.includes('Win64') || nav.userAgent.includes('x64')) {
      if (arch === 'Unknown') arch = 'x64';
      if (bitness === 'Unknown') bitness = '64-bit';
    }
    if (nav.userAgent.includes('Macintosh') && nav.userAgent.includes('Intel') && arch === 'Unknown') {
      arch = 'Intel';
    }

    const { vendor, renderer, version } = this.getGpuInfo();
    const screen = window.screen;
    const orientation = screen.orientation?.type || (window.innerWidth > window.innerHeight ? 'landscape' : 'portrait');

    return {
      cores: nav.hardwareConcurrency || 'Unknown',
      platform,
      arch,
      bitness,
      model,
      brands,
      userAgent: nav.userAgent,
      gpuVendor: vendor,
      gpuRenderer: renderer,
      webglVersion: version,
      screenResolution: `${screen.width}x${screen.height}`,
      availResolution: `${screen.availWidth}x${screen.availHeight}`,
      colorDepth: screen.colorDepth ? `${screen.colorDepth}-bit` : 'Unknown',
      pixelRatio: `${window.devicePixelRatio || 1}x`,
      orientation,
      maxTouchPoints: nav.maxTouchPoints || 0,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Unknown',
      languages: (nav.languages?.length ? Array.from(nav.languages) : [nav.language]).join(', ') || 'Unknown',
    };
  }

  async getBatterySpecs(): Promise<BatterySpecs> {
    const nav = this.getNav();
    const wakeLock = 'wakeLock' in navigator ? 'Supported' : 'Not supported';
    const unsupported = (state: string): BatterySpecs => ({
      level: 'N/A',
      rawLevel: 'N/A',
      powerState: state,
      charging: 'N/A',
      chargingTime: 'N/A',
      dischargingTime: 'N/A',
      timeToFull: 'N/A',
      timeRemaining: 'N/A',
      chargeRate: 'N/A',
      estimateSource: 'Battery API unavailable',
      wakeLock,
      apiSupported: 'No',
      supported: false,
    });

    if (!nav.getBattery) return unsupported('Unavailable');

    try {
      const battery = await nav.getBattery();
      const pct = battery.level * 100;
      const now = Date.now();
      let rate: number | null = null;
      let samples = 1;

      if (this.lastBatterySample) {
        const deltaMin = (now - this.lastBatterySample.time) / 60000;
        const deltaPct = pct - this.lastBatterySample.level * 100;
        if (deltaMin >= 0.05 && Math.abs(deltaPct) >= 0.05) {
          rate = deltaPct / deltaMin;
        } else {
          rate = this.lastBatterySample.rate;
          samples = 2;
        }
      }
      this.lastBatterySample = { level: battery.level, time: now, rate };

      const estimateSeconds =
        rate !== null && Math.abs(rate) >= 0.02
          ? (rate > 0 ? (100 - pct) / rate : pct / Math.abs(rate)) * 60
          : null;
      const estimateStr = estimateSeconds !== null ? this.formatDuration(estimateSeconds) : 'N/A';

      const osCharge = this.formatDuration(battery.chargingTime);
      const osDischarge = this.formatDuration(battery.dischargingTime);
      const useTrend = (value: string, seconds: number) =>
        value === 'Not exposed' && estimateSeconds !== null && seconds > 0;
      const source = useTrend(osCharge, battery.chargingTime) || useTrend(osDischarge, battery.dischargingTime)
        ? 'Estimated from level trend'
        : estimateSeconds !== null
          ? 'OS API + level trend'
          : 'OS Battery Status API';

      const timeToFull = battery.charging
        ? useTrend(osCharge, battery.chargingTime)
          ? `~${estimateStr} (est.)`
          : osCharge
        : 'N/A';
      const timeRemaining = !battery.charging
        ? useTrend(osDischarge, battery.dischargingTime)
          ? `~${estimateStr} (est.)`
          : osDischarge
        : 'N/A';
      const powerState = battery.charging
        ? pct >= 99.5
          ? 'Full / Plugged In'
          : 'Charging'
        : 'On Battery';
      const chargingTime = battery.chargingTime === Infinity ? 'Not exposed' : osCharge;
      const dischargingTime = battery.dischargingTime === Infinity ? 'Not exposed' : osDischarge;

      return {
        level: `${Math.round(pct)}%`,
        rawLevel: `${pct.toFixed(1)}%`,
        powerState,
        charging: battery.charging ? 'Yes' : 'No',
        chargingTime,
        dischargingTime,
        timeToFull,
        timeRemaining,
        chargeRate: rate !== null ? `${rate > 0 ? '+' : ''}${rate.toFixed(2)} %/min` : 'Collecting trend...',
        estimateSource: source,
        wakeLock,
        apiSupported: 'Yes',
        supported: true,
      };
    } catch {
      return unsupported('Error reading battery');
    }
  }

  private formatDuration(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds < 0) return 'Not exposed';
    const total = Math.round(seconds);
    if (total === 0) return 'Full';
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  }

  private async getMemorySpecs(): Promise<MemorySpecs> {
    const nav = this.getNav();
    const memory = (performance as Performance & { memory?: PerformanceMemory }).memory;

    let quota = 'N/A';
    let usage = 'N/A';
    let free = 'N/A';
    let usagePct = 'N/A';
    let quotaGB = 'N/A';
    let usageGB = 'N/A';
    let freeGB = 'N/A';
    let persisted = 'N/A';
    const storage = navigator.storage as (StorageManager & { persisted?: () => Promise<boolean> }) | undefined;

    if (storage?.estimate) {
      try {
        const estimate = await storage.estimate();
        const q = estimate.quota ?? 0;
        const u = estimate.usage ?? 0;
        const f = Math.max(0, q - u);
        quota = this.formatBytes(q);
        usage = this.formatBytes(u);
        free = this.formatBytes(f);
        quotaGB = this.formatGB(q);
        usageGB = this.formatGB(u);
        freeGB = this.formatGB(f);
        usagePct = q ? this.percent(u, q) : 'N/A';
      } catch {
        console.error('Storage estimate failed');
      }
    }
    if (storage?.persisted) {
      try {
        persisted = (await storage.persisted()) ? 'Yes' : 'No';
      } catch {
        persisted = 'Unknown';
      }
    }

    const heapLimit = memory?.jsHeapSizeLimit ?? 0;
    const heapUsed = memory?.usedJSHeapSize ?? 0;
    const heapTotal = memory?.totalJSHeapSize ?? 0;
    const heapAvail = Math.max(0, heapLimit - heapUsed);

    return {
      ramReported: nav.deviceMemory ? `~${nav.deviceMemory} GB (browser-reported)` : 'Unknown',
      ramType: 'Not exposed by browser (use Python v1.3 for DDR4/DDR5)',
      jsHeapSizeLimit: memory ? this.formatBytes(heapLimit) : 'N/A',
      jsHeapTotal: memory ? this.formatBytes(heapTotal) : 'N/A',
      jsHeapUsed: memory ? this.formatBytes(heapUsed) : 'N/A',
      jsHeapAvailable: memory ? this.formatBytes(heapAvail) : 'N/A',
      heapUsagePct: memory ? this.percent(heapUsed, heapLimit) : 'N/A',
      storageQuota: quota,
      storageUsage: usage,
      storageFree: free,
      storageUsagePct: usagePct,
      storageQuotaGB: quotaGB,
      storageUsageGB: usageGB,
      storageFreeGB: freeGB,
      storagePersisted: persisted,
      storageCrossOriginIsolated: window.crossOriginIsolated ? 'Yes' : 'No',
    };
  }

  private async getNetworkSpecs(): Promise<NetworkSpecs> {
    const nav = this.getNav();
    const conn = nav.connection || nav.mozConnection || nav.webkitConnection || {};

    let netData = {
      ip: 'Fetching...',
      isp: 'Unknown',
      asn: 'Unknown',
      city: 'Unknown',
      region: 'Unknown',
      country: 'Unknown',
      postal: 'Unknown',
      latitude: 'N/A',
      longitude: 'N/A',
      timezone: 'Unknown',
    };
    try {
      const response: any = await firstValueFrom(
        this.http.get('https://ipapi.co/json/', { timeout: 8000 })
      );
      netData = {
        ip: response.ip || 'Unknown',
        isp: response.org || 'Unknown',
        asn: response.asn || 'Unknown',
        city: response.city || 'Unknown',
        region: response.region || 'Unknown',
        country: response.country_name || 'Unknown',
        postal: response.postal || 'Unknown',
        latitude: response.latitude !== undefined ? String(response.latitude) : 'N/A',
        longitude: response.longitude !== undefined ? String(response.longitude) : 'N/A',
        timezone: response.timezone || 'Unknown',
      };
    } catch {
      netData.ip = 'Error fetching IP';
    }

    return {
      ...netData,
      downlink: conn.downlink ? `${conn.downlink} Mbps` : 'Unknown',
      rtt: conn.rtt ? `${conn.rtt} ms` : 'Unknown',
      effectiveType: conn.effectiveType || 'Unknown',
      connectionType: conn.type || 'Unknown',
      saveData: conn.saveData || false,
      online: nav.onLine,
    };
  }

  async getGeolocation(): Promise<LocationSpecs> {
    let permission = 'Unknown';
    try {
      const perm = await (navigator as any).permissions?.query?.({ name: 'geolocation' });
      permission = perm?.state || 'Unknown';
    } catch {
      permission = 'Unknown';
    }

    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve({
          latitude: 'N/A',
          longitude: 'N/A',
          accuracy: 'N/A',
          status: 'Unavailable',
          permission,
        });
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude.toFixed(4),
            longitude: position.coords.longitude.toFixed(4),
            accuracy: `${Math.round(position.coords.accuracy)}m`,
            status: 'Granted',
            permission,
          });
        },
        (error) => {
          let status: LocationSpecs['status'] = 'Unavailable';
          if (error.code === error.PERMISSION_DENIED) status = 'Permission Denied';
          resolve({
            latitude: 'N/A',
            longitude: 'N/A',
            accuracy: 'N/A',
            status,
            permission,
          });
        },
        { timeout: 5000 }
      );
    });
  }

  private async getRuntimeSpecs(): Promise<RuntimeSpecs> {
    const nav = this.getNav();
    const perf = performance as Performance & { memory?: PerformanceMemory };
    const navigation = perf.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const ms = (value: number | undefined) => (value !== undefined ? `${Math.round(value)} ms` : 'N/A');

    return {
      fps: await this.measureFps(),
      pageUptime: `${Math.round(perf.now() / 1000)}s`,
      domContentLoaded: ms(navigation?.domContentLoadedEventEnd),
      loadTime: ms(navigation?.loadEventEnd),
      dnsTime: navigation ? ms(navigation.domainLookupEnd - navigation.domainLookupStart) : 'N/A',
      tcpTime: navigation ? ms(navigation.connectEnd - navigation.connectStart) : 'N/A',
      tlsTime: navigation ? ms(navigation.secureConnectionStart ? navigation.connectEnd - navigation.secureConnectionStart : undefined) : 'N/A',
      responseTime: navigation ? ms(navigation.responseStart - navigation.requestStart) : 'N/A',
      secureContext: window.isSecureContext ? 'Yes' : 'No',
      crossOriginIsolated: window.crossOriginIsolated ? 'Yes' : 'No',
      cookieEnabled: nav.cookieEnabled ? 'Yes' : 'No',
      doNotTrack: nav.doNotTrack || 'Unset',
      colorScheme: window.matchMedia('(prefers-color-scheme: dark)').matches ? 'Dark' : 'Light',
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'Yes' : 'No',
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      mobile: (nav.userAgentData?.mobile ?? /Mobi|Android|iPhone/i.test(nav.userAgent)) ? 'Yes' : 'No',
    };
  }

  private measureFps(): Promise<string> {
    return new Promise((resolve) => {
      if (typeof requestAnimationFrame !== 'function') {
        resolve('N/A');
        return;
      }
      let frames = 0;
      const start = performance.now();
      const tick = () => {
        frames++;
        const elapsed = performance.now() - start;
        if (elapsed >= 1000) resolve(`${Math.round((frames * 1000) / elapsed)} FPS`);
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  private getGpuInfo(): { vendor: string; renderer: string; version: string } {
    try {
      const canvas = document.createElement('canvas');
      const gl = (canvas.getContext('webgl') ||
        canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
      if (!gl) return { vendor: 'WebGL Unsupported', renderer: 'WebGL Unsupported', version: 'N/A' };

      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      return {
        vendor: debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL)) : 'Unknown Vendor',
        renderer: debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : 'Unknown GPU',
        version: String(gl.getParameter(gl.VERSION) || 'Unknown'),
      };
    } catch {
      return { vendor: 'Error', renderer: 'Error detecting GPU', version: 'N/A' };
    }
  }

  private percent(value: number, total: number): string {
    return total > 0 ? `${((value / total) * 100).toFixed(1)}%` : 'N/A';
  }

  private formatBytes(bytes: number, decimals = 2): string {
    if (!bytes) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  }

  private formatGB(bytes: number): string {
    return `${(bytes / (1024 ** 3)).toFixed(2)} GB`;
  }
}
