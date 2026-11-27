export default function packageSmoke2Passed(record, target) {
  return (
    record?.target_os === target &&
    record.validation?.distributions?.some(
      (distribution) =>
        distribution.id === target && distribution.package_core?.status === "passed",
    ) === true
  );
}
