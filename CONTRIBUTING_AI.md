# mbconfs.json 维护说明（给 AI 看）

> 本文件是给后续接手此仓库的 AI（含未来的自己）看的。
> **核心铁律：设备信息必须人工逐条核对真实 plist，绝不允许用脚本批量猜测、批量套文件名。**

---

## 0. 一句话背景

仓库要把互联网上收集来的 OpenCore EFI 配置，按「主板型号」整理成结构化数据 `mbconfs.json`，
然后导入 Cloudflare D1 远端数据库，供前端站点按硬件匹配、生成 config.plist。

`mbconfs.json` 里每条主板配置内有一个 **`Conf`** 字段，记录真实硬件信息
（CPU / 核显 / 独显 / 声卡 / 网卡 / WiFi 等）。**这个 `Conf` 字段必须准确，否则用户拿到错误配置。**

---

## 1. 三个关键数据源（务必分清）

| 文件 / 目录 | 是什么 | 用途 |
|---|---|---|
| `mbconfs.json`（仓库根） | **我们要维护的产物**。嵌套结构：`generation → vendor → vendorCode → boardModel → {Conf, ACPI, Booter, DP, Kernel, ...}` | 人工核对后写入 `Conf` |
| `efidata.json`（仓库根） | 映射表：`[{category, addr}]` 数组。`category` 对应 `efidata/<category>/` 目录 | 告诉我们板型 → 真实 plist 在哪个分类目录 |
| `efidata/<category>/` | **真实解压出来的 plist 文件**（如 `AMD-ASRock-ASROCKB450MPRO4...__ASROCK-B450M-PRO4-HA.plist`） | **人工核对的最终依据** |

> 注意：历史上有个 `efidata.file/`（原始压缩包按厂商分类），但**已经解压**到 `efidata/` 目录了，直接读 `efidata/` 即可，不要再解压。
> 真实 plist 的**文件名本身编码了设备信息**（见第 3 节），但文件名是噪声，**只能作为线索，不能作为结论**。

---

## 2. ❌ 严禁做的事（踩过的坑）

**绝对不要做以下事，否则会被打回：**

1. **不要写 Python / Node 脚本去「批量推断」设备型号。**
   脚本无法理解 README 里的自然语言、无法区分噪声，只会把文件名噪声当事实填进去。
   —— 曾经的错误：把 `HD8000`（AMD 桌面无核显占位符）填进 igpu、把 `R5 3500X` 乱填、把一堆声卡 `ALC887/ALC892/ALC898/ALC1200/ALC1220` 全堆进 audio_model、把 AMD 的 `AMDRyzenCPUPowerManagement.kext` 留在 Intel Z370 主板上。

2. **不要凭文件名瞎猜。** 文件名如 `AMD-ASRock-Z370-PRO4-...INTELCOREI5-9400F...` 前缀 `AMD-` 只是分类目录名，**这块板其实是 Intel 平台**（Z370 是 Intel 芯片组）。
   同一条配置在 efidata 里可能同时出现在 `AMD-Zen+` 和 `Intel-CoffeeLake` 两个分类，要以 **Kernel 段的实际 kext** 为准。

3. **不要让 `igpu` 出现 `HD8000` / `HD8000` 之类的占位符。** AMD 桌面平台没有核显，igpu 应留空字符串 `""`。

4. **不要重复填 `Conf`。** 原始数据里某些板型在 config 末尾会带一个被污染的旧 `Conf`（cpu=AMD R5 3500X 之类），插入新 `Conf` 后必须把旧的删掉，否则 JSON 出现重复键会破坏结构。

5. **不要编造。** 如果某条在 `efidata/` 里找不到精确对应的真实 plist（「孤儿条目」），只填 mbconfs 自身 config 能证实的字段（如声卡 layout-id、网卡 kext 名），**未知项留空 `""`**，绝不许编 CPU/GPU。

---

## 3. 真实 plist 文件名编码规则（仅作线索）

文件名形如：
`AMD-ASRock-ASROCKB450MPRO4HTTPS-AMDRYZEN5350036GHZHT-HD8000-GIGABYTERX5500X-ALC892-RTL8111-Unk__ASROCK-B450M-PRO4-HA.plist`

拆开（用 `-` 或 `__` 分段，最后 `__` 之后是仓库名/板型别名）：
- `AMD-ASRock-...` → 分类目录前缀（噪声，不代表平台）
- `AMDRYZEN5350036GHZHT` → **CPU：AMD Ryzen 5 3500**（不是 3500X）
- `HD8000` → AMD 桌面无核显占位符 → igpu 应为 `""`
- `GIGABYTERX5500X` → **独显：Gigabyte RX 5500 XT**
- `ALC892` → **声卡：ALC892**（layout-id 以 plist 内 DP 段为准）
- `RTL8111` → **网卡：Realtek RTL8111**
- `Unk` → WiFi 未知（但要以 plist 内 Kernel 段是否有 WiFi kext 为准）

