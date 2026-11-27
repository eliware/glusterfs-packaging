export const PACKAGE_CHECKS = [
  "install",
  "service_start",
  "volume_create_mount",
  "file_lifecycle",
  "volume_unmount_delete",
  "service_shutdown",
];
export const CONTAINER_CHECKS = [
  "install",
  "cli_available",
  "volume_create_mount",
  "file_lifecycle",
  "volume_unmount_delete",
  "service_shutdown",
  "image_labels",
];
export const LIFECYCLE_CHECKS = PACKAGE_CHECKS;
