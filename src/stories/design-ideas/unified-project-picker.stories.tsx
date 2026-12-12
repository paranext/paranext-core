/*
 * Design-ideas stories for `UnifiedProjectPicker`, the compact counterpart of the unified Home.
 * Both render the same `useUnifiedCatalog` state, so an action taken here (Get, Install) shows up
 * on Home and vice versa.
 */

import type { Meta, StoryObj } from '@storybook/react-webpack5';
import { Button } from 'platform-bible-react';
import { useEffect, useState } from 'react';
import type { UnifiedItem } from './home-unified.component';
import {
  UnifiedProjectPicker,
  type UnifiedProjectPickerProps,
} from './unified-project-picker.component';
import { FULL_CATALOG } from './unified-items.data';
import { useUnifiedCatalog } from './use-unified-catalog.hook';

const ALIGNMENT_WITH_HOME =
  'The picker shows the same `UnifiedItem[]` as the unified Home — it is the compact view of the ' +
  'same data, with the same type icons (a scroll for projects, an open book for resources). It ' +
  'is only for picking, so it shows no status: whether a project needs a sync or a resource has ' +
  'an update is shown in Home, not here. Items hidden from Home never appear here; they are ' +
  'listed only in Home’s Hidden group. Rows for something not on this computer are muted, with ' +
  'a "Get" or "Install · N MB" hint saying what picking them does; picking one runs Get / ' +
  'Install, exactly as the button on that row in Home does.';

const COLLAPSIBLE_SECTIONS =
  'Every section heading has a chevron and opens or closes its section; sections start ' +
  'expanded. A heading is a button: Tab to it from the search box, then Enter or Space toggles ' +
  'it, and arrow keys still move through the rows that are showing. Typing in the search box ' +
  'expands every section so no match is hidden, and closing the picker resets them all.';

const COUNTED_HEADINGS =
  'Every resource-picker heading ends with how many of its rows match the current search, so ' +
  'the numbers shrink as you type: "Projects (4)" becomes "Projects (1)".';

const MORE_RESOURCES =
  '**"More resources…" stays in the dropdown.** Picking it (click, or arrow to it and press ' +
  'Enter) lists the DBL resources not on this computer, alphabetically, under "Available for ' +
  'download (n)" — n is every resource you can download, not just those listed so far. They ' +
  'come 25 at a time: scroll to the end of the list (or arrow down to its last row) and a ' +
  '"Loading more…" row shows briefly while the next 25 arrive, standing in for a paged DBL ' +
  'request. Once the last batch is in, the footer reads "All available resources loaded". The ' +
  'rows are muted with an "Install · N MB" hint, and picking one installs it. Typing searches ' +
  'every downloadable resource (and the server projects) whatever has been loaded, in that same ' +
  'section; clearing the search goes back to the loaded batches. Closing the picker hides the ' +
  'section again.';

const USED_BY_ICON =
  'Power opens on "Last used" (Opened, Recent, Other); the ⋮ button switches to Language (its ' +
  'sections start collapsed), Context or Type, and the list scrolls back to the top. Under ' +
  'Context, a resource some project uses ends in a muted project icon; hovering the icon (not ' +
  'the row) names those projects.';

const meta: Meta<typeof UnifiedProjectPicker> = {
  title: 'Design ideas/Unified project picker',
  component: UnifiedProjectPicker,
  parameters: {
    docs: {
      description: { component: `${ALIGNMENT_WITH_HOME}\n\n${COLLAPSIBLE_SECTIONS}` },
    },
  },
  tags: ['!autodocs'],
};

export default meta;

type Story = StoryObj<typeof UnifiedProjectPicker>;

/** No project on this computer: only server projects and DBL resources. */
const NOTHING_LOCAL_CATALOG: UnifiedItem[] = FULL_CATALOG.filter(
  (item) => item.status === 'sharedNotInstalled' || item.status === 'dblNotInstalled',
);

