"""System-Probe v1.3 - Python edition.

A stdlib-only local HTTP dashboard that reports comprehensive host hardware,
OS, memory, storage, network, sensor and live status telemetry. Optional
`psutil` enables CPU/process/partition/network-I/O/sensor details.
"""

from __future__ import annotations

import ctypes
import datetime
import getpass
import json
import os
import platform
import re
import shutil
import socket
import subprocess
import sys
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Callable

VERSION = "1.4.0"
HOST = "127.0.0.1"
PORT = 8000
BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
BOOT_TIME = time.time()

try:
    import psutil  # type: ignore[import-not-found]
except ImportError:
    psutil = None

_GPU_CACHE: dict[str, str] | None = None
_DISPLAY_CACHE: str | None = None
_LAST_CPU_TIMES: tuple[float, list[float]] | None = None
_LAST_BATTERY_SAMPLE: dict[str, Any] | None = None


def safe(func: Callable[[], Any], fallback: Any = "N/A") -> Any:
    try:
        return func()
    except Exception:
        return fallback


def format_bytes(num: float | int | None) -> str:
    if num is None:
        return "N/A"
    value = float(num)
    if value == 0:
        return "0 Bytes"
    units = ["Bytes", "KB", "MB", "GB", "TB", "PB"]
    index = 0
    while value >= 1024 and index < len(units) - 1:
        value /= 1024
        index += 1
    return f"{value:.2f} {units[index]}"


def format_gb(num: float | int | None) -> str:
    if num is None:
        return "N/A"
    return f"{float(num) / (1024 ** 3):.2f} GB"


MEMORY_TYPE_CIM = {
    20: "DDR", 21: "DDR2", 22: "DDR2 FB-DIMM", 24: "DDR3", 25: "FBD2",
    26: "DDR4", 27: "LPDDR", 28: "LPDDR2", 29: "LPDDR3", 30: "LPDDR4",
    31: "Logical", 32: "HBM", 33: "HBM2", 34: "DDR5", 35: "LPDDR5", 36: "HBM3",
}
MEMORY_TYPE_SMBIOS = {
    20: "DDR", 21: "DDR2", 22: "DDR2 FB-DIMM", 23: "DDR3", 24: "DDR4",
    25: "FBD2", 26: "DDR5", 27: "LPDDR", 28: "LPDDR2", 29: "LPDDR3",
    30: "LPDDR4", 31: "LPDDR5", 32: "Logical", 33: "HBM", 34: "HBM2", 35: "HBM3",
}
FORM_FACTOR_CIM = {8: "DIMM", 11: "RIMM", 12: "SODIMM", 14: "FB-DIMM", 24: "FB-DIMM"}


def percent(value: float | int | None, total: float | int | None) -> str:
    if value is None or not total:
        return "N/A"
    return f"{(value / total) * 100:.1f}%"


def duration(seconds: float | int | None) -> str:
    if seconds is None or seconds < 0:
        return "N/A"
    total = int(seconds)
    hours, rem = divmod(total, 3600)
    minutes, secs = divmod(rem, 60)
    if hours:
        return f"{hours}h {minutes}m"
    if minutes:
        return f"{minutes}m {secs}s"
    return f"{secs}s"


def run_command(cmd: list[str], timeout: int = 5) -> str:
    try:
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, check=False)
        return result.stdout.strip()
    except (OSError, subprocess.SubprocessError):
        return ""


def detect_gpu() -> dict[str, str]:
    global _GPU_CACHE
    if _GPU_CACHE is not None:
        return _GPU_CACHE

    system = platform.system()
    vendor, renderer, driver = "Unknown", "Unknown GPU", "N/A"
    if system == "Windows":
        raw = run_command(
            [
                "powershell",
                "-NoProfile",
                "-Command",
                "Get-CimInstance Win32_VideoController | Select-Object Name,AdapterCompatibility,DriverVersion | ConvertTo-Json -Compress",
            ]
        )
        try:
            items = json.loads(raw)
            if isinstance(items, dict):
                items = [items]
            if items:
                first = items[0]
                renderer = " | ".join(str(x.get("Name")) for x in items if x.get("Name")) or renderer
                vendor = first.get("AdapterCompatibility") or vendor
                driver = first.get("DriverVersion") or driver
        except (json.JSONDecodeError, TypeError):
            pass
        if renderer == "Unknown GPU":
            out = run_command(["nvidia-smi", "--query-gpu=name", "--format=csv,noheader"])
            if out:
                renderer = out.replace("\n", " | ")
    elif system == "Darwin":
        out = run_command(["system_profiler", "SPDisplaysDataType"])
        match = re.search(r"Chipset:\s*(.+)", out)
        renderer = match.group(1).strip() if match else renderer
    else:
        out = run_command(["lspci"])
        vga = [line for line in out.splitlines() if "VGA" in line or "3D controller" in line]
        if vga:
            renderer = " | ".join(line.split(": ", 1)[-1] for line in vga)

    _GPU_CACHE = {"vendor": vendor, "renderer": renderer, "driver": driver}
    return _GPU_CACHE


