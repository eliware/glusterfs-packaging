export default function catalogRepositoryLinks({
  packageFormat,
  distribution,
  channel = "stable",
  candidate,
}) {
  if (!candidate) throw new Error("catalog repository candidate is required");
  const releasePath = channel === "preview" ? `previews/${candidate}` : "stable";
  if (packageFormat !== "rpm" || distribution !== "epel10")
    throw new Error("unsupported RPM target");
  const rpm = `/el10/x86_64/${releasePath}/`;
  return {
    rpm_repo: rpm,
    repositories: {
      rpm,
    },
  };
}
