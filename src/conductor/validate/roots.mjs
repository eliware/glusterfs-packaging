import path from "node:path";
import { realpath } from "node:fs/promises";

async function canonicalPath(value, resolve) {
  let current = path.resolve(value);
  const missing = [];
  while (true) {
    try {
      return path.resolve(await resolve(current), ...missing);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      const parent = path.dirname(current);
      if (parent === current) throw error;
      missing.unshift(path.basename(current));
      current = parent;
    }
  }
}

export default async function validateConductorRoots(roots, resolve = realpath) {
  const entries = Object.entries(roots).filter(([, value]) => value);
  const canonical = await Promise.all(
    entries.map(async ([name, value]) => [name, await canonicalPath(value, resolve)]),
  );
  for (let left = 0; left < canonical.length; left += 1) {
    for (let right = left + 1; right < canonical.length; right += 1) {
      const [leftName, leftPath] = canonical[left];
      const [rightName, rightPath] = canonical[right];
      const leftRelative = path.relative(leftPath, rightPath);
      const rightRelative = path.relative(rightPath, leftPath);
      const leftContainsRight = leftRelative !== ".." && !leftRelative.startsWith(`..${path.sep}`);
      const rightContainsLeft =
        rightRelative !== ".." && !rightRelative.startsWith(`..${path.sep}`);
      if (leftRelative === "" || rightRelative === "" || leftContainsRight || rightContainsLeft)
        throw new Error(`${leftName} and ${rightName} roots overlap`);
    }
  }
  return Object.fromEntries(canonical);
}
