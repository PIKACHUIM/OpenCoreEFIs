#!/usr/bin/env python3
"""构建EFI数据库JSON - 把plist文件映射到GitHub仓库或EFIData本地文件"""
import os, re, json, glob
from collections import defaultdict

BASE    = "/sessions/pensive-magical-faraday/mnt/HackintoshUI"
COLLECT = f"{BASE}/EFI-Collection"
EFID    = f"{BASE}/EFIData"
LOG     = f"{COLLECT}/_log.json"
OUT     = f"{BASE}/EFI-Database.json"
SHARED_PREFIX = "https://shared.pika.net.cn/Sources/OSImages/MacOS/EFIData/"

def san(s):
    return re.sub(r'[<>:"/\\|?*\x00-\x1f]','_',str(s)).strip('._- ')[:45]

# ── Build reverse maps ────────────────────────────────────────────────
# GitHub: san(repo_name[:20]) → [owner/repo]
with open(LOG) as f:
    log = json.load(f)

gh_map = {}
for full in log['seen']:
    rn = full.split('/')[-1]
    gh_map.setdefault(san(rn[:20]), []).append(full)

# EFIData: san(archive_basename[:20]) → [relative_path]
efi_map = {}
for root, dirs, files in os.walk(EFID):
    for fname in files:
        low = fname.lower()
        if not any(low.endswith(e) for e in ['.zip','.rar','.7z','.tar.gz','.tgz']):
            continue
        base = fname
        for ext in ['.tar.gz','.tgz','.zip','.rar','.7z']:
            base = base.replace(ext,'').replace(ext.upper(),'')
        key = san(base[:20])
        rel = os.path.join(root, fname).replace(EFID + '/', '')
        efi_map.setdefault(key, []).append(rel)

print(f"GitHub repos mapped: {len(gh_map)}")
print(f"EFIData archives mapped: {len(efi_map)}")

# ── Category → (platform, generation) ────────────────────────────────
CAT_MAP = {
    'AMD-Zen1-Ryzen1000':   ('AMD', 'Zen1-Ryzen1000'),
    'AMD-Zen+-Ryzen2000':   ('AMD', 'Zen+-Ryzen2000'),
    'AMD-Zen2-Ryzen3000':   ('AMD', 'Zen2-Ryzen3000'),
    'AMD-Zen3-Ryzen5000':   ('AMD', 'Zen3-Ryzen5000'),
    'AMD-Zen4-Ryzen7000':   ('AMD', 'Zen4-Ryzen7000'),
    'Intel-2nd-SandyBridge':('Intel', '2nd-SandyBridge'),
    'Intel-3rd-IvyBridge':  ('Intel', '3rd-IvyBridge'),
    'Intel-4th-Haswell':    ('Intel', '4th-Haswell'),
    'Intel-5th-Broadwell':  ('Intel', '5th-Broadwell'),
    'Intel-6th-Skylake':    ('Intel', '6th-Skylake'),
    'Intel-7th-KabyLake':   ('Intel', '7th-KabyLake'),
    'Intel-8th-CoffeeLake': ('Intel', '8th-CoffeeLake'),
    'Intel-9th-CoffeeLake': ('Intel', '9th-CoffeeLake'),
    'Intel-10th-CometLake': ('Intel', '10th-CometLake'),
    'Intel-11th-RocketLake':('Intel', '11th-RocketLake'),
    'Intel-12th-AlderLake': ('Intel', '12th-AlderLake'),
    'Intel-13th-RaptorLake':('Intel', '13th-RaptorLake'),
    'Intel-Coffee-Lake':    ('Intel', 'Coffee-Lake'),
    'Intel-Comet-Lake':     ('Intel', 'Comet-Lake'),
    'Intel-Kaby-Lake':      ('Intel', 'Kaby-Lake'),
    'Intel-Skylake':        ('Intel', 'Skylake'),
    'Intel-Haswell':        ('Intel', 'Haswell'),
    'Intel-Ivy-Bridge':     ('Intel', 'Ivy-Bridge'),
    'Intel-Rocket-Lake':    ('Intel', 'Rocket-Lake'),
    'Intel-Alder-Lake':     ('Intel', 'Alder-Lake'),
    'Intel-Raptor-Lake':    ('Intel', 'Raptor-Lake'),
    'Intel-HEDT':           ('Intel', 'HEDT-X79-X99'),
    'Laptop-ASUS':          ('Laptop', 'ASUS'),
    'Laptop-Dell':          ('Laptop', 'Dell'),
    'Laptop-HP':            ('Laptop', 'HP'),
    'Laptop-Huawei-Xiaomi': ('Laptop', 'Huawei-Xiaomi'),
    'Laptop-Lenovo':        ('Laptop', 'Lenovo'),
    'Laptop-ThinkPad':      ('Laptop', 'ThinkPad'),
    'GPU-AMD-Polaris':      ('GPU', 'AMD-Polaris'),
    'GPU-AMD-RDNA1':        ('GPU', 'AMD-RDNA1'),
    'GPU-AMD-RDNA2':        ('GPU', 'AMD-RDNA2'),
    'GPU-AMD-Vega':         ('GPU', 'AMD-Vega'),
    'GPU-NVIDIA-Kepler':    ('GPU', 'NVIDIA-Kepler'),
    'ASRock-Desktop':       ('Intel', 'ASRock-Desktop'),
    'ASUS-Desktop':         ('Intel', 'ASUS-Desktop'),
    'Gigabyte-Desktop':     ('Intel', 'Gigabyte-Desktop'),
    'MSI-Desktop':          ('Intel', 'MSI-Desktop'),
}

