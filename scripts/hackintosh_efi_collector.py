#!/usr/bin/env python3
"""Hackintosh EFI Collector - saves after EVERY query so timeout-safe"""
import requests, json, os, time, re, base64, signal, sys
from collections import defaultdict

TOKEN = os.environ.get("GITHUB_TOKEN", "")
HEADERS = {"Authorization": f"token {TOKEN}",
           "Accept": "application/vnd.github.v3+json",
           "User-Agent": "HackintoshEFICollector/1.0"}
OUT = "/sessions/pensive-magical-faraday/mnt/HackintoshUI/EFI-Collection"
LOG = os.path.join(OUT, "_log.json")
CONFIG_PATHS = [
    "EFI/OC/config.plist", "OC/config.plist", "config.plist",
    "EFI/CLOVER/config.plist", "Hackintosh/EFI/OC/config.plist",
]
os.makedirs(OUT, exist_ok=True)

CATEGORIES = {
    "Intel-2nd-SandyBridge": ["sandy bridge hackintosh opencore","z68 hackintosh opencore","i5-2500K hackintosh EFI","i7-2600K hackintosh EFI"],
    "Intel-3rd-IvyBridge":   ["ivy bridge hackintosh opencore EFI","z77 hackintosh opencore","i7-3770 hackintosh opencore","i5-3570 hackintosh opencore"],
    "Intel-4th-Haswell":     ["haswell hackintosh opencore EFI","z97 hackintosh opencore","z87 hackintosh opencore","i7-4790K hackintosh","i5-4690K hackintosh"],
    "Intel-5th-Broadwell":   ["broadwell hackintosh opencore","z97 broadwell hackintosh","i7-5775C hackintosh opencore"],
    "Intel-6th-Skylake":     ["skylake hackintosh opencore EFI","z170 hackintosh opencore","i7-6700K hackintosh opencore","i5-6600K hackintosh"],
    "Intel-7th-KabyLake":    ["kaby lake hackintosh opencore EFI","z270 hackintosh opencore","i7-7700K hackintosh opencore","i5-7600K hackintosh"],
    "Intel-8th-CoffeeLake":  ["coffee lake hackintosh opencore EFI","z370 hackintosh opencore","i7-8700K hackintosh opencore EFI","i9-8900K hackintosh"],
    "Intel-9th-CoffeeLake":  ["z390 hackintosh opencore EFI","i9-9900K hackintosh opencore","i7-9700K hackintosh opencore","i5-9600K hackintosh"],
    "Intel-10th-CometLake":  ["comet lake hackintosh opencore EFI","z490 hackintosh opencore","i9-10900K hackintosh opencore","i7-10700K hackintosh opencore","i5-10600K hackintosh"],
    "Intel-11th-RocketLake": ["rocket lake hackintosh opencore EFI","z590 hackintosh opencore","i9-11900K hackintosh","i7-11700K hackintosh opencore"],
    "Intel-11th-TigerLake":  ["tiger lake hackintosh opencore EFI","i7-1185G7 hackintosh","i5-1135G7 hackintosh opencore"],
    "Intel-12th-AlderLake":  ["alder lake hackintosh opencore EFI","z690 hackintosh opencore","b660 hackintosh opencore","i9-12900K hackintosh opencore","i7-12700K hackintosh opencore","i5-12600K hackintosh"],
    "Intel-13th-RaptorLake": ["raptor lake hackintosh opencore EFI","z790 hackintosh opencore","i9-13900K hackintosh opencore","i7-13700K hackintosh opencore","i5-13600K hackintosh"],
    "Intel-14th-RaptorRefresh":["z790 hackintosh 14th opencore","i9-14900K hackintosh opencore","i7-14700K hackintosh opencore","i5-14600K hackintosh"],
    "AMD-Zen1-Ryzen1000":    ["ryzen 1000 hackintosh opencore EFI","x370 hackintosh opencore","b350 hackintosh opencore","ryzen 7 1700 hackintosh","ryzen 5 1600 hackintosh"],
    "AMD-Zen+-Ryzen2000":    ["ryzen 2000 hackintosh opencore EFI","x470 hackintosh opencore","b450 hackintosh opencore","ryzen 7 2700X hackintosh","ryzen 5 2600 hackintosh"],
    "AMD-Zen2-Ryzen3000":    ["ryzen 3000 hackintosh opencore EFI","x570 hackintosh opencore","ryzen 9 3950X hackintosh","ryzen 7 3700X hackintosh opencore","ryzen 5 3600 hackintosh"],
    "AMD-Zen3-Ryzen5000":    ["ryzen 5000 hackintosh opencore EFI","b550 hackintosh opencore ryzen","ryzen 9 5950X hackintosh","ryzen 7 5800X hackintosh opencore","ryzen 5 5600X hackintosh"],
    "AMD-Zen4-Ryzen7000":    ["ryzen 7000 hackintosh opencore EFI","am5 hackintosh opencore","b650 hackintosh opencore","ryzen 7 7700X hackintosh","ryzen 5 7600X hackintosh"],
    "Laptop-ThinkPad":       ["thinkpad hackintosh opencore EFI","x1 carbon hackintosh opencore","t480 hackintosh opencore","t490 hackintosh opencore","e14 hackintosh opencore"],
    "Laptop-Dell":           ["dell xps hackintosh opencore EFI","xps 15 hackintosh opencore","xps 13 hackintosh opencore","dell latitude hackintosh opencore"],
    "Laptop-ASUS":           ["asus laptop hackintosh opencore EFI","zenbook hackintosh opencore","vivobook hackintosh opencore","asus tuf hackintosh opencore laptop"],
    "Laptop-HP":             ["hp laptop hackintosh opencore EFI","hp elitebook hackintosh opencore","hp probook hackintosh opencore","hp envy hackintosh opencore"],
    "Laptop-Lenovo":         ["lenovo ideapad hackintosh opencore EFI","ideapad hackintosh opencore","lenovo yoga hackintosh opencore"],
    "Laptop-Huawei-Xiaomi":  ["matebook hackintosh opencore EFI","huawei hackintosh opencore","xiaomi hackintosh opencore EFI","mi notebook hackintosh"],
    "MSI-Desktop":           ["msi z490 hackintosh opencore EFI","msi z590 hackintosh opencore","msi z690 hackintosh opencore","msi z790 hackintosh opencore","msi b550 hackintosh opencore","msi x570 hackintosh opencore"],
    "Gigabyte-Desktop":      ["gigabyte z490 hackintosh opencore EFI","gigabyte z590 hackintosh opencore","gigabyte z690 hackintosh opencore EFI","gigabyte z790 hackintosh opencore","gigabyte b550 hackintosh opencore","gigabyte x570 hackintosh opencore"],
    "ASUS-Desktop":          ["asus z490 hackintosh opencore EFI","asus z590 hackintosh opencore","asus z690 hackintosh opencore EFI","asus z790 hackintosh opencore","asus b550 hackintosh opencore","asus rog strix hackintosh opencore"],
    "ASRock-Desktop":        ["asrock z490 hackintosh opencore EFI","asrock z690 hackintosh opencore","asrock b550 hackintosh opencore","asrock z790 hackintosh opencore"],
    "GPU-AMD-Polaris":       ["rx 580 hackintosh opencore EFI","rx 570 hackintosh opencore","rx 590 hackintosh opencore"],
    "GPU-AMD-Vega":          ["vega 56 hackintosh opencore EFI","vega 64 hackintosh opencore","radeon vii hackintosh opencore"],
    "GPU-AMD-RDNA1":         ["rx 5700 xt hackintosh opencore EFI","rx 5500 xt hackintosh opencore"],
    "GPU-AMD-RDNA2":         ["rx 6600 hackintosh opencore EFI","rx 6700 xt hackintosh opencore","rx 6800 hackintosh opencore","rx 6900 xt hackintosh opencore"],
    "GPU-AMD-RDNA3":         ["rx 7600 hackintosh opencore EFI","rx 7900 hackintosh opencore","rx 7800 xt hackintosh opencore"],
    "GPU-NVIDIA-Kepler":     ["nvidia kepler hackintosh EFI","gtx 770 hackintosh opencore","gtx 680 hackintosh"],
    "GPU-NVIDIA-Pascal":     ["gtx 1080 hackintosh opencore","gtx 1070 hackintosh opencore","gtx 1060 hackintosh opencore"],
}

