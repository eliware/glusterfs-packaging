import path from "node:path";
import publicationRelativePath from "./relative.mjs";
export default function publicationFile(root, reference, allowedOrigin) {
  return path.join(root, publicationRelativePath(reference, allowedOrigin));
}
