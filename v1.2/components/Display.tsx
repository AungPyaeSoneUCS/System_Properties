'use client';

import { useCallback, useEffect, useState } from 'react';
import { getBatterySpecs, getSystemSpecs, type SystemSpecs } from '@/lib/telemetry';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function Row({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string | number;
  highlight?: boolean;
}) {
  return (
    <div className="data-row">
      <label>{label}:</label>
      <span className={highlight ? 'value highlight' : 'value'}>{value}</span>
    </div>
  );
}

export default function Display() {
  const [specs, setSpecs] = useState<SystemSpecs | null>(null);
  const [loading, setLoading] = useState(true);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      setSpecs(await getSystemSpecs());
    } catch (error) {
      console.error('Failed to load telemetry', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshData();
    const timer = setInterval(() => {
      void getBatterySpecs()
        .then((battery) => setSpecs((current) => (current ? { ...current, battery } : current)))
        .catch(() => undefined);
    }, 30000);

    setInstalled(window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true);
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      clearInterval(timer);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [refreshData]);

  const installApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') setInstallPrompt(null);
    setInstallPrompt(null);
  };

  return (
    <div className="terminal-container">
      <header>
        <h1>&gt;&gt; SYSTEM_PROBE_v1.2 [NEXT.JS]</h1>
        <div className={loading ? 'status blink' : 'status'}>
          {loading ? 'INITIALIZING...' : 'ONLINE'}
        </div>
      </header>

      {specs && (
        <div className="grid">
          <section className="module">
            <h2>// COMPUTE_NODE</h2>
            <Row label="CORES" value={specs.compute.cores} />
            <Row label="PLATFORM" value={specs.compute.platform} />
            <Row label="ARCH" value={`${specs.compute.arch} (${specs.compute.bitness})`} />
            <Row label="DEVICE MODEL" value={specs.compute.model} />
            <Row label="CLIENT BRANDS" value={specs.compute.brands} />
            <Row label="GPU VENDOR" value={specs.compute.gpuVendor} />
            <Row label="GPU RENDERER" value={specs.compute.gpuRenderer} />
            <Row label="WEBGL" value={specs.compute.webglVersion} />
            <Row label="SCREEN" value={specs.compute.screenResolution} />
            <Row label="AVAILABLE" value={specs.compute.availResolution} />
            <Row label="COLOR DEPTH" value={specs.compute.colorDepth} />
            <Row label="PIXEL RATIO" value={specs.compute.pixelRatio} />
            <Row label="ORIENTATION" value={specs.compute.orientation} />
            <Row label="TOUCH POINTS" value={specs.compute.maxTouchPoints} />
            <Row label="TIMEZONE" value={specs.compute.timezone} />
            <Row label="LANGUAGES" value={specs.compute.languages} />
            <Row label="USER AGENT" value={specs.compute.userAgent} />
          </section>

          <section className="module">
            <h2>// MEMORY_BANK</h2>
            <Row label="RAM (Est)*" value={specs.memory.ramReported} highlight />
            <Row label="RAM TYPE" value={specs.memory.ramType} />
            <div className="disclaimer">* Browser sandboxing limits RAM amount (~8GB max) and hides DDR4/DDR5 type. Use Python v1.3 for real RAM modules.</div>
            <Row label="JS HEAP USED" value={specs.memory.jsHeapUsed} />
            <Row label="JS HEAP TOTAL" value={specs.memory.jsHeapTotal} />
            <Row label="JS HEAP FREE" value={specs.memory.jsHeapAvailable} />
            <Row label="JS HEAP LIMIT" value={specs.memory.jsHeapSizeLimit} />
            <Row label="HEAP LOAD" value={specs.memory.heapUsagePct} highlight={specs.memory.heapUsagePct !== 'N/A'} />
            <Row label="ORIGIN QUOTA" value={specs.memory.storageQuotaGB} highlight />
            <Row label="ORIGIN USED" value={specs.memory.storageUsageGB} />
            <Row label="ORIGIN FREE" value={specs.memory.storageFreeGB} highlight />
            <Row label="STORAGE LOAD" value={specs.memory.storageUsagePct} />
            <Row label="QUOTA (BYTES)" value={specs.memory.storageQuota} />
            <Row label="USED (BYTES)" value={specs.memory.storageUsage} />
            <Row label="FREE (BYTES)" value={specs.memory.storageFree} />
            <Row label="PERSISTED" value={specs.memory.storagePersisted} />
            <Row label="CROSS-ORIGIN ISO" value={specs.memory.storageCrossOriginIsolated} />
          </section>

          <section className="module">
            <h2>// NET_INTERFACE</h2>
            <Row label="STATUS" value={specs.network.online ? 'CONNECTED' : 'OFFLINE'} highlight={specs.network.online} />
            <Row label="PUBLIC IP" value={specs.network.ip} highlight />
            <Row label="ISP" value={specs.network.isp} />
            <Row label="ASN" value={specs.network.asn} />
            <Row label="CITY / REGION" value={`${specs.network.city}, ${specs.network.region}`} />
            <Row label="COUNTRY / ZIP" value={`${specs.network.country} ${specs.network.postal}`} />
            <Row label="IP TIMEZONE" value={specs.network.timezone} />
            <Row label="IP COORDS" value={`${specs.network.latitude}, ${specs.network.longitude}`} />
            <Row label="DOWNLINK" value={specs.network.downlink} />
            <Row label="RTT" value={specs.network.rtt} />
            <Row label="EFFECTIVE TYPE" value={specs.network.effectiveType.toUpperCase()} />
            <Row label="CONNECTION" value={specs.network.connectionType.toUpperCase()} />
            <Row label="SAVE-DATA" value={specs.network.saveData ? 'ON' : 'OFF'} />
          </section>

          <section className="module">
            <h2>// GEO_TRACKER</h2>
            <Row
              label="STATUS"
              value={specs.location.status.toUpperCase()}
              highlight={specs.location.status === 'Granted'}
            />
            <Row label="PERMISSION" value={specs.location.permission.toUpperCase()} />
            <Row label="CITY" value={specs.network.city} />
            <Row label="COUNTRY" value={specs.network.country} />
            <Row label="LATITUDE" value={specs.location.latitude} />
            <Row label="LONGITUDE" value={specs.location.longitude} />
            <Row label="ACCURACY" value={specs.location.accuracy} />
          </section>

          <section className="module">
            <h2>// POWER_CELL</h2>
            <Row label="LEVEL" value={specs.battery.level} highlight={specs.battery.charging === 'Yes'} />
            <Row label="RAW LEVEL" value={specs.battery.rawLevel} />
            <Row label="POWER STATE" value={specs.battery.powerState} highlight />
            <Row label="CHARGING" value={specs.battery.charging.toUpperCase()} />
            {specs.battery.charging === 'Yes' ? (
              <Row label="TIME TO FULL" value={specs.battery.timeToFull} />
            ) : (
              <Row label="TIME REMAINING" value={specs.battery.timeRemaining} />
            )}
            <Row label="OS CHARGE TIME" value={specs.battery.chargingTime} />
            <Row label="OS DISCHARGE TIME" value={specs.battery.dischargingTime} />
            <Row label="LEVEL TREND" value={specs.battery.chargeRate} />
            <Row label="ESTIMATE SOURCE" value={specs.battery.estimateSource} />
            <Row label="BATTERY API" value={specs.battery.apiSupported} />
            <Row label="WAKE LOCK API" value={specs.battery.wakeLock} />
            <div className="disclaimer">
              * Browsers often mask charge/discharge time for privacy; level trend estimates appear after ~30s of sampling (or press RE-SCAN).
            </div>
          </section>

          <section className="module">
            <h2>// SYSTEM_STATUS</h2>
            <Row label="FRAME RATE" value={specs.runtime.fps} highlight />
            <Row label="PAGE UPTIME" value={specs.runtime.pageUptime} />
            <Row label="DOM READY" value={specs.runtime.domContentLoaded} />
            <Row label="LOAD TIME" value={specs.runtime.loadTime} />
            <Row label="DNS LOOKUP" value={specs.runtime.dnsTime} />
            <Row label="TCP HANDSHAKE" value={specs.runtime.tcpTime} />
            <Row label="TLS HANDSHAKE" value={specs.runtime.tlsTime} />
            <Row label="TTFB" value={specs.runtime.responseTime} />
            <Row label="VIEWPORT" value={specs.runtime.viewport} />
            <Row label="SECURE CONTEXT" value={specs.runtime.secureContext} />
            <Row label="CROSS-ORIGIN ISO" value={specs.runtime.crossOriginIsolated} />
            <Row label="COOKIES" value={specs.runtime.cookieEnabled} />
            <Row label="DNT" value={specs.runtime.doNotTrack} />
            <Row label="COLOR SCHEME" value={specs.runtime.colorScheme} />
            <Row label="REDUCED MOTION" value={specs.runtime.reducedMotion} />
            <Row label="MOBILE" value={specs.runtime.mobile} />
          </section>
        </div>
      )}

      <footer className="controls">
        <button onClick={() => void refreshData()} disabled={loading}>
          [{loading ? 'SCANNING...' : 'RE-SCAN SYSTEM'}]
        </button>
        {installPrompt && !installed && (
          <button className="install-btn" onClick={() => void installApp()}>
            [INSTALL APP]
          </button>
        )}
        {installed && <span className="pwa-status">[INSTALLED]</span>}
      </footer>
    </div>
  );
}
