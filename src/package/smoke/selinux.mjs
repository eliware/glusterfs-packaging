const script = `
selinux_status=passed
selinux_mode=unknown
if command -v getenforce >/dev/null 2>&1; then
  selinux_mode=$(getenforce)
fi
selinux_detail="module loaded; mode $selinux_mode"
if ! command -v semodule >/dev/null 2>&1; then
  selinux_status=not-tested
  selinux_detail='semodule unavailable'
elif ! semodule -B >/dev/null 2>&1; then
  selinux_status=failed
  selinux_detail='SELinux policy rebuild failed'
elif ! semodule -l 2>/dev/null | awk '$1 == "glusterd" { found=1 } END { exit found ? 0 : 1 }'; then
  selinux_status=failed
  selinux_detail='glusterd SELinux module was not loaded'
fi
printf '__SMOKE_SELINUX__%s|%s\\n' "$selinux_status" "$selinux_detail"
`.trim();

export default function createSelinuxSmokeCheck() {
  return {
    script,
    parse(output) {
      const marker = output.match(/__SMOKE_SELINUX__([^|]+)\|([^\r\n]+)/);
      return {
        status: marker?.[1] || "not-tested",
        detail: marker?.[2] || "test result unavailable",
      };
    },
  };
}
