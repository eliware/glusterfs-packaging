export default function readCatalogSettings({ args, required }) {
  return {
    output: required("output"),
    root: args.get("publish-root"),
    channel: args.get("channel") || "stable",
    candidate: required("candidate"),
    packageOnly: true,
  };
}
