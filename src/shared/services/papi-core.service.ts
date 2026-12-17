/** Exporting empty object so people don't have to put 'type' in their import statements */
const core = {};
export default core;

export type { ExecutionActivationContext } from '@extension-host/extension-types/extension-activation-context.model';
export type { ExecutionToken } from '@node/models/execution-token.model';
export type { DialogTypes } from '@renderer/components/dialogs/dialog-definition.model';
export type { NetworkObjectState } from '@renderer/hooks/hook-generators/create-use-network-object-hook.util';
export type { UseDialogCallbackOptions } from '@renderer/hooks/papi-hooks/use-dialog-callback.hook';
export type {
  CommandPaletteItem,
  CommandPaletteRequest,
  IOverlayService,
  PopoverAction,
  PopoverContent,
  PopoverRequest,
  TabMenuOverlayOptions,
  TabMenuTriggerRect,
} from '@renderer/services/overlays/overlay.service-model';
export type { IBaseProjectDataProviderEngine } from '@shared/models/base-project-data-provider-engine.model';
export type {
  IDataProvider,
  IDisposableDataProvider,
} from '@shared/models/data-provider.interface';
export type {
  DataProviderUpdateInstructions,
  DataProviderDataType,
  DataProviderSubscriberOptions,
} from '@shared/models/data-provider.model';
export type { WithNotifyUpdate } from '@shared/models/data-provider-engine.model';
export type { IDataProviderEngine } from '@shared/models/data-provider-engine.model';
export type { DialogOptions } from '@shared/models/dialog-options.model';
export type {
  DirectionFromTab,
  DirectionFromTabAdjacent,
  FloatLayout,
  Layout,
  WindowLayout,
} from '@shared/models/docking-framework.model';
export type { ElevatedPrivileges } from '@shared/models/elevated-privileges.model';
export type {
  ExtensionHostStoppedEvent,
  ExtensionHostStopReason,
} from '@shared/models/extension-host-lifecycle.model';
export type { FeedbackLogs, FeedbackSystemDetails } from '@shared/models/feedback-report.model';
export type {
  HandleUri,
  RegisterUriHandler,
  UriHandler,
} from '@shared/models/handle-uri-privilege.model';
export type {
  ExtensionIdentifier,
  HashValues,
  InstalledExtensions,
  ManageExtensions,
} from '@shared/models/manage-extensions-privilege.model';
export type {
  NetworkMethodHandlerOptions,
  RequestCallerProcess,
} from '@shared/models/network.model';
export type {
  NetworkableObject,
  NetworkObject,
  NetworkObjectDetails,
} from '@shared/models/network-object.model';
export type {
  NotificationClickCommandHandler,
  PlatformNotification,
} from '@shared/models/notification.service-model';
export type {
  Components as ComponentsDocumentation,
  MethodDocumentationWithoutName,
  NetworkObjectDocumentation,
  SingleMethodDocumentation,
  SingleNotificationDocumentation,
} from '@shared/models/openrpc.model';
export type {
  RequestRegistryTokens,
  RegistryAccessToken,
  RegistryAccessTokenRequest,
  RegistryReadScope,
} from '@shared/models/request-registry-tokens-privilege.model';
export type {
  ExtensionDataEnumerationProjectDataTypes,
  ExtensionDataListScope,
  ExtensionDataScope,
  MandatoryProjectDataTypes,
  WithProjectDataProviderEngineExtensionDataEnumerationMethods,
} from '@shared/models/project-data-provider.model';
export type { IProjectDataProviderEngine } from '@shared/models/project-data-provider-engine.model';
export type {
  IProjectDataProviderEngineFactory,
  ProjectDataProviderEngineEnvelope,
} from '@shared/models/project-data-provider-engine-factory.model.ts';
export type {
  IProjectDataProviderFactory,
  ProjectMetadataFilterOptions,
} from '@shared/models/project-data-provider-factory.interface';
export type {
  ProjectDataProviderFactoryMetadataInfo,
  ProjectMetadata,
  ProjectMetadataWithoutFactoryInfo,
} from '@shared/models/project-metadata.model';
export type {
  ContentZoomAreaId,
  GetWebViewOptions,
  OpenWebViewOptions,
  SavedWebViewDefinition,
  UpdateWebViewDefinition,
  UseWebViewStateHook,
  UseWebViewScrollGroupScrRefHook,
  WebViewContentType,
  WebViewDefinition,
  WebViewProps,
} from '@shared/models/web-view.model';
export type {
  IDisposableWebViewProvider,
  IWebViewProvider,
} from '@shared/models/web-view-provider.model';
export type {
  CloseWebViewEvent,
  OpenWebViewEvent,
  UpdateWebViewEvent,
} from '@shared/services/web-view.service-model';
export type { AppInfo } from '@shared/services/app.service-model';
export type { IContextKeysService } from '@shared/services/context-keys.service-model';
export type {
  NamedSqlParameters,
  SqlOutputRow,
  SqlValue,
} from '@shared/services/database.service-model';
export type {
  LocalizationData,
  LocalizationSelector,
  LocalizationSelectors,
  LocalizedProjectTitleOptions,
} from '@shared/services/localization.service-model';
export type {
  SimultaneousProjectSettingsChanges,
  ProjectSettingValidator,
} from '@shared/services/project-settings.service-model';
export type {
  ReferenceHistory,
  ReferenceHistoryEntry,
  ReferenceHistoryUpdateInfo,
  ScrollGroupScrRef,
  ScrollGroupUpdateInfo,
} from '@shared/services/scroll-group.service-model';
export type { SettingValidator } from '@shared/services/settings.service-model';
// Exported so the `DataProviders` augmentation for `platform.themeDataServiceDataProvider`, which
// lives in this model, keeps reaching `papi.d.ts`. It used to arrive there only because the
// renderer's theme service host imported the theme data service, which stopped being true when that
// host moved to main — an import graph is not a contract, so the type extensions consume is named
// here instead.
export type {
  IThemeDataService,
  ThemeDataDataTypes,
} from '@shared/services/theme-data.service-model';
export type {
  AppWindowInputEvent,
  AppWindowInputKind,
  FocusedWindowIdEvent,
  FocusSubject,
  SetFocusSubject,
  SetFocusSpecifier,
  WindowSummary,
} from '@shared/services/window.service-model';
