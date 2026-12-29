import path from "node:path";
import { readlink } from "node:fs/promises";

export default async function generationDirectory(root, file, inspect, link = readlink) {
  const relative = path.relative(root, file);
  const layout =
    /^(el10\/x86_64|debian\/bookworm\/amd64|ubuntu\/noble\/amd64)\/(stable|\d+\.\d+(?:\.\d+)?|previews\/(?:epel10|debian|ubuntu)-rolling-\d{4}\.\d{2}\.\d{2}-[a-f0-9]{12})$/;
  const reject = () => new Error("reject symbolic link in repository: " + file);
  if (!layout.test(relative)) throw reject();
  const target = await link(file);
  const parts = path.relative(root, path.resolve(path.dirname(file), target)).split("/");
  const [hidden, generation, ...rest] = parts;
  const expected = relative.endsWith("/stable")
    ? relative.replace(/stable$/, rest.at(-1))
    : relative;
  if (
    hidden !== ".generations" ||
    !/^[A-Za-z0-9_-]+$/.test(generation) ||
    rest.join("/") !== expected ||
    !layout.test(expected) ||
    target !== path.relative(path.dirname(file), path.join(root, ...parts))
  )
    throw reject();
  let current = root;
  let info;
  for (const part of parts) {
    current = path.join(current, part);
    info = await inspect(current);
    if (!info.isDirectory() || info.isSymbolicLink()) throw reject();
  }
  return info;
}
