#!/usr/bin/env python3
"""Build Intel-iGPU-FrameBuffer.json from local plists + canonical data"""
import plistlib, glob, os, json, re, base64, time
from collections import defaultdict
from urllib.request import Request, urlopen

TOKEN = os.environ.get("GITHUB_TOKEN", "")
BASE  = "/sessions/pensive-magical-faraday/mnt/HackintoshUI/EFI-Collection"
OUT   = "/sessions/pensive-magical-faraday/mnt/HackintoshUI/Intel-iGPU-FrameBuffer.json"

def to_hex(v):
    if isinstance(v, bytes): return '0x' + v.hex()
    if isinstance(v, int): return hex(v)
    if isinstance(v, bool): return int(v)
    return v

def extract_igpu(path):
    try:
        with open(path, 'rb') as f: pl = plistlib.load(f)
        dp = pl.get('DeviceProperties', {}).get('Add', {})
        pci = dp.get('PciRoot(0x0)/Pci(0x2,0x0)', {})
        if not pci: return None
        r = {k: to_hex(v) for k,v in pci.items()}
        return r if ('AAPL,ig-platform-id' in r or 'AAPL,snb-platform-id' in r) else None
    except: return None

def detect_cpu(fn):
    fn = fn.lower()
    for p in [r'(i[3579]-10\d{3}[a-z0-9]{0,3})',r'(i[3579]-9\d{3}[a-z0-9]{0,3})',
              r'(i[3579]-8\d{3}[a-z0-9]{0,3})',r'(i[3579]-7\d{3}[a-z0-9]{0,3})',
              r'(i[3579]-6\d{3}[a-z0-9]{0,3})',r'(i[3579]-5\d{3}[a-z0-9]{0,3})',
              r'(i[3579]-4\d{3}[a-z0-9]{0,3})',r'(i[3579]-3\d{3}[a-z0-9]{0,3})',
              r'(i[3579]-2\d{3}[a-z0-9]{0,3})']:
        m = re.search(p, fn)
        if m: return m.group(1)
    return None

