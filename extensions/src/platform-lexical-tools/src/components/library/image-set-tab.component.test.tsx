// @vitest-environment jsdom
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ImageDetails } from 'platform-lexical-tools';
import { vi } from 'vitest';
import { ImageDetailsView } from './image-set-tab.component';

const MAP: ImageDetails = {
  marbleImageId: 'BIBLICA-NT050_epistles_overview',
  type: 'MAP',
  collection: 'BIBLICA',
  url: 'papi-extension://platformLexicalTools/assets/image-set/images/map.webp',
  width: 2000,
  height: 1500,
  copyright: 'Biblica',
  language: 'en',
  title: 'The Epistles',
  description: '',
  subject: '',
  tags: '',
  references: [
    // Numbers 8 as a whole chapter, and a verse inside it
    { first: '00400800000000', last: '00400800000000' },
    { first: '00400800400010', last: '00400800400010' },
    // Genesis 49:29–50:14 and 50:15–26 follow on
    { first: '00104902900000', last: '00105001400000' },
    { first: '00105001500000', last: '00105002600000' },
    // Romans and 1 Corinthians as whole books
    { first: '04500000000000', last: '04500000000000' },
    { first: '04600000000000', last: '04600000000000' },
  ],
};

describe('ImageDetailsView', () => {
  it('names a whole book alone and a whole chapter without a verse, and joins ranges that follow on', () => {
    const onSelectVerse = vi.fn();
    render(<ImageDetailsView localizedStrings={{}} image={MAP} onSelectVerse={onSelectVerse} />);

    const references = screen.getByText(
      '%platformLexicalTools_library_images_references%',
    ).nextElementSibling;
    expect(references).toHaveTextContent('Numbers 8; Genesis 49:29–50:26; Romans; 1 Corinthians');
    fireEvent.click(screen.getByRole('button', { name: 'Romans 1:1' }));
    expect(onSelectVerse).toHaveBeenCalledWith({ book: 'ROM', chapterNum: 1, verseNum: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Numbers 8:1' }));
    expect(onSelectVerse).toHaveBeenLastCalledWith({ book: 'NUM', chapterNum: 8, verseNum: 1 });
  });
});
