// @vitest-environment jsdom

import '@testing-library/jest-dom';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  makeBuiltInGroupings,
  type ProjectSelectorGrouping,
} from 'platform-bible-react/experimental';
import { MANAGE_BOOKS_PROJECT_SELECTOR_GROUPING_IDS } from '../manage-books.web-view';
import {
  ManageBooksDialog,
  type ManageBooksDialogBookInfo,
  type ManageBooksDialogProject,
  type ManageBooksDialogProps,
  type MutationResult,
} from './manage-books-dialog.component';
import {
  MANAGE_BOOKS_DIALOG_STRING_KEYS,
  type ManageBooksDialogLocalizedStrings,
} from './manage-books-dialog.types';
import { installManageBooksJsdomShims, scrolledElements } from './manage-books-dialog.test-utils';

let uninstallShims: () => void;

beforeAll(() => {
  uninstallShims = installManageBooksJsdomShims();
});

afterAll(() => {
  uninstallShims();
});

const PROJECTS: ManageBooksDialogProject[] = [
  { id: 'WEB', shortName: 'WEB', name: 'World English Bible' },
  { id: 'KJV', shortName: 'KJV', name: 'King James Version' },
];

const BOOKS: Record<string, ManageBooksDialogBookInfo[]> = {
  WEB: [{ id: 'GEN' }],
  KJV: [{ id: 'GEN' }, { id: 'MRK' }],
};

const BOOK_IDS = ['GEN', 'EXO', 'MRK', 'LUK'];

const noopMutation = async (): Promise<MutationResult> => ({
  success: true,
  warnings: [],
  errors: [],
});

/** The dialog with the minimum wiring it needs, plus whatever the test overrides. */
function dialog(props: Partial<ManageBooksDialogProps> = {}) {
  const allProps: ManageBooksDialogProps = {
    open: true,
    projectId: 'WEB',
    bookIds: BOOK_IDS,
    loadProjects: () => PROJECTS,
    loadBooks: (pid: string) => BOOKS[pid] ?? [],
    loadVersification: async () => '4',
    onCreateBooks: noopMutation,
    onDeleteBooks: noopMutation,
    onCopyBooks: noopMutation,
    onImportBooks: noopMutation,
    ...props,
  };
  return <ManageBooksDialog {...allProps} />;
}

/** The sidebar row for a section is marked `data-active="true"` when that section is open. */
const isSectionActive = (sectionId: string) =>
  screen.getByTestId(`manage-books-sidebar-section-${sectionId}`).getAttribute('data-active') ===
  'true';

/** Book pills are `<li data-book="XXX" aria-selected>` inside the grid. */
const isBookSelected = (container: HTMLElement, book: string) =>
  container.querySelector(`[data-book="${book}"]`)?.getAttribute('aria-selected') === 'true';

describe('ManageBooksDialog launch parameters', () => {
  it('opens on the launched section with the launched books selected', async () => {
    const { container } = render(
      dialog({ initialSection: 'create', initialSelectedBooks: ['MRK'] }),
    );

    await waitFor(() => expect(isSectionActive('create')).toBe(true));
    expect(isBookSelected(container, 'MRK')).toBe(true);
  });

  it('scrolls the launched book into view', async () => {
    const { container } = render(
      dialog({ initialSection: 'create', initialSelectedBooks: ['MRK'] }),
    );

    await waitFor(() => expect(isSectionActive('create')).toBe(true));
    // Assert WHICH element scrolled, not merely that something did — see `scrolledElements`.
    await waitFor(() =>
      expect(scrolledElements()).toContain(container.querySelector('[data-book="MRK"]')),
    );
  });

  it('leaves Apply usable on a create-missing-book launch', async () => {
    render(dialog({ initialSection: 'create', initialSelectedBooks: ['MRK'] }));

    await waitFor(() => expect(isSectionActive('create')).toBe(true));

    // The launch pre-ticks a book, so the user's next click should be the footer action. The default
    // create method ("create based on" a reference project) has no reference selected yet and is
    // excluded from `canApply`, which would hand them a greyed-out button with nothing saying what is
    // missing. The footer label itself is the tell: it counts the books only while `canApply` holds,
    // and degrades to a bare "Create" otherwise.
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /create 1 book in WEB/i })).toBeEnabled(),
    );
  });

  it('applies a new launch on the remount that a relaunch actually causes', async () => {
    const first = render(dialog({ initialSection: 'create', initialSelectedBooks: ['MRK'] }));
    await waitFor(() => expect(isSectionActive('create')).toBe(true));

    // A relaunch onto an already-open dialog reaches this component as a REMOUNT, not a re-render:
    // `reloadWebView` re-runs the provider's `getWebView`, whose regenerated per-call nonce changes the
    // generated web view `content`, so the iframe's `srcDoc` changes and the React root is destroyed
    // and recreated. Unmount-then-mount is therefore the faithful simulation; a `rerender` would
    // certify a path production never takes.
    first.unmount();

    const { container } = render(
      dialog({ initialSection: 'delete', initialSelectedBooks: ['GEN'] }),
    );

    await waitFor(() => expect(isSectionActive('delete')).toBe(true));
    expect(isBookSelected(container, 'GEN')).toBe(true);
  });

  it('ignores a launch parameter change that arrives without a remount', async () => {
    const { container, rerender } = render(
      dialog({ initialSection: 'create', initialSelectedBooks: ['MRK'] }),
    );

    await waitFor(() => expect(isSectionActive('create')).toBe(true));

    // The user adds a second book to the launched selection.
    await userEvent.click(screen.getByRole('button', { name: 'Select Exodus' }));
    expect(isBookSelected(container, 'EXO')).toBe(true);

    // Launch parameters are mount-only ON PURPOSE. A plain prop change is not a relaunch, so honoring
    // it here would let a stale launch value yank the user out of the section they navigated to and
    // discard the selection they just made.
    await act(async () => {
      rerender(dialog({ initialSection: 'delete', initialSelectedBooks: ['GEN'] }));
    });

    expect(isSectionActive('create')).toBe(true);
    expect(isBookSelected(container, 'EXO')).toBe(true);
  });
});

