/**
 * The shapes this pipeline passes between its modules.
 *
 * Declared once here rather than inline per function, so a field renamed on one side of a module
 * boundary is a type error on the other rather than a wrong document.
 *
 * Only the shapes that CROSS a module boundary belong here. A shape one module builds and consumes
 * alone stays in that module, where it is read beside the code that maintains it.
 */

/** One license file licensee read from a package directory, as `detect.rb` reports it. */
export type DetectedFile = {
  filename: string;
  /** An SPDX id, or licensee's `NOASSERTION`/`NONE` sentinel when it could not identify the text. */
  spdxId: string;
  matcher: string;
  confidence: number;
  sha256: string;
  text: string;
};

/** Everything licensee found in one package directory. */
export type Detection = {
  dir: string;
  files: DetectedFile[];
};

/** How a package's license was resolved, and on what evidence. */
export type Verdict = {
  verdict: 'allowed' | 'elected' | 'excepted' | 'overridden' | 'blocked';
  spdxId: string | undefined;
  reason: string;
  declared: string | undefined;
  detected: string | undefined;
  matchedFile: string | undefined;
  textSha256: string | undefined;
  /**
   * The inadmissible SPDX id a license file resolved to AT OR ABOVE the confidence threshold, where
   * the package ships one - the positive identification a reviewed exception may not override.
   *
   * Recorded on the verdict rather than re-derived, so that the remedy `report.ts` prints and the
   * gate that would accept it rest on the SAME fact. Not interchangeable with an inadmissible
   * `detected`: that also carries the id of a BELOW-threshold objecting file, which is exactly the
   * unidentifiable text an exception exists to resolve and which the gate does let one clear.
   */
  usableDisallowedId: string | undefined;
  /** The license file `usableDisallowedId` was read from, which is not always `matchedFile`. */
  usableDisallowedFile: string | undefined;
  /** The reviewed exception's per-operand credits, where it cleared this row - see `Exception`. */
  copyrightByOperand?: Record<string, string>;
};

/** A curated determination about a package whose own metadata establishes nothing. */
export type Override = {
  license: string;
  note?: string;
  reason?: string;
  /** Lists the package even where no restore on this machine resolves it. */
  alwaysList?: boolean;
  /** Records that `license` is deliberately free text rather than an SPDX expression. */
  nonSpdx?: boolean;
  /** The version the determination was made against; a different one comes back for review. */
  version?: string;
  /**
   * Records that the determination holds at any version, so no `version` is pinned. Required where
   * `version` is absent: an override is keyed by NAME alone, and silence about which version a
   * reviewer read is indistinguishable from a determination that was never re-checked.
   */
  versionIndependent?: boolean;
  /** A question this entry does NOT settle - reported on every run, never blocking. */
  openQuestion?: string;
  /**
   * Names a `separatePrograms` entry whose reviewed determination is what admits this package's
   * copyleft `license`: the package IS that program, redistributed as a separate executable.
   */
  separateProgram?: string;
};

/**
 * A license text this repository holds on behalf of a package that bundles none of its own.
 *
 * Pinned to the version it was read from AND to its own hash - it is reproduced verbatim as that
 * package's license, so neither a version change nor an edit may pass unreviewed.
 */
export type VendoredLicenseText = {
  /** Filename under `vendored-texts/`. */
  file: string;
  sha256: string;
  /** Where the text was read from, so the determination is re-checkable. */
  source: string;
  /** The package version whose terms these are. */
  version: string;
  reason: string;
};

/**
 * A reviewed determination that clears one blocked package, pinned to its license TEXT.
 *
 * `package` is `ecosystem:name` - never `name@version`. The hash is the pin; `version` records what
 * the determination was read against so it stays re-checkable, and a version bump that leaves the
 * text byte-identical asserts nothing new.
 */
