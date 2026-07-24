#!/usr/bin/env python3
"""
以 JSON 方式安全批量修复 iigpufb.json
所有修改通过 json.load → 修改 dict → json.dump 完成
"""
import json, copy

PATH = "G:/Codes/OpenCoreEFIs/iigpufb.json"

with open(PATH, 'r', encoding='utf-8') as f:
    data = json.load(f)

fixes = 0

# ─── 1. device-id 修正 (canonical → plist 小端字节序) ───
def swap_device_id(v):
    """0xAABBCCDD → 0xCCDDAABB (每2字节swap)"""
    if not isinstance(v, str) or not v.startswith("0x") or len(v) != 10:
        return v
    h = v[2:]
    return "0x" + h[4:6] + h[6:8] + h[0:2] + h[2:4]

fix_map = [
    # 4th Haswell GT2: device-id should be 0x12040000 (swap of 0x04120000)
    ("Intel 4th Haswell", ["i5-4590(HD4400)", "i5-4440(HD4400)", "i5-4690(HD4400)",
        "i5-4690k(HD4400)", "i7-4771(HD4400)", "i7-4770(HD4400)"], "0x04120000", "0x12040000"),
    # 5th Broadwell GT2: 0x16260000 → 0x26160000
    ("Intel 5th Broadwell", ["i5-5250u(HD6000)", "i5-5550u(HD6000)", "i5-5650u(HD6000)"], "0x16260000", "0x26160000"),
    ("Intel 5th Broadwell", ["i5-5350h(IrisPro6200)", "i5-5350u(HD6000)", "i5-5675c(IrisPro6200)",
        "i5-5675r(IrisPro6200)"], "0x16260000", "0x26160000"),
    # 5th Broadwell GT3: 0x162b0000 → 0x2b160000
    ("Intel 5th Broadwell", ["i5-5257u(Iris6100)", "i5-5287u(Iris6100)",
        "i3-5157u(Iris6100)"], "0x162b0000", "0x2b160000"),
    # 6th Skylake: Iris540 0x19260000→0x26190000
    ("Intel 6th Skylake", ["i5-6260u(Iris540)"], "0x19260000", "0x26190000"),
    # 6th Skylake: HD530 0x19120000→0x12190000
    ("Intel 6th Skylake", ["i5-6500(HD530)", "i7-6700hq(HD530)"], "0x19120000", "0x12190000"),
    # 7th Kaby Lake: Iris640 0x59160000→0x16590000
    ("Intel 7th Kaby Lake", ["i5-7260u(Iris640)", "i7-7560u(Iris640)"], "0x59160000", "0x16590000"),
    # 7th Kaby Lake: Iris650 0x59150000→0x15590000
    ("Intel 7th Kaby Lake", ["i5-7267u(Iris650)", "i7-7567u(Iris650)"], "0x59150000", "0x15590000"),
    # 7th Kaby Lake: HD630 0x59120000→0x12590000
    ("Intel 7th Kaby Lake", ["i5-7300hq(HD630)", "i5-7440hq(HD630)", "i5-7500(HD630)"], "0x59120000", "0x12590000"),
    # 8th Coffee Lake: 0x3e9b0000→0x9b3e0000
    ("Intel 8th Coffee Lake", ["i7-8700(UHD630)"], "0x3e9b0000", "0x9b3e0000"),
    # 9th Coffee Lake: 0x3e9b0000→0x9b3e0000
    ("Intel 9th Coffee Lake", ["i9-9980hk(UHD630)"], "0x3e9b0000", "0x9b3e0000"),
    # 10th Comet Lake: 0x3e9b0000→0x9b3e0000
    ("Intel 10th Comet Lake", ["i5-10400(UHD630)", "i7-10750h(UHD630)"], "0x3e9b0000", "0x9b3e0000"),
]

for gen, cpu_list, old_val, new_val in fix_map:
    if gen not in data:
        continue
    for cpu in cpu_list:
        if cpu in data[gen] and data[gen][cpu].get("device-id") == old_val:
            data[gen][cpu]["device-id"] = new_val
            fixes += 1
            print(f"  [device-id] {gen} / {cpu}: {old_val} → {new_val}")

# ─── 2. SNB 移动端: AAPL,snb-platform-id 0x00020000 → 0x00010000 ───
snb_count = 0
for cpu, props in data.get("Intel 2nd Sandy Bridge", {}).items():
    if props.get("AAPL,snb-platform-id") == "0x00020000":
        props["AAPL,snb-platform-id"] = "0x00010000"
        snb_count += 1
