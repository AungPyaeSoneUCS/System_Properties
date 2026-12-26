const statusEl = document.getElementById('status');
const gridEl = document.getElementById('grid');
const rescanBtn = document.getElementById('rescan');

function esc(value) {
  return String(value ?? 'N/A')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function row(label, value, highlight = false) {
  return `<div class="data-row"><label>${label}:</label><span class="${highlight ? 'value highlight' : 'value'}">${esc(value)}</span></div>`;
}

function module(title, rows) {
  return `<section class="module"><h2>${title}</h2>${rows.join('')}</section>`;
}

function render(specs) {
  const c = specs.compute;
  const m = specs.memory;
  const d = specs.storage;
  const n = specs.network;
  const l = specs.location;
  const b = specs.battery;
  const s = specs.status;

  const modules = [
    module('// COMPUTE_NODE', [
      row('CORES', `${c.cores} logical / ${c.physicalCores} physical`, true),
      row('CPU MODEL', c.cpuModel),
      row('CPU FREQ', c.cpuFreq),
      row('CPU LOAD', c.cpuLoad, true),
      row('PER-CORE', c.perCoreLoad),
      row('LOAD AVG', c.loadAverage),
      row('OS', c.platform),
      row('VERSION', c.version),
      row('ARCH / BITS', `${c.architecture} (${c.bitness})`),
      row('HOSTNAME', c.hostname),
      row('USER', c.user),
      row('PYTHON', c.python),
      row('DISPLAY', c.display),
      row('GPU VENDOR', c.gpuVendor),
      row('GPU RENDERER', c.gpuRenderer),
      row('GPU DRIVER', c.gpuDriver),
    ]),
    module('// MEMORY_BANK', [
      row('RAM TOTAL', m.ramTotal, true),
      row('RAM USED', m.ramUsed),
      row('RAM AVAILABLE', m.ramAvailable),
      row('RAM FREE', m.ramFree),
      row('RAM LOAD', m.ramPercent, m.ramPercent !== 'N/A'),
      row('SWAP TOTAL', m.swapTotal),
      row('SWAP USED', m.swapUsed),
      row('SWAP LOAD', m.swapPercent),
      row('COLLECTOR', m.memorySource),
    ]),
    module('// STORAGE_DRIVES', [
      row('HOME PATH', d.homePath),
      row('TOTAL', d.total),
      row('USED', d.used),
      row('FREE', d.free),
      row('DISK LOAD', d.percent, true),
      row('READ TOTAL', d.readBytes),
      row('WRITE TOTAL', d.writeBytes),
      row('READ OPS', d.readCount),
      row('WRITE OPS', d.writeCount),
      ...(d.partitions || []).flatMap((p) => [
        `<div class="subhead">${esc(p.device)} [${esc(p.fstype)}] ${esc(p.mount)}</div>`,
        row('  CAPACITY', `${p.used} / ${p.total} (${p.percent})`),
      ]),
    ]),
    module('// NET_INTERFACE', [
      row('STATUS', s.online ? 'CONNECTED' : 'OFFLINE', s.online),
      row('PUBLIC IP', n.ip, true),
      row('LOCAL IP', n.localIp),
      row('HOSTNAME', n.hostname),
      row('ISP', n.isp),
      row('ASN', n.asn),
      row('CITY / REGION', `${n.city}, ${n.region}`),
      row('COUNTRY / ZIP', `${n.country} ${n.postal}`),
      ...(n.interfaces || []).flatMap((i) => [
        `<div class="subhead">${esc(i.name)} [${esc(i.status)}]</div>`,
        row('  MAC', i.mac),
        row('  IPv4', i.ipv4),
        row('  LINK', `${i.speed} / ${i.duplex} / MTU ${i.mtu}`),
      ]),
    ]),
    module('// NET_TRAFFIC', [
      row('BYTES SENT', n.bytesSent),
      row('BYTES RECV', n.bytesRecv),
      row('PACKETS SENT', n.packetsSent),
      row('PACKETS RECV', n.packetsRecv),
      row('ERRORS', n.errors),
      row('DROPS', n.drops),
      row('CONNECTIONS', n.connections),
    ]),
    module('// GEO_TRACKER', [
      row('STATUS', l.status.toUpperCase(), s.online),
      row('CITY', l.city),
      row('REGION', l.region),
      row('COUNTRY', l.country),
      row('POSTAL', l.postal),
      row('LATITUDE', l.latitude),
      row('LONGITUDE', l.longitude),
      row('TIMEZONE', l.timezone),
      '<div class="disclaimer">* Approximate location derived from public IP.</div>',
    ]),
  ];

  if (b.supported) {
    modules.push(
      module('// POWER_CELL', [
        row('LEVEL', b.level, b.charging === 'Yes'),
        row('CHARGING', b.charging.toUpperCase()),
        row('STATUS', b.status),
        row('TIME LEFT', b.timeLeft),
      ])
    );
  }

  modules.push(
    module('// SYSTEM_STATUS', [
      row('ONLINE', s.online ? 'YES' : 'NO', s.online),
      row('LOCAL TIME', s.localTime),
      row('UTC TIME', s.utcTime),
      row('TIMEZONE', s.timezone),
      row('BOOT TIME', s.bootTime),
      row('UPTIME', s.uptime, true),
      row('CPU LOAD', s.cpuLoad, true),
      row('RAM LOAD', s.ramPercent),
      row('DISK LOAD', s.diskPercent),
      row('PROCESSES', s.processes),
      row('THREADS', s.threads),
      row('COLLECTOR', s.collector),
      row('TEMPERATURES', s.temperatures),
      row('FANS', s.fans),
    ])
  );

  gridEl.innerHTML = modules.join('');
}

async function refreshData() {
  statusEl.textContent = 'INITIALIZING...';
  statusEl.classList.add('blink');
  rescanBtn.disabled = true;
  rescanBtn.textContent = '[SCANNING...]';

  try {
    const response = await fetch('/api/specs', { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    render(await response.json());
    statusEl.textContent = 'ONLINE';
    statusEl.classList.remove('blink');
  } catch (err) {
    console.error('Failed to load telemetry', err);
    statusEl.textContent = 'OFFLINE';
    statusEl.classList.remove('blink');
  } finally {
    rescanBtn.disabled = false;
    rescanBtn.textContent = '[RE-SCAN SYSTEM]';
  }
}

rescanBtn.addEventListener('click', refreshData);
refreshData();
