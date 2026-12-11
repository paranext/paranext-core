import { execFileSync } from 'child_process';
import {
  closeSync,
  existsSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
  rmSync,
} from 'fs';
import os from 'os';
import path from 'path';
import { parse as parseYaml } from 'yaml';
import {
  GNOME_PLATFORM_BY_BASE,
  GNOME_PLATFORM_TARGET,
  SYSTEM_LIBRARY_LIMITS_BY_BASE,
} from './snap-platform-pairing';

/**
 * Where a built snap keeps the metadata snapd reads when it installs and connects it.
 *
 * This file rather than the `snapcraft.yaml` electron-builder stages, because that one is
 * snapcraft's INPUT: snapcraft reads it and emits this, so only this reflects what a machine
 * installs. A completed packaging run also leaves nothing at the staged path -- observed, not
 * explained: electron-builder itself does not delete it (`snap.js` takes a raw path from
 * `createStageDirPath` and registers no cleanup), so whatever does lives further down.
 */
const METADATA_PATH_IN_SNAP = 'meta/snap.yaml';

/** A plain object, for walking into parsed YAML without asserting a shape. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && !!value && !Array.isArray(value);
}

/**
 * The one snap in an electron-builder output directory.
 *
 * Finding none has to be an error rather than a pass. This check exists because the input-level
 * guard cannot see the merge that produces the shipped plug list, so "found nothing to check" is
 * the one outcome that would reintroduce the blind spot it was written to close.
 *
 * @throws If the directory holds no snap, or more than one. The entry script turns that into a
 *   failed build, so the throw is the contract rather than an edge case.
 */