export type Exception = {
  package: string;
  /** The version this determination was read against. Provenance, not part of the key. */
  version: string;
  spdx: string;
  reason: string;
  reviewer: string;
  date: string;
  textSha256: string;
  /**
   * The copyright notice(s) each operand of a conjunction's grant is made under, keyed by that
   * operand's SPDX id.
   *
   * The credit line beside a canonical text is otherwise the package's own notice, read from the
   * top of its license files - which, for a file stacking several grants, belongs to one of them.
   * `posthog-node`'s LICENSE opens with PostHog's Apache-2.0 notice and carries its MIT grants for
   * code vendored from Sentry, Meta, Expo and AgentCat further down, so without this the MIT
   * section credits PostHog. `applyException` requires it on every conjunction. Every key must be
   * an operand of `spdx`, and `spdx` must name more than one identifier, since a single-identifier
   * row prints no per-operand credit. Each value is one or more notices separated by `; `, each
   * copied from the pinned license file (or a file `creditFiles` names) whole lines at a time and
   * never across a blank line; the gate compares them with the files' lines and refuses one it does
   * not find. Which lines make up a notice, and crediting every notice the file states to the
   * operand it grants - even one for code the package does not ship today, since an exception
   * outlives any one version's code - is the reviewer's determination. An operand with no key is
   * printed as having no notice, and `{}` records that for every operand.
   */
  copyrightByOperand?: Record<string, string>;
  /**
   * Further files in the package, each by its path relative to the package folder, that a
   * `copyrightByOperand` credit may be copied from - for an operand whose notice the pinned license
   * file does not state. `pako`'s LICENSE carries only its MIT grant; the zlib notices its Zlib
   * operand is granted under are stated in `lib/zlib/README` and the header of every file under
   * `lib/zlib/`. Not hash-pinned: each credit is matched against the file's lines on every run, so
   * a version that stops stating a credited notice is refused the run it arrives.
   */
  creditFiles?: string[];
};

/** The choice this project takes among a declared disjunction's operands. */
export type Election = {
  elected: string;
  of: string;
  reason: string;
};

/**
 * A third-party notice file shipped inside an extension's copied static assets.
 *
 * See `static-assets.ts`: these trees reach none of the four sources the npm half is derived from,
 * so what is redistributed there is recorded here or the build refuses.
 */
export type StaticAssetNotice = {
  /** What this file states, and for which asset. */
  reason: string;
  /** Pins a tracked file whose text the document reproduces verbatim. */
  sha256?: string;
  /** Records that the file is fetched at install time, so there is nothing stable to pin. */
  notTracked?: boolean;
};

/** Why a package this repository declares as a runtime dependency reaches no bundle. */
export type UnbundledDependency = {
  /** Why nothing this repository ships contains it - one sentence. */
  reason: string;
};

/** What the notices document says about one Ubuntu library staged inside the Linux snap. */
export type SnapStagePackage = {
  classification: 'copyleft' | 'permissive' | 'not-established';
  /** As coarse as the terms are known - "LGPL", not necessarily an SPDX identifier. */
  terms?: string;
  /**
   * The library's own Ubuntu `copyright` file, checked in and hash-pinned.
   *
   * Required: the snap redistributes the library, so its notice has to travel, and nothing in the
   * `.snap` itself carries one - see `snapCopyrightText`.
   */
  copyright: VendoredCopyright;
};

/**
 * A native library the build copies beside the executable from the machine that built it.
 *
 * These appear in neither package graph: no manifest declares them and no restore resolves them,
 * yet the installer redistributes them - the same "outside both graphs" shape as a snap-staged
 * Ubuntu library. The distinguishing feature is that the VERSION is whatever the build machine had,
 * so nothing here can pin one; what is fixed is the license the library is published under, and
 * that is what the document reproduces.
 */
export type CopiedPlatformLibrary = {
  /** Which platforms' builds copy it, in prose - "Linux and macOS". */
  platforms: string;
  /** How it gets into the artifact, naming the mechanism a reader can go and check. */
  copiedBy: string;
  /**
   * The identifiers whose canonical texts discharge the notice obligation, every one of which must
   * be on `allowed` so the SPDX corpus index reaches it.
   *
   * A list rather than one value because a library whose terms changed across releases is copied
   * from build machines on either side of that change, and the document cannot know which.
   */
  spdx: string[];
  /** What the entry establishes, in a sentence - reproduced in the document. */
  reason: string;
};

