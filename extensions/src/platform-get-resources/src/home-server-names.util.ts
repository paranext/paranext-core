import { isLocalizeKey, type LanguageStrings, type LocalizeKey } from 'platform-bible-utils';
import type { ServerType } from 'paratext-registration';

/** The localize key naming each server a project can have been last seen on. */
export const SERVER_NAME_KEYS: Record<ServerType, LocalizeKey> = {
  Production: '%paratextRegistration_label_serverType_option_Production_2%',
  QualityAssurance: '%paratextRegistration_label_serverType_option_QualityAssurance_2%',
  Development: '%paratextRegistration_label_serverType_option_Development_2%',
  Test: '%paratextRegistration_label_serverType_option_Test_2%',
};

/** Every server-name key, for requesting them together with Home's own strings. */
export const SERVER_NAME_LOCALIZE_KEYS: LocalizeKey[] = Object.values(SERVER_NAME_KEYS);

function isServerType(value: string): value is ServerType {
  return value in SERVER_NAME_KEYS;
}

/**
 * Maps localized strings to display names by server. A key that did not resolve comes back as
 * itself, so it is left out and the badge falls back to the raw server name. Empty while loading
 * for the same reason.
 */
export function getLocalizedServerNames(
  strings: LanguageStrings,
  isLoading: boolean,
): Partial<Record<ServerType, string>> {
  if (isLoading) return {};
  const names: Partial<Record<ServerType, string>> = {};
  Object.entries(SERVER_NAME_KEYS).forEach(([server, key]) => {
    const value = strings[key];
    if (isServerType(server) && value && !isLocalizeKey(value)) names[server] = value;
  });
  return names;
}