export function resolveSnapArtifact(outDir: string): string {
  const found = existsSync(outDir)
    ? readdirSync(outDir, { withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith('.snap'))
        .map((entry) => path.join(outDir, entry.name))
    : [];

  if (found.length === 0)
    throw new Error(
      `No snap artifact found in ${outDir}. This check must run after a packaging run that built ` +
        'a snap, on the Linux leg.',
    );

  if (found.length > 1)
    throw new Error(
      `Found ${found.length} snap artifacts in ${outDir}, so it is ambiguous which one ships: ` +
        `${found.join(', ')}. Clean the output directory and package again.`,
    );

  return found[0];
}

/**
 * `meta/snap.yaml` read out of a built snap.
 *
 * A snap is a squashfs image, so this shells out to `unsquashfs` -- preinstalled on the Ubuntu
 * runners, and a dependency of snapd regardless -- to extract the one file rather than unpacking a
 * quarter-gigabyte image. The temporary directory is removed whether or not extraction succeeds.
 *
 * @throws If `unsquashfs` is unavailable or fails, or if the snap carries no `meta/snap.yaml`. As
 *   above, the entry script turns that into a failed build.
 */
export function readSnapMetadata(snapPath: string): string {
  const workDir = mkdtempSync(path.join(os.tmpdir(), 'snap-metadata-'));
  try {
    try {
      execFileSync('unsquashfs', ['-force', '-dest', workDir, snapPath, METADATA_PATH_IN_SNAP], {
        stdio: 'pipe',
      });
    } catch (error) {
      throw new Error(
        `Could not extract ${METADATA_PATH_IN_SNAP} from ${snapPath}. This needs \`unsquashfs\` ` +
          `(squashfs-tools) on PATH. Cause: ${error instanceof Error ? error.message : error}`,
      );
    }

    const extracted = path.join(workDir, METADATA_PATH_IN_SNAP);
    if (!existsSync(extracted))
      throw new Error(
        `${snapPath} contains no ${METADATA_PATH_IN_SNAP}. Every snap carries one, so this is ` +
          'either not a snap or a truncated one.',
      );

    return readFileSync(extracted, 'utf8');
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

/** The directory `unsquashfs -l` prints every path under. */
const LISTING_ROOT = 'squashfs-root';

/**
 * Where the packaged app keeps the data provider's publish output inside the snap: electron-builder
 * puts the unpacked app under `app/`, and `linux.extraResources` in `electron-builder.json5` copies
 * the publish folder to `resources/dotnet/` within it.
 */
const DATA_PROVIDER_PATH_IN_SNAP = 'app/resources/dotnet/';

/**
 * The paths inside a snap, from the output of `unsquashfs -l`.
 *
 * That output opens with a few lines about the run itself; every line that names a path starts with
 * the listing root, so those are the ones kept, relative to the root of the snap.
 */
export function parseSnapListing(listing: string): string[] {
  return listing
    .split('\n')
    .filter((line) => line.startsWith(`${LISTING_ROOT}/`))
    .map((line) => line.slice(LISTING_ROOT.length + 1));
}

/**
 * Every path inside a built snap.
 *
 * @throws If `unsquashfs` is unavailable or fails. The entry script turns that into a failed build.
 */
export function listSnapFiles(snapPath: string): string[] {
  try {
    return parseSnapListing(
      execFileSync('unsquashfs', ['-l', snapPath], {
        encoding: 'utf8',
        // The listing is one line per file in the app, well past the 1 MiB default.
        maxBuffer: 64 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'pipe'],
      }),
    );
  } catch (error) {
    throw new Error(
      `Could not list the contents of ${snapPath}. This needs \`unsquashfs\` (squashfs-tools) on ` +
        `PATH. Cause: ${error instanceof Error ? error.message : error}`,
    );
  }
}

/**
 * Problems with ICU libraries in the snap's data provider folder, given every path in the snap. An
 * empty array means there are none.
 *
 * `ParanextDataProvider.csproj` copies the build machine's `libicu*` into the publish folder, which
 * is right wherever the machine that builds is the machine that runs. A snap runs on its base's
 * system libraries instead, so a copy from a newer Ubuntu fails to load there and the data provider
 * exits at startup. `electron-builder.json5` leaves those files out of the package; this is the
 * check that it did.
 */
export function checkNoBuildMachineIcu(snapFiles: string[]): string[] {
  const dataProviderFiles = snapFiles.filter((file) => file.startsWith(DATA_PROVIDER_PATH_IN_SNAP));

  if (dataProviderFiles.length === 0)
    return [
      `The snap holds nothing under ${DATA_PROVIDER_PATH_IN_SNAP}, so there is no data provider ` +
        'to check. If the packaged layout changed, this check needs revisiting.',
    ];

  const icuLibraries = dataProviderFiles
    .map((file) => file.slice(DATA_PROVIDER_PATH_IN_SNAP.length))
    .filter((name) => name.startsWith('libicu'));

  if (icuLibraries.length > 0)
    return [
      `The snap carries the build machine's ICU libraries under ${DATA_PROVIDER_PATH_IN_SNAP} ` +
        `(${icuLibraries.join(', ')}). They load only on a snap base at least as new as the ` +
        'machine that built them, so on any other base the data provider exits at startup. The ' +
        '`linux.extraResources` filter in electron-builder.json5 is what leaves them out.',
    ];

  return [];
}

/** The versions one native file in the snap needs from the system's libraries. */
export type ElfVersionNeeds = { file: string; versions: string[] };

/** The header line `readelf -V` opens the version-needs section with. */
const VERSION_NEEDS_HEADER = /^Version needs section /;

/** Any section header in `readelf -V` output; the needs section ends at the next one. */
const VERSION_SECTION_HEADER = /^Version \w+ section /;

/** One needed version inside the needs section: ` 0x0010: Name: GLIBC_2.2.5 Flags: none ...`. */
const NEEDED_VERSION = /^\s+0x[0-9a-f]+:\s+Name: (\S+)\s+Flags:/;

/**
 * The version names a file needs, from `LC_ALL=C readelf -V -W` output: the `.gnu.version_r`
 * section only. The symbol table and the definitions section name versions too, but those are what
 * the file PROVIDES -- read as needs, a bundled libstdc++ would fail over versions it supplies.
 */
export function parseVersionNeeds(readelfOutput: string): string[] {
  const needs: string[] = [];
  let inNeeds = false;
  readelfOutput.split('\n').forEach((line) => {
    if (VERSION_SECTION_HEADER.test(line)) inNeeds = VERSION_NEEDS_HEADER.test(line);
    else if (inNeeds) {
      const match = NEEDED_VERSION.exec(line);
      if (match) needs.push(match[1]);
    }
  });
  return needs;
}

/** `e_machine` value of x86-64 in the ELF header. */
const ELF_MACHINE_X86_64 = 0x3e;

/** Bytes of the ELF header `isAmd64Elf` reads: through `e_machine` at offset 18. */
const ELF_HEADER_BYTES_READ = 20;

/**
 * Whether a file's first bytes are the header of a 64-bit x86-64 ELF file -- the only native files
 * an amd64 snap loads. Files for other processors (an npm prebuild can carry several) are never
 * loaded, so what they need does not matter.
 */
export function isAmd64Elf(header: Buffer): boolean {
  return (
    header.length >= ELF_HEADER_BYTES_READ &&
    header[0] === 0x7f &&
    header.toString('latin1', 1, 4) === 'ELF' &&
    // EI_CLASS 2 is 64-bit; EI_DATA 1 is little-endian, which `e_machine` is read in.
    header[4] === 2 &&
    header[5] === 1 &&
    header.readUInt16LE(18) === ELF_MACHINE_X86_64
  );
}

/**
 * Whether dotted version `a` is newer than `b`, part by part as numbers (`2.4` is older than
 * `2.35`), a missing part counting as 0.
 */
function isNewerVersion(a: string, b: string): boolean {
  const aParts = a.split('.').map(Number);
  const bParts = b.split('.').map(Number);
  for (let i = 0; i < Math.max(aParts.length, bParts.length); i += 1) {
    const difference = (aParts[i] ?? 0) - (bParts[i] ?? 0);
    if (difference !== 0) return difference > 0;
  }
  return false;
}

/** A numbered C library version: `GLIBC_2.35`. */
const NUMBERED_GLIBC = /^GLIBC_(\d+(?:\.\d+)*)$/;

/** A numbered C++ standard library version: `GLIBCXX_3.4.30`. */
const NUMBERED_GLIBCXX = /^GLIBCXX_(\d+(?:\.\d+)*)$/;

/** A numbered C++ ABI version, also from the C++ standard library: `CXXABI_1.3.13`. */
const NUMBERED_CXXABI = /^CXXABI_(\d+(?:\.\d+)*)$/;

/** Glibc's internal version, used only between glibc's own libraries, which the base supplies. */
const GLIBC_PRIVATE = 'GLIBC_PRIVATE';

/**
 * Problems with the system library versions the snap's native files need, given every x86-64 ELF
 * file's needs and the snap's `base`. An empty array means every file loads on that base.
 *
 * A file built on a newer Ubuntu than `base` can need a C or C++ library version the base lacks,
 * and then refuses to load ("GLIBC_2.38 not found") only when the app reaches it. The build machine
 * is free to be a newer Ubuntu than the base, so this checks the files themselves, whatever put
 * them in the snap.
 */
export function checkSystemLibraryVersions(needs: ElfVersionNeeds[], base: string): string[] {
  const limits = SYSTEM_LIBRARY_LIMITS_BY_BASE[base];
  if (!limits)
    return [
      `The snap's base is ${base}, which has no row in SYSTEM_LIBRARY_LIMITS_BY_BASE ` +
        '(snap-platform-pairing.ts), so what its system libraries provide is unknown. Add the ' +
        "base's glibc and libstdc++ versions there.",
    ];

  if (needs.length === 0)
    return [
      'Found no native files in the snap to check. Every build carries Electron and the data ' +
        'provider, so the extraction or the scan failed.',
    ];

  // Every dynamically linked native file needs some glibc version, so none at all means the
  // `readelf` output was not understood -- which would otherwise pass every file.
  if (!needs.some(({ versions }) => versions.some((version) => version.startsWith('GLIBC_'))))
    return [
      `None of the snap's ${needs.length} native files needs any GLIBC_ version, which no real ` +
        "build produces: `readelf`'s output was not understood, so nothing was checked.",
    ];

  return needs.flatMap(({ file, versions }) => {
    const tooNew = versions.filter((version) => {
      if (version === GLIBC_PRIVATE) return false;
      const glibc = NUMBERED_GLIBC.exec(version);
      if (glibc) return isNewerVersion(glibc[1], limits.glibc);
      const glibcxx = NUMBERED_GLIBCXX.exec(version);
      if (glibcxx) return isNewerVersion(glibcxx[1], limits.glibcxx);
      const cxxabi = NUMBERED_CXXABI.exec(version);
      if (cxxabi) return isNewerVersion(cxxabi[1], limits.cxxabi);
      // A named requirement such as GLIBC_ABI_DT_RELR: only those the base is known to satisfy.
      return version.startsWith('GLIBC_') && !limits.allowedNamedGlibcVersions.includes(version);
    });
    return tooNew.length === 0
      ? []
      : [
          `${file} needs ${tooNew.join(', ')}, but ${base} provides at most GLIBC_${limits.glibc}, ` +
            `GLIBCXX_${limits.glibcxx} and CXXABI_${limits.cxxabi}, so it fails to load in the ` +
            'snap. It was built on a newer Ubuntu than the base -- the build machine, if this ' +
            'build compiled or copied it.',
        ];
  });
}

/** The first bytes of a file, enough to tell what kind of ELF file it is, if any. */
function readFileHeader(file: string): Buffer {
  const header = Buffer.alloc(ELF_HEADER_BYTES_READ);
  const descriptor = openSync(file, 'r');
  try {
    const bytesRead = readSync(descriptor, header, 0, ELF_HEADER_BYTES_READ, 0);
    return header.subarray(0, bytesRead);
  } finally {
    closeSync(descriptor);
  }
}

/** Every regular file under a directory, without following symbolic links. */
function listRegularFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) return listRegularFiles(full);
    return entry.isFile() ? [full] : [];
  });
}

