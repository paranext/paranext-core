import { describe, expect, it } from 'vitest';
import { findFileLinkedModules, getDllEntryPackages, getFileLinkedPackages } from './dev-dll.util';

const packageJson = {
  dependencies: {
    react: '^18.3.1',
    'platform-bible-react': 'file:./lib/platform-bible-react',
    'platform-bible-utils': 'file:./lib/platform-bible-utils',
  },
  devDependencies: {
    '@eten-tech-foundation/platform-editor': 'file:dev-packages/staging/platform-editor',
    vitest: '^3.0.0',
  },
};

describe('getDllEntryPackages', () => {
  it('keeps every dependency except the file: ones', () => {
    expect(getDllEntryPackages(packageJson)).toEqual(['react']);
  });

  it('returns nothing when there are no dependencies', () => {
    expect(getDllEntryPackages({})).toEqual([]);
  });
});

describe('getFileLinkedPackages', () => {
  it('lists file: packages from the requested sections with normalized folders', () => {
    expect(getFileLinkedPackages(packageJson, ['dependencies', 'devDependencies'])).toEqual([
      { name: 'platform-bible-react', folder: 'lib/platform-bible-react' },
      { name: 'platform-bible-utils', folder: 'lib/platform-bible-utils' },
      {
        name: '@eten-tech-foundation/platform-editor',
        folder: 'dev-packages/staging/platform-editor',
      },
    ]);
  });

  it('normalizes backslashes and trailing slashes', () => {
    expect(
      getFileLinkedPackages({ dependencies: { x: 'file:.\\lib\\x\\' } }, ['dependencies']),
    ).toEqual([{ name: 'x', folder: 'lib/x' }]);
  });
});

describe('findFileLinkedModules', () => {
  const packages = getFileLinkedPackages(packageJson, ['dependencies', 'devDependencies']);

  it('finds modules under a file: package folder or its node_modules link', () => {
    const manifest = {
      name: 'renderer',
      content: {
        './node_modules/react/index.js': {},
        './lib/platform-bible-react/dist/index.js': {},
        './node_modules/@eten-tech-foundation/platform-editor/dist/index.js': {},
      },
    };
    expect(findFileLinkedModules(manifest, packages)).toEqual([
      './lib/platform-bible-react/dist/index.js',
      './node_modules/@eten-tech-foundation/platform-editor/dist/index.js',
    ]);
  });

  it('does not match a package whose name only starts with a file: package name', () => {
    const manifest = {
      name: 'renderer',
      content: {
        './node_modules/platform-bible-react-extra/index.js': {},
        './lib/platform-bible-react-extra/index.js': {},
      },
    };
    expect(findFileLinkedModules(manifest, packages)).toEqual([]);
  });
});
