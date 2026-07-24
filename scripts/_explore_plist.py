#!/usr/bin/env python3
"""探索 efidata plist 文件结构"""
import plistlib, json, os, glob

sample = "G:/Codes/OpenCoreEFIs/efidata/AMD-Zen+-Ryzen2000/AMD-ASRock-ASROCKB450MPRO4HTTPS-AMDRYZEN5350036GHZHT-HD8000-GIGABYTERX5500X-ALC892-RTL8111-Unk__ASROCK-B450M-PRO4-HA.plist"

with open(sample, 'rb') as f:
    plist = plistlib.load(f)

# PlatformInfo
pi = plist.get('PlatformInfo', {})
generic = pi.get('Generic', {})
print("=== PlatformInfo.Generic ===")
for k, v in generic.items():
    print(f"  {k}: {v}")

# DeviceProperties
dp = plist.get('DeviceProperties', {})
add = dp.get('Add', {})
print("\n=== DeviceProperties.Add (first 5) ===")
for i, (k, v) in enumerate(add.items()):
    if i >= 5: break
    print(f"  {k}:")
    if isinstance(v, dict):
        for vk, vv in v.items():
            print(f"    {vk}: {vv}")