VENDOR_MAP = [
    (r'gigabyte|aorus','Gigabyte'),(r'\basus\b|rog\b|prime\b|strix\b|tuf\b','ASUS'),
    (r'\bmsi\b|mortar|tomahawk','MSI'),(r'asrock|phantom|taichi','ASRock'),
    (r'colorful|七彩虹','Colorful'),(r'thinkpad','Lenovo-TP'),(r'\blenovo\b','Lenovo'),
    (r'\bdell\b','Dell'),(r'\bhp\b|elitebook|probook','HP'),
    (r'huawei|matebook','Huawei'),(r'xiaomi|\bmi\b','Xiaomi'),
]
CPU_P=[r'i[3579]-\d{4,5}[a-z]{0,3}',r'ryzen[\s-]?[3579][\s-]?\d{4}[a-z]*',r'g\d{4}[a-z]*']
GPU_P=[r'rx[\s-]?(?:vega[\s-]?\d+|\d{3,4}[a-z]*)',r'gtx[\s-]?\d{3,4}[a-z]*(?:[\s-]?ti)?',
       r'rtx[\s-]?\d{4}[a-z]*',r'uhd[\s-]?\d{3}',r'iris[\s-]?(?:xe|pro|plus)',r'vega[\s-]?\d{2}']
BRD_P=[r'z\d{3}[a-z\-]*',r'b\d{3}[a-z\-]*',r'h[1-9]\d{2}[a-z\-]*',r'x[1-9]\d{2}[a-z\-]*']
AUD_P=[r'alc[\s-]?\d{3,4}[a-z]*']
ETH_P=[r'i(?:210|211|217|218|219|225|226)[a-z]*',r'rtl(?:8111|8125|8168)',r'2\.5g(?:be)?']
WIFI_P=[r'bcm94360[a-z0-9]*',r'bcm9\d{4}[a-z0-9]*',r'dw\d{4}',r'ax2\d{2}[a-z0-9]*']

