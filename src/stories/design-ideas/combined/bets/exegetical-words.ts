/**
 * Helpers the Exegetical research bet's source-text data is written with, one call per word of the
 * original text: {@link w} for a word with a dictionary entry, {@link small} for a small word with
 * none, and {@link nth} for a phrase that is not the first of its kind in its verse.
 */
import type { HebrewWord, VersePhrase } from './exegetical-hebrew.data';

export type WordOptions = {
  sense?: number;
  en?: string | VersePhrase;
  draft?: string | VersePhrase;
};

const phrase = (value: string | VersePhrase | undefined): VersePhrase | undefined =>
  typeof value === 'string' ? { text: value, nth: 0 } : value;

/** A word with a dictionary entry. */
export function w(
  text: string,
  lemmaId: string,
  gloss: string,
  options: WordOptions = {},
): HebrewWord {
  return {
    text,
    lemmaId,
    gloss,
    sense: options.sense ?? 1,
    english: phrase(options.en),
    draft: phrase(options.draft),
  };
}

/** A small word with no dictionary entry. */
export function small(text: string, gloss: string, en?: string | VersePhrase): HebrewWord {
  return { text, gloss, sense: 1, english: phrase(en) };
}

/** The `index`th whole-word occurrence of `text` in its verse, counted from 0. */
export const nth = (text: string, index: number): VersePhrase => ({ text, nth: index });
