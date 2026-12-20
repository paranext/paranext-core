// @vitest-environment jsdom
import '@testing-library/jest-dom';
import { render } from '@testing-library/react';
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

/** The text beside the verse reference, which is the reference and then the item */
function shownBesideReference(container: HTMLElement) {
  return container.querySelector('.tw\\:text-nowrap')?.textContent;
}

describe('CheckCard item display', () => {
  it('shows a whitespace character as its code point', () => {
    const { container } = renderCardForItem('\u2009');
    expect(shownBesideReference(container)).toBe('GEN 1:3 U+2009');
  });

  it('shows an invisible character as its code point', () => {
    const { container } = renderCardForItem('\u200B');
    expect(shownBesideReference(container)).toBe('GEN 1:3 U+200B');
  });

  it('shows each code point of an item made only of whitespace and invisible characters', () => {
    const { container } = renderCardForItem('\u00A0\u200D');
    expect(shownBesideReference(container)).toBe('GEN 1:3 U+00A0 U+200D');
  });

  it('shows any other item as it is, spaces included', () => {
    const { container } = renderCardForItem('\u2009.');
    expect(shownBesideReference(container)).toBe('GEN 1:3 \u2009.');
  });
});