# ── Full CPU→iGPU table ────────────────────────────────────────────────
CPUS = {
    # 2nd gen Sandy Bridge (HD 2000/3000)
    "i3-2100":"HD3000","i3-2120":"HD3000","i3-2125":"HD3000","i3-2130":"HD3000",
    "i5-2300":"HD3000","i5-2310":"HD3000","i5-2320":"HD3000","i5-2380":"HD3000",
    "i5-2400":"HD3000","i5-2500":"HD3000","i5-2500k":"HD3000",
    "i7-2600":"HD3000","i7-2600k":"HD3000","i7-2700k":"HD3000",
    "i3-2310m":"HD3000","i5-2410m":"HD3000","i5-2520m":"HD3000",
    "i5-2540m":"HD3000","i7-2620m":"HD3000","i7-2630qm":"HD3000",
    # 3rd gen Ivy Bridge (HD 4000)
    "i3-3220":"HD4000","i3-3225":"HD4000","i3-3240":"HD4000",
    "i5-3330":"HD4000","i5-3450":"HD4000","i5-3470":"HD4000",
    "i5-3570":"HD4000","i5-3570k":"HD4000",
    "i7-3770":"HD4000","i7-3770k":"HD4000","i7-3770s":"HD4000",
    "i3-3110m":"HD4000","i3-3120m":"HD4000",
    "i5-3210m":"HD4000","i5-3230m":"HD4000","i5-3320m":"HD4000",
    "i5-3360m":"HD4000","i5-3380m":"HD4000",
    "i5-3427u":"HD4000","i5-3437u":"HD4000",
    "i7-3520m":"HD4000","i7-3540m":"HD4000",
    "i7-3610qm":"HD4000","i7-3630qm":"HD4000","i7-3720qm":"HD4000",
    # 4th gen Haswell
    "i3-4130":"HD4400","i3-4150":"HD4400","i3-4160":"HD4400","i3-4170":"HD4400",
    "i5-4430":"HD4600","i5-4460":"HD4600","i5-4570":"HD4600",
    "i5-4590":"HD4600","i5-4670":"HD4600","i5-4670k":"HD4600",
    "i7-4770":"HD4600","i7-4770k":"HD4600","i7-4790":"HD4600","i7-4790k":"HD4600",
    "i3-4000m":"HD4600","i3-4100m":"HD4600",
    "i5-4200m":"HD4600","i5-4200u":"HD4400","i5-4210u":"HD4400",
    "i5-4258u":"IrisPro5200","i5-4278u":"IrisPro5200",
    "i5-4300u":"HD4400","i5-4310u":"HD4400",
    "i7-4500u":"HD4400","i7-4510u":"HD4400",
    "i7-4700hq":"HD4600","i7-4700mq":"HD4600",
    "i7-4710hq":"HD4600","i7-4720hq":"HD4600",
    "i7-4750hq":"IrisPro5200","i7-4850hq":"IrisPro5200","i7-4950hq":"IrisPro5200",
    "i7-4800mq":"HD4600","i7-4870hq":"IrisPro5200",
    # 5th gen Broadwell
    "i3-5010u":"HD5500","i3-5015u":"HD5500","i3-5020u":"HD5500",
    "i5-5200u":"HD5500","i5-5250u":"HD6000","i5-5257u":"Iris6100",
    "i5-5287u":"Iris6100","i5-5300u":"HD5500",
    "i7-5500u":"HD5500","i7-5550u":"HD6000","i7-5557u":"IrisPro6200",
    "i7-5600u":"HD5500","i7-5650u":"HD6000",
    "i7-5700hq":"IrisPro6200","i7-5750hq":"IrisPro6200",
    "i7-5775c":"IrisPro6200","i7-5775r":"IrisPro6200",
    # 6th gen Skylake
    "i3-6100":"HD530","i3-6300":"HD530","i3-6320":"HD530",
    "i5-6400":"HD530","i5-6500":"HD530","i5-6600":"HD530","i5-6600k":"HD530",
    "i7-6700":"HD530","i7-6700k":"HD530",
    "i3-6006u":"HD520","i3-6100u":"HD520","i3-6167u":"HD520",
    "i5-6200u":"HD520","i5-6260u":"Iris540","i5-6267u":"Iris550",
    "i5-6300hq":"HD530","i5-6300u":"HD520","i5-6350hq":"HD530",
    "i7-6500u":"HD520","i7-6560u":"Iris550","i7-6567u":"Iris550",
    "i7-6600u":"HD520","i7-6700hq":"HD530","i7-6700t":"HD530",
    "i7-6820hq":"HD530",
    # 7th gen Kaby Lake
    "i3-7100":"HD630","i3-7300":"HD630","i3-7320":"HD630","i3-7350k":"HD630",
    "i5-7400":"HD630","i5-7500":"HD630","i5-7600":"HD630","i5-7600k":"HD630",
    "i7-7700":"HD630","i7-7700k":"HD630","i7-7700t":"HD630",
    "i3-7020u":"HD620","i3-7100u":"HD620","i3-7130u":"HD620",
    "i5-7200u":"HD620","i5-7260u":"Iris640","i5-7267u":"Iris650",
    "i5-7300hq":"HD630","i5-7300u":"HD620",
    "i7-7500u":"HD620","i7-7560u":"Iris640","i7-7567u":"Iris650",
    "i7-7600u":"HD620","i7-7700hq":"HD630","i7-7820hq":"HD630",
    # 8th gen Coffee Lake desktop
    "i3-8100":"UHD630","i3-8300":"UHD630","i3-8350k":"UHD630",
    "i5-8400":"UHD630","i5-8500":"UHD630","i5-8600":"UHD630","i5-8600k":"UHD630",
    "i7-8700":"UHD630","i7-8700k":"UHD630","i7-8086k":"UHD630",
    # 8th gen mobile (Whiskey Lake / Coffee Lake H)
    "i3-8130u":"UHD620","i5-8250u":"UHD620","i5-8265u":"UHD620",
    "i5-8300h":"UHD630","i7-8550u":"UHD620","i7-8565u":"UHD620",
    "i7-8700b":"UHD630","i7-8750h":"UHD630","i7-8850h":"UHD630",
    # 9th gen
    "i3-9100":"UHD630","i3-9100f":"UHD630","i3-9300":"UHD630","i3-9350k":"UHD630",
    "i5-9400":"UHD630","i5-9400f":"UHD630","i5-9500":"UHD630",
    "i5-9600":"UHD630","i5-9600k":"UHD630","i5-9600kf":"UHD630",
    "i7-9700":"UHD630","i7-9700k":"UHD630","i7-9700kf":"UHD630",
    "i9-9900":"UHD630","i9-9900k":"UHD630","i9-9900kf":"UHD630","i9-9900ks":"UHD630",
    # 10th gen Comet Lake
    "i3-10100":"UHD630","i3-10100f":"UHD630","i3-10300":"UHD630",
    "i5-10400":"UHD630","i5-10400f":"UHD630","i5-10500":"UHD630",
    "i5-10600":"UHD630","i5-10600k":"UHD630","i5-10600kf":"UHD630",
    "i7-10700":"UHD630","i7-10700k":"UHD630","i7-10700kf":"UHD630",
    "i9-10900":"UHD630","i9-10900k":"UHD630","i9-10900kf":"UHD630",
    "i3-10110u":"UHD620","i5-10210u":"UHD620","i7-10510u":"UHD620",
    "i5-10300h":"UHD630","i7-10750h":"UHD630","i7-10875h":"UHD630",
}

