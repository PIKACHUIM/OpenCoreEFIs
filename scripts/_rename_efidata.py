#!/usr/bin/env python3
"""
efidata 文件重命名脚本 - 先做 dry-run 预览，确认后执行
用法: python _rename_efidata.py          # dry-run
      python _rename_efidata.py --apply   # 实际执行
"""
import plistlib, json, os, re, shutil, sys
from pathlib import Path

BASE = Path("G:/Codes/OpenCoreEFIs")
EFIDATA_DIR = BASE / "efidata"
EFIDATA_JSON = BASE / "efidata.json"
BACKUP_DIR = BASE / "efidata_backup"

DRY_RUN = '--apply' not in sys.argv

AUDIO_CODECS = ['ALC662','ALC887','ALC888','ALC889','ALC892','ALC897','ALC898',
    'ALC1150','ALC1200','ALC1220','ALC255','ALC256','ALC257','ALC260',
    'ALC269','ALC270','ALC282','ALC283','ALC285','ALC286','ALC287',
    'ALC290','ALC292','ALC293','ALC294','ALC295','ALC298','ALC299',
    'ALC3232','ALC3234','ALC4080','ALC4082']

NIC_CODECS = ['RTL8111','RTL8125','RTL8168','RTL8169','I211','I219',
    'I225','I226','AX200','AX201','AX210','BCM94360','BCM943602',
    'DW1560','DW1820A']

VENDORS = ['ASRock','ASUS','Asus','Gigabyte','MSI','Huawei','Lenovo',
           'Dell','HP','Honor','Acer','Colorful','Biostar','ONDA','HuaNan','Generic']

GPU_BRANDS = ['GIGABYTE','ASUS','MSI','XFX','SAPPHIRE','POWERCOLOR','ASROCK']

def strip_brand(s):
    """去除GPU厂商前缀"""
    for b in GPU_BRANDS:
        if s.upper().startswith(b):
            return s[len(b):]
    return s

def extract_vendor_chipset(parts):
    """从文件名段中提取厂商和芯片组"""
    vendor = 'Unk'
    chipset = 'Unk'
    
    for p in parts:
        p_upper = p.upper()
        # 尝试匹配厂商
        for v in VENDORS:
            if p_upper == v.upper() or p_upper.startswith(v.upper() + '-'):
                vendor = v
                break
        if vendor != 'Unk':
            # 下一个段可能是芯片组
            idx = parts.index(p)
            if idx + 1 < len(parts):
                next_p = parts[idx + 1]
                m = re.match(r'([ABHXZ]\d{2,3})([MIA]?.*)', next_p.upper())
                if m:
                    chipset = m.group(1) + (m.group(2)[:2] if len(m.group(2))<=2 else '')
                    break
    return vendor, chipset

def extract_cpu(parts):
    """提取CPU型号"""
    for p in parts:
        p_clean = p.upper().replace(' ','').replace('_','')
        
        # AMD Ryzen: RYZEN53600 -> R5-3600
        m = re.search(r'(?:AMD)?(?:RYZEN)?(\d)\s*(\d{3,4})\s*([XGH]?)', p_clean)
        if m:
            cpu = f"R{m.group(1)}-{m.group(2)}"
            if m.group(3):
                cpu += m.group(3)
            return cpu
        
        # Intel: INTELCOREI5-9400F -> i5-9400F
        m = re.search(r'(?:INTEL)?(?:CORE)?I(\d)\s*[-]?\s*(\d{2,4})\s*([KFHQTU]?)', p_clean)
        if m:
            cpu = f"i{m.group(1)}-{m.group(2)}"
            if m.group(3):
                cpu += m.group(3)
            return cpu
        
        # 简单匹配 HACKINTOSH-R5-3600 这种
        m = re.search(r'[RI](\d)[-](\d{3,4}[XGFHKQT]?)', p_clean)
        if m:
            prefix = 'R' if p_clean.startswith('R') or 'RYZEN' in p_clean else 'i'
            return f"{prefix}{m.group(1)}-{m.group(2)}"
    
    return 'Unk'

