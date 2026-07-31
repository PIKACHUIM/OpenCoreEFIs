#!/usr/bin/env python3
"""
normalize-mbconfs.py — 规范化 mbconfs.json 中的 Conf 条目，确保所有字段完整
用法: python scripts/normalize-mbconfs.py
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MB_PATH = ROOT / "data" / "mbconfs.json"

# 完整的 Conf 字段默认值
CONF_DEFAULTS = {
    "macOS": "",
    "cpu": "",
    "igpu": "",
    "dgpu_vendor": "",
    "dgpu_series": "",      # 新增字段
    "dgpu_model": "",
    "audio_vendor": "",
    "audio_model": "",
    "audio_type": "Onboard PCI",
    "audio_layout_id": 0,
    "disk_vendor": "",
    "disk_model": "",
    "disk_type": "",
    "eth": "",
    "wifi": "",
    "usb_eth": "",
    "kb_type": "USB",
    "input_type": "mouse",
    "special": [],
}

def normalize_conf(conf):
    """确保 Conf 对象包含所有字段，缺失的用默认值填充"""
    if not isinstance(conf, dict):
        return dict(CONF_DEFAULTS)
    normalized = dict(CONF_DEFAULTS)  # 先放默认值
    for key, value in conf.items():
        if key in normalized:
            normalized[key] = value
    return normalized

def main():
    print(f"读取 {MB_PATH} ...")
    with open(MB_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    total_boards = 0
    fixed_boards = 0
    added_fields = set()

    for generation, vendors in data.items():
        for vendor, vendor_codes in vendors.items():
            for vendor_code, boards in vendor_codes.items():
                for board_model, config_data in boards.items():
                    total_boards += 1
                    if not isinstance(config_data, dict):
                        continue
                    conf = config_data.get("Conf", {})
                    if not isinstance(conf, dict):
                        config_data["Conf"] = dict(CONF_DEFAULTS)
                        fixed_boards += 1
                        added_fields.update(CONF_DEFAULTS.keys())
                        continue

                    # 检查缺失字段
                    missing = [k for k in CONF_DEFAULTS if k not in conf]
                    if missing:
                        for k in missing:
                            conf[k] = CONF_DEFAULTS[k]
                        added_fields.update(missing)
                        fixed_boards += 1

    print(f"主板总数: {total_boards}")
    print(f"已修复主板数: {fixed_boards} (补充了缺失字段)")
    if added_fields:
        print(f"补充的字段: {sorted(added_fields)}")

    # 写回
    print(f"写入 {MB_PATH} ...")
    with open(MB_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    print("Done: normalization completed")

if __name__ == "__main__":
    main()
