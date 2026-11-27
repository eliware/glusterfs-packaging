import packageSmoke2Targets from "../targets.mjs";
export default function mergePackageSmoke2Records(lane, ...groups) {
  const records = new Map();
  for (const record of groups.flat()) if (record?.target_os) records.set(record.target_os, record);
  return packageSmoke2Targets(lane)
    .filter((target) => records.has(target))
    .map((target) => records.get(target));
}
