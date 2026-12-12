/*
 * Home for the "Pickers list only what you add" design idea (see `picker-list-concept.ts`), opened
 * from a Simple resource picker. It is its own component rather than a mode of `HomeUnified`: it
 * keeps the picker list instead of opening anything, so each row ends with a checkbox for the list,
 * and the type filters are fixed to the picker's types and not shown. Get resources stays
 * `HomeUnified`'s, which the caller opens.
 */
import { BookOpen, ChevronDown, ChevronRight, Plus, Star } from 'lucide-react';
import {
  Badge,
  Button,
  CardTitle,
  Checkbox,
  cn,
  Label,
  SearchBar,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from 'platform-bible-react';
import { hasDistinctFullName } from 'platform-bible-utils';
import { Fragment, ReactNode, useCallback, useMemo, useState } from 'react';
import {
  isShownByProjectResourceFilter,
  ProjectResourceFilter,
  ProjectResourceFilterOption,
  ProjectResourceFilterValue,
} from '../../../extensions/src/platform-get-resources/src/project-resource-filter.component';
import type {
  RowUseAction,
  UnifiedItem,
  UnifiedItemAction,
  UnifiedItemType,
} from './home-unified.component';
import { compareByTypeStatusName } from './home-unified.component';
import { ColumnCheckCount } from './column-check-count.component';
import { ParatextProjectLogo } from './paratext-project-logo.component';
import { resourceTypeIcon } from './resource-type-icon';

const STRINGS = {
  searchPlaceholder: 'Search projects & resources by name, language, or type',
  getResources: 'Get resources',
  filterAll: 'All',
  filterByValue: 'Filter by: {filter}',
  filterParatextProjects: 'Paratext projects',
  filterResources: 'Resources',
  columnShortName: 'Short name',
  columnFullName: 'Full name',
  columnLanguage: 'Language',
  columnType: 'Type',
  columnAction: 'Action',
  columnInPicker: 'In picker',
  listCheckboxLabel: 'List {name} in the picker',
  sync: 'Sync',
  update: 'Update',
  get: 'Get',
  install: 'Install',
  noResults: 'No projects or resources match your filters.',
  clearFiltersToShowAll: 'Clear filters to show all',
  sectionTeam: 'Team texts',
  teamTextsBadge: 'Can only be changed by the project admin',
  sectionOtherTexts: 'Other texts',
  close: 'Close',
};

const TYPE_LABEL: Record<UnifiedItemType, string> = {
  Project: 'Project',
  ScriptureResource: 'Bible text',
  CommentaryResource: 'Commentary',
  EnhancedResource: 'Enhanced Resource',
  SourceLanguageResource: 'Source Language',
  DictionaryResource: 'Dictionary',
  XmlResource: 'XML Resource',
};

function ParatextProjectsFilterIcon({ className }: { className?: string }) {
  return <ParatextProjectLogo isEditable className={className} />;
}

const SCOPE_OPTIONS: ProjectResourceFilterOption[] = [
  {
    key: 'paratextProject',
    label: STRINGS.filterParatextProjects,
    icon: ParatextProjectsFilterIcon,
  },
  { key: 'resource', label: STRINGS.filterResources, icon: BookOpen },
];

const isOnThisComputer = (item: UnifiedItem) => item.status.startsWith('installed');

function ItemIcon({ item }: { item: UnifiedItem }) {
  if (item.type === 'Project')
    return <ParatextProjectLogo isEditable={!item.isReadOnly} size={16} />;
  const Icon = resourceTypeIcon(item.type);
  return <Icon className="tw:shrink-0" size={16} aria-hidden />;
}

/**
 * The short name, with the full name, language, type and `note` in its tooltip, as in Home; a
 * `note` also puts a star after the name.
 */
function NameWithDetails({ item, note }: { item: UnifiedItem; note?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" className="tw:flex tw:items-center tw:gap-2 tw:text-start">
          <ItemIcon item={item} />
          <span className="tw:font-medium">{item.shortName}</span>
          {note && <Star size={14} className="tw:shrink-0" aria-label={note} />}
        </button>
      </TooltipTrigger>
      {/* Capped to the room beside the trigger, so a long full name wraps rather than clipping;
          the arrow centered on the row, as in Home. */}
      <TooltipContent
        side="right"
        className="tw:max-w-(--radix-tooltip-content-available-width)"
        arrowClassName="tw:translate-y-[calc(-50%-1px)]"
      >
        <div className="tw:flex tw:flex-col tw:gap-0.5">
          {hasDistinctFullName(item) && (
            <div className="tw:font-bold tw:wrap-anywhere">{item.fullName}</div>
          )}
          <div>{item.language}</div>
          {/* The tooltip is inverted, so its caption dims the tooltip's own text color. */}
          <div className="tw:text-background/80">{TYPE_LABEL[item.type]}</div>
          {note && (
            <div className="tw:flex tw:items-center tw:gap-1.5">
              <Star size={14} className="tw:shrink-0" aria-hidden />
              {note}
            </div>
          )}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

/** A button with a tooltip, which a disabled button would not show. */
function WithTooltip({ tooltip, children }: { tooltip?: string; children: ReactNode }) {
  if (!tooltip) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="tw:inline-flex">{children}</span>
      </TooltipTrigger>
      <TooltipContent side="top">{tooltip}</TooltipContent>
    </Tooltip>
  );
}

export type PickerListHomeViewProps = {
  /** "Select Bibles for the picker" and the like, after the picker's footer row that opens it. */
  title: string;
  items: UnifiedItem[];
  inFlightIds: readonly string[];
  /** The types the picker lists, the only ones shown; every type when empty. */
  types: readonly UnifiedItemType[];
  isListed: (item: UnifiedItem) => boolean;
  onToggleListed: (item: UnifiedItem) => void;
  /** Rows that stay as they are on the list, such as the team's texts: disabled, checked or not. */
  isLocked: (item: UnifiedItem) => boolean;
  /**
   * Rows that can never go on the list, such as the current project, listed first in this order (at
   * the top of Team texts with a team layout) with a star after their name, `note` in its tooltip,
   * and a disabled checkbox.
   */
  pinnedRows: readonly { id: string; note: string }[];
  /**
   * While the picker has nothing listed: the panel's own action, in an Action column at the end of
   * each usable row.
   */
  pickAction?: RowUseAction;
  /** Sync and Update, before the name, and Get and Install, in the checkbox's place. */
  onItemAction: (item: UnifiedItem, action: UnifiedItemAction) => void;
  onGetResources: () => void;
  onClose: () => void;
  /**
   * How many texts the picker lists, in the footer's end: `label`, then a checkmark under the
   * checkboxes' column, then `count`.
   */
  selectedCount: { label: string; count: number };
  /**
   * The current project, when it has a team layout: the rows after the pinned ones are then grouped
   * as the picker groups them, into its team resources (projects too), other resources and
   * projects.
   */
  teamLayoutProject?: Pick<UnifiedItem, 'id'>;
};

export function PickerListHomeView({
  title,
  items,
  inFlightIds,
  types,
  isListed,
  onToggleListed,
  isLocked,
  pinnedRows,
  pickAction,
  onItemAction,
  onGetResources,
  onClose,
  selectedCount,
  teamLayoutProject,
}: PickerListHomeViewProps) {
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<ProjectResourceFilterValue>('all');
  // Groups the user collapsed; a search shows every group open. Team texts start collapsed: the
  // project's administrator sets them, so there is nothing to change there.
  const [collapsedKeys, setCollapsedKeys] = useState<ReadonlySet<string>>(() => new Set(['team']));
  const isSearching = search.trim() !== '';
  const toggleCollapsed = (key: string) =>
    setCollapsedKeys((keys) => {
      const next = new Set(keys);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  // Projects and resources to tell apart only where the picker lists both.
  const hasScopeFilter =
    types.length === 0 || (types.includes('Project') && types.some((type) => type !== 'Project'));

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const pinnedRank = (item: UnifiedItem) => {
      const index = pinnedRows.findIndex((row) => row.id === item.id);
      return index < 0 ? pinnedRows.length : index;
    };
    return items
      .filter(
        (item) =>
          !item.isHidden &&
          // Resources not on this computer are Get resources' to list.
          item.status !== 'dblNotInstalled' &&
          (types.length === 0 || types.includes(item.type)) &&
          (!hasScopeFilter || isShownByProjectResourceFilter(scope, item.type !== 'Project')) &&
          (!needle ||
            [item.shortName, item.fullName, item.language, TYPE_LABEL[item.type]]
              .join(' ')
              .toLowerCase()
              .includes(needle)),
      )
      .sort(
        (a, b) =>
          // After the pinned rows, as Home sorts by type, but resources before projects.
          pinnedRank(a) - pinnedRank(b) || compareByTypeStatusName(a, b, true),
      );
  }, [items, types, hasScopeFilter, scope, search, pinnedRows]);
  // The pinned rows lead: at the top of the team layout's Team texts, or, without one, before the
  // rest of the list, with no heading.
  const sections = useMemo(() => {
    const isPinned = (item: UnifiedItem) => pinnedRows.some((row) => row.id === item.id);
    const pinned = rows.filter(isPinned);
    const rest = rows.filter((item) => !isPinned(item));
    const sectionsOf: { key: string; heading?: string; badge?: string; rows: UnifiedItem[] }[] =
      teamLayoutProject
        ? (() => {
            const isTeam = (item: UnifiedItem) =>
              item.teamProjectIds?.includes(teamLayoutProject.id) ?? false;
            return [
              {
                key: 'team',
                heading: STRINGS.sectionTeam,
                badge: STRINGS.teamTextsBadge,
                rows: [...pinned, ...rest.filter(isTeam)],
              },
              {
                key: 'otherTexts',
                heading: STRINGS.sectionOtherTexts,
                rows: rest.filter((item) => !isTeam(item)),
              },
            ];
          })()
        : [
            { key: 'pinned', rows: pinned },
            { key: 'all', rows: rest },
          ];
    return sectionsOf.filter((section) => section.rows.length > 0);
  }, [rows, pinnedRows, teamLayoutProject]);

  // The checkboxes' column, under which the footer's checkmark sits.
  const [checkboxHead, setCheckboxHead] = useState<HTMLTableCellElement>();
  const checkboxHeadRef = useCallback(
    (element: HTMLTableCellElement | null) => setCheckboxHead(element ?? undefined),
    [],
  );

  // Sync and Update lead the row, before the name, as in Home.
  const leadingKind = (item: UnifiedItem) => {
    switch (item.status) {
      case 'installedNeedsSync':
        return { kind: 'sync' as const, label: STRINGS.sync };
      case 'installedNeedsUpdate':
        return { kind: 'update' as const, label: STRINGS.update };
      default:
        return undefined;
    }
  };
  const hasLeadingSlot = rows.some((item) => leadingKind(item) !== undefined);

  const renderLeadingButton = (item: UnifiedItem) => {
    const leading = leadingKind(item);
    if (!leading) return undefined;
    const isInFlight = inFlightIds.includes(item.id);
    return (
      <Button
        size="sm"
        className="tw:h-6 tw:px-2"
        disabled={isInFlight}
        onClick={() => onItemAction(item, { kind: leading.kind })}
      >
        {isInFlight ? <Spinner className="tw:h-4" /> : leading.label}
      </Button>
    );
  };

  // In the checkbox's place on a row not on this computer: what is got joins the list.
  const renderGetButton = (item: UnifiedItem) => {
    if (inFlightIds.includes(item.id)) return <Spinner className="tw:h-4" />;
    const kind = item.status === 'dblNotInstalled' ? 'install' : 'get';
    return (
      <Button size="sm" className="tw:h-6 tw:px-2" onClick={() => onItemAction(item, { kind })}>
        {kind === 'install' ? STRINGS.install : STRINGS.get}
      </Button>
    );
  };

  // Only while Home picks for the panel: its action, at the end of the row.
  const renderPickAction = (item: UnifiedItem, note: string | undefined) => {
    if (!pickAction || note !== undefined || !isOnThisComputer(item)) return undefined;
    const isUsable = pickAction.isUsable?.(item) ?? true;
    const isUsed = isUsable && (pickAction.isUsed?.(item) ?? false);
    return (
      <WithTooltip tooltip={pickAction.tooltip}>
        <Button
          size="sm"
          className="tw:h-7"
          disabled={!isUsable || isUsed}
          onClick={() => pickAction.onUse(item)}
        >
          {isUsed ? (pickAction.usedLabel ?? pickAction.label) : pickAction.label}
        </Button>
      </WithTooltip>
    );
  };

  const columnCount = pickAction ? 6 : 5;
  const isSectionOpen = (key: string) => isSearching || !collapsedKeys.has(key);

  const renderRow = (item: UnifiedItem) => {
    const note = pinnedRows.find((row) => row.id === item.id)?.note;
    const canList = note === undefined && isOnThisComputer(item) && !isLocked(item);
    const checked = isListed(item);
    return (
      <TableRow
        key={item.id}
        className={cn('tw:cursor-default', {
          'tw:text-muted-foreground': !canList,
        })}
        // Clicking a row checks it, as in Home; its buttons keep their own clicks.
        onClick={(event) => {
          if (!canList || (event.target instanceof Element && event.target.closest('button')))
            return;
          onToggleListed(item);
        }}
      >
        <TableCell className="tw:ps-6">
          <div className="tw:flex tw:items-center tw:gap-3">
            {hasLeadingSlot && (
              <div className="tw:flex tw:w-16 tw:shrink-0 tw:justify-start">
                {renderLeadingButton(item)}
              </div>
            )}
            <NameWithDetails item={item} note={note} />
          </div>
        </TableCell>
        <TableCell dir="auto">{item.fullName}</TableCell>
        <TableCell>{item.language}</TableCell>
        <TableCell>{TYPE_LABEL[item.type]}</TableCell>
        {pickAction && (
          <TableCell>
            <div className="tw:flex tw:items-center tw:justify-end tw:gap-2">
              {renderPickAction(item, note)}
            </div>
          </TableCell>
        )}
        {/* The end padding sits inside: the table drops a cell's own end padding when it holds a
            checkbox, which would set the checkboxes off from Get and the heading. */}
        <TableCell className="tw:pe-0">
          <div className="tw:flex tw:justify-center tw:pe-6">
            {isOnThisComputer(item) ? (
              <Checkbox
                checked={checked}
                disabled={!canList}
                aria-label={STRINGS.listCheckboxLabel.replace('{name}', item.shortName)}
                onCheckedChange={() => onToggleListed(item)}
              />
            ) : (
              renderGetButton(item)
            )}
          </div>
        </TableCell>
      </TableRow>
    );
  };

  return (
    <TooltipProvider>
      <div className="tw:relative tw:flex tw:h-full tw:min-h-0 tw:flex-col">
        {/* The end stays clear of the dialog's close X. */}
        <div className="tw:flex tw:flex-col tw:gap-2 tw:px-6 tw:pe-14 tw:pt-5 tw:pb-3">
          <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-3">
            <div className="tw:flex tw:items-center tw:gap-2">
              <CardTitle>{title}</CardTitle>
            </div>
            <div className="tw:flex tw:min-w-0 tw:flex-1 tw:basis-72 tw:items-center tw:gap-2">
              <div className="tw:min-w-0 tw:flex-1">
                <SearchBar
                  value={search}
                  onSearch={setSearch}
                  placeholder={STRINGS.searchPlaceholder}
                />
              </div>
              {hasScopeFilter && (
                <ProjectResourceFilter
                  value={scope}
                  onChange={setScope}
                  options={SCOPE_OPTIONS}
                  localizedAllText={STRINGS.filterAll}
                  localizedFilterByValueText={STRINGS.filterByValue}
                />
              )}
            </div>
          </div>
        </div>
        <div className="tw:min-h-0 tw:flex-1 tw:overflow-auto">
          {rows.length === 0 ? (
            // As Home's: clear the filters, or get more.
            <div className="tw:flex tw:h-full tw:flex-col tw:items-center tw:justify-center tw:gap-3 tw:p-8 tw:text-center">
              <Label className="tw:text-muted-foreground">{STRINGS.noResults}</Label>
              {(search || scope !== 'all') && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setSearch('');
                    setScope('all');
                  }}
                >
                  {STRINGS.clearFiltersToShowAll}
                </Button>
              )}
              <Button variant="outline" onClick={onGetResources}>
                <Plus />
                {STRINGS.getResources}
              </Button>
            </div>
          ) : (
            <Table stickyHeader>
              <TableHeader stickyHeader>
                <TableRow>
                  <TableHead
                    className={
                      // Past the Sync / Update slot: the cell's `ps-6`, the slot's `w-16` and `gap-3`.
                      hasLeadingSlot
                        ? 'tw:ps-[calc(--spacing(6)+--spacing(16)+--spacing(3))]'
                        : 'tw:ps-6'
                    }
                  >
                    {STRINGS.columnShortName}
                  </TableHead>
                  <TableHead>{STRINGS.columnFullName}</TableHead>
                  <TableHead>{STRINGS.columnLanguage}</TableHead>
                  <TableHead>{STRINGS.columnType}</TableHead>
                  {pickAction && (
                    <TableHead className="tw:text-end">{STRINGS.columnAction}</TableHead>
                  )}
                  <TableHead ref={checkboxHeadRef} className="tw:w-24 tw:pe-6 tw:text-center">
                    {STRINGS.columnInPicker}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sections.map((section) => (
                  <Fragment key={section.key}>
                    {section.heading && (
                      <TableRow className="tw:hover:bg-muted/30">
                        {/* Sticks under the column headings while its rows scroll past. */}
                        <TableCell
                          colSpan={columnCount}
                          className="tw:sticky tw:top-10 tw:z-10 tw:bg-muted tw:p-0"
                        >
                          <button
                            type="button"
                            aria-expanded={isSectionOpen(section.key)}
                            disabled={isSearching}
                            onClick={() => toggleCollapsed(section.key)}
                            className="tw:flex tw:w-full tw:items-center tw:gap-2 tw:py-2 tw:ps-3 tw:text-start tw:text-xs tw:font-medium tw:text-muted-foreground"
                          >
                            {isSectionOpen(section.key) ? (
                              <ChevronDown className="tw:size-4" />
                            ) : (
                              <ChevronRight className="tw:size-4 tw:rtl:rotate-180" />
                            )}
                            {section.heading}
                            <span className="tw:text-muted-foreground/80">
                              {section.rows.length}
                            </span>
                          </button>
                          {/* How many of its rows are in the picker, in line with the checkboxes,
                              with its badge just before. */}
                          <ColumnCheckCount
                            label={
                              section.badge && (
                                <Badge variant="outline" className="tw:font-normal">
                                  {section.badge}
                                </Badge>
                              )
                            }
                            count={section.rows.filter(isListed).length}
                            columnHead={checkboxHead}
                          />
                        </TableCell>
                      </TableRow>
                    )}
                    {isSectionOpen(section.key) && section.rows.map(renderRow)}
                  </Fragment>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
        {/* The buttons sit in the footer's center; the count's checkmark, under the checkboxes. */}
        <div className="tw:relative tw:flex tw:items-center tw:justify-center tw:gap-2 tw:border-t tw:px-6 tw:py-3">
          <Button variant="outline" size="sm" onClick={onGetResources}>
            <Plus />
            {STRINGS.getResources}
          </Button>
          <Button size="sm" onClick={onClose}>
            {STRINGS.close}
          </Button>
          {selectedCount.count > 0 && (
            <ColumnCheckCount
              label={selectedCount.label}
              count={selectedCount.count}
              columnHead={checkboxHead}
            />
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}
