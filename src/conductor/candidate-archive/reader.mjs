import readZipEntry from "./entry-reader.mjs";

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

export default function readZipEntries({ bytes, maximumBytes = 1024 ** 3 }) {
  if (!Buffer.isBuffer(bytes)) throw new Error("candidate archive must be a buffer");
  const directory = findCentralDirectory(bytes);
  const count = bytes.readUInt16LE(directory + 10);
  let offset = bytes.readUInt32LE(directory + 16);
  const directorySize = bytes.readUInt32LE(directory + 12);
  const directoryEnd = offset + directorySize;
  if (directoryEnd > directory || offset > directory)
    throw new Error("candidate archive has invalid ZIP directory bounds");
  const entries = [];
  let totalBytes = 0;
  const localRanges = [];
  for (let index = 0; index < count; index += 1) {
    if (offset + 46 > directoryEnd || bytes.readUInt32LE(offset) !== 0x02014b50)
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
    const centralName = bytes.subarray(offset + 46, offset + 46 + nameLength);
    const entryEnd = offset + 46 + nameLength + extraLength + commentLength;
    if (entryEnd > directoryEnd)
      throw new Error("candidate archive has invalid ZIP directory bounds");
    const name = centralName.toString("utf8");
    offset = entryEnd;
    if ((flags & 1) !== 0) throw new Error("candidate archive contains encrypted data");
    if (name.endsWith("/")) continue;
    const unixMode = externalAttributes >>> 16;
    const fileType = unixMode & 0o170000;
    if (fileType !== 0 && fileType !== 0o100000)
      throw new Error("candidate archive contains a link or special file");
    const localBoundary = bytes.readUInt32LE(directory + 16);
    if (localOffset + 30 > localBoundary || bytes.readUInt32LE(localOffset) !== 0x04034b50)
      throw new Error("candidate archive has an invalid local ZIP entry");
    const localNameLength = bytes.readUInt16LE(localOffset + 26);
    const localExtraLength = bytes.readUInt16LE(localOffset + 28);
    const localName = bytes.subarray(localOffset + 30, localOffset + 30 + localNameLength);
    if (!localName.equals(centralName))
      throw new Error("candidate archive local and central names do not match");
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    const dataEnd = dataOffset + compressedSize;
    if (dataOffset > localBoundary || dataEnd > localBoundary)
      throw new Error("candidate archive entry exceeds its local data boundary");
    if (localRanges.some(([start, end]) => localOffset < end && dataEnd > start))
      throw new Error("candidate archive local entries overlap");
    localRanges.push([localOffset, dataEnd]);
    const { data, sha256 } = readZipEntry({
      name,
      method,
      checksum,
      compressed: bytes.subarray(dataOffset, dataOffset + compressedSize),
      uncompressedSize,
      remainingBytes: maximumBytes - totalBytes,
    });
    totalBytes += data.length;
    if (totalBytes > maximumBytes) throw new Error("candidate archive exceeds the size limit");
    entries.push({
      name,
      type: "file",
      data,
      sha256,
    });
  }
  return entries;
}