def detect_display() -> str:
    global _DISPLAY_CACHE
    if _DISPLAY_CACHE is not None:
        return _DISPLAY_CACHE

    system = platform.system()
    out = ""
    if system == "Windows":
        out = run_command(
            [
                "powershell",
                "-NoProfile",
                "-Command",
                "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Screen]::AllScreens | ForEach-Object { \"$($_.Bounds.Width)x$($_.Bounds.Height)@$($_.Bounds.X),$($_.Bounds.Y)\" }",
            ]
        )
    elif system == "Darwin":
        out = run_command(["system_profiler", "SPDisplaysDataType"])
        matches = re.findall(r"Resolution:\s*(.+)", out)
        out = " | ".join(matches)
    else:
        out = run_command(["xrandr"])
        matches = re.findall(r"connected primary (\d+x\d+)", out) or re.findall(r"connected (\d+x\d+)", out)
        out = " | ".join(matches)

    _DISPLAY_CACHE = " | ".join(line.strip() for line in out.splitlines() if line.strip()) or "Unknown"
    return _DISPLAY_CACHE


def cpu_percent() -> str:
    if psutil is not None:
        return f"{psutil.cpu_percent(interval=None):.1f}%"
    global _LAST_CPU_TIMES
    try:
        if platform.system() == "Windows":
            out = run_command(["wmic", "cpu", "get", "LoadPercentage"])
            match = re.search(r"\d+", out)
            return f"{match.group()}%" if match else "N/A"
        with open("/proc/stat", encoding="utf-8") as f:
            parts = [int(x) for x in f.readline().split()[1:]]
        idle = parts[3] + parts[4]
        total = sum(parts)
        if _LAST_CPU_TIMES:
            prev_total, prev_idle = _LAST_CPU_TIMES
            delta_total, delta_idle = total - prev_total, idle - prev_idle
            _LAST_CPU_TIMES = (total, idle)
            if delta_total > 0:
                return f"{(1 - delta_idle / delta_total) * 100:.1f}%"
        _LAST_CPU_TIMES = (total, idle)
        return "Measuring..."
    except (OSError, ValueError):
        return "N/A"


def get_compute_specs() -> dict[str, Any]:
    gpu = detect_gpu()
    system = platform.system()
    processor = safe(platform.processor, "Unknown")
    if processor in ("", "Unknown") and psutil is not None:
        processor = safe(lambda: platform.uname().processor or "Unknown", "Unknown")

    cpu_freq = "N/A"
    if psutil is not None:
        freq = safe(psutil.cpu_freq, None)
        if freq:
            cpu_freq = f"{freq.current:.0f} MHz (max {freq.max:.0f} MHz)" if freq.max else f"{freq.current:.0f} MHz"

    load_avg = "N/A"
    if hasattr(os, "getloadavg"):
        load_avg = ", ".join(f"{x:.2f}" for x in os.getloadavg())

    logical = safe(os.cpu_count, None) or "Unknown"
    physical = psutil.cpu_count(logical=False) if psutil is not None else None

    return {
        "cores": logical,
        "physicalCores": physical or "Unknown",
        "cpuModel": processor or "Unknown",
        "cpuFreq": cpu_freq,
        "cpuLoad": cpu_percent(),
        "perCoreLoad": (
            ", ".join(f"{x:.0f}%" for x in psutil.cpu_percent(percpu=True, interval=None))
            if psutil is not None
            else "N/A"
        ),
        "loadAverage": load_avg,
        "system": system,
        "release": platform.release(),
        "version": platform.version(),
        "architecture": platform.machine(),
        "bitness": f"{struct_bits()}-bit",
        "platform": f"{system} {platform.machine()} ({platform.release()})",
        "hostname": socket.gethostname(),
        "user": safe(getpass.getuser, "Unknown"),
        "python": platform.python_version(),
        "display": detect_display(),
        "gpuVendor": gpu["vendor"],
        "gpuRenderer": gpu["renderer"],
        "gpuDriver": gpu["driver"],
    }


def struct_bits() -> int:
    return 64 if sys.maxsize > 2**32 else 32