fixes += snb_count
print(f"\n  [snb-platform-id] {snb_count} entries: 0x00020000 → 0x00010000")

# ─── 3. 移除所有 _note 字段 ───
note_count = 0
for gen_name, cpus in data.items():
    for cpu, props in cpus.items():
        if "_note" in props:
            del props["_note"]
            note_count += 1
fixes += note_count
print(f"\n  [_note] removed {note_count} notes")

# ─── 4. 为 Haswell GT3 补充缺失的核显配置 ───
haswell_gt3 = {
    "i5-4288u(Iris5100)": {
        "AAPL,ig-platform-id": "0x0600260a",
        "device-id": "0x2e0a0000",
        "framebuffer-patch-enable": "0x01000000",
        "framebuffer-stolenmem": "0x00003001",
        "framebuffer-fbmem": "0x00009000",
        "igpu": "Iris5100",
        "model": "Intel Iris Graphics 5100",
    },
    "i5-4350u(HD5000)": {
        "AAPL,ig-platform-id": "0x0600260a",
        "device-id": "0x260a0000",
        "framebuffer-patch-enable": "0x01000000",
        "framebuffer-stolenmem": "0x00003001",
        "framebuffer-fbmem": "0x00009000",
        "igpu": "HD5000",
        "model": "Intel HD Graphics 5000",
    },
    "i7-4550u(HD5000)": {
        "AAPL,ig-platform-id": "0x0600260a",
        "device-id": "0x260a0000",
        "framebuffer-patch-enable": "0x01000000",
        "framebuffer-stolenmem": "0x00003001",
        "framebuffer-fbmem": "0x00009000",
        "igpu": "HD5000",
        "model": "Intel HD Graphics 5000",
    },
}
for cpu, cfg in haswell_gt3.items():
    if cpu in data.get("Intel 4th Haswell", {}):
        data["Intel 4th Haswell"][cpu] = cfg
        fixes += 1
        print(f"  [GT3 config] Haswell / {cpu}")

# ─── 5. Coffee Lake GT3e Iris Plus 补充配置 ───
cfl_gt3e = {
    "i5-8259u(IrisPlus655)": "IrisPlus655",
    "i5-8269u(IrisPlus655)": "IrisPlus655",
    "i5-8279u(IrisPlus655)": "IrisPlus655",
    "i7-8557u(IrisPlus650)": "IrisPlus650",
    "i7-8559u(IrisPlus655)": "IrisPlus655",
    "i7-8569u(IrisPlus655)": "IrisPlus655",
}
for cpu, igpu in cfl_gt3e.items():
    if cpu in data.get("Intel 8th Coffee Lake", {}):
        data["Intel 8th Coffee Lake"][cpu] = {
            "AAPL,ig-platform-id": "0x0900a53e",
            "device-id": "0xa53e0000",
            "framebuffer-patch-enable": "0x01000000",
            "framebuffer-stolenmem": "0x00003001",
            "framebuffer-fbmem": "0x00009000",
            "igpu": igpu,
            "model": f"Intel Iris Plus Graphics {igpu.replace('IrisPlus', '')}",
        }
        fixes += 1
        print(f"  [GT3e config] Coffee Lake / {cpu}")

# ─── 6. i7-8706g: 修正 device-id 并移除 _note (已在步骤3处理) ───
if "i7-8706g(UHD630)" in data.get("Intel 8th Coffee Lake", {}):
    entry = data["Intel 8th Coffee Lake"]["i7-8706g(UHD630)"]
    if entry.get("device-id") == "0x3e9b0000":
        entry["device-id"] = "0x9b3e0000"
        fixes += 1
        print(f"  [device-id] 8th / i7-8706g: 0x3e9b0000 → 0x9b3e0000")

# ─── 7. i9-10980hk: 修正 device-id ───
if "i9-10980hk(UHD630)" in data.get("Intel 10th Comet Lake", {}):
    entry = data["Intel 10th Comet Lake"]["i9-10980hk(UHD630)"]
    if entry.get("device-id") == "0x3e9b0000":
        entry["device-id"] = "0x9b3e0000"
        fixes += 1
        print(f"  [device-id] 10th / i9-10980hk: 0x3e9b0000 → 0x9b3e0000")

# ─── 保存 ───
with open(PATH, 'w', encoding='utf-8') as f:
    json.dump(data, f, indent=2, ensure_ascii=False)

gen_count = len(data)
total = sum(len(cpus) for cpus in data.values())
print(f"\n✅ Done: {fixes} fixes applied, {gen_count} generations, {total} entries")
print(f"✅ Valid JSON written to {PATH}")
