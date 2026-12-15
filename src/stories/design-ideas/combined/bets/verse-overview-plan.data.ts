/**
 * Sample project plan for the "This verse" tab: the stages a chapter goes through and, for each,
 * which of the tab's sections (and which of their items) belong to the work of that stage. The tab
 * opens filtered by the stage the current chapter is in.
 *
 * SAMPLE DATA. A real project plan has its own stages and tasks per book or chapter; this is the
 * smallest plan that shows the idea.
 */
import { COMBINED_CHAPTER } from '../combined-text.data';

export type VerseSectionId = 'terms' | 'dictionary' | 'comments' | 'checks';

/** Which Biblical terms a stage is about. */
export type TermsRule = 'all' | 'toDo' | 'notFound';
/** Which comments a stage is about. */
export type CommentsRule = 'all' | 'open';
/** Which check results a stage is about. */
export type ChecksRule = 'all' | 'openBasic' | 'open';

/** A section's place in a stage: the rule for its items and the task it stands for. */
type SectionTask<Rule> = { rule: Rule; task: string };

export type PlanStage = {
  id: 'study' | 'draft' | 'review' | 'consultantCheck';
  name: string;
  /** The sections the stage uses; a section left out is not part of the stage's work. */
  sections: {
    terms?: SectionTask<TermsRule>;
    dictionary?: SectionTask<'all'>;
    comments?: SectionTask<CommentsRule>;
    checks?: SectionTask<ChecksRule>;
  };
};

/** The stages in order. */
export const PLAN_STAGES: readonly PlanStage[] = [
  {
    id: 'study',
    name: 'Study',
    sections: {
      dictionary: { rule: 'all', task: 'Study the source words' },
      terms: { rule: 'all', task: 'Learn the key terms and their renderings' },
      comments: { rule: 'all', task: 'Read the team’s comments' },
    },
  },
  {
    id: 'draft',
    name: 'Draft',
    sections: {
      terms: { rule: 'toDo', task: 'Renderings missing or still guessed' },
      comments: { rule: 'open', task: 'Comments to do' },
      checks: { rule: 'openBasic', task: 'Basic checks to answer' },
    },
  },
  {
    id: 'review',
    name: 'Review',
    sections: {
      checks: { rule: 'open', task: 'Check results to answer' },
      comments: { rule: 'open', task: 'Comments to do' },
      terms: { rule: 'notFound', task: 'Renderings missing or denied' },
    },
  },
  {
    id: 'consultantCheck',
    name: 'Consultant check',
    sections: {
      comments: { rule: 'all', task: 'Every comment on the verse' },
      terms: { rule: 'all', task: 'Every key term' },
      checks: { rule: 'all', task: 'Every check result' },
      dictionary: { rule: 'all', task: 'The source words' },
    },
  },
];

/** The stage each chapter of Genesis is in: chapter 1 is being drafted, the rest not yet begun. */
export function currentStage(book: string, chapter: number): PlanStage | undefined {
  if (book !== 'GEN') return undefined;
  const id: PlanStage['id'] = chapter === COMBINED_CHAPTER ? 'draft' : 'study';
  return PLAN_STAGES.find((stage) => stage.id === id);
}
