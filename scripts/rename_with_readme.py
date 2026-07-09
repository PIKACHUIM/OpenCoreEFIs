#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""从 README 提取硬件信息并重命名 EFI 文件"""
import os, sys, json, time, re, signal
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import base64

TOKEN = os.environ.get("GITHUB_TOKEN", "")
BASE = "/sessions/pensive-magical-faraday/mnt/HackintoshUI/EFI-Collection"
LOG_FILE = f"{BASE}/_log.json"
RENAME_LOG = f"{BASE}/_rename_progress.json"

# 读取原始日志，构建 repo 映射
with open(LOG_FILE) as f:
    orig_log = json.load(f)

def san(s):
    """与原脚本相同的sanitize函数"""
    return re.sub(r'[<>:"/\\|?*\x00-\x1f]','_',str(s)).strip('._- ')[:45]

# 构建映射：截断的repo名 → [owner/repo列表]
repo_map = {}
for full_name in orig_log['seen']:
    repo_name = full_name.split('/')[-1]
    truncated = san(repo_name[:20])
    if truncated not in repo_map:
        repo_map[truncated] = []
    repo_map[truncated].append(full_name)

print(f"Loaded {len(orig_log['seen'])} repos, {len(repo_map)} unique truncated names")

def api_get(url):
    """GitHub API调用"""
    req = Request(url, headers={
        "Authorization": f"token {TOKEN}",
        "Accept": "application/vnd.github.v3+json"
    })
    try:
        with urlopen(req, timeout=15) as r:
            return json.loads(r.read())
    except HTTPError as e:
        if e.code == 404:
            return None
        print(f"    ⚠️ API error {e.code}")
        return None
    except Exception as e:
        print(f"    ⚠️ {e}")
        return None

def get_readme(owner, repo):
    """获取README内容"""
    for name in ["README.md", "README", "readme.md", "Readme.md", "README.MD"]:
        data = api_get(f"https://api.github.com/repos/{owner}/{repo}/contents/{name}")
        if data and "content" in data:
            try:
                return base64.b64decode(data["content"]).decode("utf-8", errors="ignore")
            except:
                pass
    return None

def extract_hw(readme_text):
    """从README提取硬件信息"""
    if not readme_text:
        return {}
    
    hw = {}
    text = readme_text.lower()
    
    # 主板
    board_patterns = [
        r'(?:motherboard|mainboard|board|mb)[:\s]+([^\n]{3,50})',
        r'((?:z|h|b|x)\d{3}[a-z\d\s\-]{0,20})',
    ]
    for p in board_patterns:
        m = re.search(p, text)
        if m:
            b = m.group(1).strip().upper()
            b = re.sub(r'[^\w\-]', '', b)[:20]
            if len(b) >= 3:
                hw['board'] = b
                break
    
    # CPU
    cpu_patterns = [
        r'(?:cpu|processor)[:\s]+([^\n]{3,40})',
        r'(i[3579]-\d{4,5}[a-z]{0,2})',
        r'(ryzen\s+[3579]\s+\d{4}[a-z]{0,2})',
        r'(xeon\s+[ew]-?\d{4}[a-z]{0,2})',
    ]
    for p in cpu_patterns:
        m = re.search(p, text)
        if m:
            c = m.group(1).strip().upper()
            c = re.sub(r'[^\w\-]', '', c)[:20]
            if len(c) >= 4:
                hw['cpu'] = c
                break
    
    # 核显
    igpu_patterns = [
        r'(uhd\s*\d{3})',
        r'(hd\s*\d{3,4})',
        r'(iris\s*xe)',
        r'(vega\s*\d+)',
    ]
    for p in igpu_patterns:
        m = re.search(p, text)
        if m:
            hw['igpu'] = m.group(1).upper().replace(' ', '')[:10]
            break
    
    # 独显
    gpu_patterns = [
        r'(?:dgpu|gpu|graphics card|video card)[:\s]+([^\n]{3,40})',
        r'(rx\s*\d{3,4}\s*xt?)',
        r'(gtx\s*\d{3,4}\s*ti?)',
        r'(rtx\s*\d{3,4}\s*ti?)',
    ]
    for p in gpu_patterns:
        m = re.search(p, text)
        if m:
            g = m.group(1).strip().upper()
            g = re.sub(r'[^\w\-]', '', g)[:15]
            if len(g) >= 4:
                hw['gpu'] = g
                break
    
    # 声卡
    if 'alc' in text:
        m = re.search(r'alc\s*(\d{3,4})', text)
        if m:
            hw['audio'] = f"ALC{m.group(1)}"
    
    # 有线网卡
    eth_patterns = [r'i(21[01578]|22[56])[a-z]?', r'rtl(8111|8125|8168)', r'2\.5g']
    for p in eth_patterns:
        m = re.search(p, text)
        if m:
            hw['ethernet'] = m.group(0).upper().replace('.', '')[:10]
            break
    
    # WiFi
    wifi_patterns = [
        r'(bcm\d{5,6})',
        r'(ax20[01])',
        r'(dw\d{4})',
    ]
    for p in wifi_patterns:
        m = re.search(p, text)
        if m:
            hw['wifi'] = m.group(1).upper()[:10]
            break
    
    return hw

