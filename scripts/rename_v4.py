#!/usr/bin/env python3
"""v4 - 针对所有含Unk/垃圾名文件重新读取README提取硬件信息"""
import os, sys, json, time, re, signal, base64, glob
from urllib.request import Request, urlopen
from urllib.error import HTTPError

TOKEN = os.environ.get("GITHUB_TOKEN", "")
BASE  = "/sessions/pensive-magical-faraday/mnt/HackintoshUI/EFI-Collection"
PROG  = f"{BASE}/_rename_v4_progress.json"

with open(f"{BASE}/_log.json") as f:
    orig_log = json.load(f)

def san(s):
    # strip hyphens from hardware values to avoid field-splitting issues
    s2 = re.sub(r'[<>:"/\\|?*\x00-\x1f\s]','',str(s)).strip('._- ')
    return s2[:20]

repo_map = {}
for full_name in orig_log['seen']:
    rn = full_name.split('/')[-1]
    # use original san for key lookup (must match how files were named)
    key = re.sub(r'[<>:"/\\|?*\x00-\x1f]','_',str(rn[:20])).strip('._- ')[:45]
    repo_map.setdefault(key, []).append(full_name)

CHIPS = sorted([
    'z790','z690','z590','z490','z390','z370','z270','z170','z97','z87','z77','z68',
    'h670','h570','h470','h370','h310','h270','h170','h97','h87','h81','h77','h61',
    'h510','h410','h110','h87m','h81m',
    'b760','b660','b560','b460','b365','b360','b250','b150','b85','b75',
    'q370','q270','q170',
    'x670','x570','x470','x370','x399',
    'b650','b550','b450','b350','b320','a620','a520','a320','a785',
    'trx40','trx50',
], key=len, reverse=True)

def extract_board(text):
    n = text.lower().replace('_','-').replace('.',' ')
    for chip in CHIPS:
        if chip in n:
            m = re.search(rf'({re.escape(chip)}[-a-z\d]{{0,15}})', n)
            raw = (m.group(1) if m else chip).upper().replace('-','')
            if len(raw) >= 3: return raw[:15]
    return None

CPU_RE = [
    (r'i9[-_\s]?(\d{4,5}[a-z]{0,2})',  lambda m: f"I9-{m.group(1).upper()}"),
    (r'i7[-_\s]?(\d{4,5}[a-z]{0,2})',  lambda m: f"I7-{m.group(1).upper()}"),
    (r'i5[-_\s]?(\d{4,5}[a-z]{0,2})',  lambda m: f"I5-{m.group(1).upper()}"),
    (r'i3[-_\s]?(\d{4,5}[a-z]{0,2})',  lambda m: f"I3-{m.group(1).upper()}"),
    (r'(?:ryzen|r)9\s?(\d{4}[hxgu]{0,2})', lambda m: f"R9-{m.group(1).upper()}"),
    (r'(?:ryzen|r)7\s?(\d{4}[hxgu]{0,2})', lambda m: f"R7-{m.group(1).upper()}"),
    (r'(?:ryzen|r)5\s?(\d{4}[hxgu]{0,2})', lambda m: f"R5-{m.group(1).upper()}"),
    (r'(?:ryzen|r)3\s?(\d{4}[hxgu]{0,2})', lambda m: f"R3-{m.group(1).upper()}"),
    (r'(?:ryzen[-_\s]?|r)9[-_\s]?(\d{4})', lambda m: f"R9-{m.group(1)}"),
    (r'(?:ryzen[-_\s]?|r)7[-_\s]?(\d{4})', lambda m: f"R7-{m.group(1)}"),
    (r'(?:ryzen[-_\s]?|r)5[-_\s]?(\d{4})', lambda m: f"R5-{m.group(1)}"),
    (r'(?:ryzen[-_\s]?|r)3[-_\s]?(\d{4})', lambda m: f"R3-{m.group(1)}"),
    (r'xeon[-_\s]?([ew][-_]?\d{4}[a-z]{0,2})', lambda m: f"XEON{m.group(1).upper().replace('-','')}"),
    (r'5700x3d', lambda _: "R7-5700X3D"), (r'5800x3d', lambda _: "R9-5800X3D"),
    (r'5700x', lambda _: "R7-5700X"), (r'5600x', lambda _: "R5-5600X"),
    (r'5600g', lambda _: "R5-5600G"), (r'5700g', lambda _: "R7-5700G"),
    (r'3600x', lambda _: "R5-3600X"), (r'3600',  lambda _: "R5-3600"),
    (r'2700x', lambda _: "R7-2700X"), (r'1800x', lambda _: "R7-1800X"),
]
def extract_cpu(text):
    n = text.lower().replace('_','-').replace('_',' ')
    for p,f in CPU_RE:
        m = re.search(p, n)
        if m: return f(m)[:14]
    return None

