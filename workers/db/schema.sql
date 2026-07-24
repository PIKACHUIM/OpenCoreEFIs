-- 黑苹果引导收集与下发平台 D1 Schema
-- Table: users
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT DEFAULT 'user' CHECK(role IN ('admin','user')),
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- Table: igpu_configs (数据来源: iigpufb.json)
CREATE TABLE IF NOT EXISTS igpu_configs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  generation TEXT NOT NULL,
  cpu_model TEXT NOT NULL,
  igpu TEXT NOT NULL,
  platform_id TEXT DEFAULT '',
  device_id TEXT DEFAULT '',
  model TEXT DEFAULT '',
  device_properties TEXT NOT NULL DEFAULT '{}',
  _note TEXT DEFAULT '',
  _source TEXT DEFAULT 'canonical',
  UNIQUE(generation, cpu_model)
);
CREATE INDEX IF NOT EXISTS idx_igpu_generation ON igpu_configs(generation);
CREATE INDEX IF NOT EXISTS idx_igpu_igpu ON igpu_configs(igpu);

-- Table: mb_configs (数据来源: mbconfs.json)
CREATE TABLE IF NOT EXISTS mb_configs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  platform TEXT NOT NULL,
  generation TEXT NOT NULL,
  vendor TEXT NOT NULL,
  vendor_code TEXT NOT NULL,
  chipset TEXT NOT NULL DEFAULT 'Unknown',
  board_model TEXT NOT NULL,
  config_data TEXT NOT NULL DEFAULT '{}',
  UNIQUE(generation, vendor, vendor_code, board_model)
);
CREATE INDEX IF NOT EXISTS idx_mb_platform ON mb_configs(platform);
CREATE INDEX IF NOT EXISTS idx_mb_vendor ON mb_configs(vendor);
CREATE INDEX IF NOT EXISTS idx_mb_chipset ON mb_configs(chipset);
CREATE INDEX IF NOT EXISTS idx_mb_generation ON mb_configs(generation);

-- Table: submissions (用户上传+审核)
CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT 'Unknown',
  os_version TEXT DEFAULT 'Unk',
  board_model TEXT NOT NULL DEFAULT 'Unknown',
  chipset TEXT DEFAULT 'Unknown',
  cpu TEXT DEFAULT 'Unknown',
  igpu TEXT DEFAULT 'Unk',
  dgpu_vendor TEXT DEFAULT 'Unk',
  dgpu_series TEXT DEFAULT 'Unk',
  dgpu_model TEXT DEFAULT 'Unk',
  audio_vendor TEXT DEFAULT 'Unk',
  audio_model TEXT DEFAULT 'Unk',
  audio_type TEXT DEFAULT 'Onboard PCI',
  disk_vendor TEXT DEFAULT 'Unk',
  disk_model TEXT DEFAULT 'Unk',
  disk_type TEXT DEFAULT 'Unk',
  eth TEXT DEFAULT 'Unk',
  wifi TEXT DEFAULT 'Unk',
  usb_eth TEXT DEFAULT 'Unk',
  kb_type TEXT DEFAULT 'USB',
  input_type TEXT DEFAULT 'Unk',
  special_devices TEXT DEFAULT '[]',
  config_r2_key TEXT,
  efi_zip_r2_key TEXT,
  status TEXT DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
  reviewer_id TEXT,
  reviewed_at TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_submissions_status ON submissions(status);
CREATE INDEX IF NOT EXISTS idx_submissions_user ON submissions(user_id);
CREATE INDEX IF NOT EXISTS idx_submissions_platform ON submissions(platform);

-- Table: hardware_presets (硬件预置选项)
CREATE TABLE IF NOT EXISTS hardware_presets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,
  value TEXT NOT NULL,
  display_name TEXT NOT NULL,
  sort_order INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_hw_category ON hardware_presets(category);
