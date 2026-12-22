import { DialogOptions } from '@shared/models/dialog-options.model';
import type { FeedbackArea } from '@shared/data/feedback-areas.data';
import { DialogDefinitionBase, DialogProps } from '@renderer/components/dialogs/dialog-base.data';
import { ReactElement } from 'react';
import { ProjectMetadataFilterOptions } from '@shared/models/project-data-provider-factory.interface';
import { DblResourceData, LocalizeKey, ResourceType } from 'platform-bible-utils';

/** The tabType for the about dialog in `about-dialog.component.tsx` */
export const ABOUT_DIALOG_TYPE = 'platform.aboutDialog';
/** The tabType for the select project dialog in `select-project.dialog.tsx` */
export const SELECT_PROJECT_DIALOG_TYPE = 'platform.selectProject';
/** The tabType for the select multiple projects dialog in `select-multiple-projects.dialog.tsx` */
export const SELECT_MULTIPLE_PROJECTS_DIALOG_TYPE = 'platform.selectMultipleProjects';
/**
 * The tabType for the select books dialog in `select-books-dialog.component.tsx`
 *
 * @deprecated 2026-05-13. This dialog is no longer used by Platform.Bible and will be removed in a
 *   later version. To let users select books, use the `SelectBooks` component from
 *   `platform-bible-react` instead.
 */
export const SELECT_BOOKS_DIALOG_TYPE = 'platform.selectBooks';
/** The dialogType for alert dialogs rendered via overlay */
export const ALERT_DIALOG_TYPE = 'platform.alert';
/** The dialogType for confirm dialogs rendered via overlay */
export const CONFIRM_DIALOG_TYPE = 'platform.confirm';
/**
 * The tabType for the resource picker dialog in `resource-picker.dialog.tsx`
 *
 * @experimental This dialog was recently added, and its shape may change as we learn how it is used.
 *   It is not yet a stable contract.
 */
export const RESOURCE_PICKER_DIALOG_TYPE = 'platform.resourcePicker';
/**
 * The tabType for the project picker dialog in `project-picker.dialog.tsx`. Lists the user's
 * projects only — editable and read-only — never published resources.
 *
 * @experimental This dialog was recently added, and its shape may change as we learn how it is used.
 *   It is not yet a stable contract.
 */
export const PROJECT_PICKER_DIALOG_TYPE = 'platform.projectPicker';
/**
 * The tabType for the Team layout dialog in `team-layout.dialog.tsx`.
 *
 * The `shareLayout` spelling here, in `SHARE_LAYOUT_DIALOG_TYPE` and in the `%shareLayoutDialog_*%`
 * localization keys is deliberately frozen: these are published contracts, and renaming them would
 * break saved layouts and translator catalogs for a cosmetic gain.
 */
export const SHARE_LAYOUT_DIALOG_TYPE = 'platform.shareLayoutDialog';

/**
 * The dialogType for the report-details consent dialog in `report-details-consent.dialog.tsx`.
 * Shown before the problem-report form opens so the user can decide whether their personal details
 * go with the report.
 *
 * @experimental This dialog was recently added, and its shape may change as we learn how it is used.
 *   It is not yet a stable contract.
 */
export const REPORT_DETAILS_CONSENT_DIALOG_TYPE = 'platform.reportDetailsConsent';

type ProjectDialogOptionsBase = DialogOptions & ProjectMetadataFilterOptions;

/**
 * Options to provide when showing the Select Project dialog. Projects that cannot be opened (see
 * `ProjectMetadata.unsupportedReason`) are never listed, even when named in `includeProjectIds`.
 */
export type SelectProjectDialogOptions = ProjectDialogOptionsBase;

/**
 * Options to provide when showing the Select Multiple Project dialog. Projects that cannot be
 * opened (see `ProjectMetadata.unsupportedReason`) are never listed, even when named in
 * `includeProjectIds`.
 */
export type SelectMultipleProjectsDialogOptions = ProjectDialogOptionsBase & {
  /**
   * Project IDs that should start selected in the dialog. The id of a project that cannot be opened
   * has no row to unselect, so it is returned unchanged on submit.
   */
  selectedProjectIds?: string[];
};

/**
 * Options to provide when showing the Select Books dialog
 *
 * @deprecated 2026-05-13. This dialog is no longer used by Platform.Bible and will be removed in a
 *   later version. To let users select books, use the `SelectBooks` component from
 *   `platform-bible-react` instead.
 */