GPU_RE = [
    (r'rx[-_\s]?(\d{4}[-_\s]?xt)', lambda m: f"RX{m.group(1).upper().replace('-','').replace(' ','')}"),
    (r'rx[-_\s]?(\d{3,4})', lambda m: f"RX{m.group(1)}"),
    (r'rtx[-_\s]?(\d{4}[-_\s]?(?:super|ti)?)', lambda m: f"RTX{m.group(1).upper().replace('-','').replace(' ','')}"),
    (r'gtx[-_\s]?(\d{3,4}[-_\s]?ti?)', lambda m: f"GTX{m.group(1).upper().replace('-','').replace(' ','')}"),
    (r'radeon[-_\s]?(vii)', lambda _: "RadeonVII"),
    (r'(?:6900[-_]?xt)', lambda _: "RX6900XT"), (r'(?:6800[-_]?xt)', lambda _: "RX6800XT"),
    (r'(?:6700[-_]?xt)', lambda _: "RX6700XT"), (r'(?:6600[-_]?xt)', lambda _: "RX6600XT"),
    (r'vega[-_\s]?(56|64)', lambda m: f"Vega{m.group(1)}"),
]
def extract_gpu(text):
    n = text.lower().replace('_','-')
    for p,f in GPU_RE:
        m = re.search(p, n)
        if m: return f(m)[:12]
    return None

IGPU_RE = [
    (r'uhd\s*(\d{3})', lambda m: f"UHD{m.group(1)}"),
    (r'\bhd\s*(6[3456]\d)\b', lambda m: f"HD{m.group(1)}"),
    (r'\bhd\s*(4[0-9]{3})\b', lambda m: f"HD{m.group(1)}"),
    (r'\bhd\s*(3000|2000)\b', lambda m: f"HD{m.group(1)}"),
    (r'iris\s*xe', lambda _: "IrisXe"),
    (r'iris\s*plus\s*(\d+)', lambda m: f"IrisPlus{m.group(1)}"),
    (r'\bvega\s*(\d+)\b', lambda m: f"RdnVega{m.group(1)}"),
]
def extract_igpu(t):
    for p,f in IGPU_RE:
        m = re.search(p, t.lower())
        if m: return f(m)[:12]
    return None

def extract_audio(t):
    m = re.search(r'alc[-\s]?(\d{3,4})', t.lower())
    return f"ALC{m.group(1)}" if m else None

def extract_eth(t):
    tl = t.lower()
    m = re.search(r'rtl[-\s]?(8111e?|8125|8168|8139)', tl)
    if m: return f"RTL{m.group(1).upper()}"
    m = re.search(r'\bi(21[015678]|225|226|219)[-a-z]?\b', tl)
    if m: return f"I{m.group(1)}"
    m = re.search(r'\b(i226[-_]?[vt]?)\b', tl)
    if m: return "I226"
    return None