def san(s): return re.sub(r'[<>:"/\\|?*\x00-\x1f]','_',str(s)).strip('._- ')[:45]
def fst(txt,pats):
    t=txt.lower()
    for p in pats:
        m=re.search(p,t)
        if m: return m.group(0).upper().replace(' ','')
    return 'Unk'
def vend(txt):
    t=txt.lower()
    for p,n in VENDOR_MAP:
        if re.search(p,t): return n
    return 'Unk'
def plat(txt,cat):
    t=txt.lower()
    if any(x in t for x in ['ryzen','threadripper',' amd ','zen','bulldozer','fx-']): return 'AMD'
    return 'AMD' if cat.startswith('AMD') else 'Intel'
def igpu(txt):
    t=txt.lower()
    if re.search(r'iris\s*xe|alder|raptor|12th|13th|14th',t): return 'IrisXe'
    m=re.search(r'uhd\s*(\d{3})',t)
    if m: return f'UHD{m.group(1)}'
    if re.search(r'hd\s*[34567][0-9]{3}|skylake|kaby|coffee|comet',t): return 'HD630'
    if re.search(r'vega\s*\d+|5700g|5600g',t): return 'RdnVega'
    return 'Unk'
def make_fname(rname,desc,cat):
    c=f"{rname} {desc}".replace('-',' ').replace('_',' ')
    parts=[plat(c,cat),vend(c),fst(c,BRD_P),fst(c,CPU_P),igpu(c),fst(c,GPU_P),fst(c,AUD_P),fst(c,ETH_P),fst(c,WIFI_P)]
    return '-'.join(san(p) for p in parts)+'__'+san(rname[:20])+'.plist'

sess=requests.Session(); sess.headers.update(HEADERS)

# Global state (saved after every query)
_state = {}

def save():
    with open(LOG,'w') as f:
        json.dump({
            'seen':    list(_state['seen']),
            'done_q':  list(_state['done_q']),
            'done_cats':list(_state['done_cats']),
            'stats':   dict(_state['stats']),
        }, f, indent=2, ensure_ascii=False)

def gh(url,params=None):
    for _ in range(3):
        try: r=sess.get(url,params=params,timeout=20)
        except Exception as e: print(f"  net err:{e}"); time.sleep(5); continue
        if r.status_code==403:
            reset=int(r.headers.get('X-RateLimit-Reset',time.time()+62))
            wait=max(reset-time.time(),5)+3
            print(f"  ⏳ rate-limit → sleep {wait:.0f}s"); time.sleep(wait); continue
        if r.status_code in (422,451,404): return None
        if r.ok: return r
    return None

