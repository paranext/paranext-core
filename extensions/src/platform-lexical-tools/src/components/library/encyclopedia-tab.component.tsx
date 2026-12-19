import { useState } from 'react';
import type {
  EncyclopediaArticleKey,
  EncyclopediaArticleSummary,
  EncyclopediaContentsItem,
  EncyclopediaGroups,
  EncyclopediaHandbook,
} from 'platform-lexical-tools';
import { Button, Skeleton, ToggleGroup, ToggleGroupItem } from 'platform-bible-react';
import { LanguageStrings } from 'platform-bible-utils';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { libraryString, LibraryStringName } from '../../utils/library-ui.utils';

/** How many summaries a group shows before "Show all" */
export const GROUP_PREVIEW_COUNT = 5;

const GROUPS: { group: keyof EncyclopediaGroups; heading: LibraryStringName }[] = [
  { group: 'word', heading: 'encyclopedia_thisWord' },
  { group: 'verse', heading: 'encyclopedia_thisVerse' },
  { group: 'chapter', heading: 'encyclopedia_thisChapter' },
  { group: 'book', heading: 'encyclopedia_thisBook' },
];

/** The language a lemma's script shows: Greek, or else Hebrew (which Aramaic shares) */
function lemmaLanguage(lemma: string): 'grc' | 'hbo' {
  return /\p{Script=Greek}/u.test(lemma) ? 'grc' : 'hbo';
}

