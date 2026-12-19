// Functions that are exposed through the network object
/** JSDOC DESTINATION dataProtectionService */
export interface IDataProtectionService {
  /**
   * Encrypts a string using Electron's
   * [`safeStorage`](https://www.electronjs.org/docs/latest/api/safe-storage) API. Transforms the
   * returned buffer to a base64-encoded string using
   * [`buffer.toString('base64')`](https://nodejs.org/api/buffer.html#buftostringencoding-start-end).
   *
   * This method throws if the encryption mechanism is not available such as on Linux without a
   * supported package installed. See
   * [`safeStorage`](https://www.electronjs.org/docs/latest/api/safe-storage) for more information.
   *
   * Note that this encryption mechanism is not transferrable between computers. We recommend using
   * it with `papi.storage` methods to store data safely.
   *
   * WARNING: The primary purpose of this service is to enable extensions to encrypt and decrypt
   * data to be stored securely in local files. It is not intended to protect data passed over a
   * network connection. Please note that using this service passes the unencrypted string between
   * local processes using the PAPI WebSocket.
   *
   * On macOS this call can wait for the user to answer a keychain password prompt, for as long as
   * they take. Don't await it inside an extension's `activate()`: start the work after activation
   * returns, or the extension can fail to start.
   *
   * @param text String to encrypt
   * @returns Encrypted string. Use `papi.dataProtection.decryptString` to decrypt
   */
  encryptString(text: string): Promise<string>;
  /**
   * Decrypts a string using Electron's
   * [`safeStorage`](https://www.electronjs.org/docs/latest/api/safe-storage) API. Transforms the
   * input base64-encoded string to a buffer using [`Buffer.from(text,
   * 'base64')`](https://nodejs.org/api/buffer.html#static-method-bufferfromstring-encoding).
   *
   * This method throws if the decryption mechanism is not available such as on Linux without a
   * supported package installed. See
   * [`safeStorage`](https://www.electronjs.org/docs/latest/api/safe-storage) for more information.
   *
   * Note that this encryption mechanism is not transferrable between computers. We recommend using
   * it with `papi.storage` methods to store data safely.
   *
   * WARNING: The primary purpose of this service is to enable extensions to encrypt and decrypt
   * data to be stored securely in local files. It is not intended to protect data passed over a
   * network connection. Please note that using this service passes the unencrypted string between
   * local processes using the PAPI WebSocket.
   *
   * On macOS this call can wait for the user to answer a keychain password prompt, for as long as
   * they take. Don't await it inside an extension's `activate()`: start the work after activation
   * returns, or the extension can fail to start.
   *
   * @param encryptedText String to decrypt. This string should have been encrypted by
   *   `papi.dataProtection.encryptString`
   * @returns Decrypted string
   */
  decryptString(encryptedText: string): Promise<string>;
  /**
   * Returns `true` if encryption is currently available. Returns `false` if the decryption
   * mechanism is not available such as on Linux without a supported package installed. See
   * Electron's [`safeStorage`](https://www.electronjs.org/docs/latest/api/safe-storage) API for
   * more information.
   *
   * WARNING: The primary purpose of this service is to enable extensions to encrypt and decrypt
   * data to be stored securely in local files. It is not intended to protect data passed over a
   * network connection. Please note that using this service passes the unencrypted string between
   * local processes using the PAPI WebSocket.
   *
   * This call can reach the system's key store (the macOS keychain, or on Linux a keyring that it
   * probes with an encrypt), which can wait for the user to answer a password prompt, for as long
   * as they take. Don't await it inside an extension's `activate()`: start the work after
   * activation returns, or the extension can fail to start.
   *
   * @returns `true` if encryption is currently available; `false` otherwise
   */
  isEncryptionAvailable(): Promise<boolean>;
}

export const dataProtectionServiceNetworkObjectName = 'DataProtectionService';