**核对顺序永远是这个：**
1. 先读 plist 的 `Kernel → Add` 看真实加载了哪些 kext（网卡/声卡/核显/AMD 补丁 → 判定平台）
2. 再读 `DeviceProperties`（DP）段看 `layout-id`、`ig-platform-id`、网卡内置标记
3. 文件名只用来补 CPU / 独显型号这类文件名明确写的字段
4. 实在没有就留空

---

## 4. ✅ 正确的人工核对流程（逐条）

对 `mbconfs.json` 里**每一个还没有准确 `Conf` 的板型**，按下面做：

1. 在 `mbconfs.json` 中找到该板型，记下它的 `generation`（如 `AMD Zen+ (Ryzen 2000, AM4)`）和 `vendorCode`（如 `ASRO`）。
2. 在 `efidata.json` 里按板型名搜，找到 `category`（如 `AMD-Zen+-Ryzen2000`）和 `addr`（GitHub 仓库地址，仅供参考）。
3. 去 `efidata/<category>/` 目录，用板型关键片段（如 `B450MPRO4`）搜真实 plist 文件名。
4. **读这个真实 plist 的 `Kernel → Add`** 段，确认：
   - 是否有 `AMDRyzenCPUPowerManagement.kext` / `SMCAMDProcessor.kext` → 判定 AMD 平台
   - 网卡 kext：`RealtekRTL8111`(RTL8111) / `LucyRTL8125Ethernet`(RTL8125 2.5G) / `SmallTreeIntel82576`(Intel 82576) / `AppleIGB`(Intel I210/I211) / `IntelMausi`(Intel I219) 等
   - WiFi kext：`AirportBrcmFixup`(Broadcom) / `itlwm` 或 `AirportItlwm`(Intel) / `RtWlanU`(Realtek USB)
5. **读 `DeviceProperties`（DP）段**：`layout-id`（声卡，转 16 进制如 `01000000`=1）、`ig-platform-id`（Intel 核显）、`built-in`（WiFi 内置标记）。
6. 综合文件名（CPU/独显）＋ plist 真实 kext/DP，人工写出 `Conf` 各字段。
7. 用 `replace_in_file` 把 `Conf` 插到该板型对象里（板型名 `{` 之后、`ACPI` 之前）；若已有一个被污染的旧 `Conf`，先删旧的再插新的。
8. **锚定上下文要唯一**：同一板型名在文件里可能多处出现（不同 generation 分组），替换时务必带上上方的 `"ASUS": {` 或 `DP` 段等独有上下文，避免 `replace_all` 误伤。

### Conf 字段含义

```
macOS        最高支持 macOS 版本（不确定留 ""）
cpu          CPU 型号，如 "AMD Ryzen 5 3500" / "Intel Core i5-9400F"
igpu         Intel 核显型号（UHD 630 等）；AMD 桌面平台 / 无核显 → ""
dgpu_vendor  "AMD" / "NVIDIA" / "Intel" / ""（无独显）
dgpu_model   独显型号，如 "RX 5500 XT" / "GTX 780 Ti" / "Vega 64"
audio_vendor 通常 "Realtek"
audio_model  声卡 codec，如 "ALC892" / "ALC1150"；不确定可写 "ALC887/ALC892"
audio_type   "onboard"（板载）
audio_layout_id  声卡 layout 数字（来自 plist DP 的 layout-id）
disk_vendor / disk_model / disk_type   SSD 型号（plist DP 里若写了 model 才填，否则留空）
eth          有线网卡，如 "Realtek RTL8111" / "Intel I211 (AppleIGB)" / "Intel 82576 (SmallTree)"
wifi         WiFi 型号或 "Broadcom (AirPortBrcmNIC)" / "Onboard (built-in)" / ""（无）
usb_eth      USB 网卡（罕见，通常 ""）
kb_type      "USB" / "PS2" / "Bluetooth" / "Wireless 2.4G"
input_type   "mouse" / "touchpad" / "touch screen" / "trackpoint"
special      []（特殊说明，通常空）
```

---

## 5. 更新 worker 远端数据（D1）

改完 `mbconfs.json` 后，要同步到远端数据库。流程（在 `workers/` 目录下执行）：

```bash
cd workers

# 1) 用最新 mbconfs.json（和 iigpufb.json）重新生成 db/seed.sql
npm run build-seed
# 或： node scripts/build-seed.mjs

# 2) 清掉旧主板/核显/预置数据（保留表结构）
wrangler d1 execute opencore-data --remote \
  --command="DELETE FROM igpu_configs; DELETE FROM mb_configs; DELETE FROM hardware_presets;"

# 3) 重新导入
wrangler d1 execute opencore-data --remote --file=db/seed.sql

# 4) （如果改了 worker 源码或前端）构建并部署
cd frontend && npm run build && cd ..
npm run deploy
```