def normalize_ram_type(raw: str) -> str:
    text = (raw or "").upper().replace(" ", "")
    for candidate in ("LPDDR5", "LPDDR4X", "LPDDR4", "LPDDR3", "LPDDR2", "LPDDR", "DDR5", "DDR4", "DDR3L", "DDR3", "DDR2", "DDR", "HBM3", "HBM2", "HBM"):
        if candidate in text:
            return candidate
    return "Unknown"


def infer_ram_type(mem_type: Any, smbios: Any, part_number: str, speed: Any) -> str:
    """Resolve DDR generation from CIM/SMBIOS, part number, then speed."""
    candidate = MEMORY_TYPE_SMBIOS.get(smbios) or MEMORY_TYPE_CIM.get(mem_type)
    # Some OEMs report SMBIOS 34 (HBM2) for DDR5 modules; fall back to naming/speed.
    reliable = candidate and not (candidate.startswith("HBM") and isinstance(speed, (int, float)) and speed >= 3200)
    if reliable and candidate != "Unknown":
        return candidate
    from_part = normalize_ram_type(part_number or "")
    if from_part != "Unknown":
        return from_part
    if isinstance(speed, (int, float)) and speed > 0:
        if speed >= 4000:
            return "DDR5"
        if speed >= 1600:
            return "DDR4"
        if speed >= 800:
            return "DDR3"
    return candidate or "Unknown"


def get_ram_hardware() -> dict[str, Any]:
    result = {
        "ramType": "Not exposed",
        "ramSpeed": "N/A",
        "ramFormFactor": "N/A",
        "ramSlots": "N/A",
        "moduleNames": "N/A",
        "modules": [],
        "source": "N/A",
    }
    system = platform.system()
    modules: list[dict[str, str]] = []

    if system == "Windows":
        raw = run_command(
            [
                "powershell", "-NoProfile", "-Command",
                "Get-CimInstance Win32_PhysicalMemory | Select-Object Manufacturer,PartNumber,Capacity,Speed,ConfiguredClockSpeed,MemoryType,SMBIOSMemoryType,FormFactor,DeviceLocator,TypeDetail | ConvertTo-Json -Compress",
            ]
        )
        try:
            items = json.loads(raw)
            if isinstance(items, dict):
                items = [items]
            for item in items or []:
                speed = item.get("ConfiguredClockSpeed") or item.get("Speed")
                part_number = str(item.get("PartNumber") or "Unknown").strip()
                mem_type = infer_ram_type(
                    item.get("MemoryType"),
                    item.get("SMBIOSMemoryType"),
                    part_number,
                    speed,
                )
                modules.append(
                    {
                        "manufacturer": str(item.get("Manufacturer") or "Unknown").strip(),
                        "partNumber": part_number,
                        "capacity": format_gb(item.get("Capacity")),
                        "speed": f"{speed} MT/s" if isinstance(speed, (int, float)) and speed else "N/A",
                        "type": mem_type,
                        "formFactor": FORM_FACTOR_CIM.get(item.get("FormFactor"), "N/A"),
                        "locator": str(item.get("DeviceLocator") or "N/A").strip(),
                    }
                )
            if modules:
                result["source"] = "Win32_PhysicalMemory (CIM)"
        except (json.JSONDecodeError, TypeError, ValueError):
            pass
    elif system == "Linux":
        raw = run_command(["dmidecode", "-t", "memory"])
        if raw:
            blocks = [b for b in raw.split("Handle ") if "Memory Device" in b]
            for block in blocks:
                def field(name: str) -> str:
                    match = re.search(rf"^\s*{re.escape(name)}:\s*(.+)$", block, re.MULTILINE)
                    return match.group(1).strip() if match else "N/A"
                size = field("Size")
                if size == "No Module Installed":
                    continue
                if size == "N/A" or not size:
                    continue
                modules.append(
                    {
                        "manufacturer": field("Manufacturer"),
                        "partNumber": field("Part Number"),
                        "capacity": size,
                        "speed": field("Speed"),
                        "type": normalize_ram_type(field("Type")),
                        "formFactor": field("Form Factor"),
                        "locator": field("Locator"),
                    }
                )
            if modules:
                result["source"] = "dmidecode (SMBIOS)"
        if not modules:
            lshw = run_command(["lshw", "-short", "-C", "memory"])
            if lshw:
                result["source"] = "lshw"
                result["moduleNames"] = lshw[:500]
    elif system == "Darwin":
        raw = run_command(["system_profiler", "SPMemoryDataType"])
        for block in raw.split("\n\n"):
            if "Size:" not in block:
                continue
            def sp_field(name: str) -> str:
                match = re.search(rf"^\s*{re.escape(name)}:\s*(.+)$", block, re.MULTILINE)
                return match.group(1).strip() if match else "N/A"
            modules.append(
                {
                    "manufacturer": sp_field("Manufacturer"),
                    "partNumber": sp_field("Part Number"),
                    "capacity": sp_field("Size"),
                    "speed": sp_field("Speed"),
                    "type": normalize_ram_type(sp_field("Type")),
                    "formFactor": sp_field("Form Factor"),
                    "locator": sp_field("BANK / ROW"),
                }
            )
        if modules:
            result["source"] = "system_profiler SPMemoryDataType"

    if modules:
        types = sorted({m["type"] for m in modules if m["type"] not in ("N/A", "Unknown", "Not exposed")})
        speeds = sorted({m["speed"] for m in modules if m["speed"] != "N/A"})
        forms = sorted({m["formFactor"] for m in modules if m["formFactor"] != "N/A"})
        result.update(
            {
                "ramType": ", ".join(types) if types else "Unknown",
                "ramSpeed": ", ".join(speeds) if speeds else "N/A",
                "ramFormFactor": ", ".join(forms) if forms else "N/A",
                "ramSlots": f"{len(modules)} module(s) detected",
                "moduleNames": " | ".join(
                    f"{m['manufacturer']} {m['partNumber']} ({m['capacity']}, {m['type']}, {m['speed']})".replace("  ", " ")
                    for m in modules
                ),
                "modules": modules,
            }
        )
    return result


