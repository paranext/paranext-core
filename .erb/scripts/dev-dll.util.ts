/** Helpers for the renderer's development DLL (`.erb/configs/webpack.config.renderer.dev.dll.ts`). */

export type PackageJsonDependencies = {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

/** A package linked from a local folder, with that folder relative to the repo root. */
export type FileLinkedPackage = { name: string; folder: string };

/** The manifest `webpack.DllPlugin` writes; `content` keys are module paths like `./lib/x/a.js`. */
export type DllManifest = { name: string; content: Record<string, unknown> };

const FILE_SPEC_PREFIX = 'file:';

// Package names, version specs and module paths are ASCII, so native String methods are correct here.
function normalizeFolder(folder: string): string {
  return folder.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');
}

/** Lists the packages in `sections` whose version spec is a `file:` link. */
export function getFileLinkedPackages(
  packageJson: PackageJsonDependencies,
  sections: ('dependencies' | 'devDependencies')[],
): FileLinkedPackage[] {
  return sections.flatMap((section) =>
    Object.entries(packageJson[section] ?? {})
      .filter(([, spec]) => spec.startsWith(FILE_SPEC_PREFIX))
      .map(([name, spec]) => ({
        name,
        folder: normalizeFolder(spec.slice(FILE_SPEC_PREFIX.length)),
      })),
  );
}

/**
 * The root `dependencies` the DLL bundles. `file:` packages are left out so the DLL can never serve
 * a stale copy of them: a DLL is built once, so a rebuilt library inside it would never reach a
 * renderer that read it from there. (As of 2026-11-30 the dev renderer resolves no module from the
 * DLL at all, because its `DllReferencePlugin` context does not match the manifest's paths.)
 */
export function getDllEntryPackages(packageJson: PackageJsonDependencies): string[] {
  const fileLinked = new Set(
    getFileLinkedPackages(packageJson, ['dependencies']).map((linked) => linked.name),
  );
  return Object.keys(packageJson.dependencies ?? {}).filter((name) => !fileLinked.has(name));
}

/** Returns the manifest's modules that belong to any of `packages`. */
export function findFileLinkedModules(
  manifest: DllManifest,
  packages: FileLinkedPackage[],
): string[] {
  return Object.keys(manifest.content).filter((modulePath) =>
    packages.some(
      (linked) =>
        modulePath.startsWith(`./${linked.folder}/`) ||
        modulePath.startsWith(`./node_modules/${linked.name}/`),
    ),
  );
}
