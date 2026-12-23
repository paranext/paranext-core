// PAPI prepends `JSON-RPC Request error (<code>): ` to any rejection that crosses a process
// boundary. Spelled out rather than imported because `getJsonRpcRequestErrorMessagePrefix` lives in
// `src/shared`, which an extension cannot import from (as in the Get Resources extension).
const JSON_RPC_ERROR_PREFIX_PATTERN = /^(?:JSON-RPC Request error [(][^)]*[)]: *)+/;

/**
 * Removes the diagnostic `JSON-RPC Request error (<code>): ` prefix from an error message, however
 * many times a message that crossed more than one process boundary has it.
 */
export function stripJsonRpcErrorPrefix(message: string): string {
  return message.replace(JSON_RPC_ERROR_PREFIX_PATTERN, '');
}
