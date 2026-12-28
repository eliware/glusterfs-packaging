export default function parseProvenanceChecksums(contents) {
  const expected = new Map();
  for (const line of contents.trim().split(/\r?\n/).filter(Boolean)) {
    const match = /^([0-9a-f]{64})  (.+)$/.exec(line);
    if (!match) throw new Error(`invalid checksum line: ${line}`);
    if (expected.has(match[2])) throw new Error(`duplicate checksum path: ${match[2]}`);
    expected.set(match[2], match[1]);
  }
  return expected;
}
