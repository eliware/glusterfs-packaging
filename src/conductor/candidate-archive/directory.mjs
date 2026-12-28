function findDirectory(bytes) {
  const start = Math.max(0, bytes.length - 65_557);
  for (let offset = bytes.length - 22; offset >= start; offset -= 1)
    if (
      bytes.readUInt32LE(offset) === 0x06054b50 &&
      bytes.readUInt16LE(offset + 20) === bytes.length - offset - 22
    )
      return offset;
  throw new Error("candidate archive has no ZIP directory");
}

export default function readZipDirectory(bytes) {
  const directory = findDirectory(bytes);
  const offset = bytes.readUInt32LE(directory + 16);
  const directorySize = bytes.readUInt32LE(directory + 12);
  const directoryEnd = offset + directorySize;
  if (directoryEnd > directory || offset > directory)
    throw new Error("candidate archive has invalid ZIP directory bounds");
  return {
    directory,
    count: bytes.readUInt16LE(directory + 10),
    offset,
    directoryEnd,
    localBoundary: offset,
  };
}
