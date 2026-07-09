#!/usr/bin/env python3
"""从EFIData解压并导入config.plist到EFI-Collection"""
import os, re, json, shutil, zipfile, tarfile, tempfile, sys, signal
import libarchive
from pathlib import Path
from collections import defaultdict

EFIDATA = "/sessions/pensive-magical-faraday/mnt/HackintoshUI/EFIData"
COLLECT = "/sessions/pensive-magical-faraday/mnt/HackintoshUI/EFI-Collection"
PROG    = "/sessions/pensive-magical-faraday/mnt/outputs/_efidata_progress.json"
TMPDIR  = "/sessions/pensive-magical-faraday/mnt/outputs/_tmp_efi"

os.makedirs(TMPDIR, exist_ok=True)
os.makedirs(COLLECT, exist_ok=True)

# ── Vendor mappings ──────────────────────────────────────────────────
CN_VENDOR = {
    '华硕': 'ASUS', '技嘉': 'Gigabyte', '微星': 'MSI', '华擎': 'ASRock',
    '七彩虹': 'Colorful', '联想': 'Lenovo', '惠普': 'HP', '戴尔': 'Dell',
    '华南': 'HuaNan', '英特尔': 'Intel', '铭瑄': 'MAXSUN', '昂达': 'ONDA',
    '映泰': 'Biostar', '精粤': 'Jingye', '影驰': 'Galaxy', '爱国者': 'Aigo',
    '圣旗': 'ShenQi', '尔英': 'ErYing', '脑科': 'NaoKe',
    '华为': 'Huawei', '小米': 'Xiaomi', '宏碁': 'Acer', '神舟': 'Hasee',
    '雷神': 'ThundeRobot', '雷蛇': 'Razer', '机械师': 'Machenike',
    '机械革命': 'MechRev', '荣耀': 'Honor', '红米': 'Redmi',
    '炫龙': 'XuanLong', '博本': 'BoBen', '富士通': 'Fujitsu',
    '微软': 'Microsoft', '京东京造': 'Jingzao',
}

FOLDER_VENDOR = {
    '华硕主板': 'ASUS', '技嘉主板': 'Gigabyte', '微星主板': 'MSI',
    '华擎主板': 'ASRock', '七彩虹板': 'Colorful', '华南主板': 'HuaNan',
    '联想主板': 'Lenovo', '惠普主板': 'HP', '戴尔主板': 'Dell',
    '英特尔板': 'Intel', '铭瑄主板': 'MAXSUN', '昂达主板': 'ONDA',
    '映泰主板': 'Biostar', '精粤主板': 'Jingye', '影驰主板': 'Galaxy',
    '爱国者板': 'Aigo', '圣旗主板': 'ShenQi', '尔英主板': 'ErYing',
    '脑科主板': 'NaoKe', '杂牌主板': 'Generic', 'X79-主板': 'X79',
    'X99-主板': 'X99',
    # Laptop platforms
    '华硕平台': 'ASUS', '技嘉平台': 'Gigabyte', '联想平台': 'Lenovo',
    '惠普平台': 'HP', '戴尔平台': 'Dell', '华为平台': 'Huawei',
    '小米平台': 'Xiaomi', '宏碁平台': 'Acer', '神舟平台': 'Hasee',
    '雷神平台': 'ThundeRobot', '雷蛇平台': 'Razer', '机械师NB': 'Machenike',
    '机械革命': 'MechRev', '荣耀平台': 'Honor', '红米平台': 'Redmi',
    '炫龙平台': 'XuanLong', '博本平台': 'BoBen', '富士通NB': 'Fujitsu',
    '微软平台': 'Microsoft', '京东京造': 'Jingzao',
}

def san(s):
    s2 = re.sub(r'[<>:"/\\|?*\x00-\x1f\s]', '', str(s))
    return s2.strip('._-')[:20]

