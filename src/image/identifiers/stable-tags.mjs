import shortDigest from "./short-digest.mjs";
export default function stableImageTags(version, baseDigest) {
  const exact = `${version}-cs10-${shortDigest(baseDigest)}`;
  return { exact, aliases: [version, "latest"] };
}
