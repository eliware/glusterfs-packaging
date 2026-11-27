export default function mergePackageValidation(smoke1, smoke2) {
  const distributions = new Map(
    (smoke1?.distributions || []).map((distribution) => [distribution.id, distribution]),
  );
  for (const record of smoke2)
    for (const distribution of record.validation?.distributions || [])
      distributions.set(distribution.id, distribution);
  return {
    ...smoke1,
    generated: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    smoke_stages: {
      smoke1: { status: "passed" },
      smoke2: { status: "passed", targets: smoke2.map((item) => item.target_os) },
    },
    distributions: [...distributions.values()],
  };
}