function Harness({
  kind,
  interfaceMode,
  currentProjectId,
  catalog,
  initialSelectedId,
  isTitlebar,
  groupings,
  isMulti,
  isAlwaysOpen,
}: Pick<UnifiedProjectPickerProps, 'kind' | 'interfaceMode' | 'currentProjectId' | 'groupings'> & {
  catalog?: UnifiedItem[];
  initialSelectedId?: string;
  isTitlebar?: boolean;
  /** Multi-select, as on the text collection's toolbar. */
  isMulti?: boolean;
  /**
   * The dropdown opens at once and ignores every request to close (picking a row, Escape, a click
   * outside, the window losing focus), so its content can be inspected with the browser's tools.
   */
  isAlwaysOpen?: boolean;
}) {
  const { items, inFlightIds, applyAction, fetchMore } = useUnifiedCatalog(catalog);
  // Page in the whole catalog once, so a search reaches every DBL resource.
  useEffect(() => {
    fetchMore();
  }, [fetchMore]);
  const [selectedId, setSelectedId] = useState<string | undefined>(initialSelectedId);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [lastEvent, setLastEvent] = useState<string>('');

  const picker = (
    <UnifiedProjectPicker
      items={items}
      kind={kind}
      interfaceMode={interfaceMode}
      currentProjectId={currentProjectId}
      groupings={groupings}
      selectedId={selectedId}
      selectedIds={selectedIds}
      onChangeSelectedIds={
        isMulti
          ? (ids) => {
              setSelectedIds(ids);
              setLastEvent(`Selected ${ids.length}`);
            }
          : undefined
      }
      onSelect={(item) => {
        setSelectedId(item.id);
        setLastEvent(`Selected ${item.shortName}`);
      }}
      onItemAction={(item, action) => {
        setLastEvent(`${action.kind} ${item.shortName}`);
        return applyAction(item, action);
      }}
      onMoreItems={kind === 'projects' ? () => setLastEvent('Open Home') : undefined}
      inFlightIds={inFlightIds}
      buttonVariant={isTitlebar ? 'ghost' : undefined}
      buttonClassName={isTitlebar ? 'tw:w-64' : 'tw:w-72'}
      {...(isAlwaysOpen && { open: true, onOpenChange: () => {} })}
    />
  );

  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      {isTitlebar ? (
        <div className="tw:flex tw:h-10 tw:items-center tw:gap-2 tw:border-b tw:bg-muted tw:px-3">
          <span className="tw:text-sm tw:font-semibold">Paratext 10</span>
          <div className="tw:flex tw:flex-1 tw:justify-center">{picker}</div>
        </div>
      ) : (
        picker
      )}
      <p className="tw:text-xs tw:text-muted-foreground" aria-live="polite">
        {lastEvent ? `Last event: ${lastEvent}` : 'Last event: none'}
      </p>
    </div>
  );
}

/** The pickers the "Content only" story switches between. */
const CONTENT_ONLY_PICKERS = [
  { id: 'titleBar', label: 'Projects (title bar)', kind: 'projects', interfaceMode: 'simple' },
  {
    id: 'resourcesSimple',
    label: 'Resources – Simple',
    kind: 'resources',
    interfaceMode: 'simple',
  },
  { id: 'resourcesPower', label: 'Resources – Power', kind: 'resources', interfaceMode: 'power' },
  {
    id: 'resourcesMulti',
    label: 'Resources – multi-select',
    kind: 'resources',
    interfaceMode: 'power',
    isMulti: true,
  },
] as const satisfies readonly {
  id: string;
  label: string;
  kind: UnifiedProjectPickerProps['kind'];
  interfaceMode: 'simple' | 'power';
  isMulti?: boolean;
}[];

/**
 * The open picker, with a row of buttons above it to switch pickers. The row sits above the
 * picker's trigger, so the dropdown, which opens below the trigger, never covers it.
 */
function ContentOnlyStory() {
  const [pickerId, setPickerId] = useState<(typeof CONTENT_ONLY_PICKERS)[number]['id']>('titleBar');
  const picker =
    CONTENT_ONLY_PICKERS.find((candidate) => candidate.id === pickerId) ?? CONTENT_ONLY_PICKERS[0];
  return (
    // Room below the trigger, so the open dropdown is not cut off or flipped above it.
    <div className="tw:flex tw:min-h-[38rem] tw:flex-col tw:gap-4">
      <div role="group" aria-label="Picker" className="tw:flex tw:flex-wrap tw:gap-2">
        {CONTENT_ONLY_PICKERS.map((candidate) => (
          <Button
            key={candidate.id}
            size="sm"
            variant={candidate.id === pickerId ? 'default' : 'outline'}
            aria-pressed={candidate.id === pickerId}
            onClick={() => setPickerId(candidate.id)}
          >
            {candidate.label}
          </Button>
        ))}
      </div>
      <Harness
        // Remounted when the picker changes, so the new one starts open with its own state.
        key={picker.id}
        kind={picker.kind}
        interfaceMode={picker.interfaceMode}
        initialSelectedId={picker.kind === 'projects' ? 'p-nnb' : undefined}
        isMulti={'isMulti' in picker && picker.isMulti}
        isTitlebar={picker.id === 'titleBar'}
        isAlwaysOpen
      />
    </div>
  );
}

/**
 * The picker's dropdown held open, for working on its content with the browser's developer tools:
 * nothing closes it, not even moving focus to the tools. Buttons above it switch the picker.
 */
