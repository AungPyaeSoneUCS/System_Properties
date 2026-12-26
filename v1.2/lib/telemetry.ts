export interface ComputeSpecs {
  cores: number | string;
  platform: string;
  userAgent: string;
  gpuRenderer: string;
  screenResolution: string;
}

export interface MemorySpecs {
  deviceMemory: string;
  jsHeapSizeLimit: string;
  totalJSHeapSize: string;
  usedJSHeapSize: string;
  storageQuota: string;
  storageUsage: string;
}

export interface NetworkSpecs {
  ip: string;
  isp: string;
  city: string;
  country: string;
  downlink: string;
  rtt: string;
  effectiveType: string;
  saveData: boolean;
}

export interface LocationSpecs {
  latitude: string;
  longitude: string;
  accuracy: string;
  status: 'Permission Denied' | 'Unavailable' | 'Locating...' | 'Granted' | 'Idle';
}

export interface BatterySpecs {
  level: string;
  charging: string;
  chargingTime: string;
  dischargingTime: string;
  supported: boolean;
}

export interface SystemSpecs {
  compute: ComputeSpecs;
  memory: MemorySpecs;
  network: NetworkSpecs;
  location: LocationSpecs;
  battery: BatterySpecs;
}

interface UaBrand {
  brand: string;
}

interface UaData {
  platform?: string;
  brands?: UaBrand[];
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

function extendedNavigator(): ExtendedNavigator {
  return navigator as ExtendedNavigator;
}

export async function getSystemSpecs(): Promise<SystemSpecs> {
  const [compute, memory, network, location, battery] = await Promise.all([
    getComputeSpecs(),
    getMemorySpecs(),
    getNetworkSpecs(),
    getGeolocation(),
    getBatterySpecs(),
  ]);

  return { compute, memory, network, location, battery };
}

function getComputeSpecs(): ComputeSpecs {
  const nav = extendedNavigator();
  const uaData = nav.userAgentData;

  let platform = nav.platform || 'Unknown';
  let arch = 'Unknown';

  if (uaData) {
    platform = uaData.platform || platform;
    if (uaData.brands?.some((b) => b.brand.includes('ARM'))) arch = 'ARM';
    else if (uaData.brands?.some((b) => b.brand.includes('Intel'))) arch = 'x86';
  }

  if (nav.userAgent.includes('Win64') || nav.userAgent.includes('x64')) arch = 'x64';
  if (nav.userAgent.includes('Macintosh') && nav.userAgent.includes('Intel')) arch = 'Intel';

  return {
    cores: nav.hardwareConcurrency || 'Unknown',
    platform: `${platform} ${arch !== 'Unknown' ? '(' + arch + ')' : ''}`.trim(),
    userAgent: nav.userAgent,
    gpuRenderer: getGpuRenderer(),
    screenResolution: `${window.screen.width}x${window.screen.height}`,
  };
}

async function getBatterySpecs(): Promise<BatterySpecs> {
  const nav = extendedNavigator();
  if (!nav.getBattery) {
    return {
      level: 'N/A',
      charging: 'N/A',
      chargingTime: 'N/A',
      dischargingTime: 'N/A',
      supported: false,
    };
  }

  try {
    const battery = await nav.getBattery();
    return {
      level: `${Math.round(battery.level * 100)}%`,
      charging: battery.charging ? 'Yes' : 'No',
      chargingTime: battery.chargingTime === Infinity ? 'Unknown' : `${battery.chargingTime}s`,
      dischargingTime: battery.dischargingTime === Infinity ? 'Unknown' : `${battery.dischargingTime}s`,
      supported: true,
    };
  } catch {
    return {
      level: 'Error',
      charging: 'Error',
      chargingTime: 'Error',
      dischargingTime: 'Error',
      supported: false,
    };
  }
}

async function getMemorySpecs(): Promise<MemorySpecs> {
  const nav = extendedNavigator();
  const memory = (performance as Performance & { memory?: PerformanceMemory }).memory;

  let quota = 'N/A';
  let usage = 'N/A';
  if (nav.storage?.estimate) {
    try {
      const estimate = await nav.storage.estimate();
      quota = formatBytes(estimate.quota ?? 0);
      usage = formatBytes(estimate.usage ?? 0);
    } catch (error) {
      console.error('Storage estimate failed', error);
    }
  }

  return {
    deviceMemory: nav.deviceMemory ? `~${nav.deviceMemory} GB` : 'Unknown',
    jsHeapSizeLimit: memory ? formatBytes(memory.jsHeapSizeLimit) : 'N/A',
    totalJSHeapSize: memory ? formatBytes(memory.totalJSHeapSize) : 'N/A',
    usedJSHeapSize: memory ? formatBytes(memory.usedJSHeapSize) : 'N/A',
    storageQuota: quota,
    storageUsage: usage,
  };
}

async function getNetworkSpecs(): Promise<NetworkSpecs> {
  const nav = extendedNavigator();
  const conn = nav.connection || nav.mozConnection || nav.webkitConnection || {};

  let netData = { ip: 'Fetching...', isp: 'Unknown', city: 'Unknown', country: 'Unknown' };
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch('https://ipapi.co/json/', {
        signal: controller.signal,
        cache: 'no-store',
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as {
        ip?: string;
        org?: string;
        asn?: string;
        city?: string;
        country_name?: string;
      };
      netData = {
        ip: data.ip || 'Unknown',
        isp: data.org || data.asn || 'Unknown',
        city: data.city || 'Unknown',
        country: data.country_name || 'Unknown',
      };
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    netData.ip = 'Error fetching IP';
  }

  return {
    ...netData,
    downlink: conn.downlink ? `${conn.downlink} Mbps` : 'Unknown',
    rtt: conn.rtt ? `${conn.rtt} ms` : 'Unknown',
    effectiveType: conn.effectiveType || 'Unknown',
    saveData: conn.saveData || false,
  };
}

export function getGeolocation(): Promise<LocationSpecs> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve({
        latitude: 'N/A',
        longitude: 'N/A',
        accuracy: 'N/A',
        status: 'Unavailable',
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
        });
      },
      (error) => {
        const status: LocationSpecs['status'] =
          error.code === error.PERMISSION_DENIED ? 'Permission Denied' : 'Unavailable';
        resolve({ latitude: 'N/A', longitude: 'N/A', accuracy: 'N/A', status });
      },
      { timeout: 5000 }
    );
  });
}

function getGpuRenderer(): string {
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (!gl) return 'WebGL Unsupported';

    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (!debugInfo) return 'Unknown GPU';

    return gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) as string;
  } catch {
    return 'Error detecting GPU';
  }
}

function formatBytes(bytes: number, decimals = 2): string {
  if (!bytes) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}
