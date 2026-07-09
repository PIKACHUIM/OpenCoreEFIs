#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""从 repo名称+README 提取硬件信息并重命名 EFI 文件 (v2)"""
import os, sys, json, time, re, signal, base64
from urllib.request import Request, urlopen
from urllib.error import HTTPError

TOKEN = os.environ.get("GITHUB_TOKEN", "")
BASE  = "/sessions/pensive-magical-faraday/mnt/HackintoshUI/EFI-Collection"
LOG_FILE    = f"{BASE}/_log.json"
RENAME_LOG  = f"{BASE}/_rename_v2_progress.json"

with open(LOG_FILE) as f:
    orig_log = json.load(f)

def san(s):
    return re.sub(r'[<>:"/\\|?*\x00-\x1f]','_',str(s)).strip('._- ')[:45]

repo_map = {}
for full_name in orig_log['seen']:
    rn = full_name.split('/')[-1]
    key = san(rn[:20])
    repo_map.setdefault(key, []).append(full_name)
print(f"Loaded {len(orig_log['seen'])} repos → {len(repo_map)} keys")

# ── Vendor ───────────────────────────────────────────────────────────
VENDORS = {
    'gigabyte':'Gigabyte','aorus':'Gigabyte',
    'asus':'ASUS','rog':'ASUS','strix':'ASUS','tuf':'ASUS','zenbook':'ASUS','vivobook':'ASUS','rog-strix':'ASUS',
    'msi':'MSI','tomahawk':'MSI','mortar':'MSI','mag':'MSI','mpg':'MSI',
    'asrock':'ASRock',
    'dell':'Dell','latitude':'Dell','xps':'Dell','optiplex':'Dell','inspiron':'Dell','precision':'Dell','vostro':'Dell',
    'hp':'HP','envy':'HP','elitebook':'HP','probook':'HP','spectre':'HP','pavilion':'HP','omen':'HP','victus':'HP',
    'lenovo':'Lenovo','thinkpad':'Lenovo','thinkcentre':'Lenovo','ideapad':'Lenovo','yoga':'Lenovo','legion':'Lenovo',
    'xiaomi':'Xiaomi','mi-air':'Xiaomi','mibook':'Xiaomi',
    'huawei':'Huawei','matebook':'Huawei','matestation':'Huawei',
    'samsung':'Samsung',
    'acer':'Acer','swift':'Acer','aspire':'Acer','nitro':'Acer',
    'intel':'Intel','nuc':'Intel',
    'colorful':'Colorful',
    'biostar':'Biostar',
    'supermicro':'Supermicro',
    'razer':'Razer','blade':'Razer',
    'microsoft':'Microsoft','surface':'Microsoft',
}
def detect_vendor(text):
    t = text.lower()
    for k,v in VENDORS.items():
        if k in t: return v
    return None

# ── Chipset/Board ────────────────────────────────────────────────────
CHIPS = sorted([
    'z790','z690','z590','z490','z390','z370','z270','z170','z97','z87','z77','z68',
    'h670','h570','h470','h370','h310','h270','h170','h97','h87','h81','h77','h61','h510','h410','h110',
    'b760','b660','b560','b460','b365','b360','b250','b150','b85','b75','b45',
    'q370','q270','q170',
    'x670','x570','x470','x370','x399',
    'b650','b550','b450','b350','b320',
    'a620','a520','a320','a785',
    'trx40','trx50',
], key=len, reverse=True)

def extract_board(text):
    n = text.lower().replace('_','-').replace('.',' ')
    for chip in CHIPS:
        if chip in n:
            m = re.search(rf'({re.escape(chip)}[-a-z\d]{{0,15}})', n)
            raw = (m.group(1) if m else chip).upper().replace('-','')
            return raw[:15]
    return None

# ── CPU ──────────────────────────────────────────────────────────────
CPU_RE = [
    (r'i9[-_\s]?(\d{4,5}[a-z]{0,2})',  lambda m: f"I9-{m.group(1).upper()}"),
    (r'i7[-_\s]?(\d{4,5}[a-z]{0,2})',  lambda m: f"I7-{m.group(1).upper()}"),
    (r'i5[-_\s]?(\d{4,5}[a-z]{0,2})',  lambda m: f"I5-{m.group(1).upper()}"),
    (r'i3[-_\s]?(\d{4,5}[a-z]{0,2})',  lambda m: f"I3-{m.group(1).upper()}"),
    (r'(?:ryzen[-_\s]?|r)9[-_\s]?(\d{4}[hxgu]{0,2})', lambda m: f"R9-{m.group(1).upper()}"),
    (r'(?:ryzen[-_\s]?|r)7[-_\s]?(\d{4}[hxgu]{0,2})', lambda m: f"R7-{m.group(1).upper()}"),
    (r'(?:ryzen[-_\s]?|r)5[-_\s]?(\d{4}[hxgu]{0,2})', lambda m: f"R5-{m.group(1).upper()}"),
    (r'(?:ryzen[-_\s]?|r)3[-_\s]?(\d{4}[hxgu]{0,2})', lambda m: f"R3-{m.group(1).upper()}"),
    (r'xeon[-_\s]?([ew][-_]?\d{4}[a-z]{0,2})', lambda m: f"XEON-{m.group(1).upper().replace('-','')}"),
]
def extract_cpu(text):
    n = text.lower().replace('_','-')
    for p,f in CPU_RE:
        m = re.search(p, n)
        if m: return f(m)[:15]
    return None