/** The product a downstream repository builds from this source, declared only in its overlay. */
export type ProductBlock = {
  /** Must equal `productName` in `electron-builder.json5`, which the downstream build rewrites. */
  name: string;
  /** The repository the product is built from, e.g. `paranext/paratext-10-studio`. */
  repository: string;
  /**
   * Whether UBS's permission to distribute the lexical database covers this product.
   *
   * The database is the MARBLE data as `platform-lexical-tools` ships it in `lexicon.db`. Portions
   * of it are UBS copyright and are NOT open-licensed; UBS's permission to distribute them names
   * **Paratext**, so this is true only for a Paratext product and false for anything else built
   * from this source. It changes what the document asserts about a third party's grant, which is
   * why `assertProductMatchesPackaging` refuses any value that is not a real boolean - a string
   * `"false"` would otherwise read as "yes".
   *
   * Setting it true is a determination about what UBS has permitted, not a fact this pipeline can
   * derive: nothing here can check it, and the section it drives only renders for a build that
   * actually packs `platform-lexical-tools`.
   */
  isParatext?: boolean;
  /** Where a reader finds the terms the PRODUCT is licensed under - see `LicenseDocument`. */
  licenseDocument: LicenseDocument;
};

/**
 * The document that licenses a product to its user, named so the notices can point at it.
 *
 * This repository's own document links `LICENSING.md`, which sits beside it in the repository AND
 * in the installer. Neither holds for a downstream product: the notices are generated into the
 * product's repository, where the terms file may not exist at all, and packed into an installer
 * whose `LICENSING.md` is this repository's - so a relative link resolves to the wrong file in one
 * place or the other, and the product's terms are frequently not `LICENSING.md` in the first
 * place.
 *
 * So the file is NAMED rather than linked, and the name is checked against what the installer
 * actually carries. A reader in the repository gets a filename they can look up; a reader of the
 * installed product finds the file beside the document they are reading, which is the copy that
 * applies to the build in their hands - offline, and whatever the published copy has moved on to
 * saying since.
 */
export type LicenseDocument = {
  /** How the document is referred to in prose, e.g. `the Paratext Terms of Service`. */
  label: string;
  /**
   * Its file name as the installer carries it, e.g. `TERMS-OF-SERVICE.html`.
   *
   * Must be a file the packaging config copies into `resources/`; `assertProductMatchesPackaging`
   * refuses a name no installer ships, because the document tells the reader to look beside it.
   */
  file: string;
  /** An optional published copy. The shipped `file` is authoritative for the build that carries it. */
  href?: string;
};

/** A checked-in copy of a staged library's Ubuntu `copyright` file. */
export type VendoredCopyright = {
  /** Filename under `vendored-texts/snap/`. */
  file: string;
  sha256: string;
  /** Where it was read from, including the Ubuntu release, since the terms are release-specific. */
  source: string;
};

/**
 * Every repository-specific licensing decision, as `notices-policy.json` records them.
 *
 * The `*Note` fields are read by nothing here. JSON has no comments, so each one documents the
 * table it precedes for a reader of the policy file alone; the fuller guide to which instrument
 * answers which situation is `.erb/scripts/third-party-notices/README.md`.
 */
export type Policy = {
  allowed: string[];
  copyleft: string[];
  elections: Record<string, Election>;
  exceptionsNote?: string;
  exceptions: Exception[];
  copyrightNoticesNote?: string;
  copyrightNotices?: Record<string, string>;
  licenseTextsNote?: string;
  licenseTexts?: Record<string, VendoredLicenseText>;
  overrides?: Record<string, Override>;
  platformOnlyPackagesNote?: string;
  /** Packages npm installs only where their `os`/`cpu` constraints match. */
  platformOnlyPackages?: string[];
  unbundledDependenciesNote?: string;
  /** Keyed by package name - see `missingDirectDependencies` in `shipping-set.ts`. */
  unbundledDependencies?: Record<string, UnbundledDependency>;
  snapStagePackagesNote?: string;
  snapStagePackages?: Record<string, SnapStagePackage>;
  staticAssetNoticesNote?: string;
  /** Keyed by repo-relative path - see `static-assets.ts`. */
  staticAssetNotices?: Record<string, StaticAssetNotice>;
  copiedPlatformLibrariesNote?: string;
  /** Keyed by the library's name as the document calls it. */
  copiedPlatformLibraries?: Record<string, CopiedPlatformLibrary>;
  separateProgramsNote?: string;
  /** Keyed by program name - see `separate-programs.ts`. */
  separatePrograms?: Record<string, SeparateProgram>;
  externalExtensionsNote?: string;
  /** Keyed by extension name - see `external-extensions.ts`. */
  externalExtensions?: Record<string, ExternalExtension>;
  externalExtensionCheckoutsNote?: string;
  /** Keyed by checkout name, which `ExternalExtension.sourceCheckout` records. */
  externalExtensionCheckouts?: Record<string, ExternalExtensionCheckout>;
  productNote?: string;
  /** Overlay only: the downstream product this run describes. */
  product?: ProductBlock;
};

