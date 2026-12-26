const statusEl = document.getElementById('status');
const gridEl = document.getElementById('grid');
const rescanBtn = document.getElementById('rescan');

function row(label, value, highlight = false) {
  return `<div class="data-row"><label>${label}:</label><span class="${highlight ? 'value highlight' : 'value'}">${value}</span></div>`;
}

function module(title, rows) {
  return `<section class="module"><h2>${title}</h2>${rows.join('')}</section>`;
}

function escapeHtml(value) {
  return String(value ?? 'N/A')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function render(specs) {
  const c = specs.compute;
  const m = specs.memory;
  const n = specs.network;
  const l = specs.location;
  const b = specs.battery;

  const modules = [
    module('// COMPUTE_NODE', [
      row('CORES', escapeHtml(c.cores)),
      row('PLATFORM', escapeHtml(c.platform)),
      row('GPU', escapeHtml(c.gpuRenderer)),
      row('HOSTNAME', escapeHtml(c.hostname)),
    ]),
    module('// MEMORY_BANK', [
      row('RAM TOTAL', escapeHtml(m.ramTotal)),
      row('RAM AVAILABLE', escapeHtml(m.ramAvailable)),
      row('MEMORY SOURCE', escapeHtml(m.memorySource)),
      row('DISK TOTAL', escapeHtml(m.diskTotal)),
      row('DISK USED', escapeHtml(m.diskUsed)),
      row('DISK FREE', escapeHtml(m.diskFree)),
    ]),
    module('// NET_INTERFACE', [
      row('PUBLIC IP', escapeHtml(n.ip), true),
      row('LOCAL IP', escapeHtml(n.localIp)),
      row('ISP', escapeHtml(n.isp)),
      row('LOCATION', `${escapeHtml(n.city)}, ${escapeHtml(n.country)}`),
    ]),
    module('// GEO_TRACKER', [
      row('STATUS', escapeHtml(l.status.toUpperCase()), l.status === 'IP GEO'),
      row('CITY', escapeHtml(l.city)),
      row('COUNTRY', escapeHtml(l.country)),
      row('LATITUDE', escapeHtml(l.latitude)),
      row('LONGITUDE', escapeHtml(l.longitude)),
      '<div class="disclaimer">* Approximate location derived from public IP.</div>',
    ]),
  ];

  if (b.supported) {
    modules.push(
      module('// POWER_CELL', [
        row('LEVEL', escapeHtml(b.level), b.charging === 'Yes'),
        row('CHARGING', escapeHtml(b.charging.toUpperCase())),
        row('STATUS', escapeHtml(b.status)),
      ])
    );
  }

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
