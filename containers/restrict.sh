#!/bin/bash
set -euo pipefail
# Keep the signing home, Kubernetes credentials and repository mounts outside the build.
read_access=read-file,read-dir,execute
work_access=$read_access,write-file,make-reg,make-dir,remove-dir,remove-file,make-sym,refer,truncate,make-fifo,make-sock
rules=(--no-new-privs --landlock-access fs)
for dir in /usr /opt /etc /app /sys /var/lib/rpm /proc/self /proc/thread-self; do
  if [[ -d "$dir" ]]; then rules+=(--landlock-rule "path-beneath:$read_access:$dir"); fi
done
for file in /proc/{cpuinfo,meminfo,stat,loadavg,uptime,version,filesystems} /dev/{random,urandom}; do
  rules+=(--landlock-rule "path-beneath:read-file:$file")
done
for dir in /workspace/build /tmp /var/tmp /dev/shm; do
  rules+=(--landlock-rule "path-beneath:$work_access:$dir")
done
exec setpriv "${rules[@]}" --landlock-rule path-beneath:read-file,write-file:/dev/null -- "$@"