export const ContentOnly: Story = {
  name: 'Content only (stays open)',
  render: () => <ContentOnlyStory />,
  parameters: {
    docs: {
      description: {
        story:
          'The picker with its dropdown held open: picking a row, Escape, clicking outside and ' +
          'moving focus to the browser’s developer tools all leave it open, so its content can ' +
          'be inspected. The buttons above it switch between the title bar’s projects picker and ' +
          'the Simple, Power and multi-select resources pickers.',
      },
    },
  },
};

export const ProjectsTitleBar: Story = {
  name: 'Projects (title bar)',
  render: () => <Harness kind="projects" initialSelectedId="p-nnb" isTitlebar />,
  parameters: {
    docs: {
      description: {
        story:
          'Simple mode’s title bar project picker: the five most recently used projects, newest ' +
          'first, with no heading, then "More projects…", which opens Home. A search labels them ' +
          '"Recent" and adds the other matching projects under "Projects" ' +
          '(alphabetical), counting every heading. Simple’s pickers have no ⋮ menu. ' +
          'A search also reaches the projects on the Send/Receive server: matches are listed ' +
          'last, muted, under "On the server", each with a "Get" hint, and picking one runs ' +
          'Get. **Type "SW" or "QUE" to see server matches** ("SW" also matches a local ' +
          'project, so both kinds show). DE-NLV is hidden in Home, so it is not listed. ' +
          `${ALIGNMENT_WITH_HOME} ${COLLAPSIBLE_SECTIONS}`,
      },
    },
  },
};

export const ProjectsNothingOnThisComputer: Story = {
  name: 'Projects – nothing on this computer',
  render: () => <Harness kind="projects" catalog={NOTHING_LOCAL_CATALOG} isTitlebar />,
  parameters: {
    docs: {
      description: {
        story:
          'An empty install: no project on this computer. Rather than only an empty message, ' +
          'the picker lists the projects on the Send/Receive server under "On the server", ' +
          'muted, each with a Get hint, without the user having to search. Picking one runs ' +
          'Get; once it lands, it is a local project, and the remaining server projects are ' +
          `then reached by searching. ${ALIGNMENT_WITH_HOME}`,
      },
    },
  },
};

export const ResourcesSimple: Story = {
  name: 'Resources – Simple',
  render: () => <Harness kind="resources" interfaceMode="simple" currentProjectId="p-nnb" />,
  parameters: {
    docs: {
      description: {
        story:
          'The resource picker in Simple mode (Bible texts panel, text collection), opened from ' +
          'NNB. "Team resources: NNB (n)" comes first: the resources NNB’s team shares, with the ' +
          'same caption as the real Bible texts panel. Then "User resources (n)", every other ' +
          'installed resource, then "Projects (n)", the other projects on this computer. ' +
          `${COUNTED_HEADINGS} Type "Amh" to see "Available for download (n)", last: DBL ` +
          'resources with their download size, and server projects to Get. ' +
          `${MORE_RESOURCES} ${ALIGNMENT_WITH_HOME} ${COLLAPSIBLE_SECTIONS}`,
      },
    },
  },
};

export const ResourcesPower: Story = {
  name: 'Resources – Power',
  render: () => (
    <Harness
      kind="resources"
      interfaceMode="power"
      currentProjectId="p-nnb"
      groupings={['lastUsed', 'language', 'type']}
    />
  ),
  parameters: {
    docs: {
      description: {
        story:
          'The resource picker in Power mode. Its Context grouping lists resources first, then ' +
          'projects: "Team resources (n)" lists resources some project’s team shares, each ' +
          'ending in a project icon whose tooltip names those projects; then "User resources ' +
          '(n)"; then "Projects (n)" — the same names as Simple’s. ' +
          `${COUNTED_HEADINGS} Searching adds the same "Available for download (n)" section as ` +
          `Simple, last. ${USED_BY_ICON} ${MORE_RESOURCES} ${ALIGNMENT_WITH_HOME} ` +
          `${COLLAPSIBLE_SECTIONS}`,
      },
    },
  },
};

export const ResourcesMultiSelect: Story = {
  name: 'Resources – multi-select (text collection)',
  render: () => (
    <Harness
      kind="resources"
      interfaceMode="power"
      currentProjectId="p-nnb"
      groupings={['lastUsed', 'language', 'type']}
      isMulti
    />
  ),
  parameters: {
    docs: {
      description: {
        story:
          'The multi-select picker on the text collection’s toolbar. Picking a row toggles it and ' +
          'keeps the dropdown open; the trigger names what is picked. While anything is picked, ' +
          `"Unselect all" in the ⋮ menu unpicks everything. ${USED_BY_ICON}`,
      },
    },
  },
};
