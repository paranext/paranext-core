import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildCustomData,
  chooseVisitorValue,
  emailToRecordAfterSubmit,
  gatherAlwaysSentDetails,
  gatherDetailsForConsent,
  ReportDetails,
} from '@renderer/services/usersnap-report-details.util';
import { sendCommand } from '@shared/services/command.service';
import { dataProviderService } from '@shared/services/data-provider.service';
import { settingsService } from '@shared/services/settings.service';
import { scrollGroupService } from '@shared/services/scroll-group.service';
import { projectLookupService } from '@shared/services/project-lookup.service';
import { appService } from '@shared/services/app.service';
import { getNavigationTargetWebView } from '@renderer/services/window.service-shard';

vi.mock('@shared/services/command.service', () => ({ sendCommand: vi.fn() }));
vi.mock('@shared/services/data-provider.service', () => ({
  dataProviderService: { get: vi.fn() },
}));
vi.mock('@shared/services/settings.service', () => ({ settingsService: { get: vi.fn() } }));
vi.mock('@shared/services/scroll-group.service', () => ({
  scrollGroupService: { getScrRef: vi.fn() },
}));
vi.mock('@shared/services/project-lookup.service', () => ({
  projectLookupService: { getMetadataForProject: vi.fn() },
}));
vi.mock('@shared/services/app.service', () => ({ appService: { getAppInfo: vi.fn() } }));
vi.mock('@shared/services/logger.service', () => ({
  logger: { debug: vi.fn(), error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));
vi.mock('@renderer/services/window.service-shard', () => ({
  getNavigationTargetWebView: vi.fn(),
}));

const PERSONAL_LABELS = [
  'Registered user',
  'Email',
  'Supporter',
  'Computer name',
  'Component',
  'Log',
  'Previous log',
];

const details: ReportDetails = {
  alwaysSent: { 'OS platform': 'win32', 'Total memory (MB)': '16000' },
  personal: {
    registeredUser: 'Tim',
    email: 'tim@x.org',
    supporter: 'Acme',
    computerName: 'TIM-PC',
    component: 'Editor',
    log: 'log text',
    previousLog: 'old log text',
  },
};

describe('buildCustomData', () => {
  it('undefined choice: exactly alwaysSent', () => {
    expect(buildCustomData(details, undefined)).toEqual(details.alwaysSent);
  });

  it('declined: alwaysSent plus Area, none of the personal labels', () => {
    const result = buildCustomData(details, { includePersonalDetails: false, area: 'SIL Asia' });
    expect(result).toEqual({ ...details.alwaysSent, Area: 'SIL Asia' });
    PERSONAL_LABELS.forEach((label) => expect(result).not.toHaveProperty(label));
  });

  it('consented: every non-empty personal field under its label, except the email', () => {
    expect(buildCustomData(details, { includePersonalDetails: true, area: 'UBS Africa' })).toEqual({
      ...details.alwaysSent,
      'Registered user': 'Tim',
      Supporter: 'Acme',
      'Computer name': 'TIM-PC',
      Component: 'Editor',
      Log: 'log text',
      'Previous log': 'old log text',
      Area: 'UBS Africa',
    });
  });

  it.each([
    ['no choice', undefined],
    ['declined', { includePersonalDetails: false }],
    ['consented', { includePersonalDetails: true }],
    ['consented and replying to it', { includePersonalDetails: true, replyEmail: 'tim@x.org' }],
  ])('never contains the registration email (%s)', (_case, choice) => {
    const result = buildCustomData(details, choice);
    expect(JSON.stringify(result)).not.toContain('tim@x.org');
    expect(result).not.toHaveProperty('Email');
  });

  it('omits empty personal fields', () => {
    const result = buildCustomData(
      { alwaysSent: {}, personal: { registeredUser: '', supporter: '  ', log: 'x' } },
      { includePersonalDetails: true },
    );
    expect(result).toEqual({ Log: 'x' });
  });

  it.each([['Other' as const], [undefined]])('area %s: no Area key', (area) => {
    const result = buildCustomData(details, { includePersonalDetails: false, area });
    expect(result).not.toHaveProperty('Area');
  });

  it('an unknown area from untyped data: no Area key', () => {
    // A dialog result crosses a promise untyped at runtime; JSON.parse yields that shape
    const area = JSON.parse('"Bogus"');
    const result = buildCustomData(details, { includePersonalDetails: false, area });
    expect(result).not.toHaveProperty('Area');
  });
});

describe('chooseVisitorValue', () => {
  it('dialog answered with a reply address: that address, trimmed', () => {
    expect(
      chooseVisitorValue({
        choice: { includePersonalDetails: true, replyEmail: ' me@g.com ' },
        registrationEmail: 'tim@x.org',
        lastTypedEmail: 'other@g.com',
      }),
    ).toBe('me@g.com');
  });

  it('the registration email chosen without details: the registration email', () => {
    expect(
      chooseVisitorValue({
        choice: { includePersonalDetails: false, replyEmail: 'tim@x.org' },
        registrationEmail: 'tim@x.org',
      }),
    ).toBe('tim@x.org');
  });

  it('dialog answered with no reply: empty, even with details included', () => {
    expect(
      chooseVisitorValue({
        choice: { includePersonalDetails: true },
        registrationEmail: 'tim@x.org',
        lastTypedEmail: 'me@g.com',
      }),
    ).toBe('');
  });

  it('a reply address that is not a string (untyped data): empty', () => {
    // A dialog result crosses a promise untyped at runtime; JSON.parse yields that shape
    const choice = JSON.parse('{ "includePersonalDetails": true, "replyEmail": 42 }');
    expect(chooseVisitorValue({ choice, registrationEmail: 'tim@x.org' })).toBe('');
  });

  it('no dialog answer: last typed, never the registration email', () => {
    expect(
      chooseVisitorValue({
        choice: undefined,
        registrationEmail: 'tim@x.org',
        lastTypedEmail: 'me@g.com',
      }),
    ).toBe('me@g.com');
  });

  it('no dialog answer and nothing typed: empty', () => {
    expect(chooseVisitorValue({ choice: undefined, registrationEmail: 'tim@x.org' })).toBe('');
  });

  it('no dialog answer: typed address equal to registration email (trimmed, case-insensitive) is empty', () => {
    expect(
      chooseVisitorValue({
        choice: undefined,
        registrationEmail: 'tim@x.org',
        lastTypedEmail: 'TIM@x.org ',
      }),
    ).toBe('');
  });

  it('no dialog answer: returns the typed address trimmed', () => {
    expect(chooseVisitorValue({ choice: undefined, lastTypedEmail: ' me@g.com ' })).toBe(
      'me@g.com',
    );
  });
});

describe('emailToRecordAfterSubmit', () => {
  it('records an address that differs from the registration email', () => {
    expect(emailToRecordAfterSubmit('me@g.com', 'tim@x.org')).toBe('me@g.com');
  });

  it('records the trimmed address', () => {
    expect(emailToRecordAfterSubmit(' me@g.com ', undefined)).toBe('me@g.com');
  });

  it('does not record the registration email (case-insensitive)', () => {
    expect(emailToRecordAfterSubmit('Tim@X.org', 'tim@x.org')).toBeUndefined();
  });

  it('does not record an empty address', () => {
    expect(emailToRecordAfterSubmit('', 'tim@x.org')).toBeUndefined();
    expect(emailToRecordAfterSubmit(undefined, 'tim@x.org')).toBeUndefined();
  });
});

const SYSTEM_DETAILS = {
  osPlatform: 'win32',
  osVersion: '10.0.1',
  osArch: 'x64',
  graphicsDevice: 'GPU X',
  graphicsDriver: '1.2.3',
  displayScale: 1.25,
  totalMemoryMb: 16000,
  appMemoryMb: 900,
};
const COMPUTER_NAME = 'PC-SECRET';
const LOG_TEXT = 'LOG-TEXT-MARKER';

function mockSources(
  overrides: {
    systemDetails?: () => Promise<unknown>;
    computerName?: () => Promise<unknown>;
  } = {},
) {
  // Test doubles for generic service signatures
  /* eslint-disable no-type-assertion/no-type-assertion */
  vi.mocked(sendCommand).mockImplementation((async (command: string) => {
    switch (command) {
      case 'platform.getFeedbackSystemDetails':
        return overrides.systemDetails ? overrides.systemDetails() : SYSTEM_DETAILS;
      case 'platform.getFeedbackComputerName':
        return overrides.computerName ? overrides.computerName() : COMPUTER_NAME;
      case 'platform.getFeedbackLogs':
        return { log: LOG_TEXT };
      case 'paratextRegistration.getParatextRegistrationData':
        return { name: 'Tim', code: 'CODE-123', email: 'tim@x.org', supporterName: 'Acme' };
      default:
        throw new Error(`unexpected ${command}`);
    }
  }) as unknown as typeof sendCommand);
  vi.mocked(appService.getAppInfo).mockResolvedValue({
    name: 'platform-bible',
    version: '1.0.0',
    uriScheme: 'platform-bible',
  });
  vi.mocked(settingsService.get).mockResolvedValue(['en', 'fr']);
  vi.mocked(dataProviderService.get).mockResolvedValue({
    getInternetSettings: vi.fn().mockResolvedValue({
      selectedServer: 'Production',
      permittedInternetUse: 'Enabled',
      proxyPassword: 'secret',
      dblPassword: 'dbl-secret',
    }),
  } as unknown as Awaited<ReturnType<typeof dataProviderService.get>>);
  /* eslint-enable no-type-assertion/no-type-assertion */
}

describe('gatherAlwaysSentDetails', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSources();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('always-sent: fills every label from its source', async () => {
    const result = await gatherAlwaysSentDetails('BugReport');
    expect(result).toMatchObject({
      App: 'platform-bible',
      Version: '1.0.0',
      Environment: 'Development',
      OS: 'win32',
      'OS version': '10.0.1',
      Architecture: 'x64',
      'Graphics device': 'GPU X',
      'Graphics driver': '1.2.3',
      'Display scale': '1.25',
      'Total memory': '16000 MB',
      'App memory': '900 MB',
      'UI language': 'en, fr',
      'Paratext servers': 'Production',
      'Internet access': 'Enabled',
      'Feedback type': 'BugReport',
    });
    expect(Date.parse(result.Date)).not.toBeNaN();
  });

  it('always-sent: never asks for the computer name', async () => {
    const result = await gatherAlwaysSentDetails('BugReport');
    expect(result.OS).toBe('win32');
    expect(JSON.stringify(result)).not.toContain(COMPUTER_NAME);
    const commands = vi.mocked(sendCommand).mock.calls.map(([command]) => command);
    expect(commands).toContain('platform.getFeedbackSystemDetails');
    expect(commands).not.toContain('platform.getFeedbackComputerName');
  });

  it('idea: hostname and log text never appear', async () => {
    const result = await gatherAlwaysSentDetails('Idea');
    const text = JSON.stringify(result);
    expect(text).not.toContain(COMPUTER_NAME);
    expect(text).not.toContain(LOG_TEXT);
    expect(result['Feedback type']).toBe('Idea');
    const commands = vi.mocked(sendCommand).mock.calls.map(([command]) => command);
    expect(commands).toContain('platform.getFeedbackSystemDetails');
    expect(commands).not.toContain('platform.getFeedbackComputerName');
    expect(commands).not.toContain('platform.getFeedbackLogs');
    expect(commands).not.toContain('paratextRegistration.getParatextRegistrationData');
  });

  it('never copies proxy or DBL fields', async () => {
    const text = JSON.stringify(await gatherAlwaysSentDetails('BugReport'));
    expect(text).not.toContain('secret');
  });

  it('one source rejects -> field omitted, rest present', async () => {
    mockSources({ systemDetails: () => Promise.reject(new Error('boom')) });
    const result = await gatherAlwaysSentDetails('BugReport');
    expect(result.OS).toBeUndefined();
    expect(result['Total memory']).toBeUndefined();
    expect(result.App).toBe('platform-bible');
    expect(result['UI language']).toBe('en, fr');
  });

  it('one source never settles -> resolves after 3 s without it', async () => {
    vi.useFakeTimers();
    vi.mocked(settingsService.get).mockReturnValue(new Promise(() => {}));
    let result: Record<string, string> | undefined;
    const pending = (async () => {
      result = await gatherAlwaysSentDetails('BugReport');
    })();
    await vi.advanceTimersByTimeAsync(2900);
    expect(result).toBeUndefined();
    await vi.advanceTimersByTimeAsync(200);
    await pending;
    expect(result?.['UI language']).toBeUndefined();
    expect(result?.OS).toBe('win32');
    expect(result?.App).toBe('platform-bible');
  });

  it('system details arriving just after 3 s (a main-side source hit its limit) are kept', async () => {
    vi.useFakeTimers();
    mockSources({
      systemDetails: () =>
        new Promise((resolve) => {
          setTimeout(() => resolve({ ...SYSTEM_DETAILS, graphicsDevice: undefined }), 3100);
        }),
    });
    let result: Record<string, string> | undefined;
    const pending = (async () => {
      result = await gatherAlwaysSentDetails('BugReport');
    })();
    await vi.advanceTimersByTimeAsync(3100);
    await pending;
    expect(result).toMatchObject({
      OS: 'win32',
      'OS version': '10.0.1',
      Architecture: 'x64',
      'Display scale': '1.25',
      'Total memory': '16000 MB',
      'App memory': '900 MB',
    });
  });

  it('system details never settle -> resolves after 4 s without them', async () => {
    vi.useFakeTimers();
    mockSources({ systemDetails: () => new Promise(() => {}) });
    let result: Record<string, string> | undefined;
    const pending = (async () => {
      result = await gatherAlwaysSentDetails('BugReport');
    })();
    await vi.advanceTimersByTimeAsync(3900);
    expect(result).toBeUndefined();
    await vi.advanceTimersByTimeAsync(200);
    await pending;
    expect(result?.OS).toBeUndefined();
    expect(result?.App).toBe('platform-bible');
  });
});

describe('gatherDetailsForConsent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSources();
    vi.mocked(getNavigationTargetWebView).mockReturnValue(undefined);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('consent details: never include the registration code', async () => {
    const result = await gatherDetailsForConsent();
    expect(JSON.stringify(result)).not.toContain('CODE-123');
    expect(result).toEqual({
      registeredUser: 'Tim',
      email: 'tim@x.org',
      supporter: 'Acme',
      computerName: COMPUTER_NAME,
    });
  });

  it('computer name arriving just after 3 s is kept: main-process commands get 4 s', async () => {
    vi.useFakeTimers();
    mockSources({
      computerName: () =>
        new Promise((resolve) => {
          setTimeout(() => resolve(COMPUTER_NAME), 3100);
        }),
    });
    let result: Awaited<ReturnType<typeof gatherDetailsForConsent>> | undefined;
    const pending = (async () => {
      result = await gatherDetailsForConsent();
    })();
    await vi.advanceTimersByTimeAsync(3100);
    await pending;
    expect(result?.computerName).toBe(COMPUTER_NAME);
  });

  it('no navigation target: no Component', async () => {
    expect(await gatherDetailsForConsent()).not.toHaveProperty('component');
  });

  it('Component from a scroll-group reference', async () => {
    // Minimal stand-ins for the web view definition and project metadata
    /* eslint-disable no-type-assertion/no-type-assertion */
    vi.mocked(getNavigationTargetWebView).mockReturnValue({
      id: 'wv1',
      definition: { projectId: 'proj1', scrollGroupScrRef: 0 } as never,
    });
    vi.mocked(scrollGroupService.getScrRef).mockResolvedValue({
      book: '1KI',
      chapterNum: 1,
      verseNum: 11,
    });
    vi.mocked(projectLookupService.getMetadataForProject).mockResolvedValue({
      name: 'TPTS',
    } as never);
    /* eslint-enable no-type-assertion/no-type-assertion */
    expect((await gatherDetailsForConsent()).component).toBe('TPTS 1KI 1:11');
  });

  it('Component from a literal reference', async () => {
    // Minimal stand-ins for the web view definition and project metadata
    /* eslint-disable no-type-assertion/no-type-assertion */
    vi.mocked(getNavigationTargetWebView).mockReturnValue({
      id: 'wv1',
      definition: {
        projectId: 'proj1',
        scrollGroupScrRef: { book: '1KI', chapterNum: 1, verseNum: 11 },
      } as never,
    });
    vi.mocked(projectLookupService.getMetadataForProject).mockResolvedValue({
      name: 'TPTS',
    } as never);
    /* eslint-enable no-type-assertion/no-type-assertion */
    expect((await gatherDetailsForConsent()).component).toBe('TPTS 1KI 1:11');
  });
});