# ── Scan plist files and build database ──────────────────────────────
db = {}
stats = {'github': 0, 'shared': 0, 'unknown': 0}

all_plists = glob.glob(COLLECT + '/**/*.plist', recursive=True)

for fp in sorted(all_plists):
    fn   = os.path.basename(fp)
    cat  = os.path.dirname(fp).split('/')[-1]
    if fn.startswith('_'): continue

    # Determine platform/generation from category
    platform, generation = CAT_MAP.get(cat, ('Unknown', cat))

    entry_base = {
        'name': fn,
        'category': cat,
    }

    # Extract suffix key
    if '__' in fn:
        suffix = fn.rsplit('__', 1)[1].replace('.plist', '')
    else:
        suffix = ''

    # Look up source
    if suffix and suffix in gh_map:
        repos = gh_map[suffix]
        entry_base['type'] = 'github'
        entry_base['addr'] = repos[0]  # primary match
        if len(repos) > 1:
            entry_base['addr_aliases'] = repos[1:]
        stats['github'] += 1
    elif suffix and suffix in efi_map:
        paths = efi_map[suffix]
        entry_base['type'] = 'shared'
        entry_base['addr'] = SHARED_PREFIX + paths[0]
        if len(paths) > 1:
            entry_base['addr_aliases'] = [SHARED_PREFIX + p for p in paths[1:]]
        stats['shared'] += 1
    else:
        entry_base['type'] = 'unknown'
        entry_base['addr'] = ''
        stats['unknown'] += 1

    # Insert into nested structure: db[platform][generation][filename]
    if platform not in db:
        db[platform] = {}
    if generation not in db[platform]:
        db[platform][generation] = {}
    db[platform][generation][fn] = entry_base

# ── Save ─────────────────────────────────────────────────────────────
with open(OUT, 'w', encoding='utf-8') as f:
    json.dump(db, f, indent=2, ensure_ascii=False)

total = sum(stats.values())
print(f"\n✅ 数据库已保存 → EFI-Database.json")
print(f"   总条目: {total}")
print(f"   github: {stats['github']} ({stats['github']/total*100:.1f}%)")
print(f"   shared: {stats['shared']} ({stats['shared']/total*100:.1f}%)")
print(f"   unknown: {stats['unknown']} ({stats['unknown']/total*100:.1f}%)")
print(f"\n平台分布:")
for plat, gens in sorted(db.items()):
    count = sum(len(v) for v in gens.values())
    print(f"  {plat:10s}: {count} 个文件, {len(gens)} 个分类")

# Show sample
print("\n示例条目:")
for plat in ['AMD', 'Intel', 'Laptop']:
    if plat in db:
        gen = list(db[plat].keys())[0]
        fn  = list(db[plat][gen].keys())[0]
        e   = db[plat][gen][fn]
        print(f"  {plat}/{gen}: {fn[:50]}...")
        print(f"    type={e['type']} addr={e['addr'][:60]}")