def extract_wifi(t):
    tl = t.lower()
    m = re.search(r'bcm[-\s]?(94\d{4,5})', tl)
    if m: return f"BCM{m.group(1).upper()}"
    m = re.search(r'\bax[-\s]?(200|201|210|211|411)\b', tl)
    if m: return f"AX{m.group(1)}"
    m = re.search(r'wifi\s*6e', tl)
    if m: return "WiFi6E"
    m = re.search(r'dw[-\s]?(\d{4})', tl)
    if m: return f"DW{m.group(1)}"
    m = re.search(r'(mt7921|mt7612|ath9k\w*|ath10k\w*)', tl)
    if m: return m.group(1).upper()[:8]
    return None

VENDORS = {
    'gigabyte':'Gigabyte','aorus':'Gigabyte',
    'asus':'ASUS','rog':'ASUS','strix':'ASUS','tuf':'ASUS','zenbook':'ASUS','vivobook':'ASUS',
    'msi':'MSI','tomahawk':'MSI','mortar':'MSI','mag':'MSI','mpg':'MSI',
    'asrock':'ASRock',
    'dell':'Dell','latitude':'Dell','xps':'Dell','optiplex':'Dell','inspiron':'Dell','precision':'Dell',
    'hp':'HP','envy':'HP','elitebook':'HP','probook':'HP','spectre':'HP','pavilion':'HP','omen':'HP',
    'lenovo':'Lenovo','thinkpad':'Lenovo','thinkcentre':'Lenovo','ideapad':'Lenovo','yoga':'Lenovo','legion':'Lenovo',
    'xiaomi':'Xiaomi','mi-air':'Xiaomi','mibook':'Xiaomi',
    'huawei':'Huawei','matebook':'Huawei','matestation':'Huawei',
    'samsung':'Samsung','acer':'Acer','swift':'Acer','aspire':'Acer',
    'intel':'Intel','nuc':'Intel',
    'colorful':'Colorful','biostar':'Biostar','supermicro':'Supermicro',
    'razer':'Razer','blade':'Razer','microsoft':'Microsoft','surface':'Microsoft',
}
def detect_vendor(text):
    t = text.lower()
    for k,v in VENDORS.items():
        if k in t: return v
    return None

GARBAGE_RE = re.compile(r'[A-Z]{15,}')
def is_garbage(v):
    return bool(GARBAGE_RE.search(str(v)) and len(str(v)) > 12) if v != 'Unk' else False

def api_get(url):
    req = Request(url, headers={"Authorization":f"token {TOKEN}","Accept":"application/vnd.github.v3+json"})
    try:
        with urlopen(req, timeout=12) as r: return json.loads(r.read())
    except HTTPError as e:
        if e.code == 429:
            print("    ⏸ Rate limit, sleeping 30s…")
            time.sleep(30)
        return None
    except: return None

def get_readme(owner, repo):
    for name in ["README.md","README","readme.md","Readme.md","README.MD","README.rst","readme.rst"]:
        data = api_get(f"https://api.github.com/repos/{owner}/{repo}/contents/{name}")
        if data and "content" in data:
            try: return base64.b64decode(data["content"]).decode("utf-8", errors="ignore")
            except: pass
    return None

def load_prog():
    if os.path.exists(PROG):
        with open(PROG) as f: return json.load(f)
    return {"done":[], "updated":0, "skipped":0, "failed":0}

def save_prog(p):
    with open(PROG,'w') as f: json.dump(p, f)

_prog = None
def handle_sig(sig, frame):
    print("\n  ⚡ Saving and exiting…")
    if _prog: save_prog(_prog)
    sys.exit(0)
signal.signal(signal.SIGTERM, handle_sig)
signal.signal(signal.SIGINT, handle_sig)

