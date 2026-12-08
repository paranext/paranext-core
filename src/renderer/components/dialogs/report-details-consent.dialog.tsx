import { useLocalizedStrings } from '@renderer/hooks/papi-hooks';
import type {
  ReportDetailsChoice,
  ReportDetailsConsentDialogOptions,
} from '@renderer/components/dialogs/dialog-definition.model';
import { DIALOG_BASE, DialogProps } from '@renderer/components/dialogs/dialog-base.data';
import {
  DialogDefinition,
  REPORT_DETAILS_CONSENT_DIALOG_TYPE,
} from '@renderer/components/dialogs/dialog-definition.model';
import {
  REPORT_DETAILS_CONSENT_STRING_KEYS,
  ReportDetailsConsentDialogContent,
} from '@renderer/components/dialogs/report-details-consent.component';

// `useLocalizedStrings` takes a mutable array and needs a stable reference, so the frozen key list
// is copied once here rather than on every render
const STRING_KEYS = [...REPORT_DETAILS_CONSENT_STRING_KEYS];

/**
 * `details` is required on `ReportDetailsConsentDialogOptions`, but the generic
 * `DialogDefinitionBase['Component']` signature takes only `DialogProps`, so a required options
 * field breaks assignability. Same workaround as the alert dialog: re-add it as optional here. The
 * caller always provides it at runtime.
 */
function ReportDetailsConsentDialog({
  details,
  initialArea,
  lastTypedEmail,
  submitDialog,
  cancelDialog,
}: DialogProps<ReportDetailsChoice> &
  Omit<ReportDetailsConsentDialogOptions, 'details'> & {
    details?: ReportDetailsConsentDialogOptions['details'];
  }) {
  const [strings] = useLocalizedStrings(STRING_KEYS);
  return (
    <ReportDetailsConsentDialogContent
      details={details}
      initialArea={initialArea}
      lastTypedEmail={lastTypedEmail}
      strings={strings}
      onSubmit={submitDialog}
      onCancel={cancelDialog}
    />
  );
}

export const REPORT_DETAILS_CONSENT_DIALOG: DialogDefinition<
  typeof REPORT_DETAILS_CONSENT_DIALOG_TYPE
> = Object.freeze({
  ...DIALOG_BASE,
  tabType: REPORT_DETAILS_CONSENT_DIALOG_TYPE,
  defaultTitle: '%reportDetailsDialog_title%',
  initialSize: { width: 480, height: 520 },
  // The component renders both halves itself, in every state.
  providesOwnTitle: true,
  providesOwnDescription: true,
  dialogRole: 'dialog',
  Component: ReportDetailsConsentDialog,
});
