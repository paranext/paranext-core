import { useData, useLocalizedStrings, useSetting } from '@renderer/hooks/papi-hooks';
import { includeCurrentLanguages } from '@renderer/services/include-current-languages';
import { switchInterfaceLanguage } from '@shared/data/interface-languages.data';
import { localizationService } from '@shared/services/localization.service';
import { logger } from '@shared/services/logger.service';
import { InterfaceLanguagePicker, type LanguageInfo } from 'platform-bible-react';
import { getErrorMessage, isPlatformError, LocalizeKey } from 'platform-bible-utils';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  '%firstRun_language_switching%',
];

/**
 * How long a language switch may take before the step gives up on it, puts the checkmark back and
 * shows an error. A normal switch takes a second or two even on a slow machine.
 */
export const LANGUAGE_SWITCH_TIMEOUT_MS = 10_000;

/**
 * How long a switch must be pending before the loading toast shows, so a fast switch doesn't flash
 * one.
 */
export const LOADING_TOAST_DELAY_MS = 500;

/** Timers and toast belonging to the language switch in progress. */
type ActiveSwitch = {
  /** Identifies the switch, so an answer from a switch that was replaced or ended is ignored. */
  id?: number;
  /** Whether this switch's own save has answered successfully. */
  saved?: boolean;
  delayTimer?: ReturnType<typeof setTimeout>;
  timeoutTimer?: ReturnType<typeof setTimeout>;
  toastId?: string | number;
};

const ENGLISH_FALLBACK_LANGUAGES: Record<string, LanguageInfo> = { en: { autonym: 'English' } };

/**
 * First-run wizard step: choose the interface language. Lists the offered interface languages whose
 * setup-dialog strings are translated (plus the current selection, always), applies the choice
 * immediately (which re-renders the wizard in that language), and lets the shell's Next button
 * advance.
 *
 * The checkmark moves as soon as a language is clicked, before the setting is saved, and a loading
 * toast shows while the save is in flight. The switch is done when the saved setting reports the
 * chosen language.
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

  // The language the user clicked while its save is still in flight; shown as selected meanwhile.
  const [pendingLanguage, setPendingLanguage] = useState<string | undefined>();
  const selectedLanguage = pendingLanguage ?? primaryLanguage;
  const activeSwitchRef = useRef<ActiveSwitch>({});
  const nextSwitchIdRef = useRef(0);
  const primaryLanguageRef = useRef(primaryLanguage);
  useEffect(() => {
    primaryLanguageRef.current = primaryLanguage;
  }, [primaryLanguage]);

  const clearActiveSwitch = useCallback(() => {
    const { delayTimer, timeoutTimer, toastId } = activeSwitchRef.current;
    if (delayTimer !== undefined) clearTimeout(delayTimer);
    if (timeoutTimer !== undefined) clearTimeout(timeoutTimer);
    if (toastId !== undefined) toast.dismiss(toastId);
    activeSwitchRef.current = {};
  }, []);

  const finishSwitch = useCallback(() => {
    clearActiveSwitch();
    setPendingLanguage(undefined);
  }, [clearActiveSwitch]);

  // Puts the checkmark back and reports the failure, unless that switch was already replaced or
  // ended.
  const failSwitch = (switchId: number, reason: string) => {
    if (activeSwitchRef.current.id !== switchId) return;
    logger.warn(`LanguageStep: failed to set interface language: ${reason}`);
    finishSwitch();
    toast.error(strings['%firstRun_language_setFailed%']);
  };

  // Records that the switch's own save answered, and finishes it if the setting already reports it.
  const markSwitchSaved = (switchId: number, tag: string) => {
    if (activeSwitchRef.current.id !== switchId) return;
    activeSwitchRef.current.saved = true;
    if (primaryLanguageRef.current === tag) finishSwitch();
  };

  // The switch is done once its own save has answered and the setting reports the chosen language.
  // Waiting for its own save matters when the user clicks back to the saved language: the setting
  // already matches, but the earlier switch's save may still land and must not win.
  useEffect(() => {
    if (
      pendingLanguage !== undefined &&
      primaryLanguage === pendingLanguage &&
      activeSwitchRef.current.saved
    )
      finishSwitch();
  }, [pendingLanguage, primaryLanguage, finishSwitch]);

  // Don't leave a timer running or a loading toast on screen after the step goes away.
  useEffect(() => clearActiveSwitch, [clearActiveSwitch]);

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
    if (tag === selectedLanguage) return;
    // A missing setter is a real runtime state, not a type formality — `useSetting` has no setter
    // while the subscription is throttled — and this step gates first-run progress, so surface it
    // the same way a rejected write is surfaced rather than leaving the picker silently inert.
    if (!setInterfaceLanguage) {
      logger.warn('LanguageStep: cannot set interface language; the setting is unavailable');
      toast.error(strings['%firstRun_language_setFailed%']);
      return;
    }
    clearActiveSwitch();
    setPendingLanguage(tag);
    nextSwitchIdRef.current += 1;
    const switchId = nextSwitchIdRef.current;
    const switchingMessage = strings['%firstRun_language_switching%'];
    activeSwitchRef.current = {
      id: switchId,
      delayTimer: setTimeout(() => {
        activeSwitchRef.current.toastId = toast.loading(switchingMessage);
      }, LOADING_TOAST_DELAY_MS),
      timeoutTimer: setTimeout(
        () => failSwitch(switchId, `no answer within ${LANGUAGE_SWITCH_TIMEOUT_MS / 1000} seconds`),
        LANGUAGE_SWITCH_TIMEOUT_MS,
      ),
    };
    setInterfaceLanguage(switchInterfaceLanguage(safeInterfaceLanguage, tag))
      .then(() => markSwitchSaved(switchId, tag))
      .catch((e: unknown) => failSwitch(switchId, getErrorMessage(e)));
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
        value={selectedLanguage}
        onChange={handleChange}
        // `strings` is a superset of the picker's keys; it reads only the ones it needs.
        localizedStrings={strings}
      />
    </div>
  );
}

export default LanguageStep;
