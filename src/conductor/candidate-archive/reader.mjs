import readZipEntry from "./entry-reader.mjs";
import readZipDirectory from "./directory.mjs";
import readZipEntryRecord from "./entry.mjs";
import addCandidateArchiveBytes from "./size.mjs";

export default function readZipEntries({ bytes, maximumBytes = 1024 ** 3 }) {
  if (!Buffer.isBuffer(bytes)) throw new Error("candidate archive must be a buffer");
  const { directory, count, directoryEnd, localBoundary } = readZipDirectory(bytes);
  let offset = bytes.readUInt32LE(directory + 16);
  const entries = [];
  let totalBytes = 0;
  const localRanges = [];
  for (let index = 0; index < count; index += 1) {
    const entry = readZipEntryRecord(bytes, offset, directoryEnd, localBoundary);
    offset = entry.nextOffset;
    if (entry.directory) continue;
    const {
      name,
      method,
      checksum,
      compressedSize,
      uncompressedSize,
      dataOffset,
      dataEnd,
      localOffset,
    } = entry;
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
    totalBytes = addCandidateArchiveBytes(totalBytes, data.length, maximumBytes);
    entries.push({
      name,
      type: "file",
      data,
      sha256,
    });
  }
  return entries;
}