/** A third-party program redistributed as a separate executable - see `separate-programs.ts`. */
export type SeparateProgram = {
  spdx: string[];
  /** Inline text: the renderer escapes it (`inlineText`), so Markdown syntax in it prints literally. */
  copyright: string;
  reviewer: string;
  date: string;
  /**
   * A Markdown paragraph, reproduced verbatim in the document - unlike `copyright`, this is NOT
   * escaped, so it may carry a link or other Markdown, and a literal `<`, `*`, `_` or backtick in
   * it renders as Markdown rather than as that character. Matches the
   * `CopiedPlatformLibrary.reason` precedent.
   */
  reason: string;
  /** A Markdown paragraph, reproduced verbatim - see `reason`; the same rule applies here. */
  sourceAvailability: string;
  deliveries: ProgramDelivery[];
};

/** How one platform's installer carries a separate program. */
export type ProgramDelivery = {
  platform: string;
  version: string;
  mechanism: string;
  /** A file in the tree and a substring it must contain, or the entry is refused. */
  evidence: { file: string; contains: string };
  /** Where the bundle carries its own notice files, or `false` when it carries none. */
  carriesNotices: string | false;
  alsoContains?: BundledComponent[];
};

/** A runtime or library bundled inside a separate program's delivery. */
export type BundledComponent = {
  name: string;
  version?: string;
  spdx?: string[];
  /**
   * The component's OWN copyright notice, as read from its license file or its source - not the
   * program's. It is what pairs the component with the canonical text reproduced on its behalf, so
   * that text is never credited to the program's copyright holder. Inline text: the renderer
   * escapes it (`inlineText`), so Markdown syntax in it prints literally. Omit it when no notice
   * was read; the document states the absence rather than inventing a holder.
   */
  copyright?: string;
  /** Free-text terms where no SPDX identifier applies; requires `nonSpdx: true`. */
  terms?: string;
  nonSpdx?: boolean;
};

/** An extension packed from another repository - see `external-extensions.ts`. */
export type ExternalExtension = {
  /**
   * Whether its bundled dependencies have rows in this document.
   *
   * `true`: the generator reads the extension's dependencies from the checkout `sourceCheckout`
   * names, which is then required. `false`: the document states the omission, and `sourceCheckout`
   * must be absent.
   */
  itemized: boolean;
  /**
   * The name of the `Policy.externalExtensionCheckouts` entry for the checkout of the repository
   * that builds this extension.
   */
  sourceCheckout?: string;
  /**
   * A Markdown paragraph, reproduced verbatim in the document - it is NOT escaped, so it may carry
   * a link or other Markdown, and a literal `<`, `*`, `_` or backtick in it renders as Markdown
   * rather than as that character. Matches the `SeparateProgram.reason` precedent.
   */
  reason: string;
};

/**
 * Where a source checkout is, and what it must yield before an itemized extension's rows are
 * trusted.
 */
export type ExternalExtensionCheckout = {
  /**
   * The folder holding the extensions' source and installed `node_modules`, relative to the
   * overlay's folder when one is selected, else the base policy file's folder.
   */
  path: string;
  /** Package counts below which the run is refused, so a source that finds almost nothing fails. */
  minimumPackages: { own: number; core: number; stylesheet: number };
};

