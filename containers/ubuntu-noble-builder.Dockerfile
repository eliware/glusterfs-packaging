ARG BASE_IMAGE=ubuntu:24.04
FROM ${BASE_IMAGE}

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update \
    && apt-get install --yes --no-install-recommends \
      build-essential ca-certificates ccache curl debhelper devscripts \
      dh-exec dh-python dpkg-dev equivs fakeroot git apt-utils \
      libicu-dev pkg-config python3 rsync xz-utils \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /packaging