describe('ManageBooksDialog project pickers', () => {
  // Built the way the web view builds it, so the order these tests pin is the order users see.
  // Hand-listing the descriptors would pin an order the wiring layer never produces.
  const WIRING_GROUPINGS: ProjectSelectorGrouping[] = makeBuiltInGroupings().filter((grouping) =>
    MANAGE_BOOKS_PROJECT_SELECTOR_GROUPING_IDS.includes(grouping.id),
  );

  // `projectId` ('WEB') is the dialog's own project and is excluded from the "other projects" the
  // Based-on picker lists, so two MORE projects are needed to produce two versification buckets.
  const VERSIFIED_PROJECTS: ManageBooksDialogProject[] = [
    { id: 'WEB', shortName: 'WEB', name: 'World English Bible', versificationId: '4' },
    { id: 'VUL', shortName: 'VUL', name: 'Vulgate', versificationId: '3' },
    { id: 'KJV', shortName: 'KJV', name: 'King James Version', versificationId: '4' },
  ];

  const setupUser = () => userEvent.setup({ pointerEventsCheck: 0 });

  /** Grouping options the open group-by menu offers, in order, by visible label. */
  const groupingChoices = () =>
    screen.getAllByRole('menuitemradio').map((item) => item.textContent?.trim());

  /**
   * Opens a picker, then the group-by menu inside that picker's own popover.
   *
   * The dialog has a second "Group by" control — the book grid's toggle group — so the trigger is
   * found within the popover rather than anywhere in the document.
   */
  async function openGroupingMenu(user: ReturnType<typeof setupUser>, trigger: HTMLElement) {
    await user.click(trigger);
    const popover = await screen.findByRole('dialog');
    await user.click(await within(popover).findByRole('button', { name: 'Group by' }));
  }

  it('offers the sidebar picker every grouping the wiring layer supplies', async () => {
    const user = setupUser();
    render(dialog({ projectSelectorGroupings: WIRING_GROUPINGS }));

    const rail = await screen.findByTestId('manage-books-sidebar-project-trigger');
    // The rail trigger stays disabled until the project list loads, which would swallow a click.
    await waitFor(() => expect(within(rail).getByRole('combobox')).toBeEnabled());
    await openGroupingMenu(user, within(rail).getByRole('combobox'));

    await waitFor(() =>
      expect(groupingChoices()).toEqual(['None', 'Open tabs', 'Last used', 'Type']),
    );
  });

  it('narrows the copy source picker to the groupings its rows carry data for', async () => {
    const user = setupUser();
    render(dialog({ initialSection: 'copy', projectSelectorGroupings: WIRING_GROUPINGS }));

    // The picker renders only after projects load, which is later than the section becoming
    // active — waiting on the section flag alone would race the query below.
    await openGroupingMenu(user, await screen.findByRole('combobox', { name: 'Select project' }));

    // MANAGE_BOOKS_COPY_FROM_GROUPING_IDS is an allow-list narrower than the list the wiring layer
    // hands the dialog: the Copy "From" rows drop `lastUsedAt`, so offering "Last used" would
    // bucket every row under one heading. The absence of 'Last used' is the load-bearing half.
    await waitFor(() => expect(groupingChoices()).toEqual(['None', 'Open tabs', 'Type']));
  });

  it('shows a text whose license restricts it in the create reference picker, but not as a choice', async () => {
    const user = setupUser();
    const reason = 'Licensing prohibits using this text as a base.';
    render(
      dialog({
        initialSection: 'create',
        loadProjects: () => [
          ...VERSIFIED_PROJECTS,
          {
            id: 'NIV11',
            shortName: 'NIV11',
            name: 'New International Version 2011',
            versificationId: '4',
            isRestrictedAsBase: true,
          },
        ],
        localizedStrings: {
          '%restrictedModelOrBaseText_disabledReason%': reason,
        },
      }),
    );

    await waitFor(() => expect(isSectionActive('create')).toBe(true));
    const reference = await screen.findByTestId('manage-books-create-reference-trigger');
    await user.click(within(reference).getByRole('combobox'));

    const options = await screen.findAllByRole('option');
    const niv = options.find((option) => option.textContent?.includes('NIV11'));
    const kjv = options.find((option) => option.textContent?.includes('KJV'));
    if (!niv || !kjv) throw new Error('Expected both projects in the picker');
    expect(niv).toHaveAttribute('aria-disabled', 'true');
    expect(kjv).not.toHaveAttribute('aria-disabled', 'true');

    // The picker explains a disabled row in its tooltip
    await user.hover(niv);
    expect((await screen.findAllByText(reason)).length).toBeGreaterThan(0);
  });

  it('locks the create reference picker to versification with no way to regroup it', async () => {
    const user = setupUser();
    render(
      dialog({
        initialSection: 'create',
        loadProjects: () => VERSIFIED_PROJECTS,
        projectSelectorGroupings: WIRING_GROUPINGS,
      }),
    );

    await waitFor(() => expect(isSectionActive('create')).toBe(true));
    const reference = await screen.findByTestId('manage-books-create-reference-trigger');
    await user.click(within(reference).getByRole('combobox'));

    // Versification is the only axis worth switching to here, so the picker passes it as the sole
    // grouping — which locks the list to it and drops the group-by affordance rather than
    // exposing an inert one-item toggle.
    await waitFor(() => expect(screen.getByText('English versification')).toBeInTheDocument());
    expect(screen.getByText('Vulgate versification')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Group by' })).not.toBeInTheDocument();
  });
});

describe('ManageBooksDialog header subtitle', () => {
  /**
   * The subtitle is gated on `useIsNarrow`, which measures the dialog root against a 448px
   * breakpoint. jsdom has no layout, so every element reports width 0 and the dialog renders in its
   * collapsed form with the subtitle hidden — the line under test never mounts. Report a width past
   * the breakpoint for these tests only; widening it globally would change how the other suites in
   * this file render.
   */
  let wideRect: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    wideRect = vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(0, 0, 900, 600));
  });

  afterEach(() => {
    wideRect.mockRestore();
  });

  /**
   * The `PROJECTS` fixture above carries no `fullName`, so it exercises only the short-name-alone
   * branch. These spell out the three field combinations the project label has to tell apart.
   */
  const withNames = (shortName: string, fullName?: string): ManageBooksDialogProject[] => [
    { id: 'WEB', shortName, name: shortName, fullName },
  ];

  /** The subtitle is the only line reading "{n} books in …"; it renders once projects have loaded. */
  const subtitle = () => screen.findByText(/books in/i);

  /**
   * The subtitle's text with the bidi isolates stripped. The name is interpolated into a sentence,
   * so it travels wrapped in `isolateBidi`; these assertions are about the name's ORDER and
   * punctuation, and the isolates are pinned separately below.
   */
  const subtitleText = async () =>
    ((await subtitle()).textContent ?? '').replaceAll('\u2068', '').replaceAll('\u2069', '');

  it('leads the project label with the short name', async () => {
    render(dialog({ loadProjects: () => withNames('WEB', 'World English Bible') }));

    // Asserted as one ordered string rather than two `toContain`s: the point of the shared helper is
    // the ORDER, and a long-name-first label contains both names just as happily.
    expect(await subtitleText()).toContain('books in WEB - World English Bible');
  });

  it('isolates the project name so it cannot reorder the sentence around it', async () => {
    render(dialog({ loadProjects: () => withNames('WEB', 'World English Bible') }));

    // A right-to-left name dropped bare into this template pulls the surrounding punctuation into
    // its own directional run. `dir="auto"` cannot fix an interpolated name — it reads the
    // SENTENCE's first strong character — so the isolate has to travel inside the string.
    expect((await subtitle()).textContent).toContain('\u2068WEB - World English Bible\u2069');
  });

  it('shows the short name alone when the project carries no full name', async () => {
    render(dialog({ loadProjects: () => withNames('WEB') }));

    // No dangling separator — `formatProjectName` drops it along with the absent field.
    expect(await subtitleText()).toMatch(/books in WEB \u22c5/);
  });

  it('does not repeat a full name that equals the short name', async () => {
    render(dialog({ loadProjects: () => withNames('WEB', 'WEB') }));

    // The `fullName === shortName` de-dup, asserted at the consumer rather than only in the helper's
    // units: a consumer that stopped routing through the helper would render "WEB - WEB" while the
    // helper's own tests stayed green.
    const text = await subtitleText();
    expect(text).not.toContain('WEB - WEB');
    // Positive control — without it this passes just as happily against a subtitle that never
    // rendered a project label at all.
    expect(text).toMatch(/books in WEB \u22c5/);
  });
});

