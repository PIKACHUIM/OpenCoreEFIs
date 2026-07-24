#!/usr/bin/env python3
"""修复 iigpufb.json 的 JSON 格式问题"""
import re, json

path = "G:/Codes/OpenCoreEFIs/iigpufb.json"

with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

# 修复1: 修复缩进丢失的 AAPL,snb-platform-id
content = re.sub(
    r'\n\"AAPL,snb-platform-id\"',
    '\n      \"AAPL,snb-platform-id\"',
    content
)
content = re.sub(
    r'^\"AAPL,snb-platform-id\"',
    '      \"AAPL,snb-platform-id\"',
    content, flags=re.MULTILINE
)

# 修复2: 最后一个属性后多余的尾随逗号
# 模式: ,\n  缩进}   ->   \n  缩进},
content = re.sub(
    r',\n(\s+})\s*,?',
    r'\n\1,',
    content
)

# 验证
try:
    data = json.loads(content)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    gen_count = len(data)
    total = sum(len(cpus) for cpus in data.values())
    print(f"OK - {gen_count} generations, {total} total entries")
except json.JSONDecodeError as e:
    print(f"ERROR line {e.lineno}: {e.msg}")
    lines = content.split('\n')
    lo = e.lineno - 1
    for i in range(max(0,lo-2), min(len(lines), lo+3)):
        m = ">>>" if i == lo else "   "
        print(f"{m} {i+1}: {lines[i]}")
