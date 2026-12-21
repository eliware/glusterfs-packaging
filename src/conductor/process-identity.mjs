import { readFile } from "node:fs/promises";

export default async function processIdentity(
  pid,
  { platform = process.platform, read = readFile } = {},
) {
  if (platform !== "linux" || !Number.isSafeInteger(pid) || pid < 1) return null;
  try {
    const stat = await read(`/proc/${pid}/stat`, "utf8");
    const end = stat.lastIndexOf(")");
    if (end < 0) return null;
    const start = stat.slice(end + 2).split(" ")[19];
    const boot = (await read("/proc/sys/kernel/random/boot_id", "utf8")).trim();
    return start && boot ? `${boot}:${start}` : null;
  } catch {
    return null;
  }
}
