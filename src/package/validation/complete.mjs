import packageSmoke2Targets from "./targets.mjs";
export default function packageSmoke2Complete(checkpoint, lane) {
  const records = checkpoint?.smoke2 || [];
  const required = packageSmoke2Targets(lane);
  return (
    required.length === records.length &&
    required.every(
      (target) =>
        records
          .find((record) => record.target_os === target)
          ?.validation?.distributions?.some(
            (distribution) =>
              distribution.id === target && distribution.package_core?.status === "passed",
          ) === true,
    )
  );
}