# ── GPU ──────────────────────────────────────────────────────────────
GPU_RE = [
    (r'rx[-_\s]?(\d{4}[-_\s]?xt)', lambda m: f"RX{m.group(1).upper().replace('-','').replace(' ','')}"),
    (r'rx[-_\s]?(\d{3,4})',         lambda m: f"RX{m.group(1).upper()}"),
    (r'rtx[-_\s]?(\d{4}[-_\s]?(?:super|ti)?)', lambda m: f"RTX{m.group(1).upper().replace('-','').replace(' ','')}"),
    (r'gtx[-_\s]?(\d{3,4}[-_\s]?(?:super|ti)?)', lambda m: f"GTX{m.group(1).upper().replace('-','').replace(' ','')}"),
    (r'radeon[-_\s]?(vii)',          lambda _: "RadeonVII"),
    (r'vega[-_\s]?(\d+)',            lambda m: f"Vega{m.group(1)}"),
]
def extract_gpu(text):
    n = text.lower().replace('_','-')
    for p,f in GPU_RE:
        m = re.search(p, n)
        if m: return f(m)[:12]
    return None

# ── iGPU / Audio / ETH / WiFi (README tight) ─────────────────────────
def extract_igpu(t):
    t = t.lower()
    for p,f in [
        (r'uhd\s*(\d{3})',     lambda m: f"UHD{m.group(1)}"),
        (r'\bhd\s*(6[3456]\d)', lambda m: f"HD{m.group(1)}"),
        (r'\bhd\s*(4[0-9]{3})',lambda m: f"HD{m.group(1)}"),
        (r'iris\s*xe',         lambda _: "IrisXe"),
        (r'iris\s*plus\s*(\d+)',lambda m: f"IrisPlus{m.group(1)}"),
        (r'vega\s*(\d+)',      lambda m: f"RdnVega{m.group(1)}"),
    ]:
        m = re.search(p, t)
        if m: return f(m)[:12]
    return None

def extract_audio(t):
    m = re.search(r'alc[-\s]?(\d{3,4})', t.lower())
    return f"ALC{m.group(1)}" if m else None

def extract_eth(t):
    t = t.lower()
    m = re.search(r'rtl[-\s]?(8111e?|8125|8168|8139)', t)
    if m: return f"RTL{m.group(1).upper()}"
    m = re.search(r'\bi(21[015678]|225|226|219)[-a-z]?\b', t)
    if m: return f"I{m.group(1)}"
    return None

def extract_wifi(t):
    t = t.lower()
    m = re.search(r'bcm[-\s]?(94\d{4,5})', t)
    if m: return f"BCM{m.group(1).upper()}"
    m = re.search(r'\bax[-\s]?(200|201|210|211)\b', t)
    if m: return f"AX{m.group(1)}"
    m = re.search(r'dw[-\s]?(\d{4})', t)
    if m: return f"DW{m.group(1)}"
    m = re.search(r'(mt7921|mt7612|ath9k\w*|ath10k\w*)', t)
    if m: return m.group(1).upper()[:8]
    return None

# ── API ───────────────────────────────────────────────────────────────
def api_get(url):
    req = Request(url, headers={
        "Authorization": f"token {TOKEN}",
        "Accept": "application/vnd.github.v3+json"
    })
    try:
        with urlopen(req, timeout=15) as r:
            return json.loads(r.read())
    except HTTPError as e:
        return None
    except Exception:
        return None

def get_readme(owner, repo):
    for name in ["README.md","README","readme.md","Readme.md","README.MD"]:
        data = api_get(f"https://api.github.com/repos/{owner}/{repo}/contents/{name}")
        if data and "content" in data:
            try:
                return base64.b64decode(data["content"]).decode("utf-8", errors="ignore")
            except: pass
    return None

# ── Progress ──────────────────────────────────────────────────────────
def load_prog():
    if os.path.exists(RENAME_LOG):
        with open(RENAME_LOG) as f: return json.load(f)
    return {"processed":[], "updated":0, "failed":0, "skipped":0}

def save_prog(p):
    with open(RENAME_LOG,'w') as f: json.dump(p, f)

