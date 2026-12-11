# Platform.Bible React

A set of React hooks and components that allow developers of Platform.Bible extensions to have the same look and feel as the main application.

## Development

Inspired by https://github.com/jasonsturges/vite-typescript-npm-package

When we publish this npm package, then in the root `package.json`, a version can be given to `platform-bible-react` instead of the existing file link. At that time we will likely need to use `npm link` and `npm unlink` to develop the components ([see here](https://github.com/jasonsturges/vite-typescript-npm-package#development)).

TODO:

- [ ] Decide if this package will be public, if not it will probably need an NPM organization setup to publish it to privately.
- [ ] What NPM user login will we use to publish it (each developer or an app-wide user)?

### Storybook

`npm start` runs Storybook (port 6007). Contributor conventions and tooling: [.storybook/STORYBOOK.md](.storybook/STORYBOOK.md). Paratext / manager branding: [.storybook/BRANDING.md](.storybook/BRANDING.md).

### Building

#### Setting up

To set up the dev environment to build, you must run the following from `paranext-core`:

```bash
npm i
```

#### Previewing `platform-bible-react`

Once you have set up your environment, you can run the following command in this folder to preview `platform-bible-react` components (`src\preview\app.component.tsx`):

```bash
npm start
```

#### Building `platform-bible-react`

Once you have set up your environment, you can run the build command in this folder to build `platform-bible-react`:

```bash
npm run build
```

Or you can build from `paranext-core`:

```bash
npm run build:platform-bible-react
```

If you want a quick build that doesn't lint, run the following:

```bash
npm run build:basic
```

Do not commit changes after running only this basic build: a full build also lint-fixes the source and generates the docs. Before committing, always run a full build. The library watcher that `npm start` runs (see the root README's "Library hot reload") leaves the same `dist/` this basic build does, so its `dist/` changes are fine to commit once it has settled, but the full build's lint-fix still applies to your source.

### Using `platform-bible-react`

To use `platform-bible-react`, simply import the components and use them like you would any React component library.

If you want your whole app to match the styles of these components, you can apply the following styles to your app:

<!-- This is the post-tailwind-conversion version of the @layer base styles at the bottom of the shadcn/ui styles file https://ui.shadcn.com/docs/installation/manual#configure-styles -->

```css
@layer base {
  * {
    border-color: var(--border);
    outline-color: var(--ring);
  }
  @supports (color: color-mix(in lab, red, red)) {
    * {
      outline-color: color-mix(in oklab, var(--ring) 50%, transparent);
    }
  }
  body {
    background-color: var(--background);
    color: var(--foreground);
  }
}
```