def get_memory_specs() -> dict[str, Any]:
    total = available = used = free = percent_used = None
    swap_total = swap_used = swap_percent = None
    source = "N/A"

    if psutil is not None:
        vm = psutil.virtual_memory()
        total, available, used, free, percent_used = vm.total, vm.available, vm.used, vm.free, vm.percent
        sm = psutil.swap_memory()
        swap_total, swap_used, swap_percent = sm.total, sm.used, sm.percent
        source = "psutil"
    elif platform.system() == "Windows":
        class MemoryStatusEx(ctypes.Structure):
            _fields_ = [
                ("dwLength", ctypes.c_ulong),
                ("dwMemoryLoad", ctypes.c_ulong),
                ("ullTotalPhys", ctypes.c_ulonglong),
                ("ullAvailPhys", ctypes.c_ulonglong),
                ("ullTotalPageFile", ctypes.c_ulonglong),
                ("ullAvailPageFile", ctypes.c_ulonglong),
                ("ullTotalVirtual", ctypes.c_ulonglong),
                ("ullAvailVirtual", ctypes.c_ulonglong),
                ("ullAvailExtendedVirtual", ctypes.c_ulonglong),
            ]

        status = MemoryStatusEx()
        status.dwLength = ctypes.sizeof(MemoryStatusEx)
        if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(status)):
            total, available = status.ullTotalPhys, status.ullAvailPhys
            used, percent_used = total - available, status.dwMemoryLoad
            source = "Win32"
    elif platform.system() == "Linux":
        info: dict[str, int] = {}
        try:
            for line in Path("/proc/meminfo").read_text(encoding="utf-8").splitlines():
                parts = line.split(":")
                if len(parts) == 2:
                    value = re.search(r"\d+", parts[1])
                    if value:
                        info[parts[0]] = int(value.group()) * 1024
            total = info.get("MemTotal")
            available = info.get("MemAvailable", info.get("MemFree"))
            if total is not None and available is not None:
                used, free = total - available, available
                percent_used = (used / total) * 100
            swap_total = info.get("SwapTotal")
            swap_used = (info.get("SwapTotal", 0) - info.get("SwapFree", 0)) or None
            source = "/proc/meminfo"
        except OSError:
            pass
    elif platform.system() == "Darwin":
        out = run_command(["sysctl", "-n", "hw.memsize"])
        if out.isdigit():
            total = int(out)
            source = "sysctl"

    hardware = get_ram_hardware()
    return {
        "ramTotal": format_bytes(total),
        "ramTotalGB": format_gb(total),
        "ramAvailable": format_bytes(available),
        "ramAvailableGB": format_gb(available),
        "ramUsed": format_bytes(used),
        "ramUsedGB": format_gb(used),
        "ramFree": format_bytes(free),
        "ramFreeGB": format_gb(free),
        "ramPercent": f"{percent_used:.1f}%" if percent_used is not None else "N/A",
        "ramType": hardware["ramType"],
        "ramSpeed": hardware["ramSpeed"],
        "ramFormFactor": hardware["ramFormFactor"],
        "ramSlots": hardware["ramSlots"],
        "moduleNames": hardware["moduleNames"],
        "modules": hardware["modules"],
        "hardwareSource": hardware["source"],
        "swapTotal": format_bytes(swap_total),
        "swapTotalGB": format_gb(swap_total),
        "swapUsed": format_bytes(swap_used),
        "swapUsedGB": format_gb(swap_used),
        "swapPercent": f"{swap_percent:.1f}%" if swap_percent is not None else "N/A",
        "memorySource": source,
    }


