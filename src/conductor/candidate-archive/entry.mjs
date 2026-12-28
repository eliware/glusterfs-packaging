export default function readZipEntryRecord(bytes, offset, directoryEnd, localBoundary) {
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
  const nextOffset = offset + 46 + nameLength + extraLength + commentLength;
  if (nextOffset > directoryEnd)
    throw new Error("candidate archive has invalid ZIP directory bounds");
  const name = centralName.toString("utf8");
  if ((flags & 1) !== 0) throw new Error("candidate archive contains encrypted data");
  if (name.endsWith("/")) return { name, nextOffset, directory: true };
  const fileType = (externalAttributes >>> 16) & 0o170000;
  if (fileType !== 0 && fileType !== 0o100000)
    throw new Error("candidate archive contains a link or special file");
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
  return {
    name,
    method,
    checksum,
    compressedSize,
    uncompressedSize,
    dataOffset,
    dataEnd,
    localOffset,
    nextOffset,
  };
}
