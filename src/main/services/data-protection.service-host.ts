import {
  dataProtectionServiceNetworkObjectName,
  IDataProtectionService,
} from '@shared/models/data-protection.service-model';
import { logger } from '@shared/services/logger.service';
import {
  getNetworkObjectMethodRequestType,
  networkObjectService,
} from '@shared/services/network-object.service';
import { sharedStoreService } from '@shared/services/shared-store.service';
import { safeStorage } from 'electron';
import { getErrorMessage } from 'platform-bible-utils';

const NO_LINUX_KEYRING_REASON =
  'No keyring service that safeStorage can encrypt with is available on this system. Install one of the supported services to continue; the setup steps are documented at https://github.com/paranext/paranext/wiki/How-to-set-up-Platform.Bible-on-Linux#how-secrets-are-stored';

/**
 * Tag at the start of ciphertext that Chromium encrypted on Linux with its fixed fallback key. That
 * key is derived from a constant in Chromium's source, so anyone can decrypt such ciphertext.
 */
const LINUX_FALLBACK_KEY_TAG = 'v10';

/**
 * Whether async safeStorage on Linux is encrypting with Chromium's fixed fallback key rather than a
 * key held by a keyring service.
 *
 * When the selected backend is a keyring that does not answer (for example, no Secret Service on
 * the session bus), `isAsyncEncryptionAvailable` still resolves `true` and `encryptStringAsync`
 * falls back to that fixed key. Neither call nor `getSelectedStorageBackend` reveals this, so
 * encrypt a probe value and read its tag. A keyring-held key writes `v11`.
 */
async function isLinuxUsingFallbackKey(): Promise<boolean> {
  const probe = await safeStorage.encryptStringAsync('keyring probe');
  return (
    probe.subarray(0, LINUX_FALLBACK_KEY_TAG.length).toString('latin1') === LINUX_FALLBACK_KEY_TAG
  );
}

/** If encryption is not available, return reason why. If encryption is available, return `undefined` */
async function getReasonEncryptionIsNotAvailable(): Promise<string | undefined> {
  const isLinux = process.platform === 'linux';
  if (isLinux) {
    const backend = safeStorage.getSelectedStorageBackend();
    if (!backend || backend === 'basic_text') {
      if (process.env.ALLOW_BASIC_TEXT_KEYRING === 'true') {
        safeStorage.setUsePlainTextEncryption(true);
        return undefined;
      }
      return NO_LINUX_KEYRING_REASON;
    }
  }
  if (!(await safeStorage.isAsyncEncryptionAvailable())) {
    return 'safeStorage.isAsyncEncryptionAvailable returned false';
  }
  if (
    isLinux &&
    process.env.ALLOW_BASIC_TEXT_KEYRING !== 'true' &&
    (await isLinuxUsingFallbackKey())
  ) {
    return NO_LINUX_KEYRING_REASON;
  }
  return undefined;
}

/** If encryption is not available, throw */
async function validateEncryptionAvailable() {
  const reason = await getReasonEncryptionIsNotAvailable();
  if (reason) {
    throw new Error(reason);
  }
}

async function isEncryptionAvailable() {
  return (await getReasonEncryptionIsNotAvailable()) === undefined;
}

async function encryptString(text: string) {
  await validateEncryptionAvailable();
  const buffer = await safeStorage.encryptStringAsync(text);
  return buffer.toString('base64');
}

async function decryptString(encryptedText: string) {
  await validateEncryptionAvailable();
  const buffer = Buffer.from(encryptedText, 'base64');
  const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(buffer);
  // The caller owns the stored ciphertext, so this method can't replace it, and callers aren't told.
  // TODO: surface shouldReEncrypt so callers can re-encrypt and store again.
  if (shouldReEncrypt)
    logger.warn(
      'safeStorage reports that decrypted data should be re-encrypted (its key was rotated or a stronger one is available); this service cannot store it, so the caller keeps the old ciphertext',
    );
  return result;
}

const dataProtectionService: IDataProtectionService = {
  isEncryptionAvailable,
  encryptString,
  decryptString,
};

/**
 * Whether a call to each method has to be allowed to outlive the default request timeout.
 *
 * On macOS, `safeStorage` keeps its key in the keychain, and reading it can open a password prompt
 * that does not return until the user answers it. Any bound on these calls is therefore a bound on
 * how long the user may take to answer. `isEncryptionAvailable` reaches the keychain too: on Linux
 * it probes with an encrypt.
 *
 * Exhaustive on purpose: a method added to {@link IDataProtectionService} is a compile error naming
 * it here, so it cannot silently keep the default timeout. A method that should keep the default
 * belongs here as `false`.
 */
const IS_METHOD_TIMEOUT_LIFTED = {
  encryptString: true,
  decryptString: true,
  isEncryptionAvailable: true,
} as const satisfies Record<keyof IDataProtectionService, boolean>;

/**
 * Disable the request timeout on this service's methods. Must run before the service is registered,
 * so no caller can reach a method while it is still on the default timeout.
 */
function liftRequestTimeouts(): void {
  Object.entries(IS_METHOD_TIMEOUT_LIFTED)
    .filter(([, isLifted]) => isLifted)
    .forEach(([methodName]) => {
      const timeoutKey =
        `platform.customNetworkTimeoutMs.${getNetworkObjectMethodRequestType(dataProtectionServiceNetworkObjectName, methodName)}` as const;
      try {
        sharedStoreService.set(timeoutKey, 0);
      } catch (e) {
        // A call would fail at the default timeout rather than waiting for the user, which is worth
        // saying out loud, but it is not a reason to withhold the service
        logger.warn(
          `Could not disable the request timeout for ${timeoutKey}; data protection calls may time out before the user answers the keychain prompt: ${getErrorMessage(e)}`,
        );
      }
    });
}

/** Register the network object that backs this service */
export async function startDataProtectionService(): Promise<void> {
  liftRequestTimeouts();
  await networkObjectService.set<IDataProtectionService>(
    dataProtectionServiceNetworkObjectName,
    dataProtectionService,
  );
}
