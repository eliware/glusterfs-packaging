export default function readCandidateOptions(argv, env) {
  const mode = argv[2] || "stable";
  const candidate = argv[3];
  const rpmDirArgument = argv[4];
  const rpmDir = rpmDirArgument && rpmDirArgument !== "-" ? rpmDirArgument : "";
  if (!candidate || !rpmDir || !["stable", "preview"].includes(mode))
    throw new Error("usage: publish-candidate.mjs MODE CANDIDATE RPM_DIR");
  if (!/^[0-9a-f]{40}$/i.test(env("SOURCE_COMMIT", "")))
    throw new Error("SOURCE_COMMIT must be a full commit SHA");
  return {
    candidate,
    mode,
    packageFormat: "rpm",
    distribution: "epel10",
    packageOnly: true,
    provenanceRoot: env("PROVENANCE_ROOT", ""),
    provenanceUrl: env("PROVENANCE_URL", ""),
    rpmDir,
    rpmOnly: false,
    version: env("RELEASE_VERSION", "stable"),
    publishRoot: env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository"),
  };
}
