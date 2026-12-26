// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import type { SerializedVerseRef } from '@sillsdev/scripture';
import { describe, expect, it, vi } from 'vitest';
import { toProjectScrRef, useSourceTextScrRef } from './use-source-text-scr-ref.hook';

const PSALM_19_3: SerializedVerseRef = { book: 'PSA', chapterNum: 19, verseNum: 3 };
const PSALM_19_4: SerializedVerseRef = { book: 'PSA', chapterNum: 19, verseNum: 4 };

/** English to Original for Psalm 19, where the Hebrew counts the title as verse 1 */
function englishToOriginal(ref: SerializedVerseRef) {
  return Promise.resolve(
    ref.book === 'PSA' && ref.chapterNum === 19 ? { ...ref, verseNum: ref.verseNum + 1 } : ref,
  );
}

describe('useSourceTextScrRef', () => {
  it('converts the reference from the project that set it into the Source text numbering', async () => {
    const toSourceText = vi.fn(englishToOriginal);
    const { result } = renderHook(() =>
      useSourceTextScrRef(PSALM_19_3, 'english-project', toSourceText),
    );

    await waitFor(() => expect(result.current).toEqual(PSALM_19_4));
    expect(toSourceText).toHaveBeenCalledWith(PSALM_19_3, 'english-project');
  });

  it('converts a reference no project set too, leaving its numbering to the converter', async () => {
    const toSourceText = vi.fn(englishToOriginal);
    const { result } = renderHook(() => useSourceTextScrRef(PSALM_19_3, undefined, toSourceText));

    await waitFor(() => expect(result.current).toEqual(PSALM_19_4));
    expect(toSourceText).toHaveBeenCalledWith(PSALM_19_3, undefined);
  });

  it('uses the numbers as they are when the conversion fails', async () => {
    const toSourceText = vi.fn(() => Promise.reject(new Error('project still loading')));
    const { result } = renderHook(() =>
      useSourceTextScrRef(PSALM_19_3, 'english-project', toSourceText),
    );

    await waitFor(() => expect(result.current).toEqual(PSALM_19_3));
  });

  it('keeps the last converted verse until the next conversion arrives, and drops a stale one', async () => {
    let resolveFirst: (ref: SerializedVerseRef) => void = () => {};
    const toSourceText = vi
      .fn<(ref: SerializedVerseRef, projectId: string | undefined) => Promise<SerializedVerseRef>>()
      .mockImplementationOnce(() => Promise.resolve(PSALM_19_4))
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockImplementationOnce(() => Promise.resolve({ ...PSALM_19_4, verseNum: 6 }));
    const { result, rerender } = renderHook(
      ({ scrRef }) => useSourceTextScrRef(scrRef, 'english-project', toSourceText),
      { initialProps: { scrRef: PSALM_19_3 } },
    );
    await waitFor(() => expect(result.current).toEqual(PSALM_19_4));

    rerender({ scrRef: { ...PSALM_19_3, verseNum: 4 } });
    expect(result.current).toEqual(PSALM_19_4);
    rerender({ scrRef: { ...PSALM_19_3, verseNum: 5 } });
    await waitFor(() => expect(result.current?.verseNum).toBe(6));

    await act(async () => resolveFirst({ ...PSALM_19_4, verseNum: 5 }));
    expect(result.current?.verseNum).toBe(6);
  });
});

describe('toProjectScrRef', () => {
  it('converts a Source text verse into the numbering of the project that set the reference', async () => {
    const toProject = vi.fn(() => Promise.resolve(PSALM_19_3));

    expect(await toProjectScrRef(PSALM_19_4, 'english-project', toProject)).toEqual(PSALM_19_3);
    expect(toProject).toHaveBeenCalledWith(PSALM_19_4, 'english-project');
  });

  it('converts for a reference no project set too, leaving its numbering to the converter', async () => {
    const toProject = vi.fn(() => Promise.resolve(PSALM_19_3));

    expect(await toProjectScrRef(PSALM_19_4, undefined, toProject)).toEqual(PSALM_19_3);
    expect(toProject).toHaveBeenCalledWith(PSALM_19_4, undefined);
  });

  it('gives nothing when the conversion fails, so the verse is not labelled with that project', async () => {
    const failing = vi.fn(() => Promise.reject(new Error('no such project')));

    expect(await toProjectScrRef(PSALM_19_4, 'english-project', failing)).toBeUndefined();
  });
});
