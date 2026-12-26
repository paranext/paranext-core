// @vitest-environment jsdom
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import type { EncyclopediaArticle } from 'platform-lexical-tools';
import { describe, expect, it, vi } from 'vitest';
import { EncyclopediaArticleView } from './encyclopedia-article.component';

const STRINGS = {
  '%platformLexicalTools_library_encyclopedia_imageUnavailable%':
    'This image is not available yet.',
};

const ARTICLE: EncyclopediaArticle = {
  handbook: 'FAUNA',
  articleKey: '6.4',
  title: 'Flea',
  handbookTitle: 'Animals in the Bible',
  attribution: '© UBS',
  path: [],
  children: [],
  sections: [
    {
      kind: 'discussion',
      heading: '',
      subheading: '',
      paragraphs: ['<img id="WEB-0236_flea"/>Fleas are very small black jumping insects.'],
      lemmas: [],
    },
  ],
  images: {
    'WEB-0236_flea': {
      imageId: 'WEB-0236_flea',
      url: 'papi-extension://platformLexicalTools/assets/encyclopedia-package/images/WEB-0236_flea.webp',
      width: 1200,
      height: 1161,
      copyright: '© Katja ZSM (Wikimedia Commons)',
      caption: 'Flea',
      description: '',
    },
  },
};

function renderArticle() {
  render(
    <EncyclopediaArticleView
      article={ARTICLE}
      localizedStrings={STRINGS}
      onSelectVerse={vi.fn()}
      onSelectArticle={vi.fn()}
    />,
  );
}

describe('EncyclopediaArticleView', () => {
  it('shows an image with its caption and copyright line', () => {
    renderArticle();
    expect(screen.getByRole('img', { name: 'Flea' })).toHaveAttribute(
      'src',
      ARTICLE.images['WEB-0236_flea'].url,
    );
    expect(screen.getByText('Flea · © Katja ZSM (Wikimedia Commons)')).toBeInTheDocument();
    expect(screen.queryByText('This image is not available yet.')).not.toBeInTheDocument();
  });

  it('keeps the caption and copyright line in a placeholder when the picture cannot be loaded', () => {
    renderArticle();
    fireEvent.error(screen.getByRole('img', { name: 'Flea' }));

    const placeholder = screen.getByRole('img', { name: 'Flea' });
    expect(placeholder.tagName).toBe('DIV');
    expect(placeholder).toHaveTextContent('This image is not available yet.');
    expect(placeholder).toHaveStyle({ aspectRatio: '1200 / 1161' });
    expect(screen.getByText('Flea · © Katja ZSM (Wikimedia Commons)')).toBeInTheDocument();
    expect(screen.getByText(/Fleas are very small/)).toBeInTheDocument();
  });
});