def detect_vendor(text):
    for cn, en in CN_VENDOR.items():
        if cn in text: return en
    # English vendors
    for kw, v in [('ASUS','ASUS'),('Gigabyte','Gigabyte'),('MSI','MSI'),
                   ('ASRock','ASRock'),('Colorful','Colorful'),('Intel','Intel'),
                   ('Biostar','Biostar'),('MAXSUN','MAXSUN'),('ONDA','ONDA'),
                   ('Lenovo','Lenovo'),('Dell','Dell'),('HP','HP'),
                   ('Huawei','Huawei'),('Xiaomi','Xiaomi'),('Acer','Acer'),]:
        if kw.lower() in text.lower(): return v
    return 'Unk'

CHIPS = sorted(['z790','z690','z590','z490','z390','z370','z270','z170','z97','z87','z77','z68',
    'h670','h570','h470','h370','h310','h270','h170','h97','h87','h81','h77','h61','h510','h410','h110',
    'b760','b660','b560','b460','b365','b360','b250','b150','b85','b75',
    'q370','q270','q170','x670','x570','x470','x370','x399','x79','x99',
    'b650','b550','b450','b350','b320','a620','a520','a320','a785',
    'a88x','a78','a68h',], key=len, reverse=True)

def detect_board(text):
    n = text.lower().replace('_','-').replace(' ','-')
    for chip in CHIPS:
        if chip in n:
            m = re.search(rf'({re.escape(chip)}[-a-z\d]{{0,15}})', n)
            raw = (m.group(1) if m else chip).upper().replace('-','')
            return raw[:15]
    return 'Unk'

CPU_RE = [
    (r'i9[-_\s]?(\d{4,5}[a-z]{0,2})',  lambda m: f"I9-{m.group(1).upper()}"),
    (r'i7[-_\s]?(\d{4,5}[a-z]{0,2})',  lambda m: f"I7-{m.group(1).upper()}"),
    (r'i5[-_\s]?(\d{4,5}[a-z]{0,2})',  lambda m: f"I5-{m.group(1).upper()}"),
    (r'i3[-_\s]?(\d{4,5}[a-z]{0,2})',  lambda m: f"I3-{m.group(1).upper()}"),
    (r'(?:r|ryzen)9[-_\s]?(\d{4}[hxgu]{0,2})', lambda m: f"R9-{m.group(1).upper()}"),
    (r'(?:r|ryzen)7[-_\s]?(\d{4}[hxgu]{0,2})', lambda m: f"R7-{m.group(1).upper()}"),
    (r'(?:r|ryzen)5[-_\s]?(\d{4}[hxgu]{0,2})', lambda m: f"R5-{m.group(1).upper()}"),
    (r'(?:r|ryzen)3[-_\s]?(\d{4}[hxgu]{0,2})', lambda m: f"R3-{m.group(1).upper()}"),
    (r'xeon[-_\s]?e5[-_\s]?(\d{4}[a-z]{0,3})', lambda m: f"XEON-E5-{m.group(1).upper()}"),
    (r'xeon[-_\s]?e3[-_\s]?(\d{4}[a-z]{0,3})', lambda m: f"XEON-E3-{m.group(1).upper()}"),
    (r'至强[-_\s]?e5[-_\s]?(\d{4}[a-z]{0,3})', lambda m: f"XEON-E5-{m.group(1).upper()}"),
    (r'至强[-_\s]?e3[-_\s]?(\d{4}[a-z]{0,3})', lambda m: f"XEON-E3-{m.group(1).upper()}"),
    (r'e5[-_\s]?(\d{4}[a-z]{0,3})',    lambda m: f"XEON-E5-{m.group(1).upper()}"),
    (r'e3[-_\s]?(\d{4}[a-z]{0,3})',    lambda m: f"XEON-E3-{m.group(1).upper()}"),
]
def detect_cpu(text):
    n = text.lower().replace('_','-').replace(' ','-')
    for p,f in CPU_RE:
        m = re.search(p, n)
        if m: return f(m)[:14]
    return 'Unk'