def get_storage_specs() -> dict[str, Any]:
    partitions: list[dict[str, str]] = []
    read_bytes = write_bytes = read_count = write_count = None
    seen_devices: set[str] = set()
    drive_total = drive_used = drive_free = 0

    if psutil is not None:
        for part in safe(psutil.disk_partitions, []):
            usage = safe(lambda p=part: psutil.disk_usage(p.mountpoint), None)
            if usage:
                partitions.append(
                    {
                        "device": part.device,
                        "mount": part.mountpoint,
                        "fstype": part.fstype or "N/A",
                        "total": format_bytes(usage.total),
                        "used": format_bytes(usage.used),
                        "free": format_bytes(usage.free),
                        "totalGB": format_gb(usage.total),
                        "usedGB": format_gb(usage.used),
                        "freeGB": format_gb(usage.free),
                        "percent": f"{usage.percent:.1f}%",
                    }
                )
                if part.device not in seen_devices:
                    seen_devices.add(part.device)
                    drive_total += usage.total
                    drive_used += usage.used
                    drive_free += usage.free
        io = safe(psutil.disk_io_counters, None)
        if io:
            read_bytes, write_bytes = format_gb(io.read_bytes), format_gb(io.write_bytes)
            read_count, write_count = io.read_count, io.write_count

    home = os.path.expanduser("~")
    disk = safe(lambda: shutil.disk_usage(home), None)
    return {
        "homePath": home,
        "total": format_bytes(disk.total) if disk else "N/A",
        "used": format_bytes(disk.used) if disk else "N/A",
        "free": format_bytes(disk.free) if disk else "N/A",
        "totalGB": format_gb(disk.total) if disk else "N/A",
        "usedGB": format_gb(disk.used) if disk else "N/A",
        "freeGB": format_gb(disk.free) if disk else "N/A",
        "percent": percent(disk.used, disk.total) if disk else "N/A",
        "driveCount": len(seen_devices) if seen_devices else (1 if disk else 0),
        "allDrivesTotalGB": format_gb(drive_total) if seen_devices else "N/A",
        "allDrivesUsedGB": format_gb(drive_used) if seen_devices else "N/A",
        "allDrivesFreeGB": format_gb(drive_free) if seen_devices else "N/A",
        "allDrivesPercent": percent(drive_used, drive_total) if seen_devices else "N/A",
        "partitions": partitions,
        "readGB": read_bytes or "N/A",
        "writeGB": write_bytes or "N/A",
        "readCount": read_count if read_count is not None else "N/A",
        "writeCount": write_count if write_count is not None else "N/A",
    }


def get_local_ip() -> str:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            sock.connect(("8.8.8.8", 80))
            return sock.getsockname()[0]
    except OSError:
        return "Unavailable"


