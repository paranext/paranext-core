/**
 * What the strip above the combined window lets a reviewer switch: the role and the mode of whoever
 * is using the window, and each open design question's alternatives. Bets declare their questions
 * on `CombinedBet.designOptions` and read the current answers with the hooks here. The strip and
 * the bets render in separate React trees, so they share this module store.
 */
import { useSyncExternalStore } from 'react';

/** The Paratext role of the person signed in; each may do different things in the design. */
export type Role = 'translator' | 'administrator' | 'consultant' | 'observer';

export const ROLES: readonly { value: Role; label: string }[] = [
  { value: 'translator', label: 'Translator' },
  { value: 'administrator', label: 'Administrator' },
  { value: 'consultant', label: 'Consultant' },
  { value: 'observer', label: 'Observer' },
];

/**
 * The interface mode, with the persona who mostly uses it: Saroj and Donna are both translators,
 * Saroj mostly in Simple and Donna mostly in Power, and either can switch.
 */
export type Mode = 'simple' | 'power';

export const MODES: readonly { value: Mode; label: string; persona: string }[] = [
  { value: 'simple', label: 'Simple', persona: 'Saroj' },
  { value: 'power', label: 'Power', persona: 'Donna' },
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
  /** The choice the window opens with, per mode when it differs between them. */
  defaultValue: string | Record<Mode, string>;
};

let role: Role = 'translator';
let mode: Mode = 'simple';
/** Choices made in the strip, by option id; an option without one uses its default for the mode. */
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

export function useMode(): Mode {
  return useSyncExternalStore(subscribe, () => mode);
}

/** Switches the mode. Choices made in the strip are cleared, so each option shows its mode default. */
export function setMode(next: Mode) {
  if (next === mode) return;
  mode = next;
  chosen = {};
  notify();
}

/** The persona of the mode: who is signed in. */
export function personaOf(forMode: Mode): string {
  return MODES.find((each) => each.value === forMode)?.persona ?? MODES[0].persona;
}

function defaultFor(option: DesignOption, forMode: Mode) {
  return typeof option.defaultValue === 'string'
    ? option.defaultValue
    : option.defaultValue[forMode];
}

/** The current choice for `option`: the one made in the strip, or its default for the mode. */
export function useDesignOption(option: DesignOption): string {
  return useSyncExternalStore(subscribe, () => chosen[option.id] ?? defaultFor(option, mode));
}

export function setDesignOption(id: string, value: string) {
  if (chosen[id] === value) return;
  chosen = { ...chosen, [id]: value };
  notify();
}
