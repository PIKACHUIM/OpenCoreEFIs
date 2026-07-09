#!/usr/bin/env python3
"""v3 garbage cleanup with resume support"""
import os, sys, json, time, re, signal, base64, glob
from urllib.request import Request, urlopen
from urllib.error import HTTPError

TOKEN = os.environ.get("GITHUB_TOKEN", "")
BASE  = "/sessions/pensive-magical-faraday/mnt/HackintoshUI/EFI-Collection"
PROG  = f"{BASE}/_rename_v3_progress.json"

with open(f"{BASE}/_log.json") as f:
    orig_log = json.load(f)

def san(s):
    return re.sub(r'[<>:"/\\|?*\x00-\x1f]','_',str(s)).strip('._- ')[:45]

repo_map = {}
for full_name in orig_log['seen']:
    rn = full_name.split('/')[-1]
    repo_map.setdefault(san(rn[:20]), []).append(full_name)

CHIPS = sorted(['z790','z690','z590','z490','z390','z370','z270','z170','z97','z87','z77','z68',
    'h670','h570','h470','h370','h310','h270','h170','h97','h87','h81','h77','h61','h510','h410','h110',
    'b760','b660','b560','b460','b365','b360','b250','b150','b85','b75',
    'q370','q270','q170','x670','x570','x470','x370','x399',
    'b650','b550','b450','b350','b320','a620','a520','a320','a785'], key=len, reverse=True)

def extract_board(text):
    n = text.lower().replace('_','-').replace('.',' ')
    for chip in CHIPS:
        if chip in n:
            m = re.search(rf'({re.escape(chip)}[-a-z\d]{{0,15}})', n)
            return ((m.group(1) if m else chip).upper().replace('-',''))[:15]
    return None

CPU_RE = [
    (r'i9[-_\s]?(\d{4,5}[a-z]{0,2})',  lambda m: f"I9-{m.group(1).upper()}"),
    (r'i7[-_\s]?(\d{4,5}[a-z]{0,2})',  lambda m: f"I7-{m.group(1).upper()}"),
    (r'i5[-_\s]?(\d{4,5}[a-z]{0,2})',  lambda m: f"I5-{m.group(1).upper()}"),
    (r'i3[-_\s]?(\d{4,5}[a-z]{0,2})',  lambda m: f"I3-{m.group(1).upper()}"),
    (r'(?:ryzen[-_\s]?|r)9[-_\s]?(\d{4}[hxgu]{0,2})', lambda m: f"R9-{m.group(1).upper()}"),
    (r'(?:ryzen[-_\s]?|r)7[-_\s]?(\d{4}[hxgu]{0,2})', lambda m: f"R7-{m.group(1).upper()}"),
    (r'(?:ryzen[-_\s]?|r)5[-_\s]?(\d{4}[hxgu]{0,2})', lambda m: f"R5-{m.group(1).upper()}"),
    (r'(?:ryzen[-_\s]?|r)3[-_\s]?(\d{4}[hxgu]{0,2})', lambda m: f"R3-{m.group(1).upper()}"),
    (r'5700x', lambda m: "R7-5700X"), (r'5600x?', lambda m: "R5-5600"),
    (r'3600x?', lambda m: "R5-3600"), (r'2700x?', lambda m: "R7-2700"),
]
def extract_cpu(text):
    n = text.lower().replace('_','-')
    for p,f in CPU_RE:
        m = re.search(p, n)
        if m: return f(m)[:15]
    return None

GPU_RE = [
    (r'rx[-_\s]?(\d{4}[-_\s]?xt)', lambda m: f"RX{m.group(1).upper().replace('-','').replace(' ','')}"),
    (r'rx[-_\s]?(\d{3,4})',         lambda m: f"RX{m.group(1).upper()}"),
    (r'rtx[-_\s]?(\d{4}[-_\s]?(?:super|ti)?)', lambda m: f"RTX{m.group(1).upper().replace('-','').replace(' ','')}"),
    (r'gtx[-_\s]?(\d{3,4}[-_\s]?(?:super|ti)?)', lambda m: f"GTX{m.group(1).upper().replace('-','').replace(' ','')}"),
    (r'(?:6900[-_]?xt)', lambda _: "RX6900XT"), (r'(?:6800[-_]?xt)', lambda _: "RX6800XT"),
    (r'vega[-_\s]?(\d+)', lambda m: f"Vega{m.group(1)}"),
]
def extract_gpu(text):
    n = text.lower().replace('_','-')
    for p,f in GPU_RE:
        m = re.search(p, n)
        if m: return f(m)[:12]
    return None

VENDORS = {
    'gigabyte':'Gigabyte','aorus':'Gigabyte','asus':'ASUS','rog':'ASUS','tuf':'ASUS','zenbook':'ASUS',
    'msi':'MSI','tomahawk':'MSI','mortar':'MSI','asrock':'ASRock',
    'dell':'Dell','latitude':'Dell','xps':'Dell','hp':'HP','envy':'HP','elitebook':'HP','probook':'HP',
    'lenovo':'Lenovo','thinkpad':'Lenovo','ideapad':'Lenovo','yoga':'Lenovo',
    'xiaomi':'Xiaomi','huawei':'Huawei','matebook':'Huawei','acer':'Acer','intel':'Intel','nuc':'Intel',
}
def detect_vendor(text):
    t = text.lower()
    for k,v in VENDORS.items():
        if k in t: return v
    return None

def api_get(url):
    req = Request(url, headers={"Authorization":f"token {TOKEN}","Accept":"application/vnd.github.v3+json"})
    try:
        with urlopen(req, timeout=12) as r: return json.loads(r.read())
    except: return None