/**
 * The version needs of every x86-64 ELF file inside a built snap, with paths relative to the snap's
 * root. Unpacks the whole snap to a temporary directory (most of a gigabyte, removed afterwards)
 * and runs `readelf` on each native file.
 *
 * @throws If `unsquashfs` or `readelf` is unavailable or fails. The entry script turns that into a
 *   failed build.
 */
export function readSnapElfVersionNeeds(snapPath: string): ElfVersionNeeds[] {
  const workDir = mkdtempSync(path.join(os.tmpdir(), 'snap-contents-'));
  try {
    try {
      execFileSync('unsquashfs', ['-force', '-no-progress', '-dest', workDir, snapPath], {
        stdio: 'pipe',
      });
    } catch (error) {
      throw new Error(
        `Could not unpack ${snapPath}. This needs \`unsquashfs\` (squashfs-tools) on PATH. ` +
          `Cause: ${error instanceof Error ? error.message : error}`,
      );
    }

    return listRegularFiles(workDir)
      .filter((file) => isAmd64Elf(readFileHeader(file)))
      .map((file) => {
        let output: string;
        try {
          output = execFileSync('readelf', ['-V', '-W', file], {
            encoding: 'utf8',
            env: { ...process.env, LC_ALL: 'C' },
            // A large library's symbol version table runs to most of a megabyte.
            maxBuffer: 64 * 1024 * 1024,
            stdio: ['ignore', 'pipe', 'pipe'],
          });
        } catch (error) {
          throw new Error(
            `Could not read the version needs of ${path.relative(workDir, file)} in ${snapPath}. ` +
              'This needs `readelf` (binutils) on PATH. Cause: ' +
              `${error instanceof Error ? error.message : error}`,
          );
        }
        return { file: path.relative(workDir, file), versions: parseVersionNeeds(output) };
      });
  } finally {
    removeTemporaryDirectory(workDir);
  }
}