def extract_gpus(parts):
    """提取iGPU和dGPU"""
    igpu = 'Unk'
    dgpu = 'Unk'
    
    for p in parts:
        p_upper = p.upper().replace(' ', '').replace('_', '')
        p_clean = strip_brand(p_upper)
        
        # Intel iGPU
        m = re.search(r'(HD\d{3,4}|UHD\d{3,4}|IRIS\s*PLUS\s*\d{3}|IRIS\d{3})', p_clean)
        if m:
            g = m.group(1).replace(' ', '')
            if igpu == 'Unk':
                igpu = g
            continue
        
        # AMD dGPU
        m = re.search(r'(RX\d{3,4}\s*X?T?|VEGA\d{1,3}|RADEONRX\d{3,4}|R\d{1}[\s]*FURY)', p_clean)
        if m:
            g = m.group(1).replace('RADEON','').replace(' ', '')
            if dgpu == 'Unk':
                dgpu = g
            continue
        
        # NVIDIA dGPU  
        m = re.search(r'(GTX?\d{3,4}\s*T?I?|GEFORCE\s*GTX?\d{3,4})', p_clean)
        if m:
            g = m.group(1).replace('GEFORCE','').replace(' ', '')
            if dgpu == 'Unk':
                dgpu = g
            continue
        
        # AMD generic
        m = re.search(r'(AMD\s*RX\d{3,4})', p_clean)
        if m:
            if dgpu == 'Unk':
                dgpu = m.group(1).replace(' ', '')
    
    return igpu, dgpu

def extract_audio_nic(parts):
    """提取声卡和网卡"""
    audio = 'Unk'
    nic = 'Unk'
    
    all_text = '-'.join(parts).upper()
    
    for ac in sorted(AUDIO_CODECS, key=len, reverse=True):
        if ac.upper() in all_text:
            audio = ac
            break
    
    for nc in sorted(NIC_CODECS, key=len, reverse=True):
        if nc.upper() in all_text:
            nic = nc
            break
    
    return audio, nic

def extract_suffix(parts):
    """提取主板型号后缀"""
    all_text = '-'.join(parts).upper().replace(' ','')
    
    suffix_map = [
        (r'PRO4', 'PRO4'), (r'PRO[-]?S', 'PRO-S'), (r'PRO[-]?VDH', 'PRO-VDH'),
        (r'MORTAR', 'MORTAR'), (r'TOMAHAWK', 'TOMAHAWK'),
        (r'STEEL[\s]*LEGEND', 'STEEL-LEGEND'), (r'TAICHI', 'TAICHI'),
        (r'AORUS[\s]*ELITE', 'AORUS-ELITE'), (r'AORUS[\s]*PRO', 'AORUS-PRO'),
        (r'AORUS[\s]*MASTER', 'AORUS-MASTER'), (r'AORUS[\s]*ULTRA', 'AORUS-ULTRA'),
        (r'AORUS', 'AORUS'),
        (r'ROG[\s]*STRIX', 'ROG-STRIX'), (r'STRIX', 'STRIX'),
        (r'TUF[\s]*GAMING', 'TUF-GAMING'), (r'TUF', 'TUF'),
        (r'PRIME[\s]*B', 'PRIME'), (r'PRIME[\s]*X', 'PRIME'), (r'PRIME[\s]*Z', 'PRIME'),
        (r'GAMING[\s]*PLUS', 'GAMING-PLUS'), (r'GAMING[\s]*PRO', 'GAMING-PRO'),
        (r'GAMING[\s]*X', 'GAMING-X'), (r'GAMING[\s]*K4', 'GAMING-K4'),
        (r'GAMING', 'GAMING'),
        (r'CHALLENGER', 'CHALLENGER'), (r'EDGE', 'EDGE'), (r'CARBON', 'CARBON'),
        (r'EXTREME', 'EXTREME'), (r'DS3H', 'DS3H'), (r'S2H', 'S2H'),
        (r'PLUS', 'PLUS'), (r'MAX', 'MAX'), (r'WIFI', 'WIFI'),
        (r'ITX', 'ITX'), (r'TB3', 'TB3'),
    ]
    
    for pattern, name in suffix_map:
        if re.search(pattern, all_text):
            return name
    
    return 'Unk'

def extract_platform_from_category(cat_name):
    """从分类名称确定平台"""
    cat_lower = cat_name.lower()
    if cat_lower.startswith('amd'):
        return 'AMD'
    return 'Intel'

