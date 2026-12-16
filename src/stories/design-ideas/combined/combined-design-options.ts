/**
 * What the strip above the combined window lets a reviewer switch: who is using the window (the
 * role), and each open design question's alternatives. Bets declare their questions on
 * `CombinedBet.designOptions` and read the current answers with the hooks here. The strip and the
 * bets render in separate React trees, so they share this module store.
 */
import { useSyncExternalStore } from 'react';

/** The people the design is for: Saroj works in Simple, Donna in Power. */
export type Role = 'saroj' | 'donna';

export const ROLES: readonly { value: Role; label: string; description: string }[] = [
  { value: 'saroj', label: 'Saroj', description: 'Translator, Simple' },
  { value: 'donna', label: 'Donna', description: 'Administrator, Power' },
];

/** One open design question and the alternatives the strip can switch between. */
export type DesignOption = {
  /** Unique across bets, e.g. `versionHistory.diffPlacement`. */
  id: string;
  /** Short label for the strip, e.g. "Q1 Diff placement". */
  label: string;
  /** The open question in full, shown as the control's tooltip. */
  question: string;
  choices: readonly { value: string; label: string }[];
  /** The choice the window opens with, per role when it differs between them. */
  defaultValue: string | Record<Role, string>;
};

let role: Role = 'saroj';
/** Choices made in the strip, by option id; an option without one uses its default for the role. */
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

/** Switches the role. Choices made in the strip are cleared, so each option shows its role default. */
export function setRole(next: Role) {
  if (next === role) return;
  role = next;
  chosen = {};
  notify();
}

function defaultFor(option: DesignOption, forRole: Role) {
  return typeof option.defaultValue === 'string'
    ? option.defaultValue
    : option.defaultValue[forRole];
}

/** The current choice for `option`: the one made in the strip, or its default for the role. */
export function useDesignOption(option: DesignOption): string {
  return useSyncExternalStore(subscribe, () => chosen[option.id] ?? defaultFor(option, role));
}

export function setDesignOption(id: string, value: string) {
  if (chosen[id] === value) return;
  chosen = { ...chosen, [id]: value };
  notify();
}
