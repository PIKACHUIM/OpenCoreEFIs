import { unzipSync } from "fflate";
import { md5Hash } from "../utils/md5";

/**
 * ZIP 处理服务 — 解压 EFI ZIP，提取 AML/SSDT/KEXT
 */
export async function processEfiZip(
  fileData: Uint8Array,
  bucket: R2Bucket
): Promise<{ amlCount: number; kextCount: number }> {
  const entries = unzipSync(fileData);
  let amlCount = 0;
  let kextCount = 0;

  for (const [filename, data] of Object.entries(entries)) {
    // Skip directories
    if (filename.endsWith("/")) continue;

    const lower = filename.toLowerCase();
    const entryData = data instanceof Uint8Array ? data : new Uint8Array(data);

    // AML/SSDT files
    if (
      (lower.endsWith(".aml") || lower.endsWith(".dsl")) &&
      entryData.byteLength < 5 * 1024 * 1024 // 5MB per AML file max
    ) {
      const hash = await md5Hash(entryData);
      const key = `amls/${hash}.aml`;

      // Check if already exists in R2 (dedup)
      const existing = await bucket.head(key);
      if (!existing) {
        await bucket.put(key, entryData, {
          customMetadata: { originalName: filename, size: String(entryData.byteLength) },
        });
      }
      amlCount++;
    }

    // KEXT files (kext is actually a directory — we look for Info.plist or .kext extension)
    if (lower.includes(".kext/") || lower.endsWith(".kext")) {
      const hash = await md5Hash(entryData);
      const key = `kexts/${hash}.zip`;
      const existing = await bucket.head(key);
      if (!existing && entryData.byteLength < 10 * 1024 * 1024) { // 10MB per kext max
        await bucket.put(key, entryData, {
          customMetadata: { originalName: filename, size: String(entryData.byteLength) },
        });
      }
      kextCount++;
    }

    // config.plist embedded in zip
    if (lower.endsWith("config.plist") || lower.includes("config") && lower.endsWith(".plist")) {
      // This will be handled separately by the upload flow
    }
  }

  return { amlCount, kextCount };
}

/**
 * 将压缩的 Uint8Array 转为单条目文件的对象
 * fflate unzip 返回的是 Record<string, Uint8Array>
 */
export { unzipSync } from "fflate";
