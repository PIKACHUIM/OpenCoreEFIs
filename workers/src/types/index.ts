// ── 硬件选择 ──
export interface HardwareSelection {
  platform: string;
  osVersion: string;
  boardModel: string;
  chipset: string;
  cpu: string;
  igpu: string;
  dgpuVendor: string;
  dgpuSeries: string;
  dgpuModel: string;
  audioVendor: string;
  audioModel: string;
  audioType: string;
  diskVendor: string;
  diskModel: string;
  diskType: string;
  eth: string;
  wifi: string;
  usbEth: string;
  kbType: string;
  inputType: string;
  specialDevices: string[];
}

// ── 核显配置（来自 iigpufb.json） ──
export interface IgpuConfig {
  id: number;
  generation: string;            // "Intel 10th Comet Lake"
  cpu_model: string;             // "i9-10900K(UHD630)"
  igpu: string;                  // "UHD630"
  platform_id: string;           // "0x0300983e" (AAPL,ig-platform-id or AAPL,snb-platform-id)
  device_id: string;             // "0x983e0000"
  model: string;                 // "Intel UHD Graphics 630"
  device_properties: string;     // JSON string
  _note: string;                 // optional warning note
  _source: string;               // "local" | "same-igpu" | "canonical"
}

// ── 主板配置（来自 mbconfs.json） ──
export interface MbConfig {
  id: number;
  platform: string;              // "Intel" | "AMD"
  generation: string;            // "Intel 10th Gen (Comet Lake, LGA1200)"
  vendor: string;                // "ASUS" | "Gigabyte" 等
  vendor_code: string;           // 厂商代号，如 "ASUS"
  chipset: string;               // "Z490" | "B550"
  board_model: string;           // 完整型号 "ASUS-ROG-STRIX-Z490I"
  config_data: string;           // JSON: {ACPI, Booter, DP, Kernel, ...}
}

// ── 提交记录 ──
export interface Submission {
  id: string;
  user_id: string;
  platform: string;
  os_version: string;
  board_model: string;
  chipset: string;
  cpu: string;
  igpu: string;
  dgpu_vendor: string;
  dgpu_series: string;
  dgpu_model: string;
  audio_vendor: string;
  audio_model: string;
  audio_type: string;
  disk_vendor: string;
  disk_model: string;
  disk_type: string;
  eth: string;
  wifi: string;
  usb_eth: string;
  kb_type: string;
  input_type: string;
  special_devices: string;
  config_r2_key: string | null;
  efi_zip_r2_key: string | null;
  config_json: string | null;
  status: "pending" | "approved" | "rejected";
  reviewer_id: string | null;
  reviewed_at: string | null;
  created_at: string;
}

// ── 用户 ──
export interface User {
  id: string;
  email: string;
  password_hash?: string;  // internal use, not exposed in API
  email_verified?: number;  // 0=unverified, 1=verified
  role: "admin" | "user";
  created_at: string;
  updated_at: string;
}

// ── 硬件预置选项 ──
export interface HardwarePreset {
  id: number;
  category: string;              // platform|vendor|chipset|cpu|igpu|dgpu|audio|disk|os_version|special_device
  value: string;
  display_name: string;
  sort_order: number;
}

// ── API 响应类型 ──
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// ── 分页 ──
export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
