// @vitest-environment jsdom
import '@testing-library/jest-dom';
import { render } from '@testing-library/react';
import { CONTENT_ZOOM_ROOT_ATTRIBUTE } from 'platform-bible-react';
import { CheckRunResult } from 'platform-scripture';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CheckCard, CheckStates } from './check-card.component';

beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    vi.fn(() => ({ observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() })),
  );
});

const VERSE_REF = { book: 'GEN', chapterNum: 1, verseNum: 3 };

function renderCardForItem(itemText: string) {
  const result: CheckRunResult = {
    checkId: 'Character',
    checkResultType: 'Char_CharacterInvalid',
    projectId: 'P1',
    verseText: '',
    itemText,
    messageFormatString: 'Invalid or unknown character',
    isDenied: false,
    verseRef: VERSE_REF,
    start: VERSE_REF,
    end: VERSE_REF,
  };
  return render(
    <CheckCard
      localizedStrings={{}}
      checkResult={result}
      checkId="Character"
      isSelected={false}
      checkState={CheckStates.DefaultFailed}
      handleSelectCheck={vi.fn()}
      handleAllowCheck={vi.fn(async () => true)}
      handleDenyCheck={vi.fn(async () => true)}
      checkCardDescription="Invalid or unknown character"
      handleOpenSettingsAndInventories={vi.fn()}
      showBadge={false}
      checkName="Characters"
    />,
  );
}

/** The project text the card shows, which is the only text in content zoom */
function getProjectText(container: HTMLElement) {
  return container.querySelectorAll(`[${CONTENT_ZOOM_ROOT_ATTRIBUTE}]`);
}

describe('CheckCard item display', () => {
  it.each([
    ['a thin space', '\u2009', 'U+2009'],
    ['a zero-width space', '\u200B', 'U+200B'],
    ['a space', ' ', 'U+0020'],
    ['a tab', '\t', 'U+0009'],
    ['a byte order mark', '\uFEFF', 'U+FEFF'],
    ['a no-break space and a zero-width joiner', '\u00A0\u200D', 'U+00A0 U+200D'],
  ])('shows %s as its code points, beside the reference', (_, itemText, shown) => {
    const { container, getByText } = renderCardForItem(itemText);
    expect(getByText(`GEN 1:3 ${shown}`)).toBeInTheDocument();
    expect(getProjectText(container)).toHaveLength(0);
  });

  it.each([
    ['an empty item', ''],
    ['a letter', 'a'],
    ['a lone combining mark', '\u0301'],
    ['a private use character', '\uE000'],
    ['an item that starts with a thin space', '\u2009.'],
    ['a word with a space in it', 'light light'],
  ])('shows %s as it is, as project text', (_, itemText) => {
    const { container } = renderCardForItem(itemText);
    const projectText = getProjectText(container);
    expect(projectText).toHaveLength(1);
    expect(projectText[0].textContent).toBe(itemText);
  });
});