GPU_RE = [
    (r'rx[-_\s]?(\d{4}[-_\s]?xt)', lambda m: f"RX{m.group(1).upper().replace('-','').replace(' ','')}"),
    (r'rx[-_\s]?(\d{3,4})', lambda m: f"RX{m.group(1).upper()}"),
    (r'rtx[-_\s]?(\d{4}[-_\s]?ti?)',   lambda m: f"RTX{m.group(1).upper().replace('-','').replace(' ','')}"),
    (r'gtx[-_\s]?(\d{3,4}[-_\s]?ti?)', lambda m: f"GTX{m.group(1).upper().replace('-','').replace(' ','')}"),
    (r'vega[-_\s]?(\d+)', lambda m: f"Vega{m.group(1)}"),
    (r'radeon[-_\s]?(vii)', lambda _: "RadeonVII"),
]
def detect_gpu(text):
    n = text.lower().replace('_','-').replace(' ','-')
    for p,f in GPU_RE:
        m = re.search(p, n)
        if m: return f(m)[:12]
    return 'Unk'

IGPU_RE = [(r'uhd[-_\s]?(\d{3})', lambda m: f"UHD{m.group(1)}"),
           (r'\bhd[-_\s]?(\d{3,4})\b', lambda m: f"HD{m.group(1)}"),
           (r'iris[-_\s]?xe', lambda _: "IrisXe"),]
def detect_igpu(text):
    n = text.lower()
    for p,f in IGPU_RE:
        m = re.search(p, n)
        if m: return f(m)[:12]
    return 'Unk'

def detect_platform(text, board):
    n = text.lower()
    # AMD
    if any(x in n for x in ['ryzen','锐龙','amd','r5-','r7-','r9-','r3-','zen']): return 'AMD'
    if any(x in board.lower() for x in ['b550','b450','b350','x570','x470','a320','a520','a620','x670','b650']): return 'AMD'
    # Intel
    if any(x in n for x in ['intel','i3-','i5-','i7-','i9-','xeon','至强','core']): return 'Intel'
    return 'Intel'  # default

def get_category(platform, board):
    """Map to EFI-Collection category directory"""
    b = board.lower()
    if platform == 'AMD':
        if any(x in b for x in ['b650','x670','a620']): return 'AMD-Zen4-Ryzen7000'
        if any(x in b for x in ['b550','x570','a520']): return 'AMD-Zen3-Ryzen5000'
        if any(x in b for x in ['b450','x470','x399','a320','b350']): return 'AMD-Zen2-Ryzen3000'
        return 'AMD-Zen2-Ryzen3000'  # fallback
    else:
        # Intel
        if any(x in b for x in ['z790','h770','b760']): return 'Intel-Raptor-Lake'
        if any(x in b for x in ['z690','h670','b660','h610']): return 'Intel-Alder-Lake'
        if any(x in b for x in ['z590','h570','b560','h510']): return 'Intel-Rocket-Lake'
        if any(x in b for x in ['z490','h470','b460','h410']): return 'Intel-Comet-Lake'
        if any(x in b for x in ['z390','h370','b365','b360']): return 'Intel-Coffee-Lake'
        if any(x in b for x in ['z370','h370','h310','b360','b250','h270','z270']): return 'Intel-Coffee-Lake'
        if any(x in b for x in ['z270','h270','b250','z170','h170','b150']): return 'Intel-Kaby-Lake'
        if any(x in b for x in ['z170','h170','b150','h110']): return 'Intel-Skylake'
        if any(x in b for x in ['z97','h97','b85','z87','h87','h81']): return 'Intel-Haswell'
        if any(x in b for x in ['z77','h77','z68','h61','b75']): return 'Intel-Ivy-Bridge'
        if any(x in b for x in ['x79','x99']): return 'Intel-HEDT'
        return 'Intel-Coffee-Lake'  # fallback

