import { ProjectSettingValidator } from '@papi/core';

function isRecord(value: unknown): value is Record<string, unknown> {
  // A sent value can be JSON null, which typeof calls an object
  // eslint-disable-next-line no-null/no-null
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): boolean {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isLevel(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.open === 'string' &&
    typeof value.continuer === 'string' &&
    typeof value.close === 'string'
  );
}

/**
 * Checks the shape of a `platformScripture.quotationRules` value: every part present with its type.
 * The data provider refuses anything else Paratext can't store (such as control characters, or a
 * quotation type with a comma) when it saves, so those rules aren't repeated here. A space the type
 * doesn't name is accepted, as a newer client may send one.
 */
export const quotationRulesValidator: ProjectSettingValidator<
  'platformScripture.quotationRules'
> = async (newValue: unknown) => {
  if (!isRecord(newValue)) return false;
  const { levels, spaces, quotationTypes } = newValue;
  return (
    Array.isArray(levels) &&
    levels.length === 3 &&
    levels.every(isLevel) &&
    typeof newValue.firstLevelStored === 'boolean' &&
    typeof newValue.continueAt === 'string' &&
    typeof newValue.closesAllLevels === 'boolean' &&
    typeof newValue.listAllMarksNearErrors === 'boolean' &&
    typeof newValue.applyInFootnoteCitations === 'boolean' &&
    isRecord(spaces) &&
    Object.values(spaces).every((space) => typeof space === 'string') &&
    isRecord(quotationTypes) &&
    (quotationTypes.option === 'recommended' || quotationTypes.option === 'custom') &&
    typeof quotationTypes.checkEnabled === 'boolean' &&
    isStringArray(quotationTypes.expected) &&
    isStringArray(quotationTypes.unexpected)
  );
};
