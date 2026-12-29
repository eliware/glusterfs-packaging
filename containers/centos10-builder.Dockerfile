FROM quay.io/centos/centos:stream10

FROM ghcr.io/eliware/centos10-node26:latest AS node-runtime

FROM quay.io/centos/centos:stream10

RUN dnf -y install dnf-plugins-core epel-release \
    && dnf config-manager --set-enabled crb \
    && dnf -y install \
      autoconf automake bash-completion bison cmake curl diffutils file firewalld firewalld-filesystem \
      flex fuse-devel fuse3 procps-ng python3-pyxattr rpcbind gcc gcc-c++ \
      git glib2-devel libacl-devel libaio-devel libattr-devel libcmocka-devel \
      libcurl-devel libibverbs-devel libtirpc-devel libtool liburing-devel \
      gperftools-devel libatomic libuuid-devel libxml2-devel lvm2-devel make ncurses-devel openssl-devel \
      openssl patch pkgconfig pkgconf-pkg-config python3-devel readline-devel rpm-build rpm-sign rpmdevtools \
      rpcgen selinux-policy-devel sqlite-devel systemtap-sdt-devel tar util-linux ccache rsync \
      userspace-rcu-devel xfsprogs zlib-devel createrepo_c \
      buildah podman skopeo jq nodejs \
    && dnf clean all \
    && rm -rf /var/cache/dnf

RUN dnf -y install psmisc && dnf clean all
RUN groupadd -r gluster && useradd -r -g gluster -d /run/gluster -s /sbin/nologin gluster \
    && install -d -o gluster -g gluster -m 0775 /run/gluster
WORKDIR /work
COPY --from=node-runtime /opt/nodejs/26 /opt/nodejs/26
ENV PATH=/opt/nodejs/26/current/bin:$PATH
COPY bin/ /usr/local/lib/gluster-packaging/bin/
COPY src/ /usr/local/lib/gluster-packaging/src/
COPY config/ /usr/local/lib/gluster-packaging/config/
COPY package.json package-lock.json /usr/local/lib/gluster-packaging/
RUN ln -s /usr/local/lib/gluster-packaging/bin/build-rpms.mjs /usr/local/bin/build-rpms \
    && ln -s /usr/local/lib/gluster-packaging/bin/build-workspace.mjs /usr/local/bin/build-workspace
RUN chmod 0755 /usr/local/bin/build-rpms
RUN chmod 0755 /usr/local/bin/build-workspace