def get_readme(owner, repo):
    for name in ["README.md","README","readme.md"]:
        data = api_get(f"https://api.github.com/repos/{owner}/{repo}/contents/{name}")
        if data and "content" in data:
            try: return base64.b64decode(data["content"]).decode("utf-8", errors="ignore")
            except: pass
    return None

def extract_audio(t):
    m = re.search(r'alc[-\s]?(\d{3,4})', t.lower())
    return f"ALC{m.group(1)}" if m else None
def extract_eth(t):
    m = re.search(r'rtl[-\s]?(8111e?|8125|8168)', t.lower())
    if m: return f"RTL{m.group(1).upper()}"
    m = re.search(r'\bi(21[015678]|225|226|219)[-a-z]?\b', t.lower())
    return f"I{m.group(1)}" if m else None
def extract_wifi(t):
    m = re.search(r'bcm[-\s]?(94\d{4,5})', t.lower())
    if m: return f"BCM{m.group(1).upper()}"
    m = re.search(r'\bax[-\s]?(200|201|210|211)\b', t.lower())
    if m: return f"AX{m.group(1)}"
    m = re.search(r'dw[-\s]?(\d{4})', t.lower())
    return f"DW{m.group(1)}" if m else None
def extract_igpu(t):
    for p,f in [(r'uhd\s*(\d{3})', lambda m: f"UHD{m.group(1)}"),
                (r'\bhd\s*(6[3456]\d)', lambda m: f"HD{m.group(1)}"),
                (r'iris\s*xe', lambda _: "IrisXe"),
                (r'vega\s*(\d+)', lambda m: f"RdnVega{m.group(1)}")]:
        m = re.search(p, t.lower())
        if m: return f(m)[:12]
    return None

GARBAGE_RE = re.compile(r'[A-Z]{15,}')
def is_garbage(v):
    return GARBAGE_RE.search(v) and len(v) > 12 if v != 'Unk' else False

def load_prog():
    if os.path.exists(PROG):
        with open(PROG) as f: return json.load(f)
    return {"done": [], "updated": 0, "skipped": 0}

def save_prog(p):
    with open(PROG, 'w') as f: json.dump(p, f)

_prog = None
def handle_sig(sig, frame):
    print("\n  ⚡ Saving…")
    if _prog: save_prog(_prog)
    sys.exit(0)
signal.signal(signal.SIGTERM, handle_sig)
signal.signal(signal.SIGINT, handle_sig)

def main():
    global _prog
    prog = load_prog()
    _prog = prog

    # find garbage files not yet processed
    all_files = glob.glob(BASE + '/**/*.plist', recursive=True)
    targets = []
    for fp in all_files:
        fn = os.path.basename(fp)
        if '__' not in fn or fn.startswith('_') or fp in prog['done']: continue
        parts = fn.split('__')[0].split('-')
        while len(parts) < 9: parts.append('Unk')
        if any(is_garbage(parts[i]) for i in [2,3,5]):
            targets.append(fp)

    print(f"垃圾文件待处理: {len(targets)}  已处理: {len(prog['done'])}  更新:{prog['updated']} 跳过:{prog['skipped']}")

    for idx, filepath in enumerate(targets):
        fn = os.path.basename(filepath)
        prefix, suffix = fn.rsplit('__', 1)
        trunc = suffix.replace('.plist','')
        parts = prefix.split('-')
        while len(parts) < 9: parts.append('Unk')

        print(f"[{idx+1}/{len(targets)}] {fn[:65]}…")

        candidates = repo_map.get(trunc, [])
        if not candidates:
            print(f"  ⚠️  No repo")
            prog['done'].append(filepath); prog['skipped'] += 1
            save_prog(prog); continue

        full_repo = candidates[0]
        owner, rname = full_repo.split('/', 1)
        vendor = detect_vendor(f"{owner} {rname}")
        board = extract_board(rname)
        cpu   = extract_cpu(rname)
        gpu   = extract_gpu(rname)

        readme = get_readme(owner, rname)
        time.sleep(0.5)
        igpu = audio = eth = wifi = None
        if readme:
            igpu = extract_igpu(readme)
            audio = extract_audio(readme)
            eth = extract_eth(readme)
            wifi = extract_wifi(readme)
            if not board: board = extract_board(readme[:400])
            if not cpu:   cpu   = extract_cpu(readme[:400])
            if not gpu:   gpu   = extract_gpu(readme[:400])

        changed = False
        for idx2, val in [(2,board),(3,cpu),(5,gpu)]:
            if is_garbage(parts[idx2]) and val:
                parts[idx2] = san(val); changed = True
        for idx2, val in [(1,vendor),(2,board),(3,cpu),(4,igpu),(5,gpu),(6,audio),(7,eth),(8,wifi)]:
            if val and parts[idx2] == 'Unk':
                parts[idx2] = san(val); changed = True

        if changed:
            new_fn = '-'.join(parts[:9]) + f'__{trunc}.plist'
            new_fp = os.path.join(os.path.dirname(filepath), new_fn)
            try:
                os.rename(filepath, new_fp)
                print(f"  ✅ {new_fn[:65]}…")
                prog['done'].append(new_fp); prog['updated'] += 1
            except Exception as e:
                print(f"  ❌ {e}")
                prog['done'].append(filepath); prog['skipped'] += 1
        else:
            print(f"  → unchanged  board={board} cpu={cpu}")
            prog['done'].append(filepath); prog['skipped'] += 1

        if (idx+1) % 3 == 0: save_prog(prog)

    save_prog(prog)
    print(f"\nDONE — Updated:{prog['updated']} Skipped:{prog['skipped']}")

if __name__ == "__main__":
    main()