# ── Canonical / known-good framebuffer data (from Dortania + WEG docs) ──
CANONICAL = {
    # Sandy Bridge — uses AAPL,snb-platform-id
    "HD3000": {
        "note": "Intel HD 3000 - Sandy Bridge (2nd gen). Desktop: 0x00030010, Mobile: 0x00010000",
        "AAPL,snb-platform-id": "0x00030010",
        "_mobile_variant": {"AAPL,snb-platform-id": "0x00010000"}
    },
    # Ivy Bridge
    "HD4000": {
        "note": "Intel HD 4000 - Ivy Bridge (3rd gen). Desktop ig-platform-id: 0x0166000a, Mobile: 0x01620005",
        "AAPL,ig-platform-id": "0x0166000a",
        "device-id": "0x01660000",
        "_mobile_variant": {"AAPL,ig-platform-id": "0x01620005", "device-id": "0x01620000"}
    },
    "HD2500": {
        "note": "Intel HD 2500 - Ivy Bridge (3rd gen). Desktop headless: 0x01660003",
        "AAPL,ig-platform-id": "0x01660003",
        "device-id": "0x01660000"
    },
    # Haswell
    "HD4400": {
        "note": "Intel HD 4400 - Haswell mobile (4th gen)",
        "AAPL,ig-platform-id": "0x0a260006",
        "device-id": "0x04120000"
    },
    "HD4600": {
        "note": "Intel HD 4600 - Haswell desktop/mobile (4th gen). Desktop: 0x0d220003",
        "AAPL,ig-platform-id": "0x0d220003",
        "device-id": "0x04120000",
        "_mobile_variant": {"AAPL,ig-platform-id": "0x04120004", "device-id": "0x04120000"}
    },
    "IrisPro5200": {
        "note": "Intel Iris Pro 5200 - Haswell (4th gen). MacBook Pro 2013-2014",
        "AAPL,ig-platform-id": "0x0d260009",
        "device-id": "0x04260000"
    },
    # Broadwell
    "HD5500": {
        "note": "Intel HD 5500 - Broadwell mobile (5th gen)",
        "AAPL,ig-platform-id": "0x16160000",
        "device-id": "0x16160000",
        "_alt": {"AAPL,ig-platform-id": "0x16220007"}
    },
    "HD6000": {
        "note": "Intel HD 6000 - Broadwell mobile (5th gen, Core M / U-series)",
        "AAPL,ig-platform-id": "0x16260006",
        "device-id": "0x16260000"
    },
    "Iris6100": {
        "note": "Intel Iris 6100 - Broadwell mobile (5th gen)",
        "AAPL,ig-platform-id": "0x16260008",
        "device-id": "0x162B0000"
    },
    "IrisPro6200": {
        "note": "Intel Iris Pro 6200 - Broadwell (5th gen, iMac / MacBook Pro)",
        "AAPL,ig-platform-id": "0x16260008",
        "device-id": "0x16260000"
    },
    # Skylake
    "HD530": {
        "note": "Intel HD 530 - Skylake desktop (6th gen)",
        "AAPL,ig-platform-id": "0x19120000",
        "device-id": "0x19120000"
    },
    "HD520": {
        "note": "Intel HD 520 - Skylake mobile (6th gen)",
        "AAPL,ig-platform-id": "0x19160000",
        "device-id": "0x19160000"
    },
    "Iris540": {
        "note": "Intel Iris 540 - Skylake mobile (6th gen, Core i5-6260U)",
        "AAPL,ig-platform-id": "0x19260000",
        "device-id": "0x19260000"
    },
    "Iris550": {
        "note": "Intel Iris 550 - Skylake mobile (6th gen, Core i7-6560U/6567U)",
        "AAPL,ig-platform-id": "0x19160000",
        "device-id": "0x19160000"
    },
    # Kaby Lake
    "HD630": {
        "note": "Intel HD 630 - Kaby Lake desktop (7th gen)",
        "AAPL,ig-platform-id": "0x59120000",
        "device-id": "0x59120000"
    },
    "HD620": {
        "note": "Intel HD 620 - Kaby Lake mobile (7th gen)",
        "AAPL,ig-platform-id": "0x591e0000",
        "device-id": "0x591e0000"
    },
    "Iris640": {
        "note": "Intel Iris Plus 640 - Kaby Lake mobile (7th gen, Core i5-7260U/i7-7560U)",
        "AAPL,ig-platform-id": "0x59160000",
        "device-id": "0x59160000"
    },
    "Iris650": {
        "note": "Intel Iris Plus 650 - Kaby Lake mobile (7th gen, Core i5-7267U/i7-7567U)",
        "AAPL,ig-platform-id": "0x59150000",
        "device-id": "0x59150000"
    },
    # Coffee Lake + Kaby Lake Refresh UHD 620/630
    "UHD630": {
        "note": "Intel UHD 630 - Coffee Lake desktop/mobile (8th-10th gen). Desktop: 0x3e9b0007",
        "AAPL,ig-platform-id": "0x3e9b0007",
        "device-id": "0x3e9b0000",
        "_mobile_variant": {
            "AAPL,ig-platform-id": "0x3e9b0000",
            "device-id": "0x3e9b0000"
        }
    },
    "UHD620": {
        "note": "Intel UHD 620 - Whiskey Lake / Kaby Lake Refresh mobile (8th-10th gen)",
        "AAPL,ig-platform-id": "0x3ea50004",
        "device-id": "0x3ea50000",
        "_alt": {
            "AAPL,ig-platform-id": "0x3e000000",
            "device-id": "0x3e000000"
        }
    },
}

