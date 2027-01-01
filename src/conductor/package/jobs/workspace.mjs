import assert from "node:assert/strict";
import path from "node:path";
import * as fs from "node:fs/promises";

export default async function workspace({
  lane,
  requestId,
  attempt,
  builderImage,
  root,
  run,
  check,
  signal,
  base = "/lanes",
}) {
  const dir = path.join(base, lane.id);
  const current = path.join(dir, "current");
  const old = await fs.readlink(current).catch((error) => {
    if (error.code !== "ENOENT") throw error;
    return "";
  });
  const trees = ["checkout", "ccache"];
  const sync = (args) => run("rsync", args, { signal, capture: true });
  if (old) {
    assert.match(old, /^gen-\d+-\d+$/);
    const src = path.join(dir, old);
    assert((await fs.lstat(src)).isDirectory());
    const prior = (await fs.readFile(path.join(src, "builder"), "utf8")).trim();
    for (const tree of trees) {
      if (tree === "ccache" && prior !== builderImage) continue;
      assert((await fs.lstat(path.join(src, tree))).isDirectory());
      await sync(["-a", src + "/" + tree + "/", root + "/" + tree + "/"]);
    }
  }
  return async () => {
    await check();
    const next = "gen-" + requestId + "-" + attempt;
    const dest = path.join(dir, next);
    await fs.mkdir(dest);
    for (const tree of trees) {
      const from = root + "/" + tree + "/";
      assert((await fs.lstat(path.join(root, tree))).isDirectory());
      const to = dest + "/" + tree + "/";
      const link = old ? ["--link-dest=" + dir + "/" + old + "/" + tree] : [];
      await sync(["-a", "--checksum", ...link, from, to]);
      assert.equal((await sync(["-naci", "--delete", from, to])).stdout, "");
    }
    await fs.writeFile(dest + "/builder", builderImage + "\n");
    await fs.writeFile(dest + "/previous", old + "\n");
    await check();
    const temp = dir + "/." + next;
    await fs.symlink(next, temp);
    await fs.rename(temp, current);
    if (old) {
      const prior = (await fs.readFile(dir + "/" + old + "/previous", "utf8")).trim();
      if (/^gen-\d+-\d+$/.test(prior) && prior !== old && prior !== next) {
        await check();
        await fs.rm(dir + "/" + prior, { recursive: true, force: true });
      }
    }
  };
}
