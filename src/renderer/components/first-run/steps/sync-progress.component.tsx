import { useEffect, useState } from 'react';
import { useLocalizedStrings } from '@renderer/hooks/papi-hooks';
import { LocalizeKey } from 'platform-bible-utils';
import { FirstRunStepProps } from '../first-run-step-props.model';
import { WizardStepHeading } from '../wizard-step-heading.component';

const KEYS: LocalizeKey[] = [
  '%firstRun_step_syncProgress_complete_body%',
  '%firstRun_step_syncProgress_complete_heading%',
];

/**
 * The wizard's last step: says the sync is complete and enables Finish at once.
 *
 * `SyncConsentStep` waits for its own `syncProjects` call and advances here only when that call
 * resolved, so there is nothing left to wait for. Progress during the sync is the Sync button's
 * spinner and the sync toast. A failed sync never reaches this step: it stays on `SyncConsentStep`,
 * which shows the error.
 *
 * Do not finish this step on app-wide Send/Receive events: other syncs and project checks send them
 * too, so they cannot say whether the wizard's sync is done.
 */
export function SyncProgressStep({ setCanProceed }: FirstRunStepProps) {
  const [strings] = useLocalizedStrings(KEYS);
  // Screen readers announce changes to a live region, not the content it is inserted with, so the
  // status region mounts empty and is filled once it is in the document.
  const [isAnnounced, setIsAnnounced] = useState(false);

  useEffect(() => {
    setCanProceed?.(true);
  }, [setCanProceed]);

  useEffect(() => {
    setIsAnnounced(true);
  }, []);

  return (
    <div role="status" className="tw:flex tw:flex-col tw:gap-2">
      {isAnnounced && (
        <>
          <WizardStepHeading>
            {strings['%firstRun_step_syncProgress_complete_heading%']}
          </WizardStepHeading>
          <p className="tw:text-sm tw:text-muted-foreground">
            {strings['%firstRun_step_syncProgress_complete_body%']}
          </p>
        </>
      )}
    </div>
  );
}

export default SyncProgressStep;
