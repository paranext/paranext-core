// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import '@testing-library/jest-dom';
import type { LanguageInfo } from 'platform-bible-react';
import { newPlatformError, type PlatformError } from 'platform-bible-utils';
import { logger } from '@shared/services/logger.service';
import { toast } from 'sonner';

// setInterfaceLanguage is async; resolve by default so the component's `.catch(...)` has a promise.
const mockSetInterfaceLanguage = vi.fn(() => Promise.resolve());
const GOOD_SETUP_LANGUAGES: Record<string, LanguageInfo> = {
  en: { autonym: 'English' },
  es: { autonym: 'Español', uiNames: { en: 'Spanish' } },
};
// Spy asserted never to be called: the step labels the current language from `languageDetails`.
const availableInterfaceLanguagesHook = vi.hoisted(() => vi.fn(() => [{}, () => {}, false]));
const ENGLISH_STRINGS: Record<string, string> = {
  '%firstRun_language_title%': 'Choose your language',
  '%firstRun_language_instruction%': 'You can change it later.',
  '%firstRun_language_search_placeholder%': 'Search languages',
  '%firstRun_language_noResults%': 'No matching languages',
  '%firstRun_language_selected%': 'Selected',
  '%firstRun_language_setFailed%': "Couldn't change language. Please try again.",
  '%firstRun_language_switching%': 'Changing the language…',
};
const hookState: {
  interfaceLanguage: string[];
  setupLanguages: Record<string, LanguageInfo> | PlatformError;
  isLoading: boolean;
  strings: Record<string, string>;
} = {
  interfaceLanguage: ['en'],
  setupLanguages: GOOD_SETUP_LANGUAGES,
  isLoading: false,
  strings: ENGLISH_STRINGS,
};

vi.mock('@renderer/hooks/papi-hooks', () => ({
  useLocalizedStrings: vi.fn(() => [hookState.strings, false]),
  useSetting: vi.fn(() => [hookState.interfaceLanguage, mockSetInterfaceLanguage, vi.fn()]),
  useData: vi.fn(() => ({
    SetupDialogLanguages: () => [hookState.setupLanguages, () => {}, hookState.isLoading],
    AvailableInterfaceLanguages: availableInterfaceLanguagesHook,
  })),
}));
vi.mock('@shared/services/localization.service', () => ({
  localizationService: { dataProviderName: 'platform.localizationDataServiceDataProvider' },
}));
vi.mock('@shared/services/logger.service', () => ({ logger: { warn: vi.fn() } }));
vi.mock('sonner', () => ({
  toast: { error: vi.fn() },
}));
const offerRestart = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('@renderer/services/interface-language-restart-prompt', () => ({
  offerRestartAfterInterfaceLanguageChange: offerRestart,
}));

// jsdom doesn't ship ResizeObserver; cmdk (used inside InterfaceLanguagePicker) instantiates one
// on mount. A no-op stub is sufficient since the tests don't assert layout behavior. scrollIntoView
// is shimmed repo-wide in vitest.setup.ts.
class NoopResizeObserver implements ResizeObserver {
  // `targets` gives the no-op methods a `this` use (satisfies class-methods-use-this); unused by tests.
  private readonly targets = new Set<Element>();

  observe(target: Element) {
    this.targets.add(target);
  }

  unobserve(target: Element) {
    this.targets.delete(target);
  }

  disconnect() {
    this.targets.clear();
  }
}

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = NoopResizeObserver;
  }
});

// The import must come after the vi.mock() calls and the beforeAll() stub setup so that Vitest's
// module hoisting picks up the mocks before the component module is evaluated.
// eslint-disable-next-line import/first
import {
  LANGUAGE_SWITCH_TIMEOUT_MS,
  LanguageStep,
  SWITCHING_STATUS_DELAY_MS,
} from './language.component';

