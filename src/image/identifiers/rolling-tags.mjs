import shortDigest from "./short-digest.mjs";
export default function rollingImageTags(date, sourceCommit, baseDigest) {
  const exact = `${date}-${String(sourceCommit).slice(0, 12)}-cs10-${shortDigest(baseDigest)}`;
  return { exact, aliases: ["rolling"] };
}