def extract_configs_from_archive(archive_path, hint_text):
    """Extract config.plist files from an archive, return list of (content_bytes, inner_path)"""
    results = []
    ext = archive_path.lower()

    if ext.endswith('.zip') or ext.endswith('.rar') or ext.endswith('.7z') or ext.endswith('.tar.gz') or ext.endswith('.tgz'):
        try:
            with libarchive.file_reader(archive_path) as arc:
                for entry in arc:
                    path = entry.pathname
                    name = path.split('/')[-1].lower()
                    if name == 'config.plist' and '__MACOSX' not in path:
                        data = b''.join(entry.get_blocks())
                        results.append((data, path))
        except Exception as e:
            print(f"    ⚠️  {e}")
    return results

def load_progress():
    if os.path.exists(PROG):
        with open(PROG) as f: return json.load(f)
    return {"done": [], "imported": 0, "skipped": 0}

def save_progress(p):
    with open(PROG, 'w') as f: json.dump(p, f)

_prog = None
def handle_sig(sig, frame):
    print("\n  ⚡ Saving…")
    if _prog: save_progress(_prog)
    sys.exit(0)
signal.signal(signal.SIGTERM, handle_sig)
signal.signal(signal.SIGINT, handle_sig)

def main():
    global _prog
    prog = load_progress()
    _prog = prog

    # Find all archives
    archives = []
    for root, dirs, files in os.walk(EFIDATA):
        for f in files:
            fp = os.path.join(root, f)
            low = f.lower()
            if any(low.endswith(ext) for ext in ['.zip','.rar','.7z','.tar.gz','.tgz']):
                archives.append(fp)

    total = len(archives)
    print(f"Found {total} archives | Already done: {len(prog['done'])} | Imported: {prog['imported']}")

    for idx, archive_path in enumerate(archives):
        if archive_path in prog['done']:
            continue

        # Build hint from path
        parts = archive_path.replace(EFIDATA, '').split('/')
        folder_vendor = 'Unk'
        for part in parts:
            if part in FOLDER_VENDOR:
                folder_vendor = FOLDER_VENDOR[part]
                break

        fname = os.path.basename(archive_path)
        hint  = fname + ' ' + '/'.join(parts)
        print(f"\n[{idx+1}/{total}] {fname[:60]}")

        configs = extract_configs_from_archive(archive_path, hint)
        if not configs:
            print(f"  → No config.plist found")
            prog['done'].append(archive_path); prog['skipped'] += 1
            save_progress(prog); continue

        for content, inner_path in configs:
            # Use archive filename + inner path for hw detection
            detect_text = fname + ' ' + inner_path
            vendor = folder_vendor if folder_vendor != 'Unk' else detect_vendor(detect_text)
            board  = detect_board(detect_text)
            cpu    = detect_cpu(detect_text)
            gpu    = detect_gpu(detect_text)
            igpu   = detect_igpu(detect_text)
            platform = detect_platform(detect_text, board)

            cat = get_category(platform, board)
            cat_dir = os.path.join(COLLECT, cat)
            os.makedirs(cat_dir, exist_ok=True)

            # Build filename
            src_id = san(fname.replace('.rar','').replace('.zip','').replace('.7z','').replace('.tar.gz',''))
            fn = f"{platform}-{san(vendor)}-{san(board)}-{san(cpu)}-{san(igpu)}-{san(gpu)}-Unk-Unk-Unk__{src_id}.plist"
            out_path = os.path.join(cat_dir, fn)

            # Avoid overwrite
            counter = 0
            base_fn = fn
            while os.path.exists(out_path):
                counter += 1
                fn = base_fn.replace('.plist', f'_{counter}.plist')
                out_path = os.path.join(cat_dir, fn)

            with open(out_path, 'wb') as f:
                f.write(content)
            print(f"  ✅ [{cat}] {fn[:65]}")
            prog['imported'] += 1

        prog['done'].append(archive_path)
        if (idx+1) % 10 == 0: save_progress(prog)

    save_progress(prog)
    print(f"\n{'='*65}")
    print(f"  COMPLETE — Imported: {prog['imported']} | Skipped: {prog['skipped']}")
    print(f"{'='*65}")

if __name__ == '__main__':
    main()
