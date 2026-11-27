export default function publicationRelativePath(reference) {
  if (!reference) throw new Error("publication path is required");
  const value = /^https?:\/\//i.test(reference) ? new URL(reference).pathname : reference;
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