describe('ManageBooksDialog project pickers — dialog strings unresolved', () => {
  // What `useLocalizedStrings` actually hands a web view before strings load, and permanently if
  // the localization provider errors: every key seeded as its own value. Those are defined
  // strings, so the dialog's `t()` helper has to judge them rather than rely on `??`.
  const UNRESOLVED_STRINGS: ManageBooksDialogLocalizedStrings = Object.fromEntries(
    MANAGE_BOOKS_DIALOG_STRING_KEYS.map((key) => [key, key]),
  );

  const setupUser = () => userEvent.setup({ pointerEventsCheck: 0 });

  it("keeps each picker's own English rather than the picker's generic default", async () => {
    render(dialog({ initialSection: 'copy', localizedStrings: UNRESOLVED_STRINGS }));

    // Distinct names matter as much as correct ones: without the dialog's own fallbacks both
    // comboboxes resolve to ProjectSelector's identical 'Projects & resources'.
    const rail = await screen.findByTestId('manage-books-sidebar-project-trigger');
    await waitFor(() => expect(within(rail).getByRole('combobox')).toBeEnabled());
    expect(within(rail).getByRole('combobox')).toHaveAccessibleName('Project');
    // The rail shows its placeholder until the active project lands in the loaded list. That
    // placeholder is a dialog-owned fallback too, so it must be English rather than a raw key.
    expect(within(rail).getByRole('combobox')).toHaveTextContent('Select project');

    expect(await screen.findByRole('combobox', { name: 'Select project' })).toBeInTheDocument();
  });

  it('renders no raw localization key in the copy source picker, trigger or popover', async () => {
    const user = setupUser();
    render(dialog({ initialSection: 'copy', localizedStrings: UNRESOLVED_STRINGS }));

    // Any `%…%` key, whatever its prefix — a sweep narrowed to `%manageBooks_` would miss the
    // shared `%projectSelector_*%` block the popover also renders.
    const RAW_KEY = /%[^%\s]+%/;
    await user.click(await screen.findByRole('combobox', { name: 'Select project' }));
    const popover = await screen.findByRole('dialog');

    expect(within(popover).queryAllByText(RAW_KEY)).toHaveLength(0);
    expect(within(popover).queryAllByPlaceholderText(RAW_KEY)).toHaveLength(0);
  });
});