def main():
    global _prog
    prog = load_prog()
    _prog = prog

    all_files = glob.glob(BASE + '/**/*.plist', recursive=True)
    targets = []
    for fp in all_files:
        fn = os.path.basename(fp)
        if '__' not in fn or fn.startswith('_') or fp in prog['done']: continue
        parts = fn.split('__')[0].split('-')
        while len(parts) < 9: parts.append('Unk')
        has_garbage = any(is_garbage(parts[i]) for i in [2,3,5])
        has_unk = any(p=='Unk' for p in parts[:9])
        if has_garbage or has_unk:
            targets.append(fp)

    total = len(targets)
    print(f"="*65)
    print(f"  v4: 需处理 {total} 个文件 | 已完成 {len(prog['done'])} | 更新:{prog['updated']}")
    print(f"="*65)

    for idx, filepath in enumerate(targets):
        fn = os.path.basename(filepath)
        prefix, suffix = fn.rsplit('__', 1)
        trunc = suffix.replace('.plist','')
        parts = prefix.split('-')
        while len(parts) < 9: parts.append('Unk')

        print(f"\n[{idx+1}/{total}] {fn[:66]}…")

        candidates = repo_map.get(trunc, [])
        if not candidates:
            print(f"  ⚠️  No repo for '{trunc}'")
            prog['done'].append(filepath); prog['failed'] += 1
            if (idx+1)%5==0: save_prog(prog)
            continue

        if len(candidates) > 1:
            print(f"  ℹ️  {len(candidates)} matches")

        full_repo = candidates[0]
        owner, rname = full_repo.split('/', 1)
        combined = f"{owner} {rname}"
        print(f"  Repo: {full_repo}")

        # 1) extract from repo name (most reliable)
        vendor = detect_vendor(combined)
        board  = extract_board(rname)
        cpu    = extract_cpu(rname)
        gpu    = extract_gpu(rname)

        # 2) get README for additional/fallback info
        readme = get_readme(owner, rname)
        time.sleep(0.5)

        igpu = audio = eth = wifi = None
        if readme:
            igpu  = extract_igpu(readme)
            audio = extract_audio(readme)
            eth   = extract_eth(readme)
            wifi  = extract_wifi(readme)
            # README fallback for repo-name misses
            if not board: board = extract_board(readme[:800])
            if not cpu:   cpu   = extract_cpu(readme[:800])
            if not gpu:   gpu   = extract_gpu(readme[:800])
            if not igpu:  igpu  = extract_igpu(readme[:800])

        print(f"  HW: vendor={vendor} board={board} cpu={cpu} gpu={gpu} igpu={igpu} audio={audio} eth={eth} wifi={wifi}")

        # 3) update parts — replace garbage OR fill Unk
        changed = False
        def set_field(i, val):
            nonlocal changed
            if val:
                v = san(val)
                # replace if: current is Unk, OR current is garbage
                if parts[i] == 'Unk' or is_garbage(parts[i]):
                    parts[i] = v; changed = True

        if vendor and parts[1] == 'Unk': parts[1] = san(vendor); changed = True
        set_field(2, board)
        set_field(3, cpu)
        set_field(4, igpu)
        set_field(5, gpu)
        set_field(6, audio)
        set_field(7, eth)
        set_field(8, wifi)

        if changed:
            new_fn = '-'.join(parts[:9]) + f'__{trunc}.plist'
            new_fp = os.path.join(os.path.dirname(filepath), new_fn)
            try:
                os.rename(filepath, new_fp)
                print(f"  ✅ → {new_fn[:66]}…")
                prog['done'].append(new_fp); prog['updated'] += 1
            except Exception as e:
                print(f"  ❌ {e}")
                prog['done'].append(filepath); prog['failed'] += 1
        else:
            print(f"  → No change")
            prog['done'].append(filepath); prog['skipped'] += 1

        if (idx+1) % 5 == 0: save_prog(prog)

    save_prog(prog)
    done_total = len(prog['done'])
    print(f"\n{'='*65}")
    if total == 0 or idx+1 >= total:
        print("  COMPLETE ✅")
    print(f"  处理: {done_total} | 更新: {prog['updated']} | 跳过: {prog['skipped']} | 失败: {prog['failed']}")
    print(f"{'='*65}")

if __name__ == "__main__":
    main()