> 说明：
> - `build-seed.mjs` 会遍历 `mbconfs.json` 全部 `generation→vendor→vendorCode→board`，
>   自动判定 platform（generation 含 "amd" 即 AMD）、提取 chipset（从板型名正则 `[ZXBHAQ]\d{2,3}`），
>   把整条 `config_data`（含你填的 `Conf`）INSERT 进 `mb_configs` 表。
> - 远端数据库名 `opencore-data`，binding `DB`（见 `wrangler.jsonc`）。
> - 若只想本地验证：`wrangler d1 execute opencore-data --local --file=db/seed.sql`。
> - 测试环境用 `wrangler.test.jsonc`（`npm run db:seed` 已绑定 `--remote`，测试用 `db:setup` 配 `-c wrangler.test.jsonc`）。

---

## 6. 数据置信度约定（重要）

- **高置信**：真实 plist 的 Kernel/DP 段直接证明的（网卡 kext、声卡 layout-id、AMD/Intel 平台）。
- **中置信**：文件名明确写明的（CPU、独显型号）。
- **低置信 / 留空**：找不到真实 plist、或 config 里无任何线索的字段 → 留 `""`，**不要编**。

前端匹配只依赖准确字段；宁可留空也不要填错。

---

## 7. 已人工核对过的板型（进度，避免重复劳动）

> 格式：`板型` — 关键结论
- `ASRock-B450M-Pro4` — Ryzen 5 3500 / 无核显 / RX 5500 XT / ALC892(layout4) / RTL8111 / Realtek USB WiFi
- `ASRock-B450-Steel-Legend` — Ryzen 7 1800X / RX 580 / I210+RTL8111 / Broadcom WiFi
- `ASRock-Z370-Pro4`（AMD Zen+ 组）— i5-9400F / RX 580 / ALC892 / RTL8111
- `ASRock-Z370-Pro4`（Z370 组）— AMD Starship/Matisse / RX 580 / WD Black NVMe / ALC892(layout1)
- `ASUS-B365G-ROG-STRIX-GAMING` — i7-8700 / UHD 630 / RX 570 4GB / Intel 82576
- `ASUS-B450M-PRIME-A-II` — Ryzen 5 3600 / RX 5500 / RTL8111
- `ASUS-B450I-ROG-STRIX-GAMING` — Ryzen 5 2600X / ALC1150 / Intel I211
- `ASUS-B450M-TUF-GAMING-PRO-S` — Ryzen 5 3600 / RX 570 / RTL8125(2.5G) / Broadcom WiFi
- `ASUS-X470-PRIME-PRO` — Ryzen 7 2700X / GTX 780 Ti(NVIDIA) / Intel 82576
- `ASUS-B450-ROG-STRIX-F-GAMING` — Ryzen 7 5800X / Vega 64 / Intel 82576 / ALC(layout17)
- `Gigabyte-B450-AORUS-ELITE` — 孤儿条目，仅 layout1 可信，其余留空
- `Gigabyte-B450I-AORUS-PRO-WIFI` — Ryzen 5 3600 / Intel 82576 / Onboard WiFi
- `Gigabyte-B450M-DS3H` — Ryzen 5 2600 / ASUS RX 580 4GB / RTL8111（已修污染）
- `Gigabyte-B450M-S2H` — Ryzen 5 2600 / Gigabyte RX 570 / RTL8111 / ALC(layout1)

> 其余 AMD Zen+ 的 MSI 组（B450M-PRO-VDH-PLUS、B450M-MORTAR-MAX、B450-TOMAHAWK-MAX、B450-GAMING-PLUS、B450I-GAMING-PLUS-AC 等）及后续 Zen1/Zen2/Intel 全系列**尚未核对**，需按第 4 节逐条人工处理。

---

## 7.1 2026-11 全量校对记录（重要）

这一轮把「机器批量生成」的 `Conf` 做了清洗，**结论与遗留问题如下**：

### 已修正