def search_repos(q):
    items=[]
    for pg in range(1,4):
        r=gh("https://api.github.com/search/repositories",
             {"q":q,"sort":"stars","order":"desc","per_page":30,"page":pg})
        if not r: break
        batch=r.json().get('items',[])
        items.extend(batch)
        if len(batch)<30: break
        time.sleep(2.2)
    return items

def try_dl(owner,repo):
    for p in CONFIG_PATHS:
        r=gh(f"https://api.github.com/repos/{owner}/{repo}/contents/{p}")
        if not r: continue
        d=r.json()
        if isinstance(d,dict) and d.get('encoding')=='base64':
            try:
                c=base64.b64decode(d['content'])
                if b'<plist' in c: return c, p
            except: pass
        elif isinstance(d,dict) and d.get('download_url'):
            r2=sess.get(d['download_url'],timeout=15)
            if r2.ok and b'<plist' in r2.content: return r2.content, p
        time.sleep(0.3)
    return None,None

def handle_sig(sig,frame):
    print("\n  ⚡ Signal received — saving and exiting…")
    save(); sys.exit(0)
signal.signal(signal.SIGTERM, handle_sig)
signal.signal(signal.SIGINT,  handle_sig)

def main():
    # Load state
    try:
        with open(LOG) as f: s=json.load(f)
    except: s={}
    _state.update({
        'seen':     set(s.get('seen',[])),
        'done_q':   set(s.get('done_q',[])),
        'done_cats':set(s.get('done_cats',[])),
        'stats':    defaultdict(int, s.get('stats',{})),
    })
    total = sum(_state['stats'].values())
    print(f"\n{'='*65}")
    print(f"  Hackintosh EFI Collector  |  cats done: {len(_state['done_cats'])}/{len(CATEGORIES)}")
    print(f"  Files: {total}  |  Repos seen: {len(_state['seen'])}  |  Queries done: {len(_state['done_q'])}")
    print(f"{'='*65}\n")

    for cat, queries in CATEGORIES.items():
        if cat in _state['done_cats']:
            print(f"  ✅ [skip] {cat}")
            continue
        cat_dir=os.path.join(OUT,cat); os.makedirs(cat_dir,exist_ok=True)
        print(f"\n{'─'*55}")
        print(f"  [{cat}]")

        all_q_done=True
        for q in queries:
            qkey=f"{cat}::{q}"
            if qkey in _state['done_q']:
                print(f"  ✓q [done] {q!r}"); continue
            all_q_done=False

            print(f"  🔍 {q!r}")
            repos=search_repos(q)
            time.sleep(2.2)
            new=[r for r in repos if r['full_name'] not in _state['seen']]
            print(f"     {len(repos)} found, {len(new)} new")

            for repo in new:
                fn=repo['full_name']; _state['seen'].add(fn)
                owner,rname=fn.split('/',1)
                desc=repo.get('description') or ''
                stars=repo.get('stargazers_count',0)
                if stars<1 and 'hackintosh' not in fn.lower() and 'opencore' not in fn.lower():
                    continue
                content,_=try_dl(owner,rname)
                if content:
                    out_name=make_fname(rname,desc,cat)
                    out_path=os.path.join(cat_dir,out_name)
                    if os.path.exists(out_path): out_path=out_path.replace('.plist','_b.plist')
                    try:
                        with open(out_path,'wb') as f: f.write(content)
                        _state['stats'][cat]+=1
                        print(f"     ✓ [{stars}★] {out_name[:70]}")
                    except Exception as e:
                        print(f"     ✗ {e}")
                time.sleep(0.3)

            # ← Save after EVERY query
            _state['done_q'].add(qkey)
            save()
            print(f"     💾 saved (query done)")

        if all_q_done or all(f"{cat}::{q}" in _state['done_q'] for q in queries):
            _state['done_cats'].add(cat)
            save()
            print(f"  ✅ {cat} COMPLETE ({_state['stats'][cat]} files)")

    total=sum(_state['stats'].values())
    print(f"\n{'='*65}")
    print("  SUMMARY")
    for c,n in sorted(_state['stats'].items()):
        bar='█'*min(n,35)
        print(f"  {c:<38} {n:>4}  {bar}")
    print(f"\n  Total files: {total}  |  Repos: {len(_state['seen'])}")
    print(f"{'='*65}\n")
    save()

if __name__=='__main__': main()
