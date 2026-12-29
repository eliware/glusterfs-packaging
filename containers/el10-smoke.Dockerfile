ARG BASE_IMAGE=quay.io/centos/centos:stream10
FROM ${BASE_IMAGE}
RUN dnf -y install dnf-plugins-core \
    && if grep -q '^ID="ol"' /etc/os-release; then \
         dnf -y install oracle-epel-release-el10 oraclelinux-developer-release-el10 && dnf config-manager --set-enabled ol10_codeready_builder; \
       else dnf -y install epel-release && dnf config-manager --set-enabled crb; fi \
    && dnf -y install attr fuse3 gperftools-libs libacl libaio libtirpc liburing libxml2 lvm2 \
       libselinux-utils openssl-libs policycoreutils-python-utils procps-ng psmisc python3-pyxattr \
       rpcbind selinux-policy-targeted shadow-utils systemd userspace-rcu util-linux \
    && groupadd -r gluster && useradd -r -g gluster -d /run/gluster -s /sbin/nologin gluster \
    && install -d -o gluster -g gluster -m 0775 /run/gluster \
    && dnf clean all
