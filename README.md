# paranext-core

Extensible Bible translation software

<div align="center">
  <img src="./assets/icon.svg" width="256" alt="Platform icon" />
</div>

<div align="center">

[![Build Status][github-actions-status]][github-actions-url]
[![CodeQL][gitghub-codeql-status]][gitghub-codeql-url]
[![Github Tag][github-tag-image]][github-tag-url]

</div>

## Summary

Platform.Bible is extensible Bible translation software. Its functionality is provided almost completely by extensions in order to be very powerful and flexible, giving developers the freedom to create and to share their desired Bible translation experience.

This repository contains the core Platform.Bible software (Electron client, extension host including the Platform API (PAPI), and .NET library) and the extensions that come bundled with it. There are many other repositories containing additional extensions.

## Users

This repository does not distribute a built application. The application released to users is **Paratext 10**, which is built from this source in [`paranext/paratext-10-studio`](https://github.com/paranext/paratext-10-studio); see [LICENSING.md](./LICENSING.md) for how the source and the released binary are licensed. To try Platform.Bible itself, build it from source with the [developer install instructions](#developer-install) below.

### Linux Users

To install a locally created `snap` package, run the following commands:

```sh
sudo snap install <path to snap file> --dangerous
sudo snap connect platform-bible:dot-platform-bible
```

Some users may find that not everything works properly in Linux without some additional setup. Please see [How to set up Platform.Bible on Linux](https://github.com/paranext/paranext/wiki/How-to-set-up-Platform.Bible-on-Linux) for more information.

### Mac Users

If you download and run the ARM release of Platform.Bible from [a computer running Apple Silicon](https://support.apple.com/en-us/116943), you will likely encounter a warning from Apple's Gatekeeper stating that "Platform.Bible is an app downloaded from the Internet. Are you sure you want to open it?":

![mac-arm-downloaded-internet-warning](doc-meta/mac-arm-downloaded-internet-warning.png)

Don't be alarmed! This is a typical warning, seen when downloading most apps from the Internet. It also says "Apple checked it for malicious software and none was detected." If you trust Platform.Bible and would like to run it select "Open."

Once the app is opened, you may see a dialog that says "Platform.Bible wants to use your confidential information stored in 'Platform.Bible Safe Storage' in your keychain."

![mac-arm-keychain-access-warning](doc-meta/mac-arm-keychain-access-warning.png)

We use encryption to keep your data safe, allowing access to keychain provides encryption services with `papi.dataProtection` so extensions can store user data securely. If you approve of this, please allow keychain access.

## JavaScript Tool Manager

We strongly recommend you use [Volta](https://volta.sh/) with this repo to automatically use the right version of tools such as **node**, **npm**, and **pnpm** for each relevant repo.

If you don't use Volta, you need to look at the `volta` property in the [package.json](https://github.com/paranext/paranext-core/blob/main/package.json) of this repository and each [development package repository](#linking-local-development-packages) to see the right tool versions to install in your preferred way.

## Developer Install

Set up pre-requisites, build, and run:

1. Install the version of [`Node.js`](https://nodejs.org/) that matches the version specified in [`package.json`](https://github.com/paranext/paranext-core/blob/main/package.json#L249) at `volta.node` and any other necessary package managers. We strongly recommend using [Volta](#javascript-tool-manager) to detect and install all necessary JavaScript package managers automatically. If you would like to install them manually, see the [JavaScript Tool Manager](#javascript-tool-manager) section for more information on how to determine which JavaScript package managers are required and at which versions.

2. Install [.NET 10 SDK](https://dotnet.microsoft.com/en-us/download/dotnet/10.0).

   To check if `dotnet` is installed run:

   ```bash
   dotnet --version
   # 10.0.100 (or a later 10.0.* version)
   dotnet --list-sdks
   # 10.0.100 [/usr/local/share/dotnet/sdk] (or a later 10.0.* version, in some other directory)
   ```

3. **Ruby >= 3.2 and Bundler** - only needed to regenerate `THIRD-PARTY-NOTICES.md`, which is done
   on Linux (see [Third-party notices](#third-party-notices)). Not needed to build or run the
   application. On Ubuntu 22.04: `sudo snap install ruby --classic --channel=3.4/stable`. On 24.04+:
   `sudo apt install ruby-full`. Then:

   ```bash
   gem install --user-install bundler
   bundle install   # installs licensee, pinned in Gemfile.lock
   ```

4. Install [`gitleaks`](https://github.com/gitleaks/gitleaks). The pre-commit hook runs `gitleaks` on staged files to block accidental secret commits — without it, every `git commit` fails.

   - **macOS**: `brew install gitleaks`
   - **Windows**: `winget install Gitleaks.Gitleaks`
   - **Linux**: download a prebuilt binary from the [releases page](https://github.com/gitleaks/gitleaks/releases) and place it on your `PATH` (e.g., `~/.local/bin/gitleaks`), or `sudo apt install gitleaks` on Ubuntu 24.04+.

   To verify:

   ```bash
   gitleaks version
   ```

5. Prerequisites for macOS or Linux (below).

6. Clone, install, build, and run (below).

### Linux Development Pre-requisites

1. Add the system libraries needed for Electron, [Build Instructions (Linux)](https://www.electronjs.org/docs/latest/development/build-instructions-linux). While those are the official instructions they aren't as clear as they used to be - adding these libraries work (this list taken from [stagePackages](https://github.com/paranext/paranext-core/blob/main/electron-builder.json5#L113-L126)):

   ```sh
   # Ubuntu-22/Debian
   sudo apt-get install libappindicator3-1 libasound2 libdrm2 libdrm-nouveau2 libgbm1 libgl1 libgtk-3-0 libnspr4 libnss3 libsecret-1-0 libtinfo5 libxss1
   ```

2. If you want to build the app package locally (i.e. by running `npm run package`) also run the commands in the `Install snap tools on Linux` step of [`package-main.yml`](https://github.com/paranext/paranext-core/blob/main/.github/workflows/package-main.yml).

If you are developing on Ubuntu 24.04 with AppArmor, you will need to modify `package.json` locally to add the `--no-sandbox` flag to `electronmon`. For example:

```json
{
  "scripts": {
    "start:main": "concurrently -k -P \"cross-env NODE_ENV=development TS_NODE_TRANSPILE_ONLY=true webpack --watch --config ./.erb/configs/webpack.config.main.dev.ts\" \"electronmon --no-sandbox . {@}\" --"
  }
}
```

This should be a temporary workaround until we update to newer versions of `electron` and `electron-builder`.

#### Handling platform-bible: URIs during Linux development

If you want your development Platform.Bible to handle the opening of platform-bible:// URIs, such as
for completing authentication from a web browser, do the following to install a development
Platform.Bible .desktop launcher.

1. From the root of the repository, use these commands to copy the launcher into your local
   applications launchers list, replacing REPO_PATH with the path to your source repository, and
   update:
   ```bash
   perl -p -e "s#REPO_PATH#$(pwd)#g" platform.bible-dev.desktop > \
     ~/.local/share/applications/platform.bible-dev.desktop
   update-desktop-database ~/.local/share/applications/
   ```
2. Set the newly installed .desktop file as the handler for platform-bible:
   ```bash
   xdg-mime default platform.bible-dev.desktop x-scheme-handler/platform-bible
   ```
3. Optionally check that the handler is set:
   ```bash
   xdg-mime query default x-scheme-handler/platform-bible
   ```
4. After starting Platform.Bible, you can manually check how it handles the links by running:
   ```bash
   xdg-open platform-bible://test
   ```

This allows platform-bible:// handling by an existing Platform.Bible process. More work
may be needed to successfully handle platform-bible:// if Platform.Bible is not already launched.

### macOS Development Pre-requisites

macOS doesn't come preinstalled with all the
[icu4c](https://unicode-org.github.io/icu/userguide/icu4c/) libraries. They must be
installed separately to provide Unicode support to our .NET code. Platform.Bible is
configured to expect those libraries to be installed using
[MacPorts](https://www.macports.org/). The
[icu package on MacPorts](https://ports.macports.org/port/icu/) has the icu4c
libraries needed for icu.net to run properly.

The build processes are configured to automatically download and package icu4c
libraries with the application, but for development this has to be done manually.

The .NET data provider is configured to automatically copy the icu4c `dylib`s into
its build output directory. If for some reason you need to disable that, you will
need to set an environment variable for the OS to find them. For example:

```bash
export DYLD_FALLBACK_LIBRARY_PATH="$HOME/lib:/usr/local/lib:/usr/lib:/opt/local/lib"
```

If you need to set environment variables like the above, consider adding them to
your `.zprofile` so you don't have to remember to do it manually.

### Cloning and installing dependencies (all platforms)

#### Cloning and checking out the right version

Clone the repo:

```bash
git clone https://github.com/paranext/paranext-core.git
cd paranext-core
```

If you want to develop an extension for Platform.Bible, check out the Git reference (usually a [tag](https://github.com/paranext/paranext-core/tags)) corresponding to the version for which you want to develop your extension. We recommend you develop for the latest released version, _not_ `main`. Consult [the version table](https://github.com/paranext/paranext/wiki/Software-Version-Info) for more information. For example, if you want to develop your extension for version 0.3.0, run the following:

```bash
git checkout v0.3.0
```

#### Linking local development packages (automatic)

If you are developing `paranext-core` itself or developing extensions based on a development version of `paranext-core` like `main` (as opposed to developing based on a specific [tag](https://github.com/paranext/paranext-core/tags)), you must also have some local development packages set up. `npm install` in `paranext-core` should do this automatically for you; you can skip this section if you do not have particular requirements for these local development packages. We develop `paranext-core` based on specific branches of some dependent repositories, so `npm install` makes them available for `paranext-core` to find if they are not already in the expected locations on your computer. If you are developing extensions based on a specific release of Platform.Bible, no further action is necessary; you can skip to [Install and Build](#install-and-build).

`paranext-core` looks for local development packages first as sub-directories of the `dev-packages` folder (e.g. `paranext-core/dev-packages/scripture-editors`). If it cannot find the appropriate directories there, it looks in the repo's parent folder (e.g. `paranext-core/../scripture-editors`).

`npm install` will clone and install the following repositories in `dev-packages` at the revision listed in [`dev-packages.json`](./dev-packages.json) if they are not in one of the expected directories as mentioned above:

- [`paranext/scripture-editors`](https://github.com/paranext/scripture-editors?tab=readme-ov-file#developer-quick-start)

Running `npm install` in `paranext-core` builds development versions of the npm packages `@eten-tech-foundation/platform-editor` and `@eten-tech-foundation/scripture-utilities` from `scripture-editors` and stages them into `dev-packages/staging/`. This repo's `package.json` files depend on those staged folders with `file:` specifiers, so `npm install` reads each staged package's own manifest and installs its dependencies into this repo's tree. The staged copies are symlinked into `node_modules`, so a rebuild is visible immediately without reinstalling.

`scripture-editors` commits its built `dist/`, so this is a copy rather than a build: **you do not need its toolchain — no pnpm, no nx — to run Platform.Bible.** A build only happens if you are editing the editor yourself (`npm run build:editor`) or your checkout predates the committed build.

This means `scripture-editors` is free to add, bump, or drop its own dependencies without this repo restating them, and nothing here resolves the editor from the npm registry.

**Fresh clones just work:** on the very first `npm install`, the staged packages are created
during the install itself — after npm has already resolved the dependency tree — so the install
automatically runs a second pass to pick up their dependencies. You will see a message about this;
no action is needed. (`npm ci` doesn't need the second pass at all: it installs the staged
packages' dependencies from `package-lock.json`.) Repeat installs skip the editor build entirely
when the staged copy is already current, so this cost is paid only when `scripture-editors`
actually changed.

**When `scripture-editors`' own dependencies change** (its `package.json`, not ours), this repo's
`package-lock.json` must be refreshed to match: run `npm install` here and commit the lockfile
change. Until that lands, `npm ci` and CI builds fail with a message pointing at exactly this
paragraph's fix — loudly, not with stale packages. The check on `scripture-editors`'
`platform-yalc` branch watches for this so the person updating that branch is reminded to open the
core PR.

Note: `npm install` will check out the revision of `scripture-editors` specified in [`dev-packages.json`](./dev-packages.json) (it will throw and ask you to do something with your working changes if you have any so your changes don't get messed up). However, the general expectation is that this revision for the `scripture-editors` repository is the branch named `platform-yalc` when this repo is on `main` and `release-prep` when this repo is on `release-prep`. `platform-yalc` exists so a breaking change can land on `scripture-editors`' `main` before build servers pick it up; move it forward only once this repo is ready for it.

To make your local development and build servers use changes from `scripture-editors/main`, use that repo's own script rather than moving the branch by hand:

```bash
# from a clone of scripture-editors, with platform-yalc checked out and a clean tree
npm run move-platform-yalc
```

It resets your local branch to origin's state, rebases it onto `origin/main`, checks that this repo's `package-lock.json` still matches the editor's dependencies, and force-pushes **only if that passes** — so a move that would break every core build stops before the push rather than after it. `-- --dry-run` stops short of pushing; `-- --skip-verify` is the emergency hatch. Give it a token first (`export GITHUB_TOKEN=$(gh auth token)`) — the check reads this repo through the GitHub API and the unauthenticated budget is 60 requests an hour.

Moving the branch by hand skips all of that — most importantly the lockfile check, which is the one failure that breaks every build here rather than only the mover's.

To manually set up `scripture-editors` to be staged locally (this should all be done automatically during `npm install`):

1. Clone `scripture-editors` as a sibling to this repo (alternatively, clone it in `paranext-core/dev-packages`):
   ```bash
   # from paranext-core
   cd ..
   git clone https://github.com/paranext/scripture-editors.git scripture-editors
   # optionally checkout the platform-yalc branch to match the build servers
   cd scripture-editors
   git checkout platform-yalc
   # go back to paranext-core
   cd ../paranext-core
   ```
2. Run `npm install` in this repo. The preinstall script stages each package from `scripture-editors` into `dev-packages/staging/`, building it only when the pinned revision has no committed `dist/` to copy.

   Only that build needs `scripture-editors`' own dependencies, so install them only if you are editing the editor (if you are using [Volta](#javascript-tool-manager), you must set the environment variable [`VOLTA_FEATURE_PNPM` to `1`](https://docs.volta.sh/advanced/pnpm)):

   ```bash
   # from paranext-core
   cd ../scripture-editors
   pnpm install
   cd ../paranext-core
   ```

**A sibling checkout is used and moved, not just read.** When `../scripture-editors` exists, `npm install` here stages from it rather than from its own clone under `dev-packages/` — and staging brings that checkout to the pinned revision, fetching and switching branches in it. It refuses to touch a checkout with uncommitted changes, and leaves one alone with a warning when it is on a branch of your own or parked on a detached commit; a clean checkout on `main` or on the pinned branch is moved. If you would rather keep your own clone out of this entirely, move it somewhere that is not a sibling of this repo and let `npm install` manage its own under `dev-packages/scripture-editors`.

#### Getting your `scripture-editors` changes into this repo

Pick by what you need the change to show up in:

| You want to                                           | Run, in this repo                                 |
| ----------------------------------------------------- | ------------------------------------------------- |
| see it in the running dev app                         | `npm run build:editor`                            |
| run tests, typecheck, or a production build           | `npm run stage-dev-packages -- --local`           |
| pick up a change to the editor's own **dependencies** | commit in `scripture-editors`, then `npm install` |

`--local` is the whole difference between the first two and a normal install: it stages **your working tree, uncommitted changes included**, instead of the revision [`dev-packages.json`](./dev-packages.json) pins. `npm run build:editor` stages your working tree the same way; restart the dev server afterwards so the running app picks up the new editor.

The dependency case is the odd one out because npm, not this repo, has to install whatever the editor now declares, and that only happens on a full `npm install` — which stages a _committed_ revision and refuses to run against a checkout with uncommitted changes. So commit in `scripture-editors` first; committing on a branch of your own is enough. (A lockfile built from uncommitted editor work would record a dependency closure nobody else can reproduce, which the pre-commit hook blocks you from committing anyway.)

`npm install` leaves your editor checkout alone unless it is somewhere nothing is being kept — a clean checkout on `main`, or on the pinned branch itself, which is force-pushed by design. On a branch of your own, or parked on a detached commit, it warns and stages what it finds rather than moving you. So developing both repos at once works the way you would expect: keep your editor branch checked out and this repo builds against it.

Where it does move your checkout, it never discards commits. Anything on the branch that the remote does not have is parked on a `refs/stage-rescue/…` ref first, and the install prints how to get it back — at the end of its own output as well as when it happens, so it is not lost in the middle of a build. Nothing deletes those refs, so the notice repeats on every install until you deal with the commits and `git update-ref -d` the ref.

#### Checking that what is staged matches this repo's lockfile

```bash
npm run verify:dev-packages
```

`package-lock.json` records each staged package's version and dependencies, but the packages themselves come from the branch [`dev-packages.json`](./dev-packages.json) pins, which moves independently of this repo's commits. A checkout of this repo can therefore stage an editor its own lockfile does not describe.

A plain `npm install` here makes this check on its own and repairs what it can. This command is the check by itself, for the case that cannot: **a consumer repo**. Every repo that builds against this one installs it with `npm ci --ignore-scripts` — required, because this repo's `postinstall` builds an Electron DLL they have no use for — and that skips the check along with everything else. Run it in this repo's directory right after that install:

```bash
# in the paranext-core checkout, after: npm ci --ignore-scripts
npm run verify:dev-packages
```

It reads the tree and reports; it never installs or repairs anything. It needs Node 22.18 or later, like `stage-dev-packages` — below that, invoke it the same way you invoke that one (`node --experimental-strip-types .erb/scripts/postinstall.ts --check`).

#### Install and build

Install dependencies:

```bash
npm install
```

To build, run the following:

```bash
npm run build
```

## Starting Development

Start the app in the `dev` environment:

```bash
npm start
```

After you run `npm start` (or, in VSCode, launch `Debug Platform`), you can edit the code, and the relevant processes will hot reload.

Dev builds are cached under `node_modules/.cache`. If you ever suspect a stale bundle, `npm run clean:build-cache` clears every cache in that directory (Storybook's and the extensions' included) and the next build repopulates them.

**`npm run build` does not build `lib/platform-bible-react`.** That library has its own build — `npm run build:pbr` from the repo root, or the faster `npm run build:basic` inside the library, which skips its lint-fix and typedoc steps — and the app loads its `dist/`. While `npm start` runs, the library watcher rebuilds `dist/` on every save (see [Library hot reload](#library-hot-reload)). Without it — with `PT_NO_LIBRARY_WATCH=true`, or when you are not running `npm start` — a change to the library's source is simply absent from the app until you build it. The symptom is a component behaving exactly as it did before your change — which reads as a broken fix rather than a stale bundle, and survives a restart. Either way, commit the rebuilt `dist/` with your source change, since that output is tracked and is what consumers load.

The `Library dist current` commit status fails a pull request whose committed `dist/` differs from a fresh build of its source (when a library change lands on a base branch, each open library pull request's own check is re-run against the new base tip); run `npm run verify:library-dist` to check locally. After changing a library, run `npm run build:pbu` (if `platform-bible-utils` changed), then `npm run build:pbr`, and commit `dist/`. The build output is not minified and its chunk names carry no content hash, so unrelated library changes usually merge without a `dist/` conflict. When one does conflict, never merge it by hand: delete `dist/` (or take either side), rebuild with `npm run build:pbu` then `npm run build:pbr`, and commit. Source maps are generated by every build but gitignored (`lib/platform-bible-*/dist/*.map`).

The `Library dist current` commit status fails a pull request whose committed `dist/` differs from a fresh build of its source (when a library change lands on a base branch, each open library pull request's own check is re-run against the new base tip); run `npm run verify:library-dist` to check locally. After changing a library, run `npm run build:pbu` (if `platform-bible-utils` changed), then `npm run build:pbr`, and commit `dist/`. The build output is not minified and its chunk names carry no content hash, so unrelated library changes usually merge without a `dist/` conflict. When one does conflict, never merge it by hand: delete `dist/` (or take either side), rebuild with `npm run build:pbu` then `npm run build:pbr`, and commit. Source maps are generated by every build but gitignored (`lib/platform-bible-*/dist/*.map`).

### Starting without the .NET watcher

`npm start` runs the .NET data provider under `dotnet watch`, which restores and builds the project before the provider's `Main()` runs — 15-24 seconds of dev startup, depending on how warm the MSBuild and Roslyn servers are (measured on one machine; reproduce with the [Startup performance timing](#startup-performance-timing) tooling below). If you are not editing C#, you can skip it:

```bash
npm run start:no-dotnet-watch
```

This runs the already-built assembly instead, which takes roughly 3 seconds off the time to a fully loaded app and about 15 seconds off how long the data provider takes to become ready.

The script is a thin wrapper that sets `PT_DOTNET_NO_WATCH=true`. The value must be exactly `true`; any other value (including other truthy-looking strings) is ignored and the watcher runs as normal. If you start the app some other way, set the variable directly — this is the only handle you have when the npm script is out of reach:

```bash
PT_DOTNET_NO_WATCH=true npm start
```

In VSCode, use the **`Debug Platform (no .NET watcher)`** compound instead of `Debug Platform` — it is the same configuration with `PT_DOTNET_NO_WATCH` already set. (`Debug Platform Backend` runs `npm run start` with a fixed `env` block, so it cannot pick up the npm script, which is why this ships as its own entry rather than something you edit.)

**The trade-off is that C# changes are no longer picked up.** After editing C# you have to run `npm run build:data` yourself **and then restart the app** — the provider is started once and never re-spawned in place, so a rebuild alone will not reach it. Otherwise the app keeps running the previous build: it starts and behaves normally, just against older C# code, which is why the startup log says explicitly when this mode is active. You also need to have built the provider at least once before the script will work at all.

### Library hot reload

`npm start` also watches `lib/platform-bible-react` and `lib/platform-bible-utils`. Saving a file under a library's `src/` runs a fresh `vite build` of it (about 2-3 seconds for `platform-bible-react`, about 1 second for `platform-bible-utils`), so the renderer picks up the change from `dist/` within a few seconds and core's extensions rebuild against it (for a `platform-bible-react` change, extension web views follow about ten seconds after the save). A `platform-bible-utils` change also rebuilds `platform-bible-react`'s `dist/`, which bundles part of it, and restarts the main process and the extension host. Type declarations follow about a minute after the last save (a `platform-bible-utils` change rebuilds `platform-bible-react`'s too, so its types follow about two minutes later), because `dts-bundle-generator` is slow; a newly exported component can be used at runtime right away but only type-checks after `types rebuilt` appears in the log. At startup a library's type declarations are rebuilt only if a file under its `src/` changed since they were last written. Saving a test or story file rebuilds too, because Tailwind scans all of `src/`.

Once it settles, the watcher leaves `dist/` exactly as `npm run build:pbu` and `npm run build:pbr` would — it deletes any file the latest build did not write, such as a chunk that is no longer split out — so the `dist/` changes it leaves are the ones to commit. It has settled once `[<library>] types rebuilt` is logged for every library you changed (when `platform-bible-utils`' line does not end in `(unchanged)`, its type bundle changed, so also wait for `[platform-bible-react] types rebuilt`); committing before then commits a stale type bundle, which fails the "Library dist current" check. Stopping `npm start` while a build or type rebuild is running or waiting cuts it short; the watcher then lists what was cut short and the full build to run before you commit. Set `PT_NO_LIBRARY_WATCH=true` to start without it (startup is about five seconds faster and uses about 200 MB less memory). It never runs under CI, and the E2E setup turns it off with `PT_NO_LIBRARY_WATCH`; `SKIP_START_MAIN` does not affect it. If the watcher stops, `npm start` keeps running and prints a warning.

Extensions in other repositories (for example `paratext-bible-extensions`) get the watcher through `npm start`, but their web views reloading is not covered.

### Developing Extensions

Platform.Bible core extensions are found in the `extensions` folder. Please follow the instructions in
[extensions/README.md](extensions/README.md) to develop core extensions.

Please see the [Extension Template wiki](https://github.com/paranext/paranext-extension-template/wiki) for guides on developing additional extensions that are not part of the Platform.Bible core. Once you have packaged an extension, it can be distributed for Platform.Bible users to install. See [Running your extension in an app](https://github.com/paranext/paranext-extension-template/wiki/Debugging-Your-Extension-in-the-Production-Application#running-your-extension-in-an-app) for installation information.

### Startup performance timing

Platform.Bible can emit startup timing marks across all four processes (main, renderer, extension host, and the .NET data provider) so you can profile where cold-start time goes. Marks are **off by default** - when disabled, each mark call is a single boolean check, so calls are safe to leave in the code.

To capture a run, set the `PT_STARTUP_MARKS=true` environment variable when launching. The main process forwards it to the renderer automatically, and the .NET provider reads the same variable:

```bash
# Dev (quick, but see the caveat below - dotnet watch distorts the .NET timings)
PT_STARTUP_MARKS=true npm start

# Packaged build (representative numbers - use these for comparisons)
PT_STARTUP_MARKS=true ./release/build/linux-unpacked/platform-bible \
  --no-sandbox --remote-debugging-port=9223
```

Every process writes its marks to the Electron `main.log`. Render them as an ordered waterfall from the repo root:

```bash
npm run startup-waterfall                              # reads the default main.log for your platform
npm run startup-waterfall -- --log=/path/to/main.log   # or point at a specific capture
npm run startup-waterfall -- --help                    # usage
```

Notes:

- **Use a packaged build for numbers you intend to compare.** In dev, the .NET provider runs under `dotnet watch`, which inflates the C# portion of the timeline and is not representative.
- `main.log` accumulates across launches; the tool shows only the latest run and warns when it drops older ones. For a clean capture, delete (or copy aside) the log between runs.

### Resetting the first-run wizard

The first-run (setup) wizard shows in Simple mode on every launch until it is finished. To see it again — in a dev build or an installed one — press **F12** to open DevTools and run this in the Console:

```js
await papi.commands.sendCommand('platform.resetFirstRun');
```

The app restarts into the wizard in Simple mode. The reset forgets the wizard's progress and the orientation tour, turns sync on startup and the registration reminder back on, and switches to Simple mode as the app starts again (so in Power mode your other windows are not closed, and the quit syncs on your Power-mode schedule). It keeps your Paratext registration. It also keeps a non-English interface language you chose, but an English choice is treated as unset, so the wizard switches to your operating system's language when that language has a setup translation.

To see exactly what a Paratext 9 user sees, also choose what happens to Platform.Bible's registration:

| Run                                                                                                | You get                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `await papi.commands.sendCommand('platform.resetFirstRun')`                                        | The wizard with your current registration                                                                                                                                |
| `await papi.commands.sendCommand('platform.resetFirstRun', { registration: 'copyFromParatext9' })` | A Paratext 9 user's first launch: the registration and internet settings are copied from Paratext 9 again (if Paratext 9 isn't registered, you get an unregistered user) |
| `await papi.commands.sendCommand('platform.resetFirstRun', { registration: 'clear' })`             | A Paratext 9 user who never registered                                                                                                                                   |

Platform.Bible keeps its own copy of the registration and internet settings in a `Paratext100` folder inside the OS local application data folder (on Windows `%LOCALAPPDATA%\Paratext100`, on Linux `~/.local/share/Paratext100`). When that folder has neither of those files (nor the two other small files Paratext carries over), Platform.Bible copies them once from the newest Paratext 8 or 9 folder next to it (e.g. `Paratext95`) and records that it did, which is what the wizard's "copied from Paratext 9" banner checks. It never writes to Paratext 9's files, so none of these resets affects Paratext 9. The `copyFromParatext9` reset replaces only those copied files, as the app starts again, so other files in the folder, such as your auto-replace list, are kept. These resets can delete your registration; they are meant for developers and testers, not for extensions to call.

To click through the wizard without changing any settings or your registration at all, use demo mode instead: run `localStorage.setItem('platform-bible.firstRunDemoMode', 'true')` in the Console and reload. Demo mode starts the wizard at the first step on every launch and saves nothing; run `localStorage.removeItem('platform-bible.firstRunDemoMode')` and reload to leave it.

### Starting from a fresh install

The reset above keeps your settings, projects and window layout. To test what a Paratext 9 user sees the first time they launch a newly installed Paratext 10 or Platform.Bible, delete everything the app has left behind instead. Close the app, uninstall it if it is installed, and run one of these from the repo root on Windows, macOS or Linux:

| Run                                | Deletes what is left by                                                         |
| ---------------------------------- | ------------------------------------------------------------------------------- |
| `npm run reset-fresh-install:p10`  | Installed Paratext 10 builds (including the `paratext-10-studio` snap)          |
| `npm run reset-fresh-install:core` | Dev builds from this repo (including `dev-appdata`) and packaged Platform.Bible |

The script refuses to run while any build is running, lists the folders it found with their sizes, and deletes nothing unless you answer `y`; if its input ends with no answer (for example when run unattended), it says so and exits with an error. Both delete the shared `Paratext100` folder, so the next launch of either kind of build copies the registration from Paratext 9 again. The core one also deletes `~/.platform.bible`, which holds dev builds' projects, and Electron's default `Electron` data folder, which dev builds use (on Windows and Linux it also holds their `main.log`; macOS keeps logs in `~/Library/Logs`, which neither script deletes). A projects folder you chose with the `PLATFORM_BIBLE_PROJECT_ROOT_FOLDER` environment variable (read in the `LocalParatextProjects` constructor, `c-sharp/Projects/LocalParatextProjects.cs`) is not deleted, because it can hold projects you mean to keep; delete it by hand to remove those projects. Paratext 9's own folders are never touched. On Linux, a snap's data folder is skipped until that snap is removed.

### Analytics test-environment override

Platform.Bible's analytics abstraction (`src/extension-host/services/analytics.service.ts`) normally decides whether events target the "test" or "production" analytics audience by checking whether the build is packaged and which Send/Receive server it's configured against. Developers and testers who need to force "test" targeting regardless of build/server configuration — so their activity never lands in production analytics — can set the `PT_ANALYTICS_TEST_OVERRIDE=true` environment variable when launching:

```bash
PT_ANALYTICS_TEST_OVERRIDE=true npm start
```

The value must be exactly `true`; any other value (including other truthy-looking strings) is ignored and normal resolution applies.

### Analytics transport (PostHog)

Analytics events are transmitted to PostHog (EU region) only in a **packaged production build**. Development builds and automated E2E runs log events to the console instead, so they make no calls to PostHog. To watch your own events reach PostHog while developing, opt in explicitly:

```bash
PT_ANALYTICS_POSTHOG=true npm start
```

The value must be exactly `true`. Test and Production are meant to be separate PostHog projects, but until the Production project has its own key both analytics environments send to the **Test** project, told apart by the `analytics_environment` property; the project keys live only in `src/extension-host/services/analytics.config.ts`. Every event carries `app_version`, `os_platform`, `os_release`, `os_arch` and `analytics_environment`, is flagged anonymous (no person profile), and has GeoIP disabled. No usage or behavioural data is sent. If you have opted in, you can [confirm that analytics events are reaching PostHog](https://eu.posthog.com/shared/K19Q0gTOWN11W_2wJPQJ-OzrCCqTag).

A failed send (offline, blocked by a proxy, or an HTTP error from PostHog) is logged once at warn level, naming the event but none of its properties, and the event is dropped. `posthog-node` reports these failures through an `'error'` event rather than a rejected promise, and retries a request itself before giving up, so the warn line can appear up to about 50 seconds after launch. The debug-level `sent 'app_launch' to PostHog` line only means the SDK reported no error; the PostHog dashboard is the only proof that an event was delivered.

#### Extending analytics

The pipeline is built so later work plugs into one named place each, all under `src/extension-host/services/`:

| To add or change                                                                | Edit                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A property on **every** event (session length, screen size, other machine info) | `getCommonProperties` in `analytics-enrichment.ts`. Vendor-neutral; a caller-supplied property of the same name wins. Never add anything that can identify a person, machine, project, language or location.                     |
| A new **event**                                                                 | Call `trackEvent(name, properties)` from `analytics.service.ts`. Synchronous, never throws, safe before `initialize()` resolves. Only the extension host can call it today; main and renderer need a cross-process facade first. |
| The identity behind `distinctId`                                                | `getDistinctId` in `analytics-identity.ts` (persisted installation id or consented user id). Keep `$process_person_profile: false` unless a consent decision says otherwise.                                                     |
| Project keys or the enabled rule                                                | `analytics.config.ts` only. The Production key must never be committed; it arrives through a build-time injection.                                                                                                               |
| A consent gate                                                                  | The top of `initialize()` in `analytics.service.ts`, before environment resolution.                                                                                                                                              |
| Retry or an offline queue                                                       | `flushQueue` in `analytics.service.ts`: a provider rejection is the seam, and the three-bucket queue shape is meant to be persisted as is.                                                                                       |
| Another vendor                                                                  | A new class implementing `AnalyticsProvider` (`src/shared/models/analytics.model.ts`) beside `analytics-providers/posthog-analytics.provider.ts`; swap it in from `analytics.service.ts`. Common properties survive the swap.    |

Design rationale and the alternatives that were rejected are in `.context/standards/Architecture-Decisions.md` under `adr-analytics-in-extension-host` and `adr-analytics-posthog-transport`.

## GitHub Pages

**[Platform.Bible API Documentation](https://paranext.github.io/paranext-core/papi-dts)**

- Explore the declarations of types available on the PAPI.

**[Platform.Bible React Components and Hooks Documentation](https://paranext.github.io/paranext-core/platform-bible-react)**

- Check out the React components and hooks available to use.

**[Platform.Bible Utilities Documentation](https://paranext.github.io/paranext-core/platform-bible-utils)**

- Check out the utility functions, types, and classes available to use.

**[Platform.Bible and Paratext 10 Wiki](https://github.com/paranext/paranext-core/wiki/Platform.Bible-and-Paratext-10-Studio)**

- Explore links to other resources relevant to Platform.Bible and Paratext 10.

## Packaging for Production

To package apps for the local platform:

```bash
npm run package
```

## Publishing

These steps will walk you through releasing a version on GitHub and bumping the version to a new version so future changes apply to the new in-progress version.

1. Prepare each repository in your [`dev-packages.json`](./dev-packages.json) depending on what kind of release you are publishing:

   - Release candidate, alpha, etc.: rebase `release-prep` on `main` if it has not been rebased already for this release cycle.
   - Full release: create a release of that repository, then set its `revision` in [`dev-packages.json`](./dev-packages.json) to that release's tag. These packages are not published to npm — this repo stages them from a checkout of that revision — so a release is pinned by naming its tag here.

2. Make sure the versions in this repo are on the version number you want to release. If they are not, manually dispatch the [Bump Versions workflow](#bumping-version-without-publishing-a-release) or run the `bump-versions` npm script to set the versions to what you want to release on the branch you want to release from.

3. On the branch you want to release from, run `npm run audit:shipped` and the `dotnet list` command it prints. Together they report the npm and NuGet packages the installers ship that have published security advisories. The exceptions are the ones the script lists as not covered: the code bundled inside the linked scripture-editors packages, and the extension zips `paratext-10-studio` adds. To audit those zips too, pass Studio's notices and their lock as absolute paths: `npm run audit:shipped -- --studio-notices <path to THIRD-PARTY-NOTICES.md> --studio-lock <path to THIRD-PARTY-NOTICES.lock.json>`. The script then also audits the npm packages those notices list for each zip, and reports any zip they mark not itemized as not covered. Audit the code the scripture-editors packages bundle in the scripture-editors repository. Before you publish, update each reported package or confirm it has a Jira ticket. The script keeps reporting an advisory until it is fixed. It checks core and the zips in one direct query to npm's bulk advisory endpoint, not with `npm audit`, so npm's registry, proxy and certificate settings don't apply; behind a proxy, set `HTTPS_PROXY` and `NODE_USE_ENV_PROXY=1`. It exits with 2 whenever the check can't be completed or trusted: for example, when a known advisory it asks about every time (the canary) doesn't come back, the query times out (after 60 s), the endpoint can't be reached or answers with an error or an unexpected shape, or the options are wrong. It also exits with 2 when something is not covered, even if it also found advisories. Otherwise it exits with 1 when it found advisories, and 0 when it found none. Versions npm can't audit, such as prereleases and versions that aren't semver, are listed but don't change the exit code.

4. Manually dispatch the Publish workflow in GitHub Actions targeting the branch you want to release from. This workflow creates a new pre-release for the version you intend to release and creates a new `bump-versions-<next_version>` branch to bump the version after the release so future changes apply to a new in-progress version instead of to the already released version. This workflow has the following inputs:

   - `version`: enter the version you intend to publish (e.g. 0.2.0). This is simply for verification to make sure you release the code that you intend to release. It is compared to the version in the code, and the workflow will fail if they do not match.
   - `newVersionAfterPublishing`: enter the version you want to bump to after releasing (e.g. 0.3.0-alpha.0). Future changes will apply to this new version instead of to the version that was already released. Leave blank if you don't want to bump
   - `bumpRef`: enter the Git ref you want to create the bump versions branch from, e.g. `main`. Leave blank if you want to use the branch selected for the workflow run. For example, if you release from a stable branch named `release-prep`, you may want to bump the version on `main` so future development work happens on the new version, then you can rebase `release-prep` onto `main` when you are ready to start preparing the next stable release.
   - `uploadReleaseAssets`: whether to upload the Windows and macOS installers to [Amazon S3](https://aws.amazon.com/s3/) for internal sharing. This is the only place the built installers go; the GitHub release itself carries no assets.

5. In GitHub, adjust the new draft release's body and other metadata as desired, then publish the release. The release carries no installers - it is the version tag and the generated notes, which is what a downstream build constructs its own release from.
6. Open a PR and merge the newly created `bump-versions-<next_version>` branch.
7. Update the [Software Version Info](https://github.com/paranext/paranext/wiki/Software-Version-Info) page with information about this release.

### Configure uploading release assets to Amazon S3

Automatically uploading release assets to [Amazon S3](https://aws.amazon.com/s3/) when running the [Publish](#publishing) workflow requires that some GitHub [repository secrets](https://github.com/paranext/paranext/settings/secrets/actions) and [repository variables](https://github.com/paranext/paranext/settings/variables/actions) are configured properly. If uploading to S3 isn't working, make sure the GitHub secrets and variables are set up properly by checking the following:

1. You need an [AWS access key](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_access-keys.html) for a user with the following permissions:

   - `s3:*` on the S3 bucket where the release assets should be uploaded and the files in the directory in which to put the release assets (see below for more information). There are likely narrower permissions you can set and still successfully upload the release assets.

2. The following [repository secrets and variables](https://github.com/paranext/paranext/settings/secrets/actions) need to be correct

   - Repository secrets:
     - `AWS_S3_RELEASE_ACCESS_KEY_ID`: The access key ID for authenticating with AWS
     - `AWS_S3_RELEASE_SECRET_ACCESS_KEY`: The secret access key for authenticating with AWS
   - Repository variables:
     - `AWS_S3_RELEASE_BUCKET_NAME`: The name of the S3 bucket where the release assets should be uploaded
     - `AWS_S3_RELEASE_DIRECTORY`: The directory in which to put the release build directories. The builds themselves will be in `$AWS_S3_RELEASE_DIRECTORY/$RELEASE_VERSION/$RUNNER_OS/`

### Bumping version without publishing a release

Sometimes, it may be useful to change the version without [publishing a release](#publishing).

To bump versions without publishing a release, manually dispatch the Bump Versions workflow in GitHub Actions targeting the branch on which you want to change versions. Alternatively, you can run the `bump-versions` npm script. This workflow will create a branch named `bump-versions-<version>` from the target branch (or, if running the script, your current head) with the needed changes. Open a PR and merge that new branch into the branch on which you want to change versions.

This workflow has the following inputs:

- `newVersion`: enter the version you want to bump to (e.g. 0.3.0-alpha.0). Future changes will apply to this new version instead of to the version.
- `newMarketingVersion`: a human-readable "marketing-level" version to call this version. It is best to set this only on the specific commit you intend to release so there is no confusion over which version is running. E.g. β1
- `newMarketingVersionMoniker`: a human-readable "marketing-level" version moniker to call this version. It is best to set this only on the specific commit you intend to release so there is no confusion over which version is running. E.g. Developer Preview

For example, to bump branch `my-branch` to version `0.2.0` with optional marketing version `β1` and optional marketing version moniker `Developer Preview`, run the following:

```bash
git checkout my-branch
npm run bump-versions -- 0.2.0 --marketing-version β1 --marketing-version-moniker "Developer Preview"
```

Then create a PR and merge the `bump-versions-0.2.0` branch into `my-branch`. `my-branch` is now ready for release.

### Publishing problems

Following are some problems you may encounter while publishing and steps to solve them.

#### `@swc/core` Failed to load native binding

If you see the following error in the GitHub Actions workflow logs while packaging:

```
Module build failed (from ./node_modules/swc-loader/src/index.js):
Error: Failed to load native binding
```

Please see ["Failed to load native binding" in the Troubleshooting guide for how to solve this problem](https://github.com/paranext/paranext/wiki/Troubleshooting-Guide#failed-to-load-native-binding).

## Testing

The following tests run automatically on each GitHub PR (see [test.yml](https://github.com/paranext/paranext-core/blob/main/.github/workflows/test.yml)).

To run C# unit tests:

```bash
cd c-sharp-tests
dotnet test
```

To run C# unit tests watching for file changes:

```bash
cd c-sharp-tests
dotnet watch test
```

To run all TS unit tests:

```bash
npm test
```

To run an individual TS unit test watching for file changes:

```bash
npm test -- <path/to/test-file.test.ts> --watch
```

You can also use the [recommended VS Code extensions](#vs-code-extension-options) to run tests there.

To run playwright-based UI tests that also run on GitHub PRs, you can run:

```bash
npm run test:e2e:smoke
```

All `test:e2e:*` scripts are there for running variations of the playwright end-to-end tests.

- `test:e2e:smoke` runs a single instance of the application, and all tests share that instance,
  except the bare-Electron checks described in `e2e-tests/tests/smoke/README.md`
- `test:e2e:smoke-wsl` runs the same smoke tests using a "hidden UI" on Linux instead of a visible
  UI. Its script also takes `--wrap <command>` to run any other e2e command the same way, e.g.
  `e2e-tests/run-e2e-wsl.sh --wrap npm run test:e2e:isolated multi-window`
- `test:e2e:isolated` runs tests that need their own application instance rather than sharing
  one. These tests are organized into feature subsets under `e2e-tests/tests/isolated/`; run
  `npm run test:e2e:isolated <subset>` for one feature, or pass no arguments to list the available
  subsets (no tests are run in that case). `npm run test:e2e:isolated all` runs every subset: specs
  that attach to an app you started live in `e2e-tests/tests/attached/` instead, so nothing under
  `tests/isolated/` needs a running app
- `test:e2e-cdp` runs tests that require the application UI to be open already
- `test:e2e:all` runs every project in `e2e-tests/playwright.config.ts`: `smoke` and `isolated`.
  Suites that attach to an app you started (`e2e-tests/tests/attached/` and the local-only part of
  `e2e-tests/tests/enhanced-resources/`) have no project there and run through `test:e2e-cdp`

## Storybook

To run Storybook locally:

```bash
npm run storybook
```

To build Storybook:

```bash
npm run storybook:build
```

To run Storybook as a web app, after it was built successfully:

```bash
npx http-server ./storybook-static
```

## Windows Development with WSL2

On Windows, you can install [WSL](https://learn.microsoft.com/en-us/windows/wsl/) (Windows Subsystem for Linux) so you can test cross-platform compatibility on Linux (as well as Windows). You'll need to use a Linux distribution with WSL2 (rather than WSL1) so the X-Server windows can be opened for Electron.

1. Here is how to [install Linux on Windows with WSL](https://learn.microsoft.com/en-us/windows/wsl/install).
2. You'll want to follow that by setting up to use **VS Code**, **Git** and **NodeJS** with WSL. See the various [tutorials](https://learn.microsoft.com/en-us/windows/wsl/setup/environment).
3. In the WSL distribution, add system libraries needed for Electron, see [Linux Development Pre-requisites](#linux-development-pre-requisites) above.
4. In the WSL distribution, clone the repo as described above under [Developer Install](#developer-install).

You'll be running a copy of the repo in both Windows and WSL so make sure they are both up-to-date.

You can use VS Code from your host to access code in your WSL repo clone using the Microsoft [Remote Development](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.vscode-remote-extensionpack) VS Code extension.

## VS Code Extension Options

Extensions highly recommended for this repo are already displayed in VS Code through the [Extensions Recommendations settings](https://github.com/paranext/paranext-core/blob/main/.vscode/extensions.json). These are optional extensions that our developers enjoy using:

- [TODO Highlight](https://marketplace.visualstudio.com/items?itemName=wayou.vscode-todo-highlight)
- [Version Lens](https://marketplace.visualstudio.com/items?itemName=pflannery.vscode-versionlens)

## Formatting and Linting

Formatting happens automatically when you commit. If you use VS Code with this repo's recommended extensions it will format when you save.

To check TypeScript for readability, maintainability, and functionality errors, and to check a few other files for proper formatting, run the following from the repo root (or just use VS Code with this repo's recommended extensions)

```bash
npm run format
npm run lint
```

To check C# for readability, maintainability, and functionality errors, run the following from the repo root (or just use VS Code with this repo's recommended extensions)

```bash
cd c-sharp
dotnet tool restore
dotnet csharpier .
```

## Documentation in `papi.d.ts`

VSCode renders JSDoc comments in the UI to make it easier for developers to use functions and properties as intended. However, those comments do not always propagate from modules to the `d.ts` type definition file when those modules are re-exported. To help with this problem in `papi.d.ts` that we export for extensions to reference, we added some custom functionality.

If you want comments to be copied from one location in `papi.d.ts` to another, do the following:

- In the JSDoc comments that you want copied elsewhere, add "JSDOC SOURCE myServiceName" (must have a blank line after) in the JSDoc comments like this:

```typescript
/**
 * JSDOC SOURCE myService
 *
 * myService is amazing. Here are more details about it.
 * ...
 */
const myService = {
  ...
}
```

- In the location where you want the docs copied, add "JSDOC DESTINATION myServiceName" like this:

```typescript
const papi = {
  ...
  /** JSDOC DESTINATION myService */
  myService,
```

## Third-party notices

`THIRD-PARTY-NOTICES.md` and its sidecar `THIRD-PARTY-NOTICES.lock.json` are generated, never edited
by hand. They describe what the packaged application redistributes: the npm packages webpack
compiled into `dist/`, the NuGet closure of the .NET data provider, and the components that belong
to neither graph. The document ships inside every installer.

This section is the procedure. For what the document covers and deliberately does not, which policy
entry answers a blocked build, and how to change the generator, see
[`.erb/scripts/third-party-notices/README.md`](.erb/scripts/third-party-notices/README.md).

**You do not need to regenerate them as part of ordinary work.** Building never touches them and
never complains, whatever your webpack cache holds. Regenerate deliberately, when a **production**
dependency changes - an npm package that reaches the bundle, or a NuGet version in
`c-sharp/ParanextDataProvider.csproj`. If you forget, CI's Linux leg fails: it verifies, never
regenerates, so the committed copy has to be brought up to date here and committed.

### Regenerating (Linux)

The generator reads what webpack actually compiled, and a warm webpack filesystem cache can
under-report modules that were served from cache instead of rebuilt - so it refuses to write from
one. Start from a cold cache:

```bash
rm -rf node_modules/.cache/webpack-* .notices
npm run build
npm run build:extensions:production
dotnet restore c-sharp/ParanextDataProvider.csproj
npm run build:third-party-notices
```

`npm run build` leaves its extensions leg in development mode, and every job that packages an
installer follows it with `build:extensions:production` — so the second command is what makes the
document describe the graph the installers actually carry. Each manifest records the webpack mode it
came from and the generator refuses a mixed set, so skipping it fails rather than producing the
wrong document.

Then read the diff and commit **both** files together; they are written as a pair.

If a package cannot be cleared, the run stops and prints the package, both signals it read, and the
exact policy entry to add to `.erb/scripts/third-party-notices/notices-policy.json`. Nothing is
written from an incomplete set.

If dependencies were genuinely removed and the npm set drops by more than 10%, the run refuses that
too - the drop is otherwise indistinguishable from a broken tree. Acknowledge a real one explicitly:

```bash
NOTICES_ACCEPT_SHRINK=1 npm run build:third-party-notices
```

### Checking without regenerating

| Command                                           | Answers                                                                                                                            | Needs                         |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `npm run verify:third-party-notices`              | Does the committed pair match what this tree derives, verdicts and license texts included?                                         | Linux, Ruby, `dotnet restore` |
| `npm run verify:third-party-notices:shipping-set` | Is the committed document the one its lock was written beside, and does this platform ship the same npm packages the lock records? | Nothing beyond a build        |
| `npm run verify:third-party-notices:document`     | Is the committed document the one its lock was written beside? That half on its own.                                               | Nothing at all                |

The `shipping-set` check runs on every platform, and the release workflows (`publish.yml`,
`package-main.yml`) run it immediately after their production extension build. Its two halves answer
under different conditions. The document check compares two committed files — the lock records a
sha256 of the document it was written beside — so nothing can stop it running; it is what keeps a
hand-edited `THIRD-PARTY-NOTICES.md` out of an installer on the paths that cannot afford the full
check. The npm shipping-set check reads what webpack compiled, so it can only answer straight after
a build whose cache was cold: on a warm cache it says so and skips that half rather than reporting a
difference it cannot trust. In CI it only ever runs in that cold position, so a warm stamp there is
a real anomaly and fails the build.

`npm run package` runs the `document` check rather than the `shipping-set` one, and has to: it
rebuilds from a tree that has already been built, so its webpack caches are warm by construction and
the shipping-set half would refuse to answer on every platform. The document is what
`electron-builder` packs into each installer, so `package` verifies it before packaging it.

`NOTICES_POLICY_OVERLAY=<path>` merges a second policy file over the committed one wherever a
policy is read — generation, `verify:third-party-notices`, `verify:third-party-notices:shipping-set`
and `build:third-party-notices:corpus`, which writes the committed SPDX corpus index and so writes a
wider one while the variable is set. The `document` check reads no policy at all (it compares two
committed files), so the overlay does not reach it. It exists for a downstream product built from this source, which keeps its own
determinations beside its own build; see
[`.erb/scripts/third-party-notices/README.md`](.erb/scripts/third-party-notices/README.md#downstream-products).

## Thanks

Some important decisions in this project were inspired by the work done in [Visual Studio Code](https://code.visualstudio.com/api). Thanks VS Code developers for some great ideas!

## License

This repository contains code under two licenses:

- The core Platform.Bible application — the Electron client, extension host, .NET data provider, the bundled extensions, and the build- and lint-time packages `lib/papi-dts`, `lib/eslint-plugin-paranext`, and `lib/browserslist-config-detect-electron` — is licensed under the [GNU Affero General Public License v3.0 or later](./LICENSE) (`AGPL-3.0-or-later`).
- The two developer libraries an extension links against at runtime — `platform-bible-react` and `platform-bible-utils`, both under [`lib/`](./lib/) — remain under the MIT License, so an extension takes those two under MIT rather than the AGPL. Each carries its own `LICENSE` file. The boundary keys on runtime linkage, not on the `lib/` directory: three of the five packages there are AGPL. Extensions are covered by the [Platform.Bible Extension License Exception](./LICENSE-EXCEPTION.md), an additional permission under AGPL section 7: an extension that talks to Platform.Bible only through the published Extension Interface may be conveyed under terms of its author's choosing. It frees an extension author to choose, and takes no position on what they should choose — see [LICENSING.md](./LICENSING.md), "What a third-party extension links against".

See [LICENSING.md](./LICENSING.md) for the authoritative path-by-path map and copyright attributions.

Copyright © 2017-2026 [SIL Global](https://www.sil.org/) and [United Bible Societies](https://unitedbiblesocieties.org/)

<!-- define variables used above -->

[github-actions-status]: https://github.com/paranext/paranext-core/workflows/Test/badge.svg
[github-actions-url]: https://github.com/paranext/paranext-core/actions
[gitghub-codeql-status]: https://github.com/paranext/paranext-core/actions/workflows/codeql-analysis.yml/badge.svg
[gitghub-codeql-url]: https://github.com/paranext/paranext-core/actions/workflows/codeql-analysis.yml
[github-tag-image]: https://img.shields.io/github/tag/paranext/paranext-core.svg?label=version
[github-tag-url]: https://github.com/paranext/paranext-core/releases/latest
