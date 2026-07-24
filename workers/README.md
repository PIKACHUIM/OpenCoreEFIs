# Hackintosh Bootloader Collection & Distribution Platform

黑苹果引导收集与下发平台 — 基于 Cloudflare Workers 全栈应用。

## 技术栈

| 层级 | 技术 |
|------|------|
| 运行时 | Cloudflare Workers |
| 后端框架 | Hono |
| 前端 | React + TypeScript + Tailwind CSS + shadcn/ui |
| 数据库 | Cloudflare D1 (SQLite) |
| 文件存储 | Cloudflare R2 |
| 会话管理 | Cloudflare KV |
| 静态托管 | Workers Static Assets (SPA) |

## 项目结构

```
workers/
├── src/                    # Worker 后端源码
│   ├── index.ts            # 入口 + Hono 路由注册
│   ├── types/              # 共享类型定义
│   ├── middleware/         # 认证中间件 (auth/admin)
│   ├── db/                 # D1 查询层
│   ├── routes/             # API 路由
│   │   ├── auth.ts         # 登录/注册/登出
│   │   ├── configs.ts      # 配置匹配 & plist 生成
│   │   ├── igpu.ts         # 核显数据查询
│   │   ├── motherboards.ts # 主板配置查询
│   │   ├── hardware.ts     # 硬件预置选项
│   │   ├── submissions.ts  # 用户提交上传
│   │   └── admin/          # 管理后台 (审核/用户/数据/导入/导出)
│   ├── services/           # 业务逻辑
│   │   ├── plist.ts        # plist XML ↔ JSON 解析
│   │   ├── zip.ts          # EFI ZIP 解压 + AML/KEXT 提取
│   │   ├── dedup.ts        # R2 MD5 去重
│   │   ├── matcher.ts      # 硬件配置加权匹配
│   │   └── seed-import.ts  # 管理员分批导入
│   └── utils/              # 工具函数 (md5/crypto/response)
├── frontend/               # React 前端
│   └── src/
│       ├── contexts/       # Theme / I18n / Auth
│       ├── i18n/           # 中英文语言包
│       ├── components/     # UI 组件
│       ├── pages/          # 页面 (Home/Browse/Submit/Login/admin/*)
│       └── lib/            # API 客户端 & 工具
├── db/
│   ├── schema.sql          # D1 建表语句 (5张表)
│   └── seed.sql            # 预置数据 (iGPU + 主板 + 硬件选项)
├── data/                   # 原始数据文件
│   ├── iigpufb.json        # Intel 核显配置
│   └── mbconfs.json        # 主板配置
├── scripts/
│   └── build-seed.mjs      # JSON → seed.sql 转换脚本
├── wrangler.jsonc           # Cloudflare Workers 配置
└── package.json
```

## Cloudflare 资源

| 资源 | Binding | 用途 |
|------|---------|------|
| D1 | `DB` | 结构化数据（用户、核显、主板、提交、预置选项） |
| R2 | `R2` | 文件存储（configs/、amls/、kexts/、import/） |
| KV | `KV` | Session 会话（自动过期 TTL） |

## 快速开始

### 1. 安装依赖

```bash
npm install
cd frontend && npm install
```

### 2. 创建 Cloudflare 资源

```bash
wrangler d1 create opencore-data
wrangler r2 bucket create cfopencore-file
wrangler kv namespace create opencore-sessions
```

将返回的 ID 填入 `wrangler.jsonc`。

### 3. 初始化数据库

```bash
npm run db:setup
```

> 此命令执行 `schema.sql`（建表）+ `seed.sql`（导入预置数据）。

### 4. 设置管理员密码

```bash
wrangler secret put ADMIN_EMAIL
wrangler secret put ADMIN_PASSWORD
```

### 5. 本地开发

```bash
# 初始化本地数据库（不加 --remote 就是本地，数据存在 .wrangler/state/）
wrangler d1 execute opencore-data --local --file=db/schema.sql
wrangler d1 execute opencore-data --local --file=db/seed.sql

# 终端1: Worker 后端 (端口 8787，自动模拟 D1/R2/KV)
npm run dev

# 终端2: 前端 (端口 5173, 代理 /api → 8787)
cd frontend && npm run dev
```

浏览器访问 `http://localhost:5173`。

> 本地模式下 D1/R2/KV 完全在本地模拟，无需真实 Cloudflare 资源。

### 6. 远程部署

```bash
# 构建前端
cd frontend && npm run build && cd ..

# 部署到 Cloudflare
npm run deploy
```

