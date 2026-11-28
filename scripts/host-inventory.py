#!/usr/bin/env python3
"""Export a small, non-identifying Linux hardware snapshot for the 3D-View UI."""

from datetime import datetime, timezone
import json
from pathlib import Path
import re
import subprocess
import sys
from tempfile import NamedTemporaryFile


def read(path):
    try:
        return Path(path).read_text().strip()
    except OSError:
        return ''


def command(*args):
    try:
        result = subprocess.run(args, capture_output=True, text=True, timeout=3, check=True)
        return result.stdout.strip()
    except (OSError, subprocess.SubprocessError):
        return ''


def block_devices(*args):
    output = command('lsblk', '--json', '--bytes', *args)
    return json.loads(output)['blockdevices'] if output else []


def physical_disks(devices):
    for device in devices:
        if device['type'] == 'disk':
            yield device['name']
        yield from physical_disks(device.get('children', []))


def gpu_inventory():
    result = []
    for card in sorted(Path('/sys/class/drm').glob('card*')):
        if not re.fullmatch(r'card\d+', card.name) or not (card / 'device').exists():
            continue
        driver = card / 'device' / 'driver'
        if not driver.is_symlink():
            continue
        pci = (card / 'device').resolve().name
        if not re.fullmatch(r'[0-9a-f]{4}:[0-9a-f]{2}:[0-9a-f]{2}\.[0-7]', pci):
            continue
        label = command('lspci', '-s', pci, '-nn').partition(': ')[2]
        result.append({'model': label, 'driver': driver.resolve().name})
    return result


def main(output):
    cpu = read('/proc/cpuinfo')
    model = re.search(r'^model name\s*:\s*(.+)$', cpu, re.M)
    memory = re.search(r'^MemTotal:\s*(\d+)\s+kB$', read('/proc/meminfo'), re.M)
    root = command('findmnt', '--noheadings', '--raw', '--output', 'SOURCE', '--mountpoint', '/')
    root = root.split('[', 1)[0]
    system_disks = set(physical_disks(block_devices('--inverse', '--output', 'NAME,TYPE', root))) if root else set()
    disks = block_devices('--nodeps', '--output', 'NAME,SIZE,MODEL,ROTA,TYPE')
    data = {
        'sampledAt': datetime.now(timezone.utc).isoformat(),
        'vendor': read('/sys/class/dmi/id/sys_vendor'),
        'model': read('/sys/class/dmi/id/product_name'),
        'cpuModel': model[1] if model else '',
        'logicalCpus': len(re.findall(r'^processor\s*:', cpu, re.M)),
        'usableMemoryBytes': 1024 * int(memory[1]) if memory else 0,
        'gpus': gpu_inventory(),
        'disks': [{'model': disk['model'] or '', 'bytes': disk['size'], 'rotational': disk['rota'],
                   'system': disk['name'] in system_disks if system_disks else None}
                  for disk in disks if disk['type'] == 'disk'],
        'hdmi': [{'name': path.parent.name, 'status': status}
                 for path in sorted(Path('/sys/class/drm').glob('card*-HDMI-*/status'))
                 if (status := read(path)) in ('connected', 'disconnected', 'unknown')],
    }
    with NamedTemporaryFile(mode='w', dir=output.parent, delete=False) as file:
        try:
            json.dump(data, file)
            file.flush()
            Path(file.name).chmod(0o644)
            Path(file.name).replace(output)
        finally:
            Path(file.name).unlink(missing_ok=True)


if __name__ == '__main__':
    main(Path(sys.argv[1]))