def get_network_specs() -> dict[str, Any]:
    net: dict[str, Any] = {
        "ip": "Fetching...",
        "isp": "Unknown",
        "asn": "Unknown",
        "city": "Unknown",
        "region": "Unknown",
        "country": "Unknown",
        "postal": "Unknown",
        "latitude": "N/A",
        "longitude": "N/A",
        "timezone": "Unknown",
        "localIp": get_local_ip(),
        "hostname": socket.gethostname(),
        "interfaces": [],
        "bytesSent": "N/A",
        "bytesRecv": "N/A",
        "packetsSent": "N/A",
        "packetsRecv": "N/A",
        "errors": "N/A",
        "drops": "N/A",
        "connections": "N/A",
    }

    if psutil is not None:
        for name, addrs in safe(psutil.net_if_addrs, {}).items():
            stats = safe(lambda n=name: psutil.net_if_stats().get(n), None)
            ipv4 = next((a.address for a in addrs if a.family == socket.AF_INET), "N/A")
            ipv6 = next((a.address for a in addrs if a.family == socket.AF_INET6), "N/A")
            mac = next((a.address for a in addrs if getattr(a, "family", None) == psutil.AF_LINK), "N/A")
            net["interfaces"].append(
                {
                    "name": name,
                    "mac": mac or "N/A",
                    "ipv4": ipv4 or "N/A",
                    "ipv6": ipv6 or "N/A",
                    "status": "UP" if stats and stats.isup else ("DOWN" if stats else "N/A"),
                    "speed": f"{stats.speed} Mbps" if stats and stats.speed else "N/A",
                    "duplex": stats.duplex.name if stats and hasattr(stats.duplex, "name") else "N/A",
                    "mtu": stats.mtu if stats else "N/A",
                }
            )
        io = safe(psutil.net_io_counters, None)
        if io:
            net.update(
                {
                    "bytesSent": format_bytes(io.bytes_sent),
                    "bytesRecv": format_bytes(io.bytes_recv),
                    "packetsSent": io.packets_sent,
                    "packetsRecv": io.packets_recv,
                    "errors": (io.errin or 0) + (io.errout or 0),
                    "drops": (io.dropin or 0) + (io.dropout or 0),
                }
            )
        conns = safe(lambda: len(psutil.net_connections(kind="inet")), None)
        if conns is not None:
            net["connections"] = conns

    try:
        request = urllib.request.Request(
            "https://ipapi.co/json/",
            headers={"User-Agent": f"System-Probe/{VERSION}"},
        )
        with urllib.request.urlopen(request, timeout=5) as response:
            data = json.loads(response.read().decode("utf-8"))
        net.update(
            {
                "ip": data.get("ip") or "Unknown",
                "isp": data.get("org") or "Unknown",
                "asn": data.get("asn") or "Unknown",
                "city": data.get("city") or "Unknown",
                "region": data.get("region") or "Unknown",
                "country": data.get("country_name") or "Unknown",
                "postal": data.get("postal") or "Unknown",
                "latitude": str(data.get("latitude") or "N/A"),
                "longitude": str(data.get("longitude") or "N/A"),
                "timezone": data.get("timezone") or "Unknown",
            }
        )
    except (OSError, ValueError, TimeoutError):
        net["ip"] = "Error fetching IP"
    return net


def battery_trend(pct: float) -> tuple[str, float | None]:
    """Estimate charge/discharge rate from successive level samples."""
    global _LAST_BATTERY_SAMPLE
    now = time.time()
    rate: float | None = None
    if _LAST_BATTERY_SAMPLE:
        delta_min = (now - _LAST_BATTERY_SAMPLE["time"]) / 60
        delta_pct = pct - _LAST_BATTERY_SAMPLE["level"]
        if delta_min >= 0.05 and abs(delta_pct) >= 0.05:
            rate = delta_pct / delta_min
        else:
            rate = _LAST_BATTERY_SAMPLE["rate"]
    _LAST_BATTERY_SAMPLE = {"level": pct, "time": now, "rate": rate}
    rate_str = f"{rate:+.2f} %/min" if rate is not None else "Collecting trend (30s sampling)"
    return rate_str, rate


def build_battery_report(
    pct: float,
    charging: bool,
    os_charge_seconds: float | None,
    os_discharge_seconds: float | None,
    status: str,
    source: str,
    voltage: str = "N/A",
    energy_full: str = "N/A",
    energy_now: str = "N/A",
    power_draw: str = "N/A",
) -> dict[str, Any]:
    rate_str, rate = battery_trend(pct)
    est_seconds = (
        ((100 - pct) / rate if rate > 0 else pct / abs(rate)) * 60
        if rate is not None and abs(rate) >= 0.02
        else None
    )
    os_seconds = os_charge_seconds if charging else os_discharge_seconds
    os_time = duration(os_seconds) if os_seconds is not None and os_seconds >= 0 else "Not exposed"
    est_time = f"~{duration(est_seconds)} (est.)" if est_seconds is not None else "N/A"
    use_trend = os_time == "Not exposed" and est_seconds is not None
    primary_time = est_time if use_trend else (os_time if os_seconds is not None else "N/A")
    estimate_source = (
        "Estimated from level trend"
        if use_trend
        else ("OS API + level trend" if est_seconds is not None else source)
    )
    power_state = "Full / Plugged In" if charging and pct >= 99.5 else ("Charging" if charging else "On Battery")

    return {
        "level": f"{round(pct)}%",
        "rawLevel": f"{pct:.1f}%",
        "powerState": power_state,
        "charging": "Yes" if charging else "No",
        "status": status,
        "timeToFull": primary_time if charging else "N/A",
        "timeRemaining": primary_time if not charging else "N/A",
        "osTimeToFull": duration(os_charge_seconds) if os_charge_seconds is not None else "Not exposed",
        "osTimeRemaining": duration(os_discharge_seconds) if os_discharge_seconds is not None else "Not exposed",
        "chargeRate": rate_str,
        "estimateSource": estimate_source,
        "voltage": voltage,
        "energyFull": energy_full,
        "energyNow": energy_now,
        "powerDraw": power_draw,
        "apiSource": source,
        "supported": True,
    }


