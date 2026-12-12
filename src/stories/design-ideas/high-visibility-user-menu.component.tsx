/*
 * Design idea: the user menu's "High visibility" row, added to the app's real `UserProfilePopover`
 * from outside (as `unified-designs.stories.tsx` restyles that menu from outside), plus the hook
 * that applies the mode. The styling itself lives in `high-visibility-mode.css.ts`.
 */

import { Contrast } from 'lucide-react';
import { Switch } from 'platform-bible-react';
import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { HIGH_VISIBILITY_ATTRIBUTE, HIGH_VISIBILITY_CSS } from './high-visibility-mode.css';

/** The row's label. A design story, so not localized. */
export const HIGH_VISIBILITY_LABEL = 'High visibility';

/** Adds the mode's stylesheet to `<head>` while mounted. On its own it turns nothing on. */
export function useHighVisibilityStylesheet() {
  useEffect(() => {
    const style = document.createElement('style');
    style.dataset.highVisibilityDesign = '';
    style.textContent = HIGH_VISIBILITY_CSS;
    document.head.appendChild(style);
    return () => style.remove();
  }, []);
}

/**
 * Applies the mode to the whole document while `isOn`: the attribute goes on `<body>`, which also
 * holds every portalled popover, menu and tooltip. Removed again on unmount, so the next story
 * starts with the mode off.
 */
export function useHighVisibility(isOn: boolean) {
  useHighVisibilityStylesheet();

  useEffect(() => {
    if (isOn) document.body.setAttribute(HIGH_VISIBILITY_ATTRIBUTE, 'true');
    else document.body.removeAttribute(HIGH_VISIBILITY_ATTRIBUTE);
    return () => document.body.removeAttribute(HIGH_VISIBILITY_ATTRIBUTE);
  }, [isOn]);
}

/**
 * The row as the menu would have it: laid out like the Language and Appearance rows (label with an
 * icon at the start, the control at the end), with a switch because the setting is on or off.
 */
export function HighVisibilityRow({
  isOn,
  onChange,
}: {
  isOn: boolean;
  onChange: (isOn: boolean) => void;
}) {
  const id = useId();
  return (
    <div
      className="tw:flex tw:items-center tw:justify-between tw:gap-2 tw:px-2"
      data-testid="user-profile-high-visibility"
    >
      <label
        htmlFor={id}
        className="tw:flex tw:items-center tw:gap-1.5 tw:text-xs tw:text-muted-foreground"
      >
        <Contrast className="tw:size-3.5" />
        {HIGH_VISIBILITY_LABEL}
      </label>
      <Switch id={id} size="sm" checked={isOn} onCheckedChange={onChange} />
    </div>
  );
}

/** Finds the open user menu's content, where the row goes last, after Appearance. */
function findUserMenuContent(): HTMLElement | undefined {
  const appearance = document.querySelector('[data-testid="user-profile-appearance-light"]');
  return appearance?.closest<HTMLElement>('[data-slot="popover-content"]') ?? undefined;
}

/**
 * Puts {@link HighVisibilityRow} into the app's user menu whenever it is open. The menu unmounts on
 * close, so the row's container is created afresh each time it opens.
 */
export function HighVisibilityUserMenuRow({
  isOn,
  onChange,
}: {
  isOn: boolean;
  onChange: (isOn: boolean) => void;
}) {
  const [container, setContainer] = useState<HTMLElement>();

  useEffect(() => {
    let current: HTMLElement | undefined;
    const sync = () => {
      const menu = findUserMenuContent();
      if (current && menu?.contains(current)) return;
      current = undefined;
      if (menu) {
        current = document.createElement('div');
        current.className = 'pr-twp';
        menu.appendChild(current);
      }
      setContainer(current);
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      current?.remove();
    };
  }, []);

  return container
    ? createPortal(<HighVisibilityRow isOn={isOn} onChange={onChange} />, container)
    : undefined;
}
