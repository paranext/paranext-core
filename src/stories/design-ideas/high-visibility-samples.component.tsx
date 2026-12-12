/*
 * Design idea: samples of every control the high visibility mode changes, for comparing its two
 * looks side by side. See `high-visibility-mode.css.ts`.
 */

import { Bold, Italic, Underline } from 'lucide-react';
import { Button, Input, Switch, ToggleGroup, ToggleGroupItem } from 'platform-bible-react';
import { type ReactNode, useState } from 'react';
import { useHighVisibilityStylesheet } from './high-visibility-user-menu.component';

/** One labelled sample of each control the mode changes. */
export function ControlSamples() {
  const [isSwitchOn, setIsSwitchOn] = useState(true);
  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
        <Button>Default</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="destructive">Destructive</Button>
        <Button variant="link">Link</Button>
      </div>
      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
        <ToggleGroup type="single" defaultValue="bold" variant="outline" size="sm">
          <ToggleGroupItem value="bold" aria-label="Bold">
            <Bold />
          </ToggleGroupItem>
          <ToggleGroupItem value="italic" aria-label="Italic">
            <Italic />
          </ToggleGroupItem>
          <ToggleGroupItem value="underline" aria-label="Underline">
            <Underline />
          </ToggleGroupItem>
        </ToggleGroup>
        <Switch checked={isSwitchOn} onCheckedChange={setIsSwitchOn} aria-label="Sample switch" />
      </div>
      <Input placeholder="Search" className="tw:max-w-60" />
      <p className="tw:text-sm tw:text-muted-foreground">Muted text, as captions and hints use.</p>
    </div>
  );
}

/** The samples twice, the mode off and on, so each variant can be compared with its other look. */
export function HighVisibilitySideBySide() {
  // Only the stylesheet: the right panel turns the mode on for itself alone, and leaves whatever
  // the user menu has set on `<body>` alone.
  useHighVisibilityStylesheet();
  const panel = (title: string, isOn: boolean, children: ReactNode) => (
    <section
      className="tw:flex tw:flex-1 tw:flex-col tw:gap-3 tw:rounded-md tw:border tw:border-border tw:bg-background tw:p-4"
      // `HIGH_VISIBILITY_ATTRIBUTE`, written out because JSX cannot take a computed prop name
      // without spreading.
      data-high-visibility={isOn ? 'true' : undefined}
    >
      <h2 className="tw:text-sm tw:font-semibold">{title}</h2>
      {children}
    </section>
  );
  return (
    <div className="pr-twp tw:flex tw:flex-wrap tw:gap-4 tw:p-4">
      {panel('Standard', false, <ControlSamples />)}
      {panel('High visibility', true, <ControlSamples />)}
    </div>
  );
}