describe('LanguageStep', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hookState.interfaceLanguage = ['en'];
    hookState.setupLanguages = GOOD_SETUP_LANGUAGES;
    hookState.isLoading = false;
    hookState.strings = ENGLISH_STRINGS;
  });

  // Guards that the step stays titled at all — it renders the shared WizardStepHeading, but this
  // asserts the heading's role and text, not its Tailwind weight: a weight assertion would mirror
  // implementation, and the shared treatment is a visual check rather than a unit-test one.
  test('titles the step with a level-2 heading', () => {
    render(<LanguageStep onNext={vi.fn()} setCanProceed={vi.fn()} />);
    expect(
      screen.getByRole('heading', { name: 'Choose your language', level: 2 }),
    ).toBeInTheDocument();
  });

  test('renders the qualifying languages by autonym', () => {
    render(<LanguageStep onNext={vi.fn()} setCanProceed={vi.fn()} />);
    expect(screen.getByText('English')).toBeInTheDocument();
    expect(screen.getByText('Español')).toBeInTheDocument();
  });

  test('selecting a language writes [tag, ...rest] to the setting', async () => {
    hookState.interfaceLanguage = ['en'];
    render(<LanguageStep onNext={vi.fn()} setCanProceed={vi.fn()} />);
    await userEvent.click(screen.getByText('Español'));
    expect(mockSetInterfaceLanguage).toHaveBeenCalledWith(['es', 'en']);
  });

  test('does not offer a restart, since setup handles the switch itself', async () => {
    render(<LanguageStep onNext={vi.fn()} setCanProceed={vi.fn()} />);
    await userEvent.click(screen.getByText('Español'));
    // Positive control: the language was written.
    expect(mockSetInterfaceLanguage).toHaveBeenCalled();
    expect(offerRestart).not.toHaveBeenCalled();
  });

  test('switching away from a language that is not offered drops it', async () => {
    hookState.interfaceLanguage = ['fr'];
    render(<LanguageStep onNext={vi.fn()} setCanProceed={vi.fn()} />);
    await userEvent.click(screen.getByText('Español'));
    expect(mockSetInterfaceLanguage).toHaveBeenCalledWith(['es']);
  });

  test('shows a current language that is not offered by its real autonym', () => {
    hookState.interfaceLanguage = ['fr']; // has a locale file but is not offered
    render(<LanguageStep onNext={vi.fn()} setCanProceed={vi.fn()} />);
    expect(screen.getByRole('option', { name: /Français/ })).toHaveAccessibleName(/Selected/);
    expect(screen.queryByText('fr')).not.toBeInTheDocument();
  });

  test('labels a hidden current language from the shared language details', () => {
    hookState.interfaceLanguage = ['km'];
    render(<LanguageStep onNext={vi.fn()} setCanProceed={vi.fn()} />);
    expect(screen.getByRole('option', { name: /ខ្មែរ/ })).toHaveAccessibleName(/Selected/);
    expect(availableInterfaceLanguagesHook).not.toHaveBeenCalled();
  });

  test('falls back to the raw tag when the current language has no known details', () => {
    hookState.interfaceLanguage = ['xyz']; // no language details for this tag
    render(<LanguageStep onNext={vi.fn()} setCanProceed={vi.fn()} />);
    expect(screen.getByRole('option', { name: /xyz/ })).toHaveAccessibleName(/Selected/);
  });

  test('gates Next off while languages are loading', () => {
    hookState.isLoading = true;
    const setCanProceed = vi.fn();
    render(<LanguageStep onNext={vi.fn()} setCanProceed={setCanProceed} />);
    expect(setCanProceed).toHaveBeenCalledWith(false);
  });

  test('does not write when the already-selected language is chosen again', async () => {
    render(<LanguageStep onNext={vi.fn()} setCanProceed={vi.fn()} />);
    await userEvent.click(screen.getByText('English')); // already the current selection (value = 'en')
    expect(mockSetInterfaceLanguage).not.toHaveBeenCalled();
  });

  test('logs a warning and shows an error toast when the setting write rejects', async () => {
    mockSetInterfaceLanguage.mockRejectedValueOnce(new Error('write failed'));
    render(<LanguageStep onNext={vi.fn()} setCanProceed={vi.fn()} />);
    await userEvent.click(screen.getByText('Español'));
    await vi.waitFor(() => expect(logger.warn).toHaveBeenCalled());
    expect(toast.error).toHaveBeenCalledWith("Couldn't change language. Please try again.");
  });

  test('falls back to English only when the language data is a platform error', () => {
    hookState.setupLanguages = newPlatformError('boom');
    render(<LanguageStep onNext={vi.fn()} setCanProceed={vi.fn()} />);
    expect(screen.getByText('English')).toBeInTheDocument();
    expect(screen.queryByText('Español')).not.toBeInTheDocument();
  });

  describe('while a language switch is pending', () => {
    // A save that never answers, so the switch stays pending until the test says otherwise.
    const neverAnswers = () => new Promise<void>(() => {});
    let user: ReturnType<typeof userEvent.setup>;

    function renderStep() {
      const setCanProceed = vi.fn();
      const view = render(<LanguageStep onNext={vi.fn()} setCanProceed={setCanProceed} />);
      // Simulates the saved setting arriving from the settings service.
      const settingArrives = (value: string[]) => {
        hookState.interfaceLanguage = value;
        view.rerender(<LanguageStep onNext={vi.fn()} setCanProceed={setCanProceed} />);
      };
      return { ...view, settingArrives, setCanProceed };
    }

    const advance = (ms: number) =>
      act(() => {
        vi.advanceTimersByTime(ms);
      });

    const option = (name: RegExp) => screen.getByRole('option', { name });

    const switchingStatus = () => screen.queryByText('Changing the language…');

    /** A save whose answer the test controls. */
    function controllableSave() {
      let resolveSave: () => void = () => {};
      let rejectSave: (error: Error) => void = () => {};
      mockSetInterfaceLanguage.mockImplementationOnce(
        () =>
          new Promise<void>((resolve, reject) => {
            resolveSave = resolve;
            rejectSave = reject;
          }),
      );
      return {
        resolve: () =>
          act(async () => {
            resolveSave();
          }),
        reject: (error: Error) =>
          act(async () => {
            rejectSave(error);
          }),
      };
    }

    const SET_FAILED = "Couldn't change language. Please try again.";

    beforeEach(() => {
      vi.useFakeTimers();
      user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test('moves the checkmark to the clicked language before the save answers', async () => {
      mockSetInterfaceLanguage.mockImplementationOnce(neverAnswers);
      renderStep();
      await user.click(screen.getByText('Español'));
      expect(option(/Español/)).toHaveAccessibleName(/Selected/);
      expect(option(/English/)).not.toHaveAccessibleName(/Selected/);
    });

    // Leaving the step mid-switch would unmount it, and a failure landing afterwards could no
    // longer be reported, so Next stays off until the switch ends either way.
    test('gates Next off until the switch finishes', async () => {
      const save = controllableSave();
      const { settingArrives, setCanProceed } = renderStep();
      expect(setCanProceed).toHaveBeenLastCalledWith(true);
      await user.click(screen.getByText('Español'));
      expect(setCanProceed).toHaveBeenLastCalledWith(false);
      await save.resolve();
      expect(setCanProceed).toHaveBeenLastCalledWith(false);
      settingArrives(['es', 'en']);
      expect(setCanProceed).toHaveBeenLastCalledWith(true);
    });

    test('lets the user advance again after a failed switch', async () => {
      const save = controllableSave();
      const { setCanProceed } = renderStep();
      await user.click(screen.getByText('Español'));
      expect(setCanProceed).toHaveBeenLastCalledWith(false);
      await save.reject(new Error('write failed'));
      expect(toast.error).toHaveBeenCalledWith(SET_FAILED);
      expect(setCanProceed).toHaveBeenLastCalledWith(true);
    });

    test('lets the user advance again after a switch times out', async () => {
      mockSetInterfaceLanguage.mockImplementationOnce(neverAnswers);
      const { setCanProceed } = renderStep();
      await user.click(screen.getByText('Español'));
      await advance(LANGUAGE_SWITCH_TIMEOUT_MS - 1);
      expect(setCanProceed).toHaveBeenLastCalledWith(false);
      await advance(1);
      expect(setCanProceed).toHaveBeenLastCalledWith(true);
    });

    test('shows the switching status after the delay while the switch is pending', async () => {
      mockSetInterfaceLanguage.mockImplementationOnce(neverAnswers);
      renderStep();
      await user.click(screen.getByText('Español'));
      await advance(SWITCHING_STATUS_DELAY_MS - 1);
      expect(switchingStatus()).not.toBeInTheDocument();
      await advance(1);
      expect(switchingStatus()).toBeInTheDocument();
      // Announced politely, from a live region that was already there before the text appeared.
      expect(switchingStatus()?.closest('[aria-live="polite"]')).not.toBeNull();
    });

    test('clears the switching status once the setting reports the new language', async () => {
      const save = controllableSave();
      const { settingArrives } = renderStep();
      await user.click(screen.getByText('Español'));
      await advance(SWITCHING_STATUS_DELAY_MS);
      expect(switchingStatus()).toBeInTheDocument();
      await save.resolve();
      settingArrives(['es', 'en']);
      expect(switchingStatus()).not.toBeInTheDocument();
      await advance(LANGUAGE_SWITCH_TIMEOUT_MS);
      expect(toast.error).not.toHaveBeenCalled();
      expect(option(/Español/)).toHaveAccessibleName(/Selected/);
    });

    test('a fast switch shows no switching status', async () => {
      const { settingArrives } = renderStep();
      await user.click(screen.getByText('Español'));
      settingArrives(['es', 'en']);
      // Positive control: the switch finished, so the step lets the user advance again.
      expect(mockSetInterfaceLanguage).toHaveBeenCalled();
      expect(option(/Español/)).toHaveAccessibleName(/Selected/);
      await advance(SWITCHING_STATUS_DELAY_MS);
      expect(switchingStatus()).not.toBeInTheDocument();
      await advance(LANGUAGE_SWITCH_TIMEOUT_MS);
      expect(toast.error).not.toHaveBeenCalled();
    });

    test('clicking back to the saved language mid-switch saves it and stays there', async () => {
      const espanolSave = controllableSave();
      const englishSave = controllableSave();
      const { settingArrives } = renderStep();
      await user.click(screen.getByText('Español'));
      await user.click(screen.getByText('English'));
      expect(mockSetInterfaceLanguage).toHaveBeenLastCalledWith(['en']);
      // The Español save lands first; the checkmark must stay on the user's last choice.
      await espanolSave.resolve();
      settingArrives(['es', 'en']);
      expect(option(/English/)).toHaveAccessibleName(/Selected/);
      // Then the English save answers and the setting reports English.
      await englishSave.resolve();
      settingArrives(['en']);
      await advance(LANGUAGE_SWITCH_TIMEOUT_MS);
      expect(option(/English/)).toHaveAccessibleName(/Selected/);
      expect(toast.error).not.toHaveBeenCalled();
    });

    test('a failed save puts the checkmark back and shows the error toast', async () => {
      const save = controllableSave();
      renderStep();
      await user.click(screen.getByText('Español'));
      await advance(SWITCHING_STATUS_DELAY_MS);
      expect(switchingStatus()).toBeInTheDocument();
      await save.reject(new Error('write failed'));
      expect(option(/English/)).toHaveAccessibleName(/Selected/);
      expect(switchingStatus()).not.toBeInTheDocument();
      expect(toast.error).toHaveBeenCalledWith(SET_FAILED);
    });

    test('a save that never answers is given up after 10 seconds', async () => {
      mockSetInterfaceLanguage.mockImplementationOnce(neverAnswers);
      renderStep();
      await user.click(screen.getByText('Español'));
      await advance(LANGUAGE_SWITCH_TIMEOUT_MS - 1);
      expect(toast.error).not.toHaveBeenCalled();
      expect(option(/Español/)).toHaveAccessibleName(/Selected/);
      await advance(1);
      expect(option(/English/)).toHaveAccessibleName(/Selected/);
      expect(switchingStatus()).not.toBeInTheDocument();
      expect(toast.error).toHaveBeenCalledWith(SET_FAILED);
      expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('no answer within 10'));
    });

    test('a save that answers is still given up if the setting never switches', async () => {
      const save = controllableSave();
      renderStep();
      await user.click(screen.getByText('Español'));
      await save.resolve();
      await advance(LANGUAGE_SWITCH_TIMEOUT_MS - 1);
      expect(toast.error).not.toHaveBeenCalled();
      expect(option(/Español/)).toHaveAccessibleName(/Selected/);
      await advance(1);
      expect(option(/English/)).toHaveAccessibleName(/Selected/);
      expect(toast.error).toHaveBeenCalledWith(SET_FAILED);
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining('the setting did not report it within 10'),
      );
    });

    test('the error toast is in the language the wizard shows when the switch fails', async () => {
      mockSetInterfaceLanguage.mockImplementationOnce(neverAnswers);
      const { settingArrives } = renderStep();
      await user.click(screen.getByText('Español'));
      // The wizard's strings change language while this switch is still pending.
      hookState.strings = {
        ...ENGLISH_STRINGS,
        '%firstRun_language_setFailed%': 'No se pudo cambiar el idioma. Inténtelo de nuevo.',
      };
      settingArrives(['en']);
      await advance(LANGUAGE_SWITCH_TIMEOUT_MS);
      expect(toast.error).toHaveBeenCalledWith('No se pudo cambiar el idioma. Inténtelo de nuevo.');
    });

    test('a new click mid-switch keeps the switching status showing', async () => {
      hookState.setupLanguages = { ...GOOD_SETUP_LANGUAGES, fr: { autonym: 'Français' } };
      mockSetInterfaceLanguage.mockImplementationOnce(neverAnswers);
      const frenchSave = controllableSave();
      const { settingArrives } = renderStep();
      await user.click(screen.getByText('Español'));
      await advance(SWITCHING_STATUS_DELAY_MS);
      expect(switchingStatus()).toBeInTheDocument();
      await user.click(screen.getByText('Français'));
      expect(switchingStatus()).toBeInTheDocument();
      // The kept status still clears when the new switch ends.
      await frenchSave.resolve();
      settingArrives(['fr', 'en']);
      expect(switchingStatus()).not.toBeInTheDocument();
    });

    test('a rejection after the timeout does not show a second error', async () => {
      const save = controllableSave();
      renderStep();
      await user.click(screen.getByText('Español'));
      await advance(LANGUAGE_SWITCH_TIMEOUT_MS);
      expect(toast.error).toHaveBeenCalledTimes(1);
      await save.reject(new Error('timed out'));
      expect(toast.error).toHaveBeenCalledTimes(1);
    });

    test('a save that lands after the timeout moves the checkmark', async () => {
      mockSetInterfaceLanguage.mockImplementationOnce(neverAnswers);
      const { settingArrives } = renderStep();
      await user.click(screen.getByText('Español'));
      await advance(LANGUAGE_SWITCH_TIMEOUT_MS);
      expect(option(/English/)).toHaveAccessibleName(/Selected/);
      settingArrives(['es', 'en']);
      expect(option(/Español/)).toHaveAccessibleName(/Selected/);
      expect(toast.error).toHaveBeenCalledTimes(1);
    });

    test("a superseded switch's rejection does nothing", async () => {
      hookState.setupLanguages = { ...GOOD_SETUP_LANGUAGES, fr: { autonym: 'Français' } };
      const firstSave = controllableSave();
      mockSetInterfaceLanguage.mockImplementationOnce(neverAnswers);
      renderStep();
      await user.click(screen.getByText('Español'));
      await advance(1_000);
      await user.click(screen.getByText('Français'));
      await firstSave.reject(new Error('write failed'));
      expect(option(/Français/)).toHaveAccessibleName(/Selected/);
      expect(toast.error).not.toHaveBeenCalled();
      // The Español switch's own timer must not fire either; only Français's, 10 s after its
      // click.
      await advance(LANGUAGE_SWITCH_TIMEOUT_MS - 1);
      expect(toast.error).not.toHaveBeenCalled();
      await advance(1);
      expect(toast.error).toHaveBeenCalledTimes(1);
    });

    test('unmounting mid-switch stops the timer', async () => {
      mockSetInterfaceLanguage.mockImplementationOnce(neverAnswers);
      const { unmount } = renderStep();
      await user.click(screen.getByText('Español'));
      await advance(SWITCHING_STATUS_DELAY_MS);
      unmount();
      await advance(LANGUAGE_SWITCH_TIMEOUT_MS);
      expect(toast.error).not.toHaveBeenCalled();
    });
  });
});
