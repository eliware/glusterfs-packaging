import packageSmoke2Targets from "./targets.mjs";
import packageSmoke2Passed from "./passed.mjs";
export default function packageSmoke2Complete(checkpoint, lane) {
  const records = checkpoint?.smoke2 || [];
  const required = packageSmoke2Targets(lane);
  return (
    required.length === records.length &&
    required.every((target) =>
      packageSmoke2Passed(
        records.find((record) => record.target_os === target),
        target,
      ),
    )
  );
}
