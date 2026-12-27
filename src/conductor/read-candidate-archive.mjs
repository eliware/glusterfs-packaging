import readZipEntries from "./candidate-archive/reader.mjs";
import verifyCandidateBundle from "./verify-candidate-bundle.mjs";

export default function readCandidateArchive({ bytes, expected, maximumBytes = 1024 ** 3 }) {
  const entries = readZipEntries({ bytes, maximumBytes });
  const verified = verifyCandidateBundle({ entries, expected, maximumBytes });
  return { ...verified, entries };
}
