export default function publicationRelativePath(
  reference,
  allowedOrigin = "https://glusterfs.eliware.org",
) {
  if (!reference) throw new Error("publication path is required");
  let value = reference;
  if (/^https?:\/\//i.test(reference)) {
    const url = new URL(reference);
    if (url.origin !== new URL(allowedOrigin).origin)
      throw new Error(`invalid publication path: ${reference}`);
    value = url.pathname;
  }
  const relative = value.replace(/^\/+/, "");
  let decoded;
  try {
    decoded = decodeURIComponent(relative);
  } catch {
    throw new Error(`invalid publication path: ${reference}`);
  }
  const segments = decoded.replaceAll("\\", "/").split("/");
  if (
    !relative ||
    segments.some((segment) => segment === ".." || segment === ".") ||
    decoded.includes("\\")
  )
    throw new Error(`invalid publication path: ${reference}`);
  return decoded;
}
