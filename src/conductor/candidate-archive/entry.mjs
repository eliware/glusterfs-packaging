import readLocalZipEntry from "./local-entry.mjs";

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
  const fileType = (externalAttributes >>> 16) & 0o170000;
  if ((flags & 1) !== 0) throw new Error("candidate archive contains encrypted data");
  if (name.endsWith("/")) {
    if (fileType !== 0 && fileType !== 0o040000)
      throw new Error("candidate archive contains a link or special file");
    return { name, nextOffset, directory: true };
  }
  if (fileType !== 0 && fileType !== 0o100000)
    throw new Error("candidate archive contains a link or special file");
  const { dataOffset, dataEnd } = readLocalZipEntry(bytes, {
    centralName,
    localOffset,
    compressedSize,
    localBoundary,
  });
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
