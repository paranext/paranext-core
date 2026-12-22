/**
 * Only HPB (`p-nnb`) has sample text and tool data. Another project the title bar's picker opens
 * gets its own layout around the editor, and here an empty chapter in the editor and an empty tool
 * tab. HPB's editor and tool tabs stay mounted while hidden, so switching back finds them as left.
 */
import type { ReactNode } from 'react';
import { useCurrentProjectId, useCurrentProjectShortName } from '../unified-designs.stories';
import { useCombinedEditor } from './combined-editor.context';
import { bookInfo } from './combined-text.data';

/** The sample project, HPB, whose text and tool data the sketch has. */
const SAMPLE_PROJECT_ID = 'p-nnb';

const STRINGS = {
  noTextYet: (project: string, chapter: string) => `${project} has no text in ${chapter} yet.`,
  noToolData: (project: string) =>
    `No sample data for ${project} in this tab. Only HPB has sample data in this sketch.`,
};

/** `children` while HPB is open; otherwise `other`, with `children` kept mounted out of sight. */
function SampleProjectOnly({ children, other }: { children: ReactNode; other: ReactNode }) {
  const isSampleProject = useCurrentProjectId() === SAMPLE_PROJECT_ID;
  return (
    <>
      <div className={isSampleProject ? 'tw:contents' : 'tw:hidden'}>{children}</div>
      {!isSampleProject && other}
    </>
  );
}

/** Another project's chapter: its heading, and that it has no text yet. */
function EmptyProjectChapter() {
  const shortName = useCurrentProjectShortName() ?? '';
  const { location } = useCombinedEditor();
  const bookName = bookInfo(location.book)?.name ?? location.book;
  return (
    <div className="tw:flex-1 tw:overflow-auto">
      <div className="tw:mx-auto tw:max-w-[42rem] tw:px-6 tw:py-4 tw:font-serif tw:leading-7">
        <h3 className="tw:mb-2 tw:text-center tw:text-lg tw:font-semibold">{bookName}</h3>
        <div className="tw:mb-2 tw:text-3xl tw:font-semibold">{location.chapter}</div>
        <p className="tw:py-8 tw:text-center tw:font-sans tw:text-sm tw:text-muted-foreground">
          {STRINGS.noTextYet(shortName, `${bookName} ${location.chapter}`)}
        </p>
      </div>
    </div>
  );
}

/** The project editor's body: HPB's text, or another project's empty chapter. */
export function ProjectScopedEditorBody({ children }: { children: ReactNode }) {
  return <SampleProjectOnly other={<EmptyProjectChapter />}>{children}</SampleProjectOnly>;
}

/** A tool tab's content for HPB; another project's tab has no sample data. */
export function ProjectScopedToolTab({ children }: { children: ReactNode }) {
  const shortName = useCurrentProjectShortName() ?? '';
  return (
    <SampleProjectOnly
      other={
        <p className="tw:px-6 tw:py-8 tw:text-center tw:text-sm tw:text-muted-foreground">
          {STRINGS.noToolData(shortName)}
        </p>
      }
    >
      {children}
    </SampleProjectOnly>
  );
}
