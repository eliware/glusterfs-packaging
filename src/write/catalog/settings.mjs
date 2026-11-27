export default function readCatalogSettings({ args, required }) {
  return {
    output: required("output"),
    root: args.get("publish-root"),
    channel: args.get("channel") || "stable",
    candidate: required("candidate"),
    packageOnly: args.get("package-only") === "1",
    imageReference: args.get("image") || "",
    imageDigest: args.get("digest") || "",
  };
}
