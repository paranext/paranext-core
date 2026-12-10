// Per-base facts shared by the snap guards -- `electron-builder-snap-config.test.ts` on the inputs
// and `assert-generated-snap-metadata.ts` on the built snap -- rather than copied into each, since
// copies that drifted would leave each passing against its own stale idea of the base.

/**
 * The GNOME platform content snap that pairs with each snap base. Mismatched releases put the app's
 * staged libraries and the mounted platform libraries out of sync and it fails to launch; full
 * rationale sits beside `base` in `electron-builder.json5`.
 */
export const GNOME_PLATFORM_BY_BASE: Readonly<Partial<Record<string, string>>> = {
  core18: 'gnome-3-28-1804',
  core20: 'gnome-3-38-2004',
  core22: 'gnome-42-2204',
  core24: 'gnome-46-2404',
};

/** The newest versions of the base's core system libraries a native file in the snap may need. */
export type SystemLibraryLimits = {
  /** Highest `GLIBC_x.y` the base's C library provides. */
  glibc: string;
  /** Highest `GLIBCXX_x.y.z` the base's C++ standard library provides. */
  glibcxx: string;
  /** Highest `CXXABI_x.y.z` the base's C++ standard library provides. */
  cxxabi: string;
  /**
   * `GLIBC_*` requirements named rather than numbered (`GLIBC_ABI_DT_RELR`) that the base's C
   * library satisfies.
   */
  allowedNamedGlibcVersions: readonly string[];
};

/**
 * What each snap base's system libraries provide. The snap runs on its base's C and C++ libraries,
 * not the build machine's, so a native file compiled on a newer Ubuntu than the base can need a
 * version the base does not have, and then fails to load at runtime with every build check green.
 * `assert-generated-snap-metadata` reads every native file's needs from the built snap and checks
 * them against this row. Only verified rows belong here: a base with no row fails that check.
 *
 * Ubuntu 22.04 (core22): glibc 2.35, libstdc++ from GCC 12. Ubuntu 24.04 (core24): glibc 2.39,
 * libstdc++ from GCC 14; glibc gained `GLIBC_ABI_DT_RELR` in 2.36.
 *
 * The `GCC_*` versions of libgcc_s are not listed or checked: they change far more rarely than
 * libstdc++'s, and the row would need a value verified on each base.
 */
export const SYSTEM_LIBRARY_LIMITS_BY_BASE: Readonly<Partial<Record<string, SystemLibraryLimits>>> =
  {
    core22: {
      glibc: '2.35',
      glibcxx: '3.4.30',
      cxxabi: '1.3.13',
      allowedNamedGlibcVersions: [],
    },
    core24: {
      glibc: '2.39',
      glibcxx: '3.4.33',
      cxxabi: '1.3.15',
      allowedNamedGlibcVersions: ['GLIBC_ABI_DT_RELR'],
    },
  };

/** Mount point the snap's launch scripts read the GNOME platform from. */
export const GNOME_PLATFORM_TARGET = '$SNAP/gnome-platform';
