import { useData, useLocalizedStrings, useSetting } from '@renderer/hooks/papi-hooks';
import { includeCurrentLanguages } from '@renderer/services/include-current-languages';
import { switchInterfaceLanguage } from '@shared/data/interface-languages.data';
import { localizationService } from '@shared/services/localization.service';
import { logger } from '@shared/services/logger.service';
import { InterfaceLanguagePicker, type LanguageInfo } from 'platform-bible-react';
import { getErrorMessage, isPlatformError, LocalizeKey } from 'platform-bible-utils';
import { useEffect, useMemo, useRef } from 'react';
import { toast } from 'sonner';
import { FirstRunStepProps } from '../first-run-step-props.model';
import { WizardStepHeading } from '../wizard-step-heading.component';

const KEYS: LocalizeKey[] = [
  '%firstRun_language_title%',
  '%firstRun_language_instruction%',
  '%firstRun_language_search_placeholder%',
  '%firstRun_language_noResults%',
  '%firstRun_language_selected%',
  '%firstRun_language_setFailed%',
];

const ENGLISH_FALLBACK_LANGUAGES: Record<string, LanguageInfo> = { en: { autonym: 'English' } };

// TODO(PT-4957): temporary timing logs for the cold-start language-switch delay; remove before
// merging the fix.
function logLanguageSwitchTiming(clickTime: number | undefined, message: string) {
  const sinceClick =
    clickTime === undefined
      ? ''
      : ` ${Math.round(performance.now() - clickTime)}ms after the click`;
  logger.info(`[PT-4957 timing] ${new Date().toISOString()} wizard: ${message}${sinceClick}`);
}

/**
 * First-run wizard step: choose the interface language. Lists the offered interface languages whose
 * setup-dialog strings are translated (plus the current selection, always), applies the choice
 * immediately (which re-renders the wizard in that language), and lets the shell's Next button
 * advance.
 */
export function LanguageStep({ setCanProceed }: FirstRunStepProps) {
  const [strings] = useLocalizedStrings(KEYS);

  const [interfaceLanguage, setInterfaceLanguage] = useSetting('platform.interfaceLanguage', [
    'en',
  ]);
  const safeInterfaceLanguage =
    isPlatformError(interfaceLanguage) || interfaceLanguage.length === 0
      ? ['en']
      : interfaceLanguage;
  const primaryLanguage = safeInterfaceLanguage[0] ?? 'en';

  // TODO(PT-4957): temporary timing logs; remove before merging the fix.
  const clickTimeRef = useRef<number | undefined>(undefined);
  useEffect(() => {
    logLanguageSwitchTiming(
      clickTimeRef.current,
      `interface language setting is now '${primaryLanguage}'`,
    );
  }, [primaryLanguage]);
  const titleString = strings['%firstRun_language_title%'];
  useEffect(() => {
    logLanguageSwitchTiming(clickTimeRef.current, `step title text is now '${titleString}'`);
  }, [titleString]);

  const [setupLanguagesPossiblyError, , isLoading] = useData(
    localizationService.dataProviderName,
  ).SetupDialogLanguages(undefined, ENGLISH_FALLBACK_LANGUAGES);
  const setupLanguages: Record<string, LanguageInfo> = isPlatformError(setupLanguagesPossiblyError)
    ? ENGLISH_FALLBACK_LANGUAGES
    : setupLanguagesPossiblyError;

  // Always keep the current selection in the list so it shows as selected even when it is not
  // offered or doesn't meet the setup-dialog threshold. Memoized so the picker's own sort memo
  // (keyed on this object) isn't defeated each render.
  const languages = useMemo(
    () => includeCurrentLanguages(setupLanguages, [primaryLanguage]),
    [setupLanguages, primaryLanguage],
  );

  // Don't let the user advance before languages load (avoids advancing on a premature default).
  useEffect(() => {
    setCanProceed?.(!isLoading);
  }, [isLoading, setCanProceed]);

  const handleChange = (tag: string) => {
    if (tag === primaryLanguage) return;
    clickTimeRef.current = performance.now();
    logLanguageSwitchTiming(undefined, `clicked '${tag}' (current '${primaryLanguage}')`);
    // A missing setter is a real runtime state, not a type formality — `useSetting` has no setter
    // while the subscription is throttled — and this step gates first-run progress, so surface it
    // the same way a rejected write is surfaced rather than leaving the picker silently inert.
    if (!setInterfaceLanguage) {
      logger.warn('LanguageStep: cannot set interface language; the setting is unavailable');
      toast.error(strings['%firstRun_language_setFailed%']);
      return;
    }
    const clickTime = clickTimeRef.current;
    setInterfaceLanguage(switchInterfaceLanguage(safeInterfaceLanguage, tag))
      .then(() => logLanguageSwitchTiming(clickTime, 'save request answered'))
      .catch((e: unknown) => {
        logLanguageSwitchTiming(clickTime, `save request failed: ${getErrorMessage(e)}`);
        logger.warn(`LanguageStep: failed to set interface language: ${getErrorMessage(e)}`);
        toast.error(strings['%firstRun_language_setFailed%']);
      });
  };

  return (
    <div className="tw:flex tw:flex-col tw:gap-3">
      <div className="tw:flex tw:flex-col tw:gap-1">
        <WizardStepHeading>{strings['%firstRun_language_title%']}</WizardStepHeading>
        <p className="tw:text-xs tw:text-muted-foreground">
          {strings['%firstRun_language_instruction%']}
        </p>
      </div>
      <InterfaceLanguagePicker
        languages={languages}
        value={primaryLanguage}
        onChange={handleChange}
        // `strings` is a superset of the picker's keys; it reads only the ones it needs.
        localizedStrings={strings}
      />
    </div>
  );
}

export default LanguageStep;
