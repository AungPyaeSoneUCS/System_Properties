'use client';

import { useCallback, useEffect, useState } from 'react';
import { getSystemSpecs, type SystemSpecs } from '@/lib/telemetry';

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
  }, [refreshData]);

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
            <Row label="GPU" value={specs.compute.gpuRenderer} />
            <Row label="RES" value={specs.compute.screenResolution} />
            <Row label="USER AGENT" value={specs.compute.userAgent} />
          </section>

          <section className="module">
            <h2>// MEMORY_BANK</h2>
            <Row label="RAM (Est)*" value={specs.memory.deviceMemory} />
            <div className="disclaimer">* Browser sandboxing limits RAM reporting (~8GB max).</div>
            <Row label="HEAP USED" value={specs.memory.usedJSHeapSize} />
            <Row label="HEAP TOTAL" value={specs.memory.totalJSHeapSize} />
            <Row label="HEAP LIMIT" value={specs.memory.jsHeapSizeLimit} />
            <Row label="STORAGE QUOTA" value={specs.memory.storageQuota} />
            <Row label="STORAGE USED" value={specs.memory.storageUsage} />
          </section>

          <section className="module">
            <h2>// NET_INTERFACE</h2>
            <Row label="PUBLIC IP" value={specs.network.ip} highlight />
            <Row label="ISP" value={specs.network.isp} />
            <Row label="LOCATION" value={`${specs.network.city}, ${specs.network.country}`} />
            <Row label="DOWNLINK" value={specs.network.downlink} />
            <Row label="RTT" value={specs.network.rtt} />
            <Row label="TYPE" value={specs.network.effectiveType.toUpperCase()} />
            <Row label="SAVE DATA" value={specs.network.saveData ? 'YES' : 'NO'} />
          </section>

          <section className="module">
            <h2>// GEO_TRACKER</h2>
            <Row
              label="STATUS"
              value={specs.location.status.toUpperCase()}
              highlight={specs.location.status === 'Granted'}
            />
            <Row label="CITY" value={specs.network.city} />
            <Row label="COUNTRY" value={specs.network.country} />
            <Row label="LATITUDE" value={specs.location.latitude} />
            <Row label="LONGITUDE" value={specs.location.longitude} />
            <Row label="ACCURACY" value={specs.location.accuracy} />
          </section>

          {specs.battery.supported && (
            <section className="module">
              <h2>// POWER_CELL</h2>
              <Row
                label="LEVEL"
                value={specs.battery.level}
                highlight={specs.battery.charging === 'Yes'}
              />
              <Row label="CHARGING" value={specs.battery.charging.toUpperCase()} />
              {specs.battery.charging === 'Yes' ? (
                <Row label="TIME TO FULL" value={specs.battery.chargingTime} />
              ) : (
                <Row label="REMAINING" value={specs.battery.dischargingTime} />
              )}
            </section>
          )}
        </div>
      )}

      <footer className="controls">
        <button onClick={() => void refreshData()} disabled={loading}>
          [{loading ? 'SCANNING...' : 'RE-SCAN SYSTEM'}]
        </button>
      </footer>
    </div>
  );
}