def normalize_name(old_stem, category_name):
    """根据旧文件名和分类生成规范化名称"""
    parts = old_stem.split('-')
    
    platform = extract_platform_from_category(category_name)
    vendor, chipset = extract_vendor_chipset(parts)
    
    # 如果芯片组还没找到，从所有段中搜索
    if chipset == 'Unk':
        for p in parts:
            m = re.match(r'([ABHXZ]\d{2,3})([MIA]?)', p.upper())
            if m:
                cs = m.group(1)
                suffix_char = m.group(2)
                # 验证是有效的芯片组
                all_text = '-'.join(parts).upper()
                # 确保这个芯片组出现在合适位置
                chipset = cs
                break
    
    suffix = extract_suffix(parts)
    cpu = extract_cpu(parts)
    igpu, dgpu = extract_gpus(parts)
    audio, nic = extract_audio_nic(parts)
    
    disk = 'Unk'
    other = 'Unk'
    
    # 检查是否有 AX200/AX210 等无线网卡作为其他信息
    import re as re2
    all_text = '-'.join(parts).upper()
    if re2.search(r'AX20[01]|BCM94|DW1560|DW1820', all_text):
        if nic != 'Unk' and 'AX' not in nic:
            other = nic
            nic = [n for n in NIC_CODECS if n in all_text and 'AX' not in n and 'BCM' not in n]
            nic = nic[0] if nic else 'Unk'
    
    new_name = f"{platform}-{vendor}-{chipset}-{suffix}-{cpu}-{igpu}-{dgpu}-{audio}-{nic}-{disk}-{other}"
    return new_name

# 主流程
mode = "DRY-RUN" if DRY_RUN else "APPLY"
print(f"=== efidata 文件重命名工具 ({mode}) ===")
print(f"扫描目录: {EFIDATA_DIR}\n")

if not DRY_RUN:
    if not BACKUP_DIR.exists():
        shutil.copytree(EFIDATA_DIR, BACKUP_DIR)
        print("已备份到 efidata_backup\n")

total_files = 0
renamed = []

for cat_dir in sorted(EFIDATA_DIR.iterdir()):
    if not cat_dir.is_dir():
        continue
    cat_name = cat_dir.name
    plist_files = list(cat_dir.glob('*.plist'))
    if not plist_files:
        continue
    
    cat_renames = 0
    for plist_file in plist_files:
        total_files += 1
        old_name = plist_file.name
        old_stem = plist_file.stem
        
        new_stem = normalize_name(old_stem, cat_name)
        new_name = new_stem + '.plist'
        
        if old_name != new_name:
            cat_renames += 1
            if DRY_RUN:
                print(f"[{cat_name}]")
                print(f"  OLD: {old_name[:80]}")
                print(f"  NEW: {new_name[:80]}")
            else:
                new_path = cat_dir / new_name
                try:
                    if new_path.exists():
                        # 如果目标已存在，加序号
                        base = new_stem
                        counter = 1
                        while (cat_dir / f"{base}_{counter}.plist").exists():
                            counter += 1
                        new_path = cat_dir / f"{base}_{counter}.plist"
                    plist_file.rename(new_path)
                    renamed.append((cat_name, old_name, new_path.name))
                except Exception as e:
                    print(f"  错误: {e}")
    
    if cat_renames > 0 and not DRY_RUN:
        print(f"[{cat_name}] 重命名 {cat_renames} 个文件")

print(f"\n总计: {total_files} 个文件, 需要重命名 {renamed if not DRY_RUN else '见上方预览'}")

if not DRY_RUN and renamed:
    # 更新 efidata.json
    with open(EFIDATA_JSON, 'r', encoding='utf-8') as f:
        efidata = json.load(f)
    
    for cat, old, new in renamed:
        if cat in efidata and old in efidata[cat]:
            entry = efidata[cat].pop(old)
            entry['name'] = new
            efidata[cat][new] = entry
    
    with open(EFIDATA_JSON, 'w', encoding='utf-8') as f:
        json.dump(efidata, f, indent=2, ensure_ascii=False)
    print(f"已更新 efidata.json，共 {len(renamed)} 条记录")

if DRY_RUN:
    print("\n💡 这是预览模式。确认无误后运行: python _rename_efidata.py --apply")