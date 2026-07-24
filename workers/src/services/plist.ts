import type { HardwareSelection } from "../types";

/**
 * Plist 解析 & 生成服务
 * 解析：XML → JSON（供提取硬件字段用）
 * 生成：JSON → 标准 Apple XML plist（纯字符串拼接，精确控制格式）
 */

// ═══════════════════ Plist 生成 ═══════════════════

/** JSON 对象转为符合 Apple plist DTD 的 XML 字符串 */
export function generatePlistXml(data: Record<string, unknown>): string {
  const inner = dictContent(data);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
    '<plist version="1.0">',
    '<dict>',
    inner,
    '</dict>',
    '</plist>',
    '', // trailing newline
  ].join('\n');
}

/** 生成 dict 内部内容（key / value 交替，上一级已输出 <dict> 开始标签） */
function dictContent(obj: Record<string, unknown>, indent = 1): string {
  const pad = '  '.repeat(indent);
  const lines: string[] = [];
  for (const [key, value] of Object.entries(obj)) {
    lines.push(`${pad}<key>${escapeXml(key)}</key>`);
    lines.push(valueNode(value, indent));
  }
  return lines.join('\n');
}

/** 根据值的类型生成对应 XML 节点 */
function valueNode(value: unknown, indent = 1): string {
  const pad = '  '.repeat(indent);

  if (value === null) return `${pad}<string></string>`;

  switch (typeof value) {
    case 'boolean':
      return value ? `${pad}<true/>` : `${pad}<false/>`;
    case 'number':
      return `${pad}<integer>${value}</integer>`;
    case 'string':
      return `${pad}<string>${escapeXml(value)}</string>`;
    case 'object': {
      if (Array.isArray(value)) {
        if (value.length === 0) return `${pad}<array/>`;
        return [
          `${pad}<array>`,
          ...value.map(v => valueNode(v, indent + 1)),
          `${pad}</array>`,
        ].join('\n');
      }
      // plain object → <dict>
      if (Object.keys(value as Record<string, unknown>).length === 0) return `${pad}<dict/>`;
      const d = value as Record<string, unknown>;
      const inner = Object.entries(d).map(([k, v]) => {
        return `${'  '.repeat(indent + 1)}<key>${escapeXml(k)}</key>\n${valueNode(v, indent + 1)}`;
      });
      return [`${pad}<dict>`, ...inner, `${pad}</dict>`].join('\n');
    }
    default:
      return `${pad}<string>${escapeXml(String(value))}</string>`;
  }
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// ═══════════════════ Plist 解析（提取硬件字段） ═══════════════════

import { XMLParser } from "fast-xml-parser";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  isArray: (name) => ["dict", "array", "key", "string", "integer", "true", "false", "data", "date"].includes(name),
});

export function parsePlist(xml: string): unknown {
  const result = parser.parse(xml);
  const root = result.plist?.dict || result.plist;
  return dictToObject(root);
}

export function extractHardwareFromPlist(parsed: Record<string, unknown>): Partial<HardwareSelection> {
  const info: Partial<HardwareSelection> = {};
  const platformInfo = getNestedValue(parsed, "PlatformInfo.Generic");
  if (platformInfo && typeof platformInfo === "object") {
    const pi = platformInfo as Record<string, unknown>;
    if (pi["SystemProductName"]) info.boardModel = String(pi["SystemProductName"]);
  }
  const devProps = getNestedValue(parsed, "DeviceProperties.Add") as Record<string, Record<string, unknown>> | undefined;
  if (devProps) {
    for (const [path, props] of Object.entries(devProps)) {
      if (path.includes("Pci(0x2,0x0)") && props["AAPL,ig-platform-id"]) {
        info.igpu = String(props["AAPL,ig-platform-id"]);
      }
    }
  }
  return info;
}

function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  return path.split(".").reduce<unknown>((acc, key) => {
    if (acc && typeof acc === "object") return (acc as Record<string, unknown>)[key];
    return undefined;
  }, obj);
}

function dictToObject(node: unknown): unknown {
  if (Array.isArray(node)) {
    if (node.length === 0) return {};
    const obj: Record<string, unknown> = {};
    for (let i = 0; i < node.length; i += 2) {
      const key = typeof node[i] === "object" ? (node[i] as Record<string, unknown>)?.["#text"] : node[i];
      const value = node[i + 1];
      obj[String(key)] = dictToObject(value);
    }
    return obj;
  }
  if (node && typeof node === "object") {
    const n = node as Record<string, unknown>;
    if (n["#text"] !== undefined) return n["#text"];
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(n)) {
      if (k.startsWith("@_")) continue;
      result[k] = dictToObject(v);
    }
    return result;
  }
  return node;
}
