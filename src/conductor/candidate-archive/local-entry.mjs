export default function readLocalZipEntry(
  bytes,
  { centralName, localOffset, compressedSize, localBoundary },
) {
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
  return { dataOffset, dataEnd };
}
