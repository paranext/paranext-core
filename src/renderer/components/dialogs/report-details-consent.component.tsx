import { useId, useRef, useState } from 'react';
import {
  Button,
  cn,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  RadioGroup,
  RadioGroupItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from 'platform-bible-react';
import { resolveLocalizedString } from 'platform-bible-utils';
import { isPlausibleEmailAddress } from '@renderer/components/dialogs/report-details-consent.utils';
import { FEEDBACK_AREAS, FeedbackArea, isFeedbackArea } from '@shared/data/feedback-areas.data';
import type {
  ReportDetailsChoice,
  ReportDetailsForConsent,
} from '@renderer/components/dialogs/dialog-definition.model';
import './report-details-consent.component.scss';

// Stable reference, as `useLocalizedStrings` requires of its `localizationKeys`.
export const REPORT_DETAILS_CONSENT_STRING_KEYS = Object.freeze([
  '%reportDetailsDialog_title%',
  '%reportDetailsDialog_intro%',
  '%reportDetailsDialog_personalHeading%',
  '%reportDetailsDialog_name%',
  '%reportDetailsDialog_supporter%',
  '%reportDetailsDialog_computerName%',
  '%reportDetailsDialog_component%',
  '%reportDetailsDialog_logFiles%',
  '%reportDetailsDialog_alwaysSent%',
  '%reportDetailsDialog_typedEmail%',
  '%reportDetailsDialog_privacy%',
  '%reportDetailsDialog_area_label%',
  '%reportDetailsDialog_area_ubsAfrica%',
  '%reportDetailsDialog_area_ubsAmericas%',
  '%reportDetailsDialog_area_ubsAsiaPacific%',
  '%reportDetailsDialog_area_ubsEuropeMiddleEast%',
  '%reportDetailsDialog_area_silAfrica%',
  '%reportDetailsDialog_area_silAmericas%',
  '%reportDetailsDialog_area_silAsia%',
  '%reportDetailsDialog_area_silPacific%',
  '%reportDetailsDialog_area_silEurasia%',
  '%reportDetailsDialog_area_other%',
  '%reportDetailsDialog_area_placeholder%',
  '%reportDetailsDialog_reply_label%',
  '%reportDetailsDialog_reply_registrationEmail%',
  '%reportDetailsDialog_reply_thisEmail%',
  '%reportDetailsDialog_reply_emailInput%',
  '%reportDetailsDialog_reply_none%',
  '%reportDetailsDialog_reply_required%',
  '%reportDetailsDialog_reply_invalidEmail%',
  '%reportDetailsDialog_continueWithout%',
  '%reportDetailsDialog_include%',
  '%general_cancel%',
] as const);

/** One of the keys in {@link REPORT_DETAILS_CONSENT_STRING_KEYS} */
type ReportDetailsConsentStringKey = (typeof REPORT_DETAILS_CONSENT_STRING_KEYS)[number];

/**
 * Detail fields in display order, each with the label shown beside its value. Typed over every
 * field so a new one must be given a label or deliberately left out. The registration email is left
 * out: the dialog offers it as a reply address instead.
 */
const DETAIL_ROW_LABEL_KEYS: Readonly<
  Record<keyof ReportDetailsForConsent, ReportDetailsConsentStringKey | undefined>
> = {
  registeredUser: '%reportDetailsDialog_name%',
  email: undefined,
  supporter: '%reportDetailsDialog_supporter%',
  computerName: '%reportDetailsDialog_computerName%',
  component: '%reportDetailsDialog_component%',
};

function isDetailField(key: string): key is keyof ReportDetailsForConsent {
  return Object.hasOwn(DETAIL_ROW_LABEL_KEYS, key);
}

/**
 * The label shown for each area. Only the label is localized: the area itself is sent as it is, so
 * it matches Support's records.
 */
const AREA_LABEL_KEYS: Readonly<Record<FeedbackArea, ReportDetailsConsentStringKey>> = {
  'UBS Africa': '%reportDetailsDialog_area_ubsAfrica%',
  'UBS Americas': '%reportDetailsDialog_area_ubsAmericas%',
  'UBS Asia-Pacific': '%reportDetailsDialog_area_ubsAsiaPacific%',
  'UBS Europe Middle-East': '%reportDetailsDialog_area_ubsEuropeMiddleEast%',
  'SIL Africa': '%reportDetailsDialog_area_silAfrica%',
  'SIL Americas': '%reportDetailsDialog_area_silAmericas%',
  'SIL Asia': '%reportDetailsDialog_area_silAsia%',
  'SIL Pacific': '%reportDetailsDialog_area_silPacific%',
  'SIL Eurasia': '%reportDetailsDialog_area_silEurasia%',
  Other: '%reportDetailsDialog_area_other%',
};

/** How the user chose to be replied to: at the address in the input, or not at all */
type ReplyChoice = 'email' | 'none';

function isReplyChoice(value: string): value is ReplyChoice {
  return value === 'email' || value === 'none';
}

/** Localized strings the consent dialog shows, keyed by {@link REPORT_DETAILS_CONSENT_STRING_KEYS} */
export type ReportDetailsConsentLocalizedStrings = {
  [key in ReportDetailsConsentStringKey]?: string;
};

/** Body of the report-details consent dialog. Holds no PAPI dependencies so Storybook can render it. */
export function ReportDetailsConsentDialogContent({
  details,
  initialArea,
  lastTypedEmail,
  strings,
  onSubmit,
  onCancel,
}: {
  /** The personal details to list. Absent fields get no row. */
  details?: ReportDetailsForConsent;
  /** Area to pre-select. Ignored when it is not one of the known areas. */
  initialArea?: string;
  /** Pre-fills the reply address when `details` has no registration email */
  lastTypedEmail?: string;
  strings: ReportDetailsConsentLocalizedStrings;
  onSubmit: (choice: ReportDetailsChoice) => void;
  onCancel: () => void;
}) {
  const registrationEmail = details?.email;
  const [area, setArea] = useState<FeedbackArea | undefined>(
    isFeedbackArea(initialArea) ? initialArea : undefined,
  );
  // Nothing is chosen until the user chooses: the reply address must be a deliberate decision
  const [reply, setReply] = useState<ReplyChoice | undefined>(undefined);
  const [replyEmailText, setReplyEmailText] = useState(registrationEmail || (lastTypedEmail ?? ''));
  const [isReplyMissing, setIsReplyMissing] = useState(false);
  const [isReplyEmailInvalid, setIsReplyEmailInvalid] = useState(false);
  const [isWiggling, setIsWiggling] = useState(false);
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const emailOptionRef = useRef<HTMLButtonElement>(null);
  // Also a DOM ref, so also initialized with null.
  // eslint-disable-next-line no-null/no-null
  const replyEmailInputRef = useRef<HTMLInputElement>(null);

  const areaLabelId = useId();
  const replyLabelId = useId();
  const replyRequiredId = useId();
  const emailOptionId = useId();
  const noneOptionId = useId();
  const invalidEmailId = useId();

  // The option names the registration email only while the input still holds it
  const isRegistrationEmailInInput =
    !!registrationEmail && replyEmailText.trim() === registrationEmail;

  const rows = Object.entries(DETAIL_ROW_LABEL_KEYS).flatMap(([field, labelKey]) => {
    const value = isDetailField(field) ? details?.[field] : undefined;
    return labelKey && value ? [{ field, label: strings[labelKey], value }] : [];
  });

  const chooseReply = (choice: ReplyChoice) => {
    setReply(choice);
    setIsReplyMissing(false);
    if (choice === 'none') setIsReplyEmailInvalid(false);
  };

  const submit = (includePersonalDetails: boolean) => {
    if (!reply) {
      setIsReplyMissing(true);
      setIsWiggling(true);
      emailOptionRef.current?.focus();
      return;
    }
    if (reply === 'none') {
      onSubmit({ includePersonalDetails, area });
      return;
    }
    const replyEmail = replyEmailText.trim();
    if (!isPlausibleEmailAddress(replyEmail)) {
      setIsReplyEmailInvalid(true);
      replyEmailInputRef.current?.focus();
      return;
    }
    onSubmit({ includePersonalDetails, area, replyEmail });
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{strings['%reportDetailsDialog_title%']}</DialogTitle>
        <DialogDescription>{strings['%reportDetailsDialog_intro%']}</DialogDescription>
      </DialogHeader>
      {/* The body scrolls on its own so the header and the buttons stay in view when the dialog is
          short, as it is when zoomed in. */}
      <div className="pr-twp tw:flex tw:max-h-[min(24rem,50vh)] tw:min-h-0 tw:flex-col tw:gap-3 tw:overflow-y-auto">
        <p>{strings['%reportDetailsDialog_personalHeading%']}</p>
        <ul className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:gap-1 tw:p-0">
          {rows.map(({ field, label, value }) => (
            <li key={field} className="tw:flex tw:flex-wrap tw:gap-x-2">
              <span className="tw:text-muted-foreground">{label}</span>
              <span className="tw:break-words">{value}</span>
            </li>
          ))}
          <li>{strings['%reportDetailsDialog_logFiles%']}</li>
        </ul>
        <p>{strings['%reportDetailsDialog_alwaysSent%']}</p>
        <p>{strings['%reportDetailsDialog_typedEmail%']}</p>
        <p>{strings['%reportDetailsDialog_privacy%']}</p>
        <div className="tw:flex tw:flex-col tw:gap-2">
          <Label id={replyLabelId}>{strings['%reportDetailsDialog_reply_label%']}</Label>
          <RadioGroup
            value={reply ?? ''}
            onValueChange={(value) => {
              if (isReplyChoice(value)) chooseReply(value);
            }}
            aria-labelledby={replyLabelId}
            aria-required
            aria-invalid={isReplyMissing || undefined}
            aria-describedby={isReplyMissing ? replyRequiredId : undefined}
            onAnimationEnd={() => setIsWiggling(false)}
            className={cn(
              'tw:rounded-md tw:border tw:border-transparent tw:p-2',
              'tw:aria-invalid:border-destructive tw:aria-invalid:ring-3 tw:aria-invalid:ring-destructive/20',
              isWiggling &&
                'tw:motion-safe:animate-[report-details-consent-wiggle_300ms_ease-in-out]',
            )}
          >
            {/* The address wraps under its label when the dialog is narrow */}
            <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-x-3 tw:gap-y-1">
              <div className="tw:flex tw:items-center tw:gap-3">
                <RadioGroupItem ref={emailOptionRef} value="email" id={emailOptionId} />
                <Label htmlFor={emailOptionId} className="tw:cursor-pointer">
                  {isRegistrationEmailInInput
                    ? strings['%reportDetailsDialog_reply_registrationEmail%']
                    : strings['%reportDetailsDialog_reply_thisEmail%']}
                </Label>
              </div>
              <Input
                ref={replyEmailInputRef}
                type="text"
                inputMode="email"
                spellCheck={false}
                value={replyEmailText}
                onChange={(event) => {
                  setReplyEmailText(event.target.value);
                  setIsReplyEmailInvalid(false);
                  chooseReply('email');
                }}
                // Clicking into the address is a choice; tabbing through it is not, so a keyboard
                // user passing by never picks it without meaning to
                onPointerDown={() => chooseReply('email')}
                aria-label={strings['%reportDetailsDialog_reply_emailInput%']}
                aria-invalid={isReplyEmailInvalid || undefined}
                aria-describedby={isReplyEmailInvalid ? invalidEmailId : undefined}
                className="tw:min-w-0 tw:flex-1 tw:basis-48"
              />
            </div>
            {isReplyEmailInvalid && (
              <p id={invalidEmailId} role="alert" className="tw:m-0 tw:text-sm tw:text-destructive">
                {strings['%reportDetailsDialog_reply_invalidEmail%']}
              </p>
            )}
            <div className="tw:flex tw:items-center tw:gap-3">
              <RadioGroupItem value="none" id={noneOptionId} />
              <Label htmlFor={noneOptionId} className="tw:cursor-pointer">
                {strings['%reportDetailsDialog_reply_none%']}
              </Label>
            </div>
          </RadioGroup>
          {isReplyMissing && (
            <p id={replyRequiredId} role="alert" className="tw:m-0 tw:text-sm tw:text-destructive">
              {strings['%reportDetailsDialog_reply_required%']}
            </p>
          )}
        </div>
        <div className="tw:flex tw:flex-col tw:gap-2">
          <Label id={areaLabelId}>{strings['%reportDetailsDialog_area_label%']}</Label>
          <Select
            value={area ?? ''}
            onValueChange={(value) => setArea(isFeedbackArea(value) ? value : undefined)}
          >
            <SelectTrigger aria-labelledby={areaLabelId} className="tw:w-full">
              <SelectValue placeholder={strings['%reportDetailsDialog_area_placeholder%']} />
            </SelectTrigger>
            <SelectContent>
              {FEEDBACK_AREAS.map((feedbackArea) => (
                <SelectItem key={feedbackArea} value={feedbackArea}>
                  {resolveLocalizedString(strings[AREA_LABEL_KEYS[feedbackArea]], feedbackArea)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {/* Wraps rather than clipping the buttons when the dialog is narrower than its window */}
      <DialogFooter className="tw:flex-wrap">
        <Button variant="outline" onClick={() => onCancel()}>
          {strings['%general_cancel%']}
        </Button>
        <Button variant="outline" onClick={() => submit(false)}>
          {strings['%reportDetailsDialog_continueWithout%']}
        </Button>
        <Button onClick={() => submit(true)}>{strings['%reportDetailsDialog_include%']}</Button>
      </DialogFooter>
    </>
  );
}
