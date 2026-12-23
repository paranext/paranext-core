import { stripJsonRpcErrorPrefix } from './json-rpc-error-prefix.util';

describe('stripJsonRpcErrorPrefix', () => {
  it('removes the prefix the network layer puts on a backend error', () => {
    expect(
      stripJsonRpcErrorPrefix(
        'JSON-RPC Request error (-32000): The books were not changed because a version could not be saved first.',
      ),
    ).toBe('The books were not changed because a version could not be saved first.');
  });

  it('removes the prefix repeated by more than one process boundary', () => {
    const message = 'JSON-RPC Request error (-32000): JSON-RPC Request error (1): x';

    expect(stripJsonRpcErrorPrefix(message)).toBe('x');
  });

  it('leaves a message without the prefix as it is', () => {
    expect(stripJsonRpcErrorPrefix('No book was changed (SR_EDIT_BLOCKED)')).toBe(
      'No book was changed (SR_EDIT_BLOCKED)',
    );
  });

  it('keeps the editing-paused marker of a prefixed message', () => {
    expect(
      stripJsonRpcErrorPrefix(
        'JSON-RPC Request error (-32000): Editing is paused (SR_EDIT_BLOCKED)',
      ),
    ).toBe('Editing is paused (SR_EDIT_BLOCKED)');
  });

  it('removes only a prefix at the start', () => {
    expect(stripJsonRpcErrorPrefix('Failed: JSON-RPC Request error (1): x')).toBe(
      'Failed: JSON-RPC Request error (1): x',
    );
  });
});
