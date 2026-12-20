# Bundled native binaries (arm64-v8a)

AllBot bundles PRoot so the local terminal can run on modern Android
(binaries may only execute from the app's native library directory).
These are unmodified Termux package binaries, except the ELF `DT_NEEDED`
string `libtalloc.so.2` shortened to `libtalloc.so` so Android's native
library loader accepts the file name.

| File | Upstream | Version | License |
|---|---|---|---|
| libproot.so, libproot_loader.so | PRoot (Termux fork), https://github.com/termux/proot | 5.1.107.105 | GPL-2.0-or-later |
| libtalloc.so | talloc (Samba), via Termux | 2.6.0 | LGPL-3.0-or-later |
| libandroid-shmem.so | libandroid-shmem, via Termux | 0.7 | BSD-style (see upstream) |

Package sources: https://packages.termux.dev/apt/termux-main
(proot_5.1.107.105_aarch64.deb, libtalloc_2.6.0_aarch64.deb,
libandroid-shmem_0.7_aarch64.deb). Corresponding source is available from
the upstream projects above. Alpine Linux rootfs and provider CLIs are
NOT bundled; they are downloaded by the user at setup from their official
sources.