function ArticleSummary({
  summary,
  handbookName,
  onSelect,
}: {
  summary: EncyclopediaArticleSummary;
  handbookName: string;
  onSelect: (key: EncyclopediaArticleKey) => void;
}) {
  return (
    <li>
      <button
        type="button"
        className="tw:flex tw:w-full tw:cursor-pointer tw:items-start tw:gap-2 tw:rounded-md tw:p-1.5 tw:text-start tw:hover:bg-accent"
        onClick={() => onSelect({ handbook: summary.handbook, articleKey: summary.articleKey })}
      >
        {summary.thumbnailUrl ? (
          <img
            src={summary.thumbnailUrl}
            alt=""
            loading="lazy"
            className="tw:size-12 tw:shrink-0 tw:rounded-sm tw:object-cover"
          />
        ) : (
          <span className="tw:size-12 tw:shrink-0 tw:rounded-sm tw:bg-muted" />
        )}
        <span className="tw:flex tw:min-w-0 tw:flex-col">
          <span className="tw:font-medium tw:text-primary">{summary.title}</span>
          <span className="tw:truncate tw:text-xs tw:text-muted-foreground">
            {[handbookName, ...summary.path].join(' › ')}
          </span>
          {summary.lemmas.length > 0 && (
            <span className="tw:text-sm">
              {summary.lemmas.map((lemma, index) => (
                <span key={lemma}>
                  {index > 0 && ', '}
                  <span lang={lemmaLanguage(lemma)}>{lemma}</span>
                </span>
              ))}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

export type EncyclopediaPassageProps = {
  localizedStrings: LanguageStrings;
  handbooks: EncyclopediaHandbook[];
  /** `undefined` while they are being read */
  groups: EncyclopediaGroups | undefined;
  /** The verse, as the user numbers it, for the message when nothing is linked */
  reference: string;
  onSelectArticle: (key: EncyclopediaArticleKey) => void;
};

/**
 * The articles linked to the word and the passage, grouped as This word, This verse, This chapter
 * and This book. Each group shows its first few, with a link to show the rest; an empty group is
 * left out.
 */
export function EncyclopediaPassage({
  localizedStrings,
  handbooks,
  groups,
  reference,
  onSelectArticle,
}: EncyclopediaPassageProps) {
  const [expanded, setExpanded] = useState<Set<keyof EncyclopediaGroups>>(new Set());
  if (!groups) return <Skeleton className="tw:m-3 tw:h-24" />;
  const shortTitles = new Map(handbooks.map((item) => [item.handbook, item.shortTitle]));
  const shownGroups = GROUPS.filter(({ group }) => groups[group].length > 0);
  if (shownGroups.length === 0)
    return (
      <p className="tw:p-3 tw:text-muted-foreground">
        {libraryString(localizedStrings, 'encyclopedia_nothingLinked', { reference })}
      </p>
    );
  return (
    <div className="tw:flex tw:flex-col tw:gap-3 tw:p-2">
      {shownGroups.map(({ group, heading }) => {
        const summaries = groups[group];
        const isExpanded = expanded.has(group);
        const shown = isExpanded ? summaries : summaries.slice(0, GROUP_PREVIEW_COUNT);
        return (
          <section key={group} aria-label={libraryString(localizedStrings, heading)}>
            <h2 className="tw:px-1.5 tw:text-sm tw:font-semibold">
              {libraryString(localizedStrings, heading)}
              <span className="tw:ms-1 tw:text-xs tw:font-normal tw:text-muted-foreground">
                {summaries.length}
              </span>
            </h2>
            <ul>
              {shown.map((summary) => (
                <ArticleSummary
                  key={`${summary.handbook}:${summary.articleKey}`}
                  summary={summary}
                  handbookName={shortTitles.get(summary.handbook) ?? summary.handbook}
                  onSelect={onSelectArticle}
                />
              ))}
            </ul>
            {!isExpanded && summaries.length > GROUP_PREVIEW_COUNT && (
              <Button
                variant="ghost"
                size="sm"
                className="tw:h-auto tw:px-1.5 tw:py-0.5"
                onClick={() => setExpanded(new Set(expanded).add(group))}
              >
                {libraryString(localizedStrings, 'encyclopedia_showAll', {
                  count: summaries.length,
                })}
              </Button>
            )}
          </section>
        );
      })}
    </div>
  );
}

export type EncyclopediaContentsProps = {
  localizedStrings: LanguageStrings;
  handbooks: EncyclopediaHandbook[];
  handbook: string;
  /** The Handbook's articles in contents order; `undefined` while they are being read */
  contents: EncyclopediaContentsItem[] | undefined;
  /** Keys of the articles whose topics are shown */
  openKeys: string[];
  onChangeHandbook: (handbook: string) => void;
  onChangeOpenKeys: (openKeys: string[]) => void;
  onSelectArticle: (key: EncyclopediaArticleKey) => void;
};

/**
 * A Handbook's contents as a tree whose levels open one at a time. A title opens its article; the
 * arrow beside it shows or hides the topics under it.
 */
export function EncyclopediaContents({
  localizedStrings,
  handbooks,
  handbook,
  contents,
  openKeys,
  onChangeHandbook,
  onChangeOpenKeys,
  onSelectArticle,
}: EncyclopediaContentsProps) {
  const parentKeys = new Set((contents ?? []).map((item) => item.parentKey));
  const open = new Set(openKeys);
  // An article shows when every article above it is open
  const byKey = new Map((contents ?? []).map((item) => [item.articleKey, item]));
  const isShown = (item: EncyclopediaContentsItem): boolean => {
    if (!item.parentKey) return true;
    const parent = byKey.get(item.parentKey);
    return open.has(item.parentKey) && (!parent || isShown(parent));
  };
  return (
    <div className="tw:flex tw:flex-col tw:gap-2 tw:p-2">
      <ToggleGroup
        type="single"
        size="sm"
        value={handbook}
        onValueChange={(value) => {
          if (value) onChangeHandbook(value);
        }}
        className="tw:justify-start"
      >
        {handbooks.map((item) => (
          <ToggleGroupItem key={item.handbook} value={item.handbook} title={item.title}>
            {item.shortTitle}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {!contents && <Skeleton className="tw:h-24" />}
      {contents && (
        <ul>
          {contents.filter(isShown).map((item) => {
            const hasTopics = parentKeys.has(item.articleKey);
            const isOpen = open.has(item.articleKey);
            return (
              <li
                key={item.articleKey}
                className="tw:flex tw:items-center tw:gap-1"
                style={{ paddingInlineStart: `${item.depth * 1.25}rem` }}
              >
                {hasTopics ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="tw:size-6"
                    aria-expanded={isOpen}
                    aria-label={libraryString(
                      localizedStrings,
                      isOpen ? 'encyclopedia_hideTopics' : 'encyclopedia_showTopics',
                      { title: item.title },
                    )}
                    onClick={() =>
                      onChangeOpenKeys(
                        isOpen
                          ? openKeys.filter((key) => key !== item.articleKey)
                          : [...openKeys, item.articleKey],
                      )
                    }
                  >
                    {isOpen ? (
                      <ChevronDown className="tw:size-4" />
                    ) : (
                      <ChevronRight className="tw:size-4 tw:rtl:rotate-180" />
                    )}
                  </Button>
                ) : (
                  <span className="tw:size-6 tw:shrink-0" />
                )}
                <button
                  type="button"
                  className="tw:cursor-pointer tw:text-start tw:text-primary tw:underline-offset-2 tw:hover:underline"
                  onClick={() => onSelectArticle({ handbook, articleKey: item.articleKey })}
                >
                  <span className="tw:me-1.5 tw:text-xs tw:text-muted-foreground">
                    {item.articleKey}
                  </span>
                  {item.title}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
