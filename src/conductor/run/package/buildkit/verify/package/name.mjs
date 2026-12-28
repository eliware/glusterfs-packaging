export default function isGlusterPackageName(name) {
  return /^(?:glusterfs[a-z0-9+_.-]*|libgf[a-z0-9+_.-]*|python3-gluster)$/.test(name || "");
}