describe('ManageBooksDialog entries that are not yet available', () => {
  // Each entry's current key maps to a sentinel, and the "coming soon" key it replaced to another,
  // so these tests tell a switched key apart from an English fallback that merely reads right.
  const STRINGS: ManageBooksDialogLocalizedStrings = Object.fromEntries([
    ['%manageBooks_view_disabledStub_notYetAvailable_2%', 'Toolbar entry is not yet available'],
    ['%manageBooks_progressTracking_notYetAvailable_2%', 'Progress tracking is not yet available'],
    ['%manageBooks_bookNames_notYetAvailable_2%', 'Book names is not yet available'],
    ['%manageBooks_view_disabledStub_notYetAvailable%', 'Toolbar entry coming soon'],
    ['%manageBooks_progressTracking_notYetAvailable%', 'Progress tracking coming soon'],
    ['%manageBooks_bookNames_notYetAvailable%', 'Book names coming soon'],
  ]);

  const setupUser = () => userEvent.setup({ pointerEventsCheck: 0 });

  it.each(['Project canons…', 'Registry', 'Compare versions…'])(
    'describes the disabled %s toolbar button as not yet available',
    async (name) => {
      render(dialog({ localizedStrings: STRINGS }));

      const button = await screen.findByRole('button', { name });
      expect(button).toBeDisabled();
      expect(button).toHaveAccessibleDescription('Toolbar entry is not yet available');
      expect(screen.queryByText(/coming soon/i)).toBeNull();
    },
  );

  it.each([
    ['progress-tracking', 'Progress tracking is not yet available'],
    ['book-names', 'Book names is not yet available'],
  ])('explains the disabled %s sidebar row as not yet available', async (sectionId, message) => {
    const user = setupUser();
    render(dialog({ localizedStrings: STRINGS }));

    const row = await screen.findByTestId(`manage-books-sidebar-section-${sectionId}`);
    expect(row).toBeDisabled();
    // The tooltip hangs off a wrapper, because a disabled button receives no pointer events.
    const tooltipTrigger = row.parentElement;
    if (!tooltipTrigger) throw new Error(`The ${sectionId} row has no tooltip wrapper`);
    await user.hover(tooltipTrigger);

    // Radix renders the text twice (visible and a hidden `role="tooltip"` copy), so read the role.
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent(message);
    expect(tooltip).not.toHaveTextContent(/coming soon/i);
  });
});

