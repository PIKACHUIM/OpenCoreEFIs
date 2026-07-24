import { md5Hash } from "../utils/md5";

/**
 * 去重服务 — 计算 MD5 并在 R2 中检查是否已存在
 */
export async function isDuplicate(
  bucket: R2Bucket,
  data: Uint8Array
): Promise<{ isDup: boolean; key: string; hash: string }> {
  const hash = await md5Hash(data);
  const key = `${hash}.bin`;
  const existing = await bucket.head(key);
  return { isDup: !!existing, key, hash };
}

/**
 * 去重写入 — 仅当不存在时才写入
 */
export async function dedupPut(
  bucket: R2Bucket,
  data: Uint8Array,
  suffix = "bin",
  metadata?: Record<string, string>
): Promise<{ stored: boolean; key: string; hash: string }> {
  const hash = await md5Hash(data);
  const key = `${hash}.${suffix}`;
  const existing = await bucket.head(key);
  if (existing) {
    return { stored: false, key, hash };
  }
  await bucket.put(key, data, { customMetadata: metadata });
  return { stored: true, key, hash };
}
