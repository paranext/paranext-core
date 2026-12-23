import { useData, useLocalizedStrings, useSetting } from '@renderer/hooks/papi-hooks';
import { includeCurrentLanguages } from '@renderer/services/include-current-languages';
import { switchInterfaceLanguage } from '@shared/data/interface-languages.data';
import { localizationService } from '@shared/services/localization.service';
import { logger } from '@shared/services/logger.service';
import { InterfaceLanguagePicker, type LanguageInfo, Spinner } from 'platform-bible-react';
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
 * How long a switch must be pending before the switching status shows, so a fast switch doesn't
 * flash it.
 */
export const SWITCHING_STATUS_DELAY_MS = 500;

/** Timers belonging to the language switch in progress. */
type ActiveSwitch = {
  /** Identifies the switch, so an answer from a switch that was replaced or ended is ignored. */
  id: number;
  /** Whether this switch's own save has answered successfully. */
  saved: boolean;
  /** Shows the switching status once the switch has been pending for a while. */
  delayTimer: ReturnType<typeof setTimeout>;
  timeoutTimer: ReturnType<typeof setTimeout>;
};

const ENGLISH_FALLBACK_LANGUAGES: Record<string, LanguageInfo> = { en: { autonym: 'English' } };

/**
 * First-run wizard step: choose the interface language. Lists the offered interface languages whose
 * setup-dialog strings are translated (plus the current selection, always), applies the choice
 * immediately (which re-renders the wizard in that language), and lets the shell's Next button
 * advance.
 *
 * The checkmark moves as soon as a language is clicked, before the setting is saved. If the switch
 * is still pending after {@link SWITCHING_STATUS_DELAY_MS}, a status line under the picker says so.
 * The switch is done once its own save has answered and the setting reports the chosen language;
 * Next stays disabled until then. If the save fails, or the switch takes longer than
 * {@link LANGUAGE_SWITCH_TIMEOUT_MS}, the checkmark goes back and an error toast shows.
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
  const [isSwitchingStatusShown, setIsSwitchingStatusShown] = useState(false);
  const activeSwitchRef = useRef<ActiveSwitch | undefined>(undefined);
  const nextSwitchIdRef = useRef(0);
  const primaryLanguageRef = useRef(primaryLanguage);
  useEffect(() => {
    primaryLanguageRef.current = primaryLanguage;
  }, [primaryLanguage]);
  // The error toast reads the strings when it shows, so it is in the language the wizard displays
  // then, which may have changed since the click.
  const stringsRef = useRef(strings);
  useEffect(() => {
    stringsRef.current = strings;
  }, [strings]);

  const clearActiveSwitch = useCallback(() => {
    const activeSwitch = activeSwitchRef.current;
    if (!activeSwitch) return;
    clearTimeout(activeSwitch.delayTimer);
    clearTimeout(activeSwitch.timeoutTimer);
    activeSwitchRef.current = undefined;
  }, []);

  const finishSwitch = useCallback(() => {
    clearActiveSwitch();
    setPendingLanguage(undefined);
    setIsSwitchingStatusShown(false);
  }, [clearActiveSwitch]);

  // Puts the checkmark back and reports the failure, unless that switch was already replaced or
  // ended. The save itself is not cancelled: if it lands later anyway, the checkmark follows the
  // setting, so the language can still change after the error showed.
  const failSwitch = useCallback(
    (switchId: number, reason: string) => {
      if (activeSwitchRef.current?.id !== switchId) return;
      logger.warn(`LanguageStep: failed to set interface language: ${reason}`);
      finishSwitch();
      toast.error(stringsRef.current['%firstRun_language_setFailed%']);
    },
    [finishSwitch],
  );

  // Records that the switch's own save answered, and finishes it if the setting already reports it.
  const markSwitchSaved = useCallback(
    (switchId: number, tag: string) => {
      const activeSwitch = activeSwitchRef.current;
      if (activeSwitch?.id !== switchId) return;
      activeSwitch.saved = true;
      if (primaryLanguageRef.current === tag) finishSwitch();
    },
    [finishSwitch],
  );

  // The switch is done once its own save has answered and the setting reports the chosen language.
  // Waiting for its own save matters when the user clicks back to the saved language: the setting
  // already matches, but the earlier switch's save may still land and must not win.
  useEffect(() => {
    if (
      pendingLanguage !== undefined &&
      primaryLanguage === pendingLanguage &&
      activeSwitchRef.current?.saved
    )
      finishSwitch();
  }, [pendingLanguage, primaryLanguage, finishSwitch]);

  // Don't leave a timer running after the step goes away.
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

  // Don't let the user advance before languages load (avoids advancing on a premature default), or
  // while a switch is pending: leaving unmounts the step, so a failure landing afterwards could no
  // longer put the checkmark back or be reported. The switch timeout bounds the wait.
  const isSwitching = pendingLanguage !== undefined;
  useEffect(() => {
    setCanProceed?.(!isLoading && !isSwitching);
  }, [isLoading, isSwitching, setCanProceed]);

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
    const timeoutSeconds = LANGUAGE_SWITCH_TIMEOUT_MS / 1000;
    activeSwitchRef.current = {
      id: switchId,
      saved: false,
      // Clearing a switch doesn't hide the status, so it stays up across a click mid-switch.
      delayTimer: setTimeout(() => setIsSwitchingStatusShown(true), SWITCHING_STATUS_DELAY_MS),
      timeoutTimer: setTimeout(
        () =>
          failSwitch(
            switchId,
            activeSwitchRef.current?.saved
              ? `saved, but the setting did not report it within ${timeoutSeconds} seconds`
              : `no answer within ${timeoutSeconds} seconds`,
          ),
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
      {/* The live region stays mounted so screen readers announce the status when it appears. It
          sits under the picker so appearing doesn't move the languages the user may click next. */}
      <div aria-live="polite">
        {isSwitchingStatusShown && (
          <p className="tw:flex tw:items-center tw:gap-2 tw:text-sm tw:text-muted-foreground">
            <Spinner />
            {strings['%firstRun_language_switching%']}
          </p>
        )}
      </div>
    </div>
  );
}

export default LanguageStep;