describe('ManageBooksDialog delete confirmation', () => {
  const ASKS = [
    { books: ['GEN'], isSharedProject: false },
    { books: ['GEN'], isSharedProject: true },
    { books: ['GEN', 'MRK'], isSharedProject: false },
    { books: ['GEN', 'MRK'], isSharedProject: true },
  ];

  it.each(
    ASKS.flatMap((ask) => [
      { ...ask, canBringBooksBack: true },
      { ...ask, canBringBooksBack: false },
    ]),
  )(
    'says whether the books can come back: $books, shared $isSharedProject, $canBringBooksBack',
    async ({ books, isSharedProject, canBringBooksBack }) => {
      const user = userEvent.setup({ pointerEventsCheck: 0 });
      render(
        dialog({
          projectId: 'KJV',
          initialSection: 'delete',
          initialSelectedBooks: books,
          isSharedProject,
          canBringBooksBack,
        }),
      );
      await waitFor(() => expect(isSectionActive('delete')).toBe(true));
      const footerDelete = () => screen.getByRole('button', { name: /^Delete \d/ });
      await waitFor(() => expect(footerDelete()).toBeEnabled());
      await user.click(footerDelete());

      const prompt = await screen.findByRole('alertdialog');
      const comesBack = 'You can bring them back from Version history.';
      const isGone = 'This cannot be undone.';
      expect(prompt).toHaveTextContent(canBringBooksBack ? comesBack : isGone);
      expect(prompt).not.toHaveTextContent(canBringBooksBack ? isGone : comesBack);
      expect(prompt).toHaveTextContent(
        books.length === 1 ? '1 book(s) will be deleted from' : 'All books will be deleted from',
      );
      if (isSharedProject) expect(prompt).toHaveTextContent('deleted for all users');
      else expect(prompt).not.toHaveTextContent('all users');
    },
  );
});

describe('ManageBooksDialog when the backend refuses to change books', () => {
  const REFUSAL = 'No book was changed because a version of the project could not be saved first.';

  it('says why, and leaves the books and the selection ready for another try', async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    // PAPI rejects with a plain object, not an Error
    const onDeleteBooks = vi.fn().mockRejectedValue({ message: REFUSAL });
    const onMutationResult = vi.fn();
    const { container } = render(
      dialog({
        initialSection: 'delete',
        initialSelectedBooks: ['GEN'],
        onDeleteBooks,
        onMutationResult,
      }),
    );
    await waitFor(() => expect(isSectionActive('delete')).toBe(true));
    const footerDelete = () => screen.getByRole('button', { name: /^Delete \d/ });
    await waitFor(() => expect(footerDelete()).toBeEnabled());

    await user.click(footerDelete());
    const prompt = await screen.findByRole('alertdialog');
    await user.click(within(prompt).getByRole('button', { name: 'Delete' }));

    await waitFor(() =>
      expect(onMutationResult).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          errors: [expect.objectContaining({ level: 'error', text: REFUSAL })],
        }),
      ),
    );
    await waitFor(() => expect(footerDelete()).toBeEnabled());
    expect(onDeleteBooks).toHaveBeenCalledTimes(1);
    expect(isBookSelected(container, 'GEN')).toBe(true);
  });
});