部署成功后返回 URL：`https://opencore-data.<你的子域>.workers.dev`

**使用测试配置文件（隔离环境）：**

```bash
wrangler d1 execute opencore-data --remote --file=db/schema.sql -c wrangler.test.jsonc
wrangler d1 execute opencore-data --remote --file=db/seed.sql -c wrangler.test.jsonc
wrangler deploy -c wrangler.test.jsonc
```

### 7. 常用调试命令

```bash
# 查看远程实时日志
wrangler tail

# 查询远程 D1 数据
wrangler d1 execute opencore-data --remote --command="SELECT COUNT(*) FROM mb_configs"

# 查看 R2 文件列表
wrangler r2 object list cfopencore-file

# 重新导入 seed（需先清表）
wrangler d1 execute opencore-data --remote --command="DELETE FROM igpu_configs; DELETE FROM mb_configs; DELETE FROM hardware_presets;"
wrangler d1 execute opencore-data --remote --file=db/seed.sql

# 更新部署
cd frontend && npm run build && cd .. && npm run deploy
```

## 环境变量

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `SITE_TITLE` | 站点标题 | Hackintosh Bootloader Collection |
| `GITHUB_URL` | GitHub 仓库链接 | — |
| `ALLOW_REGISTRATION` | 是否允许用户注册 | `"true"` |
| `ADMIN_EMAIL` (secret) | 超级管理员邮箱 | — |
| `ADMIN_PASSWORD` (secret) | 超级管理员密码 | — |

## API 概览

### 公开接口

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/igpu` | 查询核显配置（支持 generation/igpu 筛选） |
| GET | `/api/motherboards` | 查询主板配置（支持 platform/vendor/chipset 筛选） |
| GET | `/api/motherboards/:id` | 获取单个主板配置详情 |
| GET | `/api/hardware/presets` | 获取硬件预置选项 |
| POST | `/api/configs/match` | 根据硬件信息匹配最佳配置 |
| POST | `/api/configs/plist/generate` | 根据主板 ID 生成 config.plist |

### 认证接口

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/auth/login` | 登录 |
| POST | `/api/auth/register` | 注册 |
| POST | `/api/auth/logout` | 登出 |
| GET | `/api/auth/me` | 获取当前用户信息 |

### 用户接口（需登录）

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/submissions` | 提交配置/EFI（multipart 上传） |
| GET | `/api/submissions/my` | 我的提交列表 |

### 管理接口（需管理员权限）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/admin/stats` | 仪表板统计 |
| GET/PUT/DELETE | `/api/admin/submissions/*` | 审核管理 |
| GET/PUT/DELETE | `/api/admin/users/*` | 用户管理 |
| GET/POST/PUT/DELETE | `/api/admin/mb-configs/*` | 主板数据 CRUD |
| GET/POST/PUT/DELETE | `/api/admin/igpu-configs/*` | 核显数据 CRUD |
| POST | `/api/admin/import` | 分批导入 JSON 数据 |
| GET | `/api/admin/export` | 导出为 JSON |

## R2 存储路径约定

```
cfopencore-file/
├── configs/submissions/{user_id}/{md5}.plist    # 用户上传的 config.plist
├── configs/submissions/{user_id}/efi_{md5}.zip  # 用户上传的 EFI ZIP
├── amls/{md5}.aml                               # 去重后的 SSDT/AML 文件
├── kexts/{md5}.zip                              # 去重后的 KEXT 文件
└── import/{type}_{timestamp}.json               # 管理员上传的导入数据
```

## 数据库表

- **users** — 用户表（邮箱+密码哈希+角色）
- **igpu_configs** — Intel 核显配置（世代/CPU/ig-platform-id/device-id）
- **mb_configs** — 主板配置（平台/厂商/芯片组/型号/完整 config 数据）
- **submissions** — 用户提交（硬件信息+R2文件引用+审核状态）
- **hardware_presets** — 硬件预置选项（前端下拉用）

## 功能特性

- 🌓 暗黑/白天主题切换
- 🌐 中英文双语切换
- 🔍 硬件级联选择器（预置+手动输入+无/未知）
- 📤 config.plist / EFI ZIP 上传解析
- 🔐 先审后发（管理员审核后才公开）
- 📋 配置匹配 + 一键复制/下载 plist
- 👥 多用户管理（超级管理员可设管理员）
- 📊 管理后台（统计/审核/数据 CRUD/导入/导出）

## License

MIT
