import { inflateRawSync } from "node:zlib";
import { createHash } from "node:crypto";
import verifyCandidateBundle from "./verify-candidate-bundle.mjs";

function crc32(buffer) {
  let value = 0xffffffff;
  for (const byte of buffer) {
    value ^= byte;
    for (let bit = 0; bit < 8; bit += 1) value = (value >>> 1) ^ (0xedb88320 & -(value & 1));
  }
  return (value ^ 0xffffffff) >>> 0;
}

function findCentralDirectory(archive) {
  const start = Math.max(0, archive.length - 65_557);
  for (let offset = archive.length - 22; offset >= start; offset -= 1)
    if (
      archive.readUInt32LE(offset) === 0x06054b50 &&
      archive.readUInt16LE(offset + 20) === archive.length - offset - 22
    )
      return offset;
  throw new Error("candidate archive has no ZIP directory");
}

export default function readCandidateArchive({ bytes, expected, maximumBytes = 1024 ** 3 }) {
  if (!Buffer.isBuffer(bytes)) throw new Error("candidate archive must be a buffer");
  const directory = findCentralDirectory(bytes);
  const count = bytes.readUInt16LE(directory + 10);
  let offset = bytes.readUInt32LE(directory + 16);
  const entries = [];
  let totalBytes = 0;
  for (let index = 0; index < count; index += 1) {
    if (bytes.readUInt32LE(offset) !== 0x02014b50)
      throw new Error("candidate archive has an invalid ZIP entry");
    const flags = bytes.readUInt16LE(offset + 8);
    const method = bytes.readUInt16LE(offset + 10);
    const checksum = bytes.readUInt32LE(offset + 16);
    const compressedSize = bytes.readUInt32LE(offset + 20);
    const uncompressedSize = bytes.readUInt32LE(offset + 24);
    const nameLength = bytes.readUInt16LE(offset + 28);
    const extraLength = bytes.readUInt16LE(offset + 30);
    const commentLength = bytes.readUInt16LE(offset + 32);
    const externalAttributes = bytes.readUInt32LE(offset + 38);
    const localOffset = bytes.readUInt32LE(offset + 42);
    const name = bytes.subarray(offset + 46, offset + 46 + nameLength).toString("utf8");
    offset += 46 + nameLength + extraLength + commentLength;
    if ((flags & 1) !== 0) throw new Error("candidate archive contains encrypted data");
    if (name.endsWith("/")) continue;
    const unixMode = externalAttributes >>> 16;
    const fileType = unixMode & 0o170000;
    if (fileType !== 0 && fileType !== 0o100000)
      throw new Error("candidate archive contains a link or special file");
    if (bytes.readUInt32LE(localOffset) !== 0x04034b50)
      throw new Error("candidate archive has an invalid local ZIP entry");
    const localNameLength = bytes.readUInt16LE(localOffset + 26);
    const localExtraLength = bytes.readUInt16LE(localOffset + 28);
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = bytes.subarray(dataOffset, dataOffset + compressedSize);
    let data;
    if (method === 0) data = Buffer.from(compressed);
    else if (method === 8)
      data = inflateRawSync(compressed, {
        maxOutputLength: Math.max(1, maximumBytes - totalBytes),
      });
    else throw new Error("candidate archive uses an unsupported compression method");
    if (data.length !== uncompressedSize || crc32(data) !== checksum)
      throw new Error(`candidate archive entry is corrupt: ${name}`);
    totalBytes += data.length;
    if (totalBytes > maximumBytes) throw new Error("candidate archive exceeds the size limit");
    entries.push({
      name,
      type: "file",
      data,
      sha256: createHash("sha256").update(data).digest("hex"),
    });
  }
  const verified = verifyCandidateBundle({ entries, expected, maximumBytes });
  return { ...verified, entries };
}
