import { getLocalizedServerNames, SERVER_NAME_KEYS } from './home-server-names.util';

describe('getLocalizedServerNames', () => {
  it('names each server whose key resolved', () => {
    expect(
      getLocalizedServerNames({ [SERVER_NAME_KEYS.Development]: 'Development server' }, false),
    ).toEqual({ Development: 'Development server' });
  });

  it('omits a server whose key came back unresolved, so the raw name is used', () => {
    expect(
      getLocalizedServerNames(
        {
          [SERVER_NAME_KEYS.Development]: SERVER_NAME_KEYS.Development,
          [SERVER_NAME_KEYS.Test]: 'Test server',
        },
        false,
      ),
    ).toEqual({ Test: 'Test server' });
  });

  it('names no server while loading', () => {
    expect(getLocalizedServerNames({ [SERVER_NAME_KEYS.Test]: 'Test server' }, true)).toEqual({});
  });
});
