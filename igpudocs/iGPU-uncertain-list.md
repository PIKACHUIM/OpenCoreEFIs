# Intel iGPU FrameBuffer — 不确定条目清单

> 更新于 2026-07-09

## 说明

- ❌ **iGPU型号有误**：该 CPU 实际 GPU 型号与当前分配不符，配置文件为占位，**不可直接使用**
- ⚠️ **待确认**：platform-id 来自推断（封装/平台不同），功能性待验证

## ❌ iGPU 型号有误（需独立配置）

| 代数 | CPU | 当前 iGPU | 实际 iGPU | 说明 |
|------|-----|-----------|-----------|------|
| Intel 4th Haswell | i5-4288u | Iris5100 | 见说明 | 实际为 Iris 5100 (GT3)，需独立配置 |
| Intel 4th Haswell | i5-4350u | HD5000 | 见说明 | 实际为 HD 5000 (GT3)，需独立配置 |
| Intel 4th Haswell | i7-4550u | HD5000 | 见说明 | 实际为 HD 5000 (GT3)，需独立配置 |
| Intel 8th Coffee Lake | i5-8259u | IrisPlus655 | 见说明 | 实际为 Iris Plus 655 (GT3e)，需独立配置 |
| Intel 8th Coffee Lake | i5-8269u | IrisPlus655 | 见说明 | 实际为 Iris Plus 655 (GT3e)，需独立配置 |
| Intel 8th Coffee Lake | i5-8279u | IrisPlus655 | 见说明 | 实际为 Iris Plus 655 (GT3e)，需独立配置 |
| Intel 8th Coffee Lake | i7-8557u | IrisPlus650 | 见说明 | 实际为 Iris Plus 650 (GT3e)，需独立配置 |
| Intel 8th Coffee Lake | i7-8559u | IrisPlus655 | 见说明 | 实际为 Iris Plus 655 (GT3e)，需独立配置 |
| Intel 8th Coffee Lake | i7-8569u | IrisPlus655 | 见说明 | 实际为 Iris Plus 655 (GT3e)，需独立配置 |

## ⚠️ platform-id 待确认

| 代数 | CPU | iGPU | platform-id | 说明 |
|------|-----|------|-------------|------|
| Intel 2nd Sandy Bridge | i3-2310m | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i3-2330m | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i3-2348m | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i3-2350m | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i3-2370m | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i5-2410m | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i5-2430m | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i5-2435m | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i5-2450m | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i5-2510e | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i5-2520m | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i5-2537m | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i5-2540m | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i5-2557m | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i7-2620m | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i7-2630qm | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i7-2635qm | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i7-2640m | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i7-2670qm | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i7-2675qm | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i7-2720qm | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i7-2760qm | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i7-2820qm | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 2nd Sandy Bridge | i7-2860qm | HD3000 | `0x00020000` | SNB 移动端 pid 已改为 0x00020000，建议核实 |
| Intel 4th Haswell | i3-4120u | HD4400 | `0x0600260a` | Haswell ULT 移动端 platform-id 待确认 |
| Intel 8th Coffee Lake | i7-8706g | UHD630 | `0x00009b3e` | 搭载RX Vega M，iGPU 部分需结合 WhateverGreen 单独配置 |
| Intel 10th Comet Lake | i7-10510y | UHD620 | `0x0900a53e` | Y系列超低压，platform-id 待确认 |
| Intel 10th Comet Lake | i9-10980hk | UHD630 | `0x3e9b0000` | mobile HK，pid 已改为 0x3e9b0000 |

## 统计

| 类别 | 数量 |
|------|------|
| ✅ 可信 | 259 |
| ⚠️ 待确认 | 28 |
| ❌ iGPU有误 | 9 |
| 合计 | 296 |