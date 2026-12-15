/**
 * Sample project plan: the six stages a chapter goes through, each with its tasks and checks (for
 * the project plan dialog) and with which of the "This verse" tab's sections — and which of their
 * entries — belong to the stage's work (for the tab's stage filter).
 *
 * SAMPLE DATA. A real project plan has its own stages and tasks per book or chapter; this is a
 * small plan that shows the idea. Genesis 1 is being drafted; Exodus 1 and every other chapter is
 * in Study.
 */
import { COMBINED_BOOK, COMBINED_CHAPTER } from '../combined-text.data';

export type VerseSectionId = 'terms' | 'dictionary' | 'comments' | 'checks';

/** Which Biblical terms a stage is about. */
export type TermsRule = 'all' | 'toDo' | 'notFound';
/** Which comments a stage is about. */
export type CommentsRule = 'all' | 'open';
/** Which check results a stage is about. */
export type ChecksRule = 'all' | 'openBasic' | 'open';

/** A section's place in a stage: the rule for its entries and the task it stands for. */
type SectionTask<Rule> = { rule: Rule; task: string };

/** Where a task's "Go to …" leads: a dock tab, by id, or the project editor. */
export type PlanTarget = { tabId: string; label: string } | 'editor';

export type PlanTask = {
  id: string;
  title: string;
  /** One line; the dialog starts it with the chapter's name. */
  description: string;
  isRecommended?: boolean;
  /** Waits on someone else's work: it can't be checked off yet, and doesn't hold the stage. */
  isWaiting?: boolean;
  /** New to the user since they last opened the plan. */
  isNew?: boolean;
  goTo: PlanTarget;
};

export type PlanCheck = {
  id: string;
  name: string;
  count: number;
  isNew?: boolean;
  goTo: PlanTarget;
};

export type PlanStage = {
  id: 'study' | 'draft' | 'teamReview' | 'consultantCheck' | 'communityReview' | 'finalPreparation';
  name: string;
  tasks: readonly PlanTask[];
  checks: readonly PlanCheck[];
  /** The "This verse" sections the stage uses, in its order; one left out is not the stage's work. */
  sections: {
    terms?: SectionTask<TermsRule>;
    dictionary?: SectionTask<'all'>;
    comments?: SectionTask<CommentsRule>;
    checks?: SectionTask<ChecksRule>;
  };
};

// The combined window's dock tabs, by the ids their bets give them.
const SOURCE_LANGUAGE: PlanTarget = {
  tabId: 'combined-exegetical-source-tab',
  label: 'Source language',
};
const DICTIONARY: PlanTarget = { tabId: 'combined-exegetical-dictionary-tab', label: 'Dictionary' };
const BIBLICAL_TERMS: PlanTarget = {
  tabId: 'combined-biblical-terms-tab',
  label: 'Biblical terms',
};
const COMMENTS: PlanTarget = { tabId: 'combined-comments-tab', label: 'Comments' };
const CHECKING: PlanTarget = {
  tabId: 'combined-checking-assistant-tab',
  label: 'Checking Assistant',
};
const VERSION_HISTORY: PlanTarget = {
  tabId: 'combined-version-history-tab',
  label: 'Version history',
};