# ── Scan local plists ─────────────────────────────────────────────────
all_files = glob.glob(BASE + '/**/*.plist', recursive=True)
local_by_cpu = {}   # cpu_name → (props, filename)
local_by_igpu = defaultdict(list)  # igpu_name → [(cpu, props)]

for fp in all_files:
    fn = os.path.basename(fp)
    if not fn.startswith('Intel-'): continue
    cpu = detect_cpu(fn)
    if not cpu or cpu not in CPUS: continue
    props = extract_igpu(fp)
    if not props: continue
    igpu = CPUS[cpu]
    if cpu not in local_by_cpu or len(props) > len(local_by_cpu[cpu][0]):
        local_by_cpu[cpu] = (props, fn)
    local_by_igpu[igpu].append((cpu, props))

print(f"Local scan: {len(local_by_cpu)} CPUs with iGPU props found")
print(f"iGPU types covered locally: {list(local_by_igpu.keys())}")

# ── Build final JSON ──────────────────────────────────────────────────
result = {}

for cpu, igpu in sorted(CPUS.items()):
    entry = {}

    # 1) use local plist if available for this exact CPU
    if cpu in local_by_cpu:
        props, src = local_by_cpu[cpu]
        entry = dict(props)
        entry['_igpu'] = igpu
        entry['_source'] = 'local:' + src[:50]

    # 2) use any other local config for same iGPU
    elif local_by_igpu.get(igpu):
        # pick the most complete one
        best = max(local_by_igpu[igpu], key=lambda x: len(x[1]))
        props = best[1]
        entry = dict(props)
        entry['_igpu'] = igpu
        entry['_source'] = f'same-igpu-local:{best[0]}'

    # 3) use canonical data
    elif igpu in CANONICAL:
        canon = {k:v for k,v in CANONICAL[igpu].items() if not k.startswith('_')}
        entry = dict(canon)
        entry.pop('note', None)
        entry['_igpu'] = igpu
        entry['_source'] = 'canonical'
        entry['_note'] = CANONICAL[igpu].get('note', '')

    else:
        entry = {'_igpu': igpu, '_source': 'missing', '_note': 'No config found'}

    # clean up internal fields for output
    output_entry = {k:v for k,v in entry.items() if not k.startswith('_')}
    # add metadata as comment-style keys
    output_entry['igpu'] = igpu

    result[cpu] = output_entry

# ── Save ──────────────────────────────────────────────────────────────
with open(OUT, 'w', encoding='utf-8') as f:
    json.dump(result, f, indent=2, ensure_ascii=False)

print(f"\nSaved {len(result)} CPU entries to Intel-iGPU-FrameBuffer.json")

# Stats
from_local = sum(1 for cpu in result if local_by_cpu.get(cpu))
from_igpu_share = sum(1 for cpu in result if cpu not in local_by_cpu and local_by_igpu.get(CPUS[cpu]))
from_canonical = sum(1 for cpu in result if cpu not in local_by_cpu and not local_by_igpu.get(CPUS[cpu]))
print(f"  From local plist (exact CPU): {from_local}")
print(f"  From same-iGPU local:         {from_igpu_share}")
print(f"  From canonical data:          {from_canonical}")

# Show sample
sample_cpu = 'i5-8600k'
if sample_cpu in result:
    print(f"\nSample ({sample_cpu}):")
    for k,v in result[sample_cpu].items():
        print(f"  {k}: {v}")