export type SelectBooksDialogOptions = DialogOptions & {
  /** Books IDs that should start selected in the dialog */
  selectedBookIds?: string[];
};

/** Options to provide when showing an alert dialog */
export type AlertDialogOptions = DialogOptions & {
  /** The message body displayed in the dialog. Required for alert dialogs. */
  prompt: string | LocalizeKey;
  /** Custom label for the OK button. Defaults to a localized "OK". */
  okLabel?: string | LocalizeKey;
};

/**
 * Options to provide when showing the Resource Picker dialog
 *
 * @experimental This dialog was recently added, and its shape may change as we learn how it is used.
 *   It is not yet a stable contract.
 */
export type ResourcePickerDialogOptions = DialogOptions & {
  /** If provided, only resources of this type (or any of the listed types) are shown */
  resourceType?: ResourceType | ResourceType[];
  /** IDs of resources already selected in the calling panel */
  selectedResourceIds?: string[];
  /**
   * IDs among `selectedResourceIds` that belong to the team: the resources a project administrator
   * shared, which the user cannot remove. When provided, the selected resources are listed as "Team
   * resources", locked, and "User resources"; when omitted, they are all listed as "Included". An
   * ID that is not also in `selectedResourceIds` is ignored.
   */
  teamResourceIds?: string[];
  /**
   * When true, and `teamResourceIds` is provided, each row under "User resources" gets a remove
   * button, and pressing it returns that resource with the action `'remove'`. Defaults to false:
   * selected resources cannot be picked or removed.
   */
  allowRemove?: boolean;
  /**
   * Already-localized sentence shown above the resource list explaining something the caller knows
   * that limits what picking a resource will do. Shown ahead of any explanation the dialog itself
   * has for an incomplete list.
   */
  notice?: string;
  /**
   * When false, resources already installed on this computer are shown but cannot be picked. Use it
   * when the caller can act on a resource that still needs installing but has nothing to do with
   * one that is already on disk. Defaults to true.
   */
  allowSelectingInstalled?: boolean;
};

/**
 * What the Resource Picker dialog returns: the resource the user chose, and whether they chose to
 * add it or to remove it from their list (see `allowRemove`)
 *
 * @experimental This dialog was recently added, and its shape may change as we learn how it is used.
 *   It is not yet a stable contract.
 */
export type ResourcePickerDialogResult = {
  resource: DblResourceData;
  action: 'add' | 'remove';
};

/**
 * Options to provide when showing the Project Picker dialog (no extra options needed). The dialog
 * lists the user's projects only — editable and read-only — never published resources.
 *
 * @experimental This dialog was recently added, and its shape may change as we learn how it is used.
 *   It is not yet a stable contract.
 */
export type ProjectPickerOptions = DialogOptions;

/** Options to provide when showing the Team layout dialog */
export type ShareLayoutDialogOptions = DialogOptions & {
  /** The project whose layout is being shared */
  projectId: string;
};

/**
 * The personal details the report-details consent dialog lists. Never holds log content. Absent
 * fields are not shown.
 *
 * @experimental
 */
export type ReportDetailsForConsent = {
  /** Name the user is registered under */
  registeredUser?: string;
  /**
   * Email address the user registered with. The dialog offers it as the reply address rather than
   * listing it, and it is never sent as a detail.
   */
  email?: string;
  /** Name of the supporter (organization) the user is registered with */
  supporter?: string;
  /** Name of this computer */
  computerName?: string;
  /** Part of the app the user was working in when reporting */
  component?: string;
};

/**
 * The user's choices from the report-details consent dialog.
 *
 * @experimental
 */
export type ReportDetailsChoice = {
  /** Whether the user agreed to send the personal details and logs with this report */
  includePersonalDetails: boolean;
  /** Area the user picked. `Other` is sent as no area. */
  area?: FeedbackArea;
  /**
   * The trimmed address the user chose to be replied to at, which goes in the report form's email
   * field whether or not they included their details. Absent when they chose not to be replied to.
   */
  replyEmail?: string;
};

/**
 * Options to provide when showing the report-details consent dialog.
 *
 * @experimental
 */