def unsupported_battery() -> dict[str, Any]:
    return {
        "level": "N/A",
        "rawLevel": "N/A",
        "powerState": "Unavailable",
        "charging": "N/A",
        "status": "N/A",
        "timeToFull": "N/A",
        "timeRemaining": "N/A",
        "osTimeToFull": "N/A",
        "osTimeRemaining": "N/A",
        "chargeRate": "N/A",
        "estimateSource": "Battery API unavailable",
        "voltage": "N/A",
        "energyFull": "N/A",
        "energyNow": "N/A",
        "powerDraw": "N/A",
        "apiSource": "N/A",
        "supported": False,
    }


def get_battery_specs() -> dict[str, Any]:
    if psutil is not None:
        battery = safe(psutil.sensors_battery, None)
        if battery is not None:
            secs = battery.secsleft
            valid_secs = secs if isinstance(secs, (int, float)) and secs >= 0 and secs != psutil.POWER_TIME_UNLIMITED and secs != psutil.POWER_TIME_UNKNOWN else None
            charging = bool(battery.power_plugged)
            return build_battery_report(
                pct=float(battery.percent),
                charging=charging,
                os_charge_seconds=valid_secs if charging else None,
                os_discharge_seconds=valid_secs if not charging else None,
                status="Plugged In" if charging else "On Battery",
                source="psutil.sensors_battery",
            )
        return unsupported_battery()

    system = platform.system()
    if system == "Linux":
        base = Path("/sys/class/power_supply/BAT0")
        if base.is_dir():
            try:
                level = float((base / "capacity").read_text(encoding="utf-8").strip())
                state = (base / "status").read_text(encoding="utf-8").strip().lower()
                charging = state == "charging"

                def sys_int(filename: str) -> float | None:
                    path = base / filename
                    return float(path.read_text(encoding="utf-8").strip()) if path.is_file() else None

                energy_full = sys_int("energy_full") or sys_int("energy_full_uWh")
                energy_now = sys_int("energy_now") or sys_int("energy_now_uWh")
                power = sys_int("power_now") or sys_int("power_now_uW")
                voltage = sys_int("voltage_now")
                charge_sec = discharge_sec = None
                if power and power > 0 and energy_full:
                    if energy_now is not None:
                        if charging:
                            charge_sec = max(0.0, (energy_full - energy_now) / power * 3600)
                        else:
                            discharge_sec = energy_now / power * 3600
                return build_battery_report(
                    pct=level,
                    charging=charging,
                    os_charge_seconds=charge_sec,
                    os_discharge_seconds=discharge_sec,
                    status=state.title(),
                    source="/sys/class/power_supply",
                    voltage=f"{voltage / 1_000_000:.2f} V" if voltage else "N/A",
                    energy_full=format_bytes(energy_full / 1_000_000) if energy_full else "N/A",
                    energy_now=format_bytes(energy_now / 1_000_000) if energy_now else "N/A",
                    power_draw=f"{power / 1_000_000:.2f} W" if power else "N/A",
                )
            except (OSError, ValueError):
                return unsupported_battery()
    elif system == "Windows":
        raw = run_command(
            [
                "powershell",
                "-NoProfile",
                "-Command",
                "Get-CimInstance Win32_Battery | Select-Object EstimatedChargeRemaining,EstimatedTimeRemaining,EstimatedRunTime,BatteryStatus,Voltage | ConvertTo-Json -Compress",
            ]
        )
        try:
            data = json.loads(raw)
            if isinstance(data, dict):
                data = [data]
            if data:
                item = data[0]
                level = float(item.get("EstimatedChargeRemaining") or 0)
                status_code = item.get("BatteryStatus")
                charging = status_code != 1
                minutes = item.get("EstimatedTimeRemaining")
                runtime = item.get("EstimatedRunTime")
                valid_minutes = minutes if isinstance(minutes, (int, float)) and 0 < minutes < 100000 else None
                valid_runtime = runtime if isinstance(runtime, (int, float)) and 0 < runtime < 100000 else None
                voltage = item.get("Voltage")
                return build_battery_report(
                    pct=level,
                    charging=charging,
                    os_charge_seconds=None,
                    os_discharge_seconds=(valid_minutes or valid_runtime) * 60 if not charging else None,
                    status="Charging" if charging else "Discharging",
                    source="Win32_Battery (CIM)",
                    voltage=f"{voltage / 1000:.2f} V" if isinstance(voltage, (int, float)) and voltage else "N/A",
                )
        except (json.JSONDecodeError, TypeError, ValueError):
            pass
    return unsupported_battery()