1. **占位符清零**：146 条 `igpu: "HD8000"` 全部改为 `""`（AMD 桌面无核显）。
2. **CPU 污染**：`"AMD R5 3500X"`（147 条，其中 123 条在 Intel 主板上）按平台清空；其余统一写成 `AMD Ryzen 5 3500X` / `Intel Core i5-12400F` 规范格式。
3. **声卡**：`"ALC885/ALC887/ALC892/ALC898/ALC1200"` 这类 ≥3 个 codec 的堆叠（225 条）按规则清空，或换成真实 plist 文件名里唯一出现的 codec。
4. **网卡**：`"Intel I8700" / "Intel I4770" / "Intel I7500"` 等把 CPU 型号误当网卡的 68 条清空；`RTL8125`→`Realtek RTL8125 (2.5GbE)`、`I225`→`Intel I225-V (2.5GbE)` 等统一写法；≥3 个网卡的堆叠清空。
5. **WiFi**：`"Intel; Intel WiFi"` / `"Broadcom; Intel; Intel WiFi"` 等无意义组合（82 条）清空；`Broadcom`→`Broadcom (AirPortBrcmNIC)`，`BCM34360`→`BCM94360CD`。
6. **独显**：36 条厂商写错（`NVIDIA` + RX 580/590/6600/6750GRE 等）改为 `AMD`；`RX580`→`RX 580`、`RX 550 Lexa`→`RX 550`、`GIGABYTE RX6650XT GAMING OC`→`RX 6650 XT`；`Ellesmere HDMI Audio [...]`、`Navi 10 [...]` 这类 PCI 描述无法确定型号 → 留空；`Radeon RX Vega 7` 属于 APU 核显 → 移到 `igpu`。
7. **输入设备**：桌面 `input_type: "mouse"`，笔记本 32 条 `"touchpad"`（原来是清一色 `"mouse+touchpad"`）。
8. **`macOS` 字段**（原来 519 条全空）按平台/核显/独显上限补齐：
   - Intel 2 代 → High Sierra；3/4/5 代 → Big Sur；6 代 → Monterey；7 代 → Ventura；8/9 代 → Sequoia；10~13 代 → Tahoe。
   - AMD Zen1~Zen5（桌面）→ Tahoe。
   - NVIDIA：Kepler（GTX 6xx/7xx）→ Big Sur；Maxwell/Pascal（GTX 9xx/10xx）→ High Sierra；RTX/MX → 留空。
   - 笔记本按核显：HD 3000→High Sierra、HD 4000/4400/4600→Big Sur、HD 5xx0→Monterey、HD/UHD 6xx0→Sequoia；AMD APU 笔记本留空。
9. **结构**：31 条板型按「芯片组→插槽」和「型号前缀→厂商」移到正确的 `generation/vendor`（如 Z370 从 AMD Zen+ 移到 Intel 8-9th、ASUS 板从 ASRock 分组移出）；13 条因目标位置已有同名板而跳过，避免覆盖。
10. **新增 6 条真实 EFI**（GitHub，2026-10~11 更新，含 `AMD Zen5 (Ryzen 9000, AM5)` 新分组）：
    - `Gigabyte-Z790-AERO-G` — i9-13900K / W6600 / ALC1220 / I225 / AX211
    - `ASUS-ROG-STRIX-B760-I-GAMING-WIFI` — i7-13700K / RX 7900 XT（Vermilion RDNA3 驱动）/ ALC1220(S1220A) / I226 / AX211
    - `MSI-B760M-BOMBER-DDR4` — i5-13400F / RX 6650 XT / ALC897 / RTL8125
    - `Gigabyte-B650M-D3HP` — R9 7950X / RX 6650 XT / ALC897 / RTL8125
    - `ASRock-B650M-PG-Riptide` — R5 7600X / WX 7100 / ALC897 / RTL8125 / AX210
    - `COLORFIRE-B650M` — R9 9900X / RX 7800 XT / ALC897 / RTL8125B / AX200
    原件已归档到 `efidata/<category>/`，`efidata.json` 里 `type: "github"`，`addr` 为仓库名，可复查。

### 仍未解决（下一轮重点）

- **379 条 `cpu` 为空**：老数据里只有 147 条 3500X 污染值 + 少量真实值，其余从无来源；只有约 50 条能从真实 plist 文件名唯一确定 CPU。
- **321 条 `audio_model` 为空**：堆叠值被清空后没有可靠 codec 来源，需要按主板官网规格逐条补。
- **重复板型**：同一型号仍分布在多个 generation（如 `ASRock-Z370-Pro4` 有 7 条），因为 DB 唯一键含 generation，历史上每条 EFI 都单独成行；要合并需先决定保留哪份 config。
- **`vendorCode` 仍是文件名噪声**：出现 `UNK`/`UNKN`/`DATA`/`12MB`/`AUDI`/`CACH` 等，语义上是「板型系列码」而非厂商码，暂未重构。
- **363 条没有匹配到真实 plist**，Conf 只能保留原有可信字段或留空。

> 新增数据时必须保持：`Conf` 放在板型对象首位，字段顺序固定 18 项；SMBIOS 只保留 `SystemProductName` 等非隐私字段，**绝不能把 `MLB`/`SystemSerialNumber`/`SystemUUID`/`ROM` 写进仓库**。

---

## 8. 给未来 AI 的最后一句话

用户要的是**准确性**，不是速度。每填一个字段，问自己：「这个值是我在真实 plist 里看到的，还是我猜的？」
猜的就不要填。一遍遍人工读文件很慢，但这是唯一正确的路。
