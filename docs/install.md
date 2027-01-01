# Install GlusterFS RPMs

Use CentOS Stream 10 on x86_64. Enable BaseOS, AppStream, CRB and EPEL 10 for dependencies.
Check [the public repository](https://glusterfs.eliware.org/) for available releases.

## Verify the repository

Download the repository file and public key in an empty directory.

```sh
curl -fsSLO https://glusterfs.eliware.org/glusterfs-el10.repo
curl -fsSLO https://glusterfs.eliware.org/keys/RPM-GPG-KEY-ELIWARE-GLUSTER
gpg --show-keys --with-fingerprint RPM-GPG-KEY-ELIWARE-GLUSTER
cat glusterfs-el10.repo
```

Compare the primary fingerprint with `82ECA351E170E8340B53B476EDCB5E0779687D60`.
Check that `[eliware-glusterfs]` uses the same key URL and `https://glusterfs.eliware.org/el10/x86_64/stable/`.
Require both `gpgcheck=1` and `repo_gpgcheck=1`. If any check fails, stop.

## Install the stable server

If the repository file exists, compare the settings before you replace it.
For a new setup, install the file and list available packages.
Accept a key only if its fingerprint matches the value above.

```sh
sudo install -m 0644 glusterfs-el10.repo /etc/yum.repos.d/glusterfs-el10.repo
sudo dnf --refresh --repo=eliware-glusterfs list --available 'glusterfs*'
```

Check the package versions and dependencies before you confirm the transaction.

```sh
sudo dnf install glusterfs-server
rpm -q glusterfs-server
```

## Inspect one release

Use a [version or preview path](METADATA.md) from the public catalog.
For example, if the repository lists 11.2, this command changes the URL for one query.

```sh
sudo dnf --refresh --repo=eliware-glusterfs \
  --setopt=eliware-glusterfs.baseurl=https://glusterfs.eliware.org/el10/x86_64/11.2/ \
  list --available 'glusterfs*'
```