export type ReportDetailsConsentDialogOptions = DialogOptions & {
  /** The personal details the dialog lists. Absent fields are not shown. */
  details: ReportDetailsForConsent;
  /** Area to pre-select, typically the one the user picked last time */
  initialArea?: string;
  /**
   * Pre-fills the reply address for a user with no registration email, typically the address they
   * last typed on a feedback form themselves. Ignored when `details` has an email.
   */
  lastTypedEmail?: string;
};

/** Options to provide when showing a confirm dialog */
export type ConfirmDialogOptions = DialogOptions & {
  /** The message body displayed in the dialog. Required for confirm dialogs. */
  prompt: string | LocalizeKey;
  /** Custom label for the OK button. Defaults to a localized "OK". */
  okLabel?: string | LocalizeKey;
  /** Custom label for the Cancel button. Defaults to a localized "Cancel". */
  cancelLabel?: string | LocalizeKey;
  /** Whether to style the OK button as a destructive action (e.g., red) */
  isDestructive?: boolean;
};

/**
 * Mapped type for dialog functions to use in getting various types for dialogs
 *
 * Keys should be dialog names, and values should be {@link DialogDataTypes}
 */
export interface DialogTypes {
  [ABOUT_DIALOG_TYPE]: DialogDataTypes<DialogOptions, void>;
  [SELECT_PROJECT_DIALOG_TYPE]: DialogDataTypes<SelectProjectDialogOptions, string>;
  [SELECT_MULTIPLE_PROJECTS_DIALOG_TYPE]: DialogDataTypes<
    SelectMultipleProjectsDialogOptions,
    string[]
  >;
  /**
   * @deprecated 2026-05-13. This dialog is no longer used by Platform.Bible and will be removed in
   *   a later version. To let users select books, use the `SelectBooks` component from
   *   `platform-bible-react` instead.
   */
  [SELECT_BOOKS_DIALOG_TYPE]: DialogDataTypes<SelectBooksDialogOptions, string[]>;
  [ALERT_DIALOG_TYPE]: DialogDataTypes<AlertDialogOptions, true>;
  [CONFIRM_DIALOG_TYPE]: DialogDataTypes<ConfirmDialogOptions, boolean>;
  /**
   * @experimental This dialog was recently added, and its shape may change as we learn how it is
   *   used. It is not yet a stable contract.
   */
  [RESOURCE_PICKER_DIALOG_TYPE]: DialogDataTypes<
    ResourcePickerDialogOptions,
    ResourcePickerDialogResult
  >;
  /**
   * @experimental This dialog was recently added, and its shape may change as we learn how it is
   *   used. It is not yet a stable contract.
   */
  [PROJECT_PICKER_DIALOG_TYPE]: DialogDataTypes<ProjectPickerOptions, string>;
  [SHARE_LAYOUT_DIALOG_TYPE]: DialogDataTypes<ShareLayoutDialogOptions, boolean>;
  /**
   * @experimental This dialog was recently added, and its shape may change as we learn how it is
   *   used. It is not yet a stable contract.
   */
  [REPORT_DETAILS_CONSENT_DIALOG_TYPE]: DialogDataTypes<
    ReportDetailsConsentDialogOptions,
    ReportDetailsChoice
  >;
}

/** All dialog types that have DialogDefinition entries */
export type DialogTabTypes = keyof DialogTypes;

/** Types related to a specific dialog */
export type DialogDataTypes<TOptions extends DialogOptions, TReturnType> = {
  /**
   * The dialog options to specify when calling the dialog. Passed into `loadDialog` as
   * SavedTabInfo.data
   *
   * The default implementation of `loadDialog` passes all the options down to the dialog component
   * as props
   */
  options: TOptions;
  /** The type of the response to the dialog request */
  responseType: TReturnType;
  /** Props provided to the dialog component */
  props: DialogProps<TReturnType> & TOptions;
};

export type DialogDefinition<DialogTabType extends DialogTabTypes> = Readonly<
  DialogDefinitionBase & {
    /**
     * Type of tab - indicates what kind of built-in dock layout tab this dialog definition
     * represents
     */
    tabType: DialogTabType;
    /**
     * React component to render for this dialog
     *
     * This must be specified only if you do not overwrite the default `loadDialog`
     *
     * @param props Props that will be passed through from the dialog tab's data
     * @returns React element to render
     */
    Component: (
      props: DialogProps<DialogTypes[DialogTabType]['responseType']> &
        DialogTypes[DialogTabType]['options'],
    ) => ReactElement;
  }
>;