/** One npm package at one version, as `npmKey` writes it: `name@version`. */
export type NpmRow = { name: string; version: string };

/**
 * The npm packages one itemized checkout's zips bundle, for the document to list under its
 * extensions: the checkout's own packages and the paranext-core packages its bundles compile.
 */
export type ExternalExtensionListing = {
  /** The checkout's `externalExtensionCheckouts` key. */
  checkoutName: string;
  /** The extensions the policy itemizes from this checkout, sorted. */
  extensions: string[];
  /** Sorted by name, then version; one entry per `name@version`. */
  packages: NpmRow[];
};

/** One npm package the build establishes as shipping, and how it was reached. */
export type ShippedPackage = {
  ecosystem: 'npm';
  name: string;
  version: string;
  dir: string;
  reachedVia: string[];
  /** Described from `package-lock.json` rather than from its directory. */
  fromLock?: boolean;
  /** Installed from a folder staged out of another repository - see `DEV_LINK`. */
  devLinked?: true;
  /** Npm never installed it here; it ships on another platform. */
  platformOnly?: boolean;
  /** False when the directory was deliberately not read. */
  inspected?: boolean;
  declaredField?: string;
  /** Where this package's own dependencies resolve from in the lockfile. */
  lockKey?: string;
};

/** A `package-lock.json` entry. */
export type LockfileEntry = {
  /**
   * Present on entries npm keys by DIRECTORY rather than by install path - this repository's own
   * workspaces, and the staged dev packages under `dev-packages/staging/`. Those keys name a
   * folder, which is free to differ from the package's name, so the name has to be read rather than
   * parsed out of the key.
   */
  name?: string;
  version: string;
  license?: unknown;
  os?: string[];
  cpu?: string[];
  resolved?: string;
  link?: boolean;
  dependencies?: Record<string, string>;
  /**
   * Present on this repository's own workspace manifests, where a BUNDLED dependency normally
   * lives: it is consumed at build time, so nothing about being a devDependency says it does not
   * reach the artifact. `lockDependsOn` reads it for that reason.
   */
  devDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
};

/** `package-lock.json` itself. */
export type Lockfile = {
  packages?: Record<string, LockfileEntry>;
};

/** The lockfile indexed the three ways this pipeline reads it. */
export type LockIndex = {
  lock: Lockfile;
  byPath: Map<string, LockfileEntry>;
  byName: Map<string, LockfileEntry>;
  keyByName: Map<string, string>;
};

/** One row of the committed notices lock sidecar. */
export type LockPackage = {
  ecosystem: string;
  name: string;
  version: string;
  spdxId: string | undefined;
  confidence: number;
  matchedFile: string | undefined;
  textSha256: string | undefined;
};

/** The committed notices lock sidecar. */
export type Lock = {
  licenseeVersion: string;
  corpusVersion: string;
  /**
   * Sha256 of the rendered `THIRD-PARTY-NOTICES.md` this lock was written beside.
   *
   * The lock records metadata and hashes and never the document's bytes, so nothing in it could see
   * a hand-edited document: delete a copyleft row, or swap one license text for another, and every
   * other field stays identical. Only the full `--verify` re-rendered the document to catch that,
   * and that path needs Ruby and four `dotnet restore` passes - so it runs on one CI leg, while the
   * check the RELEASE workflows run (`--verify-shipping-set`) could not answer the question at all.
   * A hash is the part of that answer that costs nothing to carry.
   *
   * Optional so a lock written before this field can still be read; the checks report its absence
   * rather than treating it as agreement.
   */
  documentSha256?: string;
  packages: LockPackage[];
};

/** A named text reproduced in the document - a package's own license file, or a NOTICE. */
export type NamedText = {
  name: string;
  text: string;
};

/** One package as the renderer receives it: its verdict, plus what was read from its directory. */
export type ReportRow = Verdict & {
  ecosystem: string;
  name: string;
  version: string;
  confidence?: number;
  text?: string;
  notices?: NamedText[];
  copyright?: string;
  fromLock?: boolean;
  devLinked?: boolean;
  platformOnly?: boolean;
  inspected?: boolean;
  rids?: string[];
  /** An override's recorded note, reproduced in the document's Notes column. */
  note?: string;
  /** The recorded election this row resolved through, where one applied. */
  election?: Election;
  /** Assemblies a NuGet package contributes to the publish output. */
  assemblies?: string[];
};