def load_progress():
    if os.path.exists(RENAME_LOG):
        with open(RENAME_LOG) as f:
            return json.load(f)
    return {"processed": [], "updated": 0, "failed": 0, "skipped": 0}

def save_progress(prog):
    with open(RENAME_LOG, 'w') as f:
        json.dump(prog, f, indent=2)

def handle_sig(sig, frame):
    print("\n  ⚡ Saving and exiting…")
    sys.exit(0)

signal.signal(signal.SIGTERM, handle_sig)
signal.signal(signal.SIGINT, handle_sig)

def main():
    print("="*70)
    print("  EFI Renamer: Extract hardware from README")
    print("="*70)
    
    prog = load_progress()
    
    # 收集所有需要处理的文件
    all_files = []
    for root, dirs, files in os.walk(BASE):
        for f in files:
            if f.endswith('.plist') and '__' in f and not f.startswith('_'):
                fp = os.path.join(root, f)
                if fp not in prog['processed']:
                    all_files.append(fp)
    
    print(f"\n  Files to process: {len(all_files)}")
    print(f"  Already processed: {len(prog['processed'])}")
    print(f"  Updated: {prog['updated']}, Failed: {prog['failed']}, Skipped: {prog['skipped']}\n")
    
    for idx, filepath in enumerate(all_files):
        filename = os.path.basename(filepath)
        
        # 从文件名提取截断的repo名
        if '__' not in filename:
            continue
        
        prefix, suffix = filename.rsplit('__', 1)
        truncated_repo = suffix.replace('.plist', '')
        
        print(f"\n[{idx+1}/{len(all_files)}] {filename[:65]}...")
        
        # 查找对应的完整repo
        candidates = repo_map.get(truncated_repo, [])
        if not candidates:
            print(f"  ⚠️  No repo found for '{truncated_repo}'")
            prog['processed'].append(filepath)
            prog['failed'] += 1
            continue
        
        if len(candidates) > 1:
            print(f"  ⚠️  Multiple repos match: {candidates}")
            # 取第一个
        
        full_repo = candidates[0]
        owner, repo = full_repo.split('/')
        
        print(f"  Repo: {full_repo}")
        
        # 获取README
        readme = get_readme(owner, repo)
        if not readme:
            print(f"  ⚠️  No README found")
            prog['processed'].append(filepath)
            prog['skipped'] += 1
            time.sleep(0.5)
            continue
        
        # 提取硬件信息
        hw = extract_hw(readme)
        if not hw:
            print(f"  ⚠️  No hardware info extracted")
            prog['processed'].append(filepath)
            prog['skipped'] += 1
            time.sleep(0.5)
            continue
        
        print(f"  Hardware: {hw}")
        
        # 构建新文件名
        # 保留原始的Platform-Vendor部分，只更新硬件部分
        parts = prefix.split('-')
        if len(parts) >= 9:
            # 更新硬件字段
            if 'board' in hw:
                parts[2] = hw['board']
            if 'cpu' in hw:
                parts[3] = hw['cpu']
            if 'igpu' in hw:
                parts[4] = hw['igpu']
            if 'gpu' in hw:
                parts[5] = hw['gpu']
            if 'audio' in hw:
                parts[6] = hw['audio']
            if 'ethernet' in hw:
                parts[7] = hw['ethernet']
            if 'wifi' in hw:
                parts[8] = hw['wifi']
            
            new_prefix = '-'.join(parts)
            new_filename = f"{new_prefix}__{truncated_repo}.plist"
            new_filepath = os.path.join(os.path.dirname(filepath), new_filename)
            
            # 如果文件名有实质性变化才重命名
            if new_filename != filename and 'Unk' in prefix:
                try:
                    os.rename(filepath, new_filepath)
                    print(f"  ✅ Renamed to: {new_filename[:60]}...")
                    prog['processed'].append(new_filepath)
                    prog['updated'] += 1
                except Exception as e:
                    print(f"  ❌ Rename failed: {e}")
                    prog['processed'].append(filepath)
                    prog['failed'] += 1
            else:
                print(f"  → No change needed")
                prog['processed'].append(filepath)
                prog['skipped'] += 1
        else:
            prog['processed'].append(filepath)
            prog['skipped'] += 1
        
        # 每10个文件保存一次进度
        if (idx + 1) % 10 == 0:
            save_progress(prog)
        
        # 限速：每个请求间隔0.5秒
        time.sleep(0.5)
    
    save_progress(prog)
    
    print("\n" + "="*70)
    print(f"  COMPLETE")
    print(f"  Total processed: {len(prog['processed'])}")
    print(f"  Updated: {prog['updated']}")
    print(f"  Skipped: {prog['skipped']}")
    print(f"  Failed: {prog['failed']}")
    print("="*70)

if __name__ == "__main__":
    main()