_prog = None
def handle_sig(sig, frame):
    print("\n  ⚡ Saving and exiting…")
    if _prog: save_prog(_prog)
    sys.exit(0)
signal.signal(signal.SIGTERM, handle_sig)
signal.signal(signal.SIGINT, handle_sig)

# ── Main ──────────────────────────────────────────────────────────────
def main():
    global _prog
    print("="*70)
    print("  EFI Renamer v2 — repo-name primary, README for codes only")
    print("="*70)

    prog = load_prog()
    _prog = prog

    all_files = []
    for root, _, files in os.walk(BASE):
        for f in sorted(files):
            if f.endswith('.plist') and '__' in f and not f.startswith('_'):
                fp = os.path.join(root, f)
                if fp not in prog['processed']:
                    all_files.append(fp)

    total = len(all_files)
    print(f"\n  To process: {total}  |  Done: {len(prog['processed'])}")
    print(f"  Updated: {prog['updated']}  Skipped: {prog['skipped']}  Failed: {prog['failed']}\n")

    for idx, filepath in enumerate(all_files):
        fn = os.path.basename(filepath)
        if '__' not in fn:
            prog['processed'].append(filepath); continue

        prefix, suffix = fn.rsplit('__', 1)
        trunc = suffix.replace('.plist','')

        print(f"\n[{idx+1}/{total}] {fn[:70]}…")

        candidates = repo_map.get(trunc, [])
        if not candidates:
            print(f"  ⚠️  No repo for '{trunc}'")
            prog['processed'].append(filepath); prog['failed'] += 1
            save_prog(prog); continue

        if len(candidates) > 1:
            print(f"  ℹ️  {len(candidates)} matches → using first")

        full_repo = candidates[0]
        owner, rname = full_repo.split('/', 1)
        print(f"  Repo: {full_repo}")

        # primary: extract from repo name
        combined = f"{owner} {rname}"
        vendor = detect_vendor(combined)
        board  = extract_board(rname)
        cpu    = extract_cpu(rname)
        gpu    = extract_gpu(rname)

        # secondary: README for tight codes
        readme = get_readme(owner, rname)
        time.sleep(0.5)

        igpu = audio = eth = wifi = None
        if readme:
            igpu  = extract_igpu(readme)
            audio = extract_audio(readme)
            eth   = extract_eth(readme)
            wifi  = extract_wifi(readme)
            # fallback to readme for missing board/cpu/gpu
            if not board: board = extract_board(readme[:600])
            if not cpu:   cpu   = extract_cpu(readme[:600])
            if not gpu:   gpu   = extract_gpu(readme[:600])

        print(f"  → vendor={vendor} board={board} cpu={cpu} gpu={gpu} igpu={igpu} audio={audio} eth={eth} wifi={wifi}")

        parts = prefix.split('-')
        while len(parts) < 9: parts.append('Unk')

        # Vendor (index 1): fill if Unk
        if vendor and parts[1] == 'Unk':
            parts[1] = san(vendor)

        # Board/CPU/GPU (2,3,5): ALWAYS overwrite with repo-derived value if found
        # (v1 left garbage here; repo name is more reliable)
        if board: parts[2] = san(board)
        if cpu:   parts[3] = san(cpu)
        if gpu:   parts[5] = san(gpu)

        # iGPU/Audio/ETH/WiFi (4,6,7,8): fill only if Unk
        if igpu  and parts[4] == 'Unk': parts[4] = san(igpu)
        if audio and parts[6] == 'Unk': parts[6] = san(audio)
        if eth   and parts[7] == 'Unk': parts[7] = san(eth)
        if wifi  and parts[8] == 'Unk': parts[8] = san(wifi)

        new_prefix   = '-'.join(parts[:9])
        new_fn       = f"{new_prefix}__{trunc}.plist"
        new_fp       = os.path.join(os.path.dirname(filepath), new_fn)

        if new_fn != fn:
            try:
                os.rename(filepath, new_fp)
                print(f"  ✅ {new_fn[:72]}…")
                prog['processed'].append(new_fp); prog['updated'] += 1
            except Exception as e:
                print(f"  ❌ {e}")
                prog['processed'].append(filepath); prog['failed'] += 1
        else:
            print(f"  → No change")
            prog['processed'].append(filepath); prog['skipped'] += 1

        if (idx+1) % 5 == 0:
            save_prog(prog)

    save_prog(prog)
    total_done = len(prog['processed'])
    print("\n" + "="*70)
    if total == 0 or idx+1 >= total:
        print("  COMPLETE")
    print(f"  Total: {total_done} | Updated: {prog['updated']} | Skipped: {prog['skipped']} | Failed: {prog['failed']}")
    print("="*70)

if __name__ == "__main__":
    main()