/** Everything `render` needs to write the document. */
export type Report = {
  verdicts: ReportRow[];
  policy?: Policy;
  unresolvedStylesheetSpecifiers?: string[];
  stalePolicyEntries?: string[];
  /** Curated overrides recording a question that has not been answered - see `openPolicyQuestions`. */
  openPolicyQuestions?: string[];
  corpusVersion: string;
  licenseeVersion: string;
  snapStagePackages?: string[];
  snapStagePackageLicenses?: Record<string, SnapStagePackage>;
  /** Each staged library's own `copyright` file, reproduced verbatim - see `snapCopyrightText`. */
  snapCopyrightTexts?: NamedText[];
  /** Texts reproduced on behalf of files copied into `extensions/dist` - see `static-assets.ts`. */
  staticAssetNotices?: NamedText[];
  /** Native libraries copied from the build machine - see `CopiedPlatformLibrary`. */
  copiedPlatformLibraries?: Record<string, CopiedPlatformLibrary>;
  /** Third-party programs redistributed as separate executables - see `separate-programs.ts`. */
  separatePrograms?: Record<string, SeparateProgram>;
  /** Extensions packed from other repositories - see `external-extensions.ts`. */
  externalExtensions?: Record<string, ExternalExtension>;
  /** What the itemized external extensions bundle, one listing per checkout. */
  externalExtensionListings?: ExternalExtensionListing[];
  /** Folder names of the extensions an installer packs - see `packedExtensionNames`. */
  packedExtensions?: string[];
  /**
   * The downstream product this run describes, where the overlay declares one - see
   * `Policy.product`.
   */
  product?: ProductBlock;
  /**
   * Whether the packaged application embeds the prebuilt Electron runtime.
   *
   * Electron is compiled into no bundle, so it has no row: the notices policy's
   * `unbundledDependencies` entry is the record that it ships, and this carries that fact to the
   * section that describes what it brings with it.
   */
  shipsElectron?: boolean;
};

/**
 * One library entry inside a `project.assets.json` target.
 *
 * Each map is keyed by the path of a file the package contributes; the VALUES are empty objects, so
 * only the presence of a key carries information. A package with none of these ships nothing.
 */
export type DotnetTargetLibrary = {
  runtime?: Record<string, unknown>;
  runtimeTargets?: Record<string, unknown>;
  native?: Record<string, unknown>;
  resource?: Record<string, unknown>;
  compile?: Record<string, unknown>;
};

/** What MSBuild's restore writes, and `nuget-license` then reads. */
export type DotnetAssets = {
  /** Keyed by target framework, then by `Name/Version`. */
  targets?: Record<string, Record<string, DotnetTargetLibrary>>;
  packageFolders?: Record<string, unknown>;
};

/**
 * One package as the `nuget-license` CLI reports it.
 *
 * PascalCase because that is the tool's own output shape, not this pipeline's convention.
 */
export type NugetLicenseEntry = {
  PackageId: string;
  PackageVersion: string;
  License?: string;
  /** 2 is "Unknown" - the tool could not establish a license. See `mergeRidResults`. */
  LicenseInformationOrigin?: number;
  Copyright?: string;
  ValidationErrors?: unknown;
  Assemblies?: string[];
};

/** A NuGet package after the per-RID results have been merged. */
export type MergedNugetPackage = {
  ecosystem: 'nuget';
  name: string;
  version: string;
  declaredField: string | undefined;
  copyright: string | undefined;
  validationErrors: string[];
  assemblies: string[];
  rids: string[];
  /**
   * False where nothing of this package was read from disk - an `alwaysList` entry no restore on
   * this machine resolves. Not the same as having read the folder and found no copyright notice,
   * which is the distinction `render.ts` draws in the document.
   */
  inspected?: boolean;
  /** The package's own license files, read from the restored package folder. */
  licenseFiles?: NamedText[];
  /** Any NOTICE files beside them - what the document's NOTICE section is written from. */
  notices?: NamedText[];
};
