// @vitest-environment jsdom
import type { SavedWebViewDefinition } from '@papi/core';
import { expect, it, vi } from 'vitest';

vi.mock('@papi/backend', () => ({
  default: {
    localization: { getLocalizedProjectTitle: vi.fn().mockResolvedValue('Markers Checklist: WEB') },
  },
}));

const { default: papi } = await import('@papi/backend');
const { ChecklistWebViewProvider, markersChecklistWebViewType } = await import(
  './checklist.web-view-provider'
);

it('titles the tab for its project, passing the saved web view as the fallback', async () => {
  const savedWebView: SavedWebViewDefinition = {
    id: 'wv-1',
    webViewType: markersChecklistWebViewType,
    projectId: 'project-1',
  };

  const result = await new ChecklistWebViewProvider().getWebView(savedWebView, {
    projectId: undefined,
  });

  expect(result?.title).toBe('Markers Checklist: WEB');
  expect(papi.localization.getLocalizedProjectTitle).toHaveBeenCalledWith({
    localizeKey: '%markersChecklist_windowTitle%',
    projectId: 'project-1',
    savedWebView,
  });
});
