import path from "node:path";
import publicationRelativePath from "./relative.mjs";
export default function publicationFile(root, reference) {
  return path.join(root, publicationRelativePath(reference));
}
