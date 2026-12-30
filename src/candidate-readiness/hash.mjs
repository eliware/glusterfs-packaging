import crypto from "node:crypto";
export default function hashEntry(relative, contents) {
  return {
    path: relative,
    bytes: contents.byteLength,
    sha256: crypto.createHash("sha256").update(contents).digest("hex"),
  };
}
