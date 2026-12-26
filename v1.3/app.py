"""System-Probe v1.3 - Python edition.

A stdlib-only local HTTP dashboard that reports host hardware, memory, storage,
network and battery properties. Optional `psutil` enriches memory/battery data.
"""

from __future__ import annotations

import ctypes
import json
import os
import platform
import re
import shutil
import socket
import subprocess
import sys
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

VERSION = "1.3.0"
HOST = "127.0.0.1"
PORT = 8000
BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"

try:
    import psutil  # type: ignore[import-not-found]
except ImportError:
    psutil = None

_GPU_RENDERER: str | None = None


def format_bytes(num: float | int) -> str:
    if not num:
        return "0 Bytes"
    value = float(num)
    units = ["Bytes", "KB", "MB", "GB", "TB", "PB"]
    index = 0
    while value >= 1024 and index < len(units) - 1:
        value /= 1024
        index += 1
    return f"{value:.2f} {units[index]}"


def run_command(cmd: list[str], timeout: int = 5) -> str:
    try:
        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=timeout,
            check=False,
        )
        return result.stdout.strip()
    except (OSError, subprocess.SubprocessError):
        return ""


def detect_gpu() -> str:
    global _GPU_RENDERER
    if _GPU_RENDERER is not None:
        return _GPU_RENDERER

    system = platform.system()
    output = ""
    if system == "Windows":
        output = run_command(
            [
                "powershell",
                "-NoProfile",
                "-Command",
                "(Get-CimInstance Win32_VideoController).Name",
            ]
        )
        if not output:
            output = run_command(
                ["nvidia-smi", "--query-gpu=name", "--format=csv,noheader"]
            )
    elif system == "Darwin":
        output = run_command(["system_profiler", "SPDisplaysDataType"])
        match = re.search(r"Chipset:\s*(.+)", output)
        output = match.group(1).strip() if match else ""
    else:
        output = run_command(["lspci"])
        vga = [line for line in output.splitlines() if "VGA" in line or "3D controller" in line]
        output = "\n".join(vga)

    _GPU_RENDERER = " | ".join(line.strip() for line in output.splitlines() if line.strip()) or "Unknown GPU"
    return _GPU_RENDERER


def get_memory_specs() -> dict[str, Any]:
    total = available = None
    source = "N/A"

    if psutil is not None:
        vm = psutil.virtual_memory()
        total, available = vm.total, vm.available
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
            source = "/proc/meminfo"
        except OSError:
            pass
    elif platform.system() == "Darwin":
        out = run_command(["sysctl", "-n", "hw.memsize"])
        if out.isdigit():
            total = int(out)
            source = "sysctl"

    try:
        disk = shutil.disk_usage(os.path.expanduser("~"))
        disk_total, disk_used, disk_free = format_bytes(disk.total), format_bytes(disk.used), format_bytes(disk.free)
    except OSError:
        disk_total = disk_used = disk_free = "N/A"

    return {
        "ramTotal": format_bytes(total) if total is not None else "Unknown",
        "ramAvailable": format_bytes(available) if available is not None else "Unknown",
        "memorySource": source,
        "diskTotal": disk_total,
        "diskUsed": disk_used,
        "diskFree": disk_free,
    }


def get_battery_specs() -> dict[str, Any]:
    unsupported = {
        "level": "N/A",
        "charging": "N/A",
        "status": "N/A",
        "supported": False,
    }

    if psutil is not None:
        battery = psutil.sensors_battery()
        if battery is not None:
            return {
                "level": f"{round(battery.percent)}%",
                "charging": "Yes" if battery.power_plugged else "No",
                "status": "Plugged In" if battery.power_plugged else "On Battery",
                "supported": True,
            }
        return unsupported

    system = platform.system()
    if system == "Linux":
        base = Path("/sys/class/power_supply/BAT0")
        if base.is_dir():
            try:
                level = (base / "capacity").read_text(encoding="utf-8").strip()
                state = (base / "status").read_text(encoding="utf-8").strip()
                return {
                    "level": f"{level}%",
                    "charging": "Yes" if state.lower() == "charging" else "No",
                    "status": state,
                    "supported": True,
                }
            except OSError:
                return unsupported
    elif system == "Windows":
        raw = run_command(
            [
                "powershell",
                "-NoProfile",
                "-Command",
                "Get-CimInstance Win32_Battery | Select-Object EstimatedChargeRemaining,BatteryStatus | ConvertTo-Json -Compress",
            ]
        )
        try:
            data = json.loads(raw)
            if isinstance(data, dict):
                data = [data]
            if data:
                item = data[0]
                level = item.get("EstimatedChargeRemaining")
                charging = item.get("BatteryStatus") != 1
                return {
                    "level": f"{level}%" if level is not None else "Unknown",
                    "charging": "Yes" if charging else "No",
                    "status": "Charging" if charging else "Discharging",
                    "supported": True,
                }
        except (json.JSONDecodeError, TypeError):
            pass

    return unsupported


def get_local_ip() -> str:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            sock.connect(("8.8.8.8", 80))
            return sock.getsockname()[0]
    except OSError:
        return "Unavailable"


def get_network_specs() -> dict[str, Any]:
    net = {
        "ip": "Fetching...",
        "isp": "Unknown",
        "city": "Unknown",
        "country": "Unknown",
        "latitude": "N/A",
        "longitude": "N/A",
        "localIp": get_local_ip(),
        "hostname": socket.gethostname(),
    }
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
                "isp": data.get("org") or data.get("asn") or "Unknown",
                "city": data.get("city") or "Unknown",
                "country": data.get("country_name") or "Unknown",
                "latitude": str(data.get("latitude") or "N/A"),
                "longitude": str(data.get("longitude") or "N/A"),
            }
        )
    except (OSError, ValueError, TimeoutError):
        net["ip"] = "Error fetching IP"
    return net


def get_system_specs() -> dict[str, Any]:
    memory = get_memory_specs()
    network = get_network_specs()
    return {
        "version": VERSION,
        "compute": {
            "cores": os.cpu_count() or "Unknown",
            "system": platform.system(),
            "release": platform.release(),
            "architecture": platform.machine(),
            "platform": f"{platform.system()} {platform.machine()} ({platform.release()})",
            "gpuRenderer": detect_gpu(),
            "hostname": socket.gethostname(),
        },
        "memory": memory,
        "network": network,
        "location": {
            "status": "IP GEO" if network["ip"] not in ("Error fetching IP", "Fetching...") else "Unavailable",
            "city": network["city"],
            "country": network["country"],
            "latitude": network["latitude"],
            "longitude": network["longitude"],
        },
        "battery": get_battery_specs(),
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
        elif route == "/api/specs":
            payload = json.dumps(get_system_specs()).encode("utf-8")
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
