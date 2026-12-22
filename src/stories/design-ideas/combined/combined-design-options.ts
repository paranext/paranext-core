/**
 * What the strip above the combined window lets a reviewer switch: the Paratext role of whoever is
 * using the window, and each open design question's alternatives. Bets declare their questions on
 * `CombinedBet.designOptions` and read the current answers with the hooks here. The strip and the
 * bets render in separate React trees, so they share this module store.
 */
import { useSyncExternalStore } from 'react';

/** The Paratext role of the person signed in; each may do different things in the design. */
export type Role = 'translator' | 'administrator' | 'consultant' | 'observer';

export const ROLES: readonly { value: Role; label: string }[] = [
  { value: 'administrator', label: 'Administrator' },
  { value: 'translator', label: 'Translator' },
  { value: 'consultant', label: 'Consultant' },
  { value: 'observer', label: 'Observer' },
];

/** The operating system whose window buttons frame the title bar. */
export type WindowOs = 'windows' | 'macos';

export const WINDOW_OSES: readonly { value: WindowOs; label: string }[] = [
  { value: 'windows', label: 'Windows' },
  { value: 'macos', label: 'macOS' },
];

/** One open design question and the alternatives the strip can switch between. */
export type DesignOption = {
  /** Unique across bets, e.g. `versionHistory.diffPlacement`. */
  id: string;
  /** Short label for the strip, e.g. "Q1 Diff placement". */
  label: string;
  /** The open question in full, for whoever reads the option's code; the strip shows only the label. */
  question: string;
  choices: readonly { value: string; label: string }[];
  /** The choice the window opens with. */
  defaultValue: string;
};

let role: Role = 'translator';
/** Choices made in the strip, by option id; an option without one uses its default. */
let chosen: Readonly<Record<string, string>> = {};
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notify() {
  listeners.forEach((listener) => listener());
}

export function useRole(): Role {
  return useSyncExternalStore(subscribe, () => role);
}

export function setRole(next: Role) {
  if (next === role) return;
  role = next;
  notify();
}

let windowOs: WindowOs = 'windows';

export function useWindowOs(): WindowOs {
  return useSyncExternalStore(subscribe, () => windowOs);
}

export function setWindowOs(next: WindowOs) {
  if (next === windowOs) return;
  windowOs = next;
  notify();
}

/** The current choice for `option`: the one made in the strip, or its default. */
export function useDesignOption(option: DesignOption): string {
  return useSyncExternalStore(subscribe, () => chosen[option.id] ?? option.defaultValue);
}

/** Ids of the options the current story's strip offers. */
let offeredIds: ReadonlySet<string> = new Set();

/** Called by the strip with the options it shows, so a story can tell which ones it offers. */
export function setOfferedDesignOptions(ids: readonly string[]) {
  if (ids.length === offeredIds.size && ids.every((id) => offeredIds.has(id))) return;
  offeredIds = new Set(ids);
  notify();
}

/**
 * Like {@link useDesignOption}, but the default while the current story does not offer `option`: a
 * choice made in another story does not carry over to one that has no say in it.
 */
export function useOfferedDesignOption(option: DesignOption): string {
  const value = useDesignOption(option);
  return useIsDesignOptionOffered(option) ? value : option.defaultValue;
}

/** Whether the current story's strip offers `option`. */
export function useIsDesignOptionOffered(option: DesignOption): boolean {
  return useSyncExternalStore(subscribe, () => offeredIds.has(option.id));
}

export function setDesignOption(id: string, value: string) {
  if (chosen[id] === value) return;
  chosen = { ...chosen, [id]: value };
  notify();
}