def get_status_specs(network: dict[str, Any], storage: dict[str, Any], memory: dict[str, Any]) -> dict[str, Any]:
    boot = psutil.boot_time() if psutil is not None else BOOT_TIME
    temps: list[str] = []
    fans: list[str] = []
    temp_fn = getattr(psutil, "sensors_temperatures", None) if psutil is not None else None
    fan_fn = getattr(psutil, "sensors_fans", None) if psutil is not None else None
    if temp_fn is not None:
        for chip, entries in safe(temp_fn, {}).items():
            for entry in entries:
                label = entry.label or chip
                value = f"{entry.current:.1f}C" if entry.current is not None else "N/A"
                temps.append(f"{label}: {value}")
    if fan_fn is not None:
        for chip, entries in safe(fan_fn, {}).items():
            for entry in entries:
                label = entry.label or chip
                fans.append(f"{label}: {entry.current} RPM")

    return {
        "localTime": datetime.datetime.now().astimezone().strftime("%Y-%m-%d %H:%M:%S %Z"),
        "utcTime": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"),
        "timezone": datetime.datetime.now().astimezone().tzname() or "Unknown",
        "bootTime": datetime.datetime.fromtimestamp(boot).strftime("%Y-%m-%d %H:%M:%S"),
        "uptime": duration(time.time() - boot),
        "cpuLoad": cpu_percent(),
        "ramPercent": memory["ramPercent"],
        "diskPercent": storage["percent"],
        "processes": len(psutil.pids()) if psutil is not None else "N/A",
        "threads": safe(lambda: sum(p.num_threads() for p in psutil.process_iter(["num_threads"])), "N/A") if psutil is not None else "N/A",
        "online": network["ip"] not in ("Error fetching IP", "Fetching..."),
        "collector": "psutil" if psutil is not None else "Python stdlib",
        "temperatures": ", ".join(temps) if temps else "N/A",
        "fans": ", ".join(fans) if fans else "N/A",
    }


def get_system_specs() -> dict[str, Any]:
    memory = get_memory_specs()
    storage = get_storage_specs()
    network = get_network_specs()
    status = get_status_specs(network, storage, memory)
    return {
        "version": VERSION,
        "compute": get_compute_specs(),
        "memory": memory,
        "storage": storage,
        "network": network,
        "location": {
            "status": "IP GEO" if status["online"] else "Unavailable",
            "city": network["city"],
            "region": network["region"],
            "country": network["country"],
            "postal": network["postal"],
            "latitude": network["latitude"],
            "longitude": network["longitude"],
            "timezone": network["timezone"],
        },
        "battery": get_battery_specs(),
        "status": status,
    }


class Handler(BaseHTTPRequestHandler):
    def _send(self, status: int, content: bytes, content_type: str) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(content)

    def _send_file(self, filename: str, content_type: str) -> None:
        path = STATIC_DIR / filename
        if not path.is_file():
            self._send(404, b"Not Found", "text/plain; charset=utf-8")
            return
        self._send(200, path.read_bytes(), content_type)

    def do_GET(self) -> None:
        route = self.path.split("?", 1)[0]
        if route in ("/", "/index.html"):
            self._send_file("index.html", "text/html; charset=utf-8")
        elif route == "/style.css":
            self._send_file("style.css", "text/css; charset=utf-8")
        elif route == "/app.js":
            self._send_file("app.js", "application/javascript; charset=utf-8")
        elif route == "/manifest.webmanifest":
            self._send_file("manifest.webmanifest", "application/manifest+json; charset=utf-8")
        elif route == "/sw.js":
            self._send_file("sw.js", "application/javascript; charset=utf-8")
        elif route == "/icon-192.png":
            self._send_file("icon-192.png", "image/png")
        elif route == "/icon-512.png":
            self._send_file("icon-512.png", "image/png")
        elif route == "/api/specs":
            payload = json.dumps(get_system_specs()).encode("utf-8")
            self._send(200, payload, "application/json; charset=utf-8")
        elif route == "/api/battery":
            payload = json.dumps(get_battery_specs()).encode("utf-8")
            self._send(200, payload, "application/json; charset=utf-8")
        else:
            self._send(404, b"Not Found", "text/plain; charset=utf-8")

    def log_message(self, format: str, *args: Any) -> None:
        sys.stderr.write("[system-probe] " + (format % args) + "\n")


def main() -> None:
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    url = f"http://{HOST}:{PORT}/"
    print(f">> SYSTEM_PROBE_v{VERSION} [PYTHON]")
    print(f">> Serving at {url} (Press Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n>> Shutting down...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
