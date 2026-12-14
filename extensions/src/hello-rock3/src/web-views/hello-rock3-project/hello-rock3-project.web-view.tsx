import { WebViewProps } from '@papi/core';
import { logger } from '@papi/frontend';
import {
  useLocalizedProjectTitle,
  useProjectData,
  useProjectDataProvider,
} from '@papi/frontend/react';
import { useCallback, useEffect, useMemo } from 'react';
import { getErrorMessage, isPlatformError } from 'platform-bible-utils';
import { ProjectSettingsEditor } from './project-settings-editor.component';
import { useHelloRock3ProjectSettings } from './use-hello-rock3-project-settings.hook';

const numDefault = -1;
const namesDefault: string[] = [];
const extensionDataDefault = '';

const testExtensionDataScope = {
  extensionName: 'helloRock3',
  dataQualifier: 'webViewTestExtensionData',
};

globalThis.webViewComponent = function HelloRock3ProjectWebView({
  projectId,
  useWebViewState,
  updateWebViewDefinition,
}: WebViewProps) {
  // The provider titles the tab only when it opens, possibly from its saved title before the
  // project's name can be read; this keeps it current
  const tabTitle = useLocalizedProjectTitle({
    localizeKey: '%helloRock3_project_titleWithProject%',
    projectId,
  });
  useEffect(() => {
    if (tabTitle !== undefined) updateWebViewDefinition({ title: tabTitle });
  }, [tabTitle, updateWebViewDefinition]);

  const [focusedName, setFocusedName] = useWebViewState('focusedName', '');

  useEffect(() => {
    const webViewMessageListener = ({ data: { method, name } }: MessageEvent) => {
      switch (method) {
        case 'focusName':
          setFocusedName(focusedName === name ? '' : name);
          break;
        default:
          // Unknown method name
          logger.info(`Received event with unknown method ${method} and name ${name}`);
          break;
      }
    };

    window.addEventListener('message', webViewMessageListener);

    return () => {
      window.removeEventListener('message', webViewMessageListener);
    };
  }, [focusedName, setFocusedName]);

  const [max, setMax] = useWebViewState('max', 1);

  const pdp = useProjectDataProvider('helloRock3', projectId);

  const [numPossiblyError, setNum] = useProjectData('helloRock3', pdp).RandomNumber(
    max,
    numDefault,
  );

  const num = useMemo(() => {
    if (isPlatformError(numPossiblyError)) {
      logger.warn(`Error getting num: ${getErrorMessage(numPossiblyError)}`);
      return numDefault;
    }
    return numPossiblyError;
  }, [numPossiblyError]);

  const [namesPossiblyError] = useProjectData('helloRock3', pdp).Names(undefined, namesDefault);

  const names = useMemo(() => {
    if (isPlatformError(namesPossiblyError)) {
      logger.warn(`Error getting names: ${getErrorMessage(namesPossiblyError)}`);
      return namesDefault;
    }
    return namesPossiblyError;
  }, [namesPossiblyError]);

  const [extensionDataPossiblyError, setExtensionData] = useProjectData(
    'helloRock3',
    pdp,
  ).ExtensionData(testExtensionDataScope, extensionDataDefault);

  const extensionData = useMemo(() => {
    if (isPlatformError(extensionDataPossiblyError)) {
      logger.warn(`Error getting extension data: ${getErrorMessage(extensionDataPossiblyError)}`);
      return extensionDataDefault;
    }
    return extensionDataPossiblyError;
  }, [extensionDataPossiblyError]);

  const [currentName, setCurrentName] = useWebViewState('currentName', '');

  const addCurrentName = useCallback(() => {
    if (!pdp) return;

    pdp.addName(currentName);
    setCurrentName('');
  }, [pdp, currentName, setCurrentName]);

  const helloRock3ProjectSettings = useHelloRock3ProjectSettings(pdp);
  const { headerStyle, headerColor } = helloRock3ProjectSettings;

  return (
    <div className="top">
      <h3 style={headerStyle}>Project Data</h3>
      <div>
        Max:{' '}
        <input type="number" value={max} onChange={(e) => setMax(parseInt(e.target.value, 10))} />
      </div>
      <div>
        Random Number:{' '}
        <input
          value={num}
          onChange={(e) => {
            if (!setNum) {
              logger.log('setNum is not available');
              return;
            }
            const newNum = parseInt(e.target.value, 10);

            if (Number.isNaN(newNum)) return;

            setNum(newNum);
          }}
        />
      </div>
      <div>
        Names:{' '}
        {names.map((name) => (
          <span key={name}>
            <span style={focusedName === name ? { backgroundColor: headerColor } : undefined}>
              {name}
            </span>
            <button
              type="button"
              className="remove-name-button"
              onClick={async () => {
                if (await pdp?.removeName(name)) setFocusedName('');
              }}
            >
              -
            </button>
          </span>
        ))}
      </div>
      <input
        value={currentName}
        onChange={(e) => setCurrentName(e.target.value)}
        onSubmit={addCurrentName}
      />
      <button type="button" onClick={addCurrentName}>
        Add Name
      </button>
      <hr />
      <h3 style={headerStyle}>Extension Data</h3>
      <input value={extensionData} onChange={(e) => setExtensionData?.(e.target.value)} />
      <hr />
      <h3 style={headerStyle}>Project Settings</h3>
      <ProjectSettingsEditor {...helloRock3ProjectSettings} />
    </div>
  );
};
