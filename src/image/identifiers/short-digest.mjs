export default function shortDigest(digest) {
  const value = String(digest || "").replace(/^sha256:/, "");
  return value.slice(0, 8) || "unknown";
}
