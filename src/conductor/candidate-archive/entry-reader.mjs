import { inflateRawSync } from "node:zlib";
import { createHash } from "node:crypto";

function crc32(buffer) {
  let value = 0xffffffff;
  for (const byte of buffer) {
    value ^= byte;
    for (let bit = 0; bit < 8; bit += 1) value = (value >>> 1) ^ (0xedb88320 & -(value & 1));
  }
  return (value ^ 0xffffffff) >>> 0;
}

export default function readZipEntry({
  name,
  method,
  checksum,
  compressed,
  uncompressedSize,
  remainingBytes,
}) {
  let data;
  if (method === 0) data = Buffer.from(compressed);
  else if (method === 8)
    data = inflateRawSync(compressed, { maxOutputLength: Math.max(1, remainingBytes) });
  else throw new Error("candidate archive uses an unsupported compression method");
  if (data.length !== uncompressedSize || crc32(data) !== checksum)
    throw new Error(`candidate archive entry is corrupt: ${name}`);
  return { data, sha256: createHash("sha256").update(data).digest("hex") };
}
