import path from "node:path";
import { repoRoot } from "../../lib/values.mjs";

export default function signingArguments(argv = process.argv, root = repoRoot) {
  const stable = path.join(root, "artifacts/el10/x86_64/stable");
  return [argv[2] || stable, argv[3] || stable];
}
