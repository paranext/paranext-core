import type { Meta, StoryObj } from '@storybook/react-webpack5';
import {
  OverlayContextMenuPresentational,
  OverlayContextMenuItem,
} from './overlay-context-menu.component';

const meta: Meta<typeof OverlayContextMenuPresentational> = {
  title: 'Advanced/OverlayContextMenu',
  component: OverlayContextMenuPresentational,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'A context menu component rendered at a specific position. Supports items, separators, and submenus.',
      },
    },
  },
  args: {
    position: { x: 50, y: 50 },
    onSelect: (result) => console.log('Selected:', result),
    onDismiss: () => console.log('Dismissed'),
  },
};

export default meta;
type Story = StoryObj<typeof OverlayContextMenuPresentational>;

const basicItems: OverlayContextMenuItem[] = [
  { type: 'item', id: 'cut', label: 'Cut', shortcut: 'Ctrl+X' },
  { type: 'item', id: 'copy', label: 'Copy', shortcut: 'Ctrl+C' },
  { type: 'item', id: 'paste', label: 'Paste', shortcut: 'Ctrl+V' },
  { type: 'separator' },
  { type: 'item', id: 'disabled', label: 'Disabled Item', disabled: true },
  { type: 'item', id: 'delete', label: 'Delete' },
];

export const BasicItems: Story = {
  args: { items: basicItems },
};

const submenuItems: OverlayContextMenuItem[] = [
  { type: 'item', id: 'new', label: 'New File' },
  {
    type: 'submenu',
    label: 'Open Recent',
    items: [
      { type: 'item', id: 'file1', label: 'project.json' },
      { type: 'item', id: 'file2', label: 'README.md' },
      { type: 'item', id: 'file3', label: 'index.ts' },
    ],
  },
  { type: 'separator' },
  { type: 'item', id: 'save', label: 'Save', shortcut: 'Ctrl+S' },
];

export const WithSubmenus: Story = {
  args: { items: submenuItems },
};

const kitchenSinkItems: OverlayContextMenuItem[] = [
  { type: 'item', id: 'open', label: 'Open', shortcut: 'Ctrl+O' },
  { type: 'item', id: 'save', label: 'Save', shortcut: 'Ctrl+S' },
  { type: 'separator' },
  {
    type: 'submenu',
    label: 'Encoding',
    items: [
      { type: 'item', id: 'utf8', label: 'UTF-8' },
      { type: 'item', id: 'ascii', label: 'ASCII' },
      { type: 'item', id: 'latin1', label: 'ISO 8859-1' },
    ],
  },
  { type: 'separator' },
  { type: 'item', id: 'delete', label: 'Delete File' },
];

export const KitchenSink: Story = {
  args: { items: kitchenSinkItems },
};

// The Scripture editor's main-text menu with nothing selected, so Cut and Copy are disabled. The
// last submenu stands in for one another extension contributes; its trigger shows the icon spacer.
const scriptureEditorItems: OverlayContextMenuItem[] = [
  { type: 'item', id: 'cut', label: 'Cut', iconName: 'scissors', disabled: true },
  { type: 'item', id: 'copy', label: 'Copy', iconName: 'clipboard-copy', disabled: true },
  { type: 'item', id: 'paste', label: 'Paste', iconName: 'clipboard-paste' },
  {
    type: 'item',
    id: 'pasteAsPlainText',
    label: 'Paste as plain text',
    iconName: 'clipboard-type',
  },
  { type: 'separator' },
  { type: 'item', id: 'find', label: 'Find', iconName: 'search', shortcut: 'Ctrl+F' },
  { type: 'separator' },
  {
    type: 'item',
    id: 'insertComment',
    label: 'Insert comment',
    iconName: 'message-square-plus',
    shortcut: 'Ctrl+Shift+N',
  },
  {
    type: 'item',
    id: 'insertFootnote',
    label: 'Insert footnote',
    iconName: 'square-function',
    shortcut: 'Ctrl+T',
  },
  {
    type: 'item',
    id: 'insertCrossReference',
    label: 'Insert cross-reference',
    iconName: 'square-x',
    shortcut: 'Ctrl+Shift+T',
  },
  { type: 'item', id: 'insertEndnote', label: 'Insert endnote', iconName: 'square-sigma' },
  { type: 'separator' },
  {
    type: 'submenu',
    label: 'More',
    items: [
      { type: 'item', id: 'more1', label: 'First contributed item' },
      { type: 'item', id: 'more2', label: 'Second contributed item' },
    ],
  },
];

export const ScriptureEditorMainText: Story = {
  args: { items: scriptureEditorItems },
};
