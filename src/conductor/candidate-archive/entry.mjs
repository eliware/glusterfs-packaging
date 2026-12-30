import readCentralRecord from "./record.mjs";
import readLocalZipEntry from "./local-entry.mjs";

export default function readZipEntryRecord(bytes, offset, directoryEnd, localBoundary) {
  const record = readCentralRecord(bytes, offset, directoryEnd);
  if (record.directory) return record;
  const {
    centralName,
    name,
    method,
    checksum,
    compressedSize,
    uncompressedSize,
    localOffset,
    nextOffset,
  } = record;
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