/**
 * Removes a temporary directory, warning rather than throwing when it cannot. Called from a
 * `finally`, a throw here would replace the check's result or its own error, and an unpacked snap
 * can hold a directory without write permission, which `rmSync` cannot empty.
 */
export function removeTemporaryDirectory(
  directory: string,
  remove: (target: string, options: { recursive: true; force: true }) => void = rmSync,
): void {
  try {
    remove(directory, { recursive: true, force: true });
  } catch (error) {
    console.warn(
      `Could not remove the temporary directory ${directory}; it is left behind. Cause: ` +
        `${error instanceof Error ? error.message : error}`,
    );
  }
}

/**
 * The `base` the generated snap metadata declares, or `undefined` when it cannot be read --
 * `checkGeneratedSnapMetadata` reports why in that case, so callers need not.
 */
export function readGeneratedSnapBase(yamlText: string): string | undefined {
  try {
    const metadata: unknown = parseYaml(yamlText);
    return isRecord(metadata) && typeof metadata.base === 'string' ? metadata.base : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Problems with the snap metadata electron-builder generated, as messages naming what shipped and
 * what was expected. An empty array means the metadata is correct.
 *
 * `base` is read from this same metadata rather than from `electron-builder.json5`, so the artifact
 * is checked against itself rather than against an input the sibling guard already covers. See
 * `assert-generated-snap-metadata.ts` for why reading the artifact is the point.
 */
export function checkGeneratedSnapMetadata(yamlText: string): string[] {
  let metadata: unknown;
  try {
    metadata = parseYaml(yamlText);
  } catch (error) {
    // Reported rather than thrown so the message names the metadata, like every other problem here.
    // A raw YAMLParseError reaching the caller says only that some YAML somewhere was malformed.
    return [
      "The generated snap's metadata could not be parsed as YAML: " +
        `${error instanceof Error ? error.message : String(error)}`,
    ];
  }

  if (!isRecord(metadata)) return ['The generated snap metadata is not a YAML mapping.'];

  const { base } = metadata;
  if (typeof base !== 'string')
    return ['The generated snap metadata declares no string `base`, so no pairing can be checked.'];

  const expected = GNOME_PLATFORM_BY_BASE[base];
  if (!expected)
    return [
      `The generated snap metadata declares base \`${base}\`, which has no known GNOME platform ` +
        'snap pairing. Teach snap-platform-pairing.ts the new pairing before bumping `base`.',
    ];

  const plugs = isRecord(metadata.plugs) ? metadata.plugs : {};
  const mounted = Object.entries(plugs).filter(
    ([, attributes]) => isRecord(attributes) && attributes.target === GNOME_PLATFORM_TARGET,
  );

  if (mounted.length === 0)
    return [
      `The generated snap mounts nothing at ${GNOME_PLATFORM_TARGET}, so the app would launch ` +
        'against no GNOME platform at all. Under `confinement: classic` electron-builder deletes ' +
        'the plugs map wholesale, which produces exactly this.',
    ];

  if (mounted.length > 1)
    return [
      `The generated snap declares ${mounted.length} plugs on ${GNOME_PLATFORM_TARGET} ` +
        `(${mounted.map(([key]) => key).join(', ')}), where base \`${base}\` needs exactly one, ` +
        `\`${expected}\`. snapd breaks a tie between two plugs on one mount point by renaming one ` +
        'aside arbitrarily, so the app may or may not start.',
    ];

  const [key, attributes] = mounted[0];
  const descriptor = isRecord(attributes) ? attributes : {};
  const problems: string[] = [];

  if (key !== expected)
    problems.push(
      `The generated snap mounts \`${key}\` at ${GNOME_PLATFORM_TARGET}, but base \`${base}\` ` +
        `pairs with \`${expected}\`. Usually this means the app-builder-lib patch stopped applying: ` +
        'the template pins its own default regardless of `base`. It matters because snapd matches ' +
        'stored connections by plug name across a refresh, so a stale name revives the stale ' +
        'connection on every existing install.',
    );

  if (descriptor.interface !== 'content')
    problems.push(
      `The plug \`${key}\` declares interface \`${String(descriptor.interface)}\`, not ` +
        '`content`, so it does not mount a platform snap at all.',
    );

  if (descriptor['default-provider'] !== key)
    problems.push(
      `The plug \`${key}\` names default-provider ` +
        `\`${String(descriptor['default-provider'])}\`, which does not match its own name. snapd ` +
        'satisfies the plug from default-provider, so this mounts a platform snap from a ' +
        'different Ubuntu release than the plug claims.',
    );

  // `content` names the slot this plug connects to and defaults to the plug's own name, so a plug
  // can install the right snap via `default-provider` and still connect to nothing. Compared
  // against the key rather than against `expected`, like `default-provider` above: the key is
  // asserted separately, so a stale name reports once as a name problem instead of twice.
  const content = descriptor.content ?? key;
  if (content !== key)
    problems.push(
      `The plug \`${key}\` carries content tag \`${String(content)}\`, which does not match its ` +
        'own name. snapd connects a content plug to a slot of that tag, so this installs the ' +
        'right platform snap and then mounts nothing from it.',
    );

  return problems;
}