/** The stages in order. */
export const PLAN_STAGES: readonly PlanStage[] = [
  {
    id: 'study',
    name: 'Study',
    tasks: [
      {
        id: 'study-exegetical',
        title: 'Exegetical study',
        description: 'Work through the Hebrew clause by clause and note what each word means here.',
        isRecommended: true,
        isNew: true,
        goTo: SOURCE_LANGUAGE,
      },
      {
        id: 'study-dictionary',
        title: 'Look up unfamiliar words',
        description: 'Read the dictionary entry and senses of each word you are unsure of.',
        goTo: DICTIONARY,
      },
      {
        id: 'study-terms',
        title: 'Key terms study',
        description: 'Learn the key terms of the chapter and the renderings the project uses.',
        goTo: BIBLICAL_TERMS,
      },
    ],
    checks: [],
    sections: {
      dictionary: { rule: 'all', task: 'Study the source words' },
      terms: { rule: 'all', task: 'Learn the key terms and their renderings' },
      comments: { rule: 'all', task: 'Read the team’s comments' },
    },
  },
  {
    id: 'draft',
    name: 'Draft',
    tasks: [
      {
        id: 'draft-text',
        title: 'Draft the chapter',
        description: 'Write a first draft of every verse, keeping close to the meaning studied.',
        isRecommended: true,
        goTo: 'editor',
      },
      {
        id: 'draft-renderings',
        title: 'Key term renderings',
        description: 'Give each key term a rendering, or approve the guessed ones.',
        isNew: true,
        goTo: BIBLICAL_TERMS,
      },
      {
        id: 'draft-comments',
        title: 'Answer comments',
        description: 'Reply to or resolve the comments assigned to you in this chapter.',
        goTo: COMMENTS,
      },
    ],
    checks: [
      { id: 'draft-basic', name: 'Basic checks', count: 4, isNew: true, goTo: CHECKING },
      { id: 'draft-spelling', name: 'Spelling', count: 2, goTo: 'editor' },
    ],
    sections: {
      terms: { rule: 'toDo', task: 'Renderings missing or still guessed' },
      comments: { rule: 'open', task: 'Comments to do' },
      checks: { rule: 'openBasic', task: 'Basic checks to answer' },
    },
  },
  {
    id: 'teamReview',
    name: 'Team review',
    tasks: [
      {
        id: 'review-exegetical',
        title: 'Exegetical review',
        description:
          'Check the draft against the original meaning: historical, linguistic and literary.',
        isRecommended: true,
        isNew: true,
        goTo: SOURCE_LANGUAGE,
      },
      {
        id: 'review-naturalness',
        title: 'Naturalness review',
        description: 'Read the chapter aloud with a mother-tongue speaker.',
        isWaiting: true,
        goTo: 'editor',
      },
      {
        id: 'review-changes',
        title: 'Review the changes',
        description: 'Go through what changed since the draft was finished.',
        goTo: VERSION_HISTORY,
      },
    ],
    checks: [
      { id: 'review-meaning', name: 'Meaning questions', count: 3, isNew: true, goTo: CHECKING },
      { id: 'review-spelling', name: 'Spelling', count: 1, goTo: 'editor' },
    ],
    sections: {
      checks: { rule: 'open', task: 'Check results to answer' },
      comments: { rule: 'open', task: 'Comments to do' },
      terms: { rule: 'notFound', task: 'Renderings missing or denied' },
    },
  },
  {
    id: 'consultantCheck',
    name: 'Consultant check',
    tasks: [
      {
        id: 'consultant-prepare',
        title: 'Prepare for the consultant',
        description: 'Answer the open comments and make sure every key term has a rendering.',
        isRecommended: true,
        goTo: COMMENTS,
      },
      {
        id: 'consultant-session',
        title: 'Consultant session',
        description: 'Go through the chapter with the consultant and record their questions.',
        isWaiting: true,
        goTo: 'editor',
      },
    ],
    checks: [{ id: 'consultant-terms', name: 'Biblical terms', count: 2, goTo: BIBLICAL_TERMS }],
    sections: {
      comments: { rule: 'all', task: 'Every comment on the verse' },
      terms: { rule: 'all', task: 'Every key term' },
      checks: { rule: 'all', task: 'Every check result' },
      dictionary: { rule: 'all', task: 'The source words' },
    },
  },
  {
    id: 'communityReview',
    name: 'Community review',
    tasks: [
      {
        id: 'community-test',
        title: 'Community testing',
        description: 'Read the chapter with the community and ask what they understood.',
        isRecommended: true,
        goTo: 'editor',
      },
      {
        id: 'community-feedback',
        title: 'Record feedback',
        description: 'Add what the community said as comments on the verses.',
        goTo: COMMENTS,
      },
    ],
    checks: [],
    sections: {
      comments: { rule: 'all', task: 'Feedback and comments' },
      checks: { rule: 'open', task: 'Check results to answer' },
    },
  },
  {
    id: 'finalPreparation',
    name: 'Final preparation',
    tasks: [
      {
        id: 'final-read',
        title: 'Final read-through',
        description: 'Read the whole chapter once more for consistency and typing slips.',
        isRecommended: true,
        goTo: 'editor',
      },
    ],
    checks: [
      { id: 'final-basic', name: 'Basic checks', count: 0, goTo: CHECKING },
      { id: 'final-markers', name: 'Markers', count: 0, goTo: 'editor' },
    ],
    sections: {
      checks: { rule: 'open', task: 'Check results to answer' },
      terms: { rule: 'notFound', task: 'Renderings missing or denied' },
      comments: { rule: 'open', task: 'Comments to do' },
    },
  },
];

/** The books the plan covers, in order, with their chapter counts. */
export const PLAN_BOOKS: readonly { book: string; name: string; chapterCount: number }[] = [
  { book: COMBINED_BOOK, name: 'Genesis', chapterCount: 50 },
  { book: 'EXO', name: 'Exodus', chapterCount: 40 },
];

/**
 * The stage (index into {@link PLAN_STAGES}) a chapter is in when the window opens: Genesis 1 in
 * Draft, every other chapter of the plan's books in Study. Undefined for a book outside the plan.
 */
export function startStageIndex(book: string, chapter: number): number | undefined {
  if (!PLAN_BOOKS.some((planBook) => planBook.book === book)) return undefined;
  return book === COMBINED_BOOK && chapter === COMBINED_CHAPTER ? 1 : 0;
}
