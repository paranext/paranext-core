/**
 * The Export to PDF bet: opened from the project editor's ☰ menu, in the Export or print flyout of
 * its Project section. A dialog over the window takes the user through three steps — what to
 * export, settings beside a PDF preview of the project's draft text, then open, save or print —
 * without really writing or printing anything.
 */
import { useEffect, useState } from 'react';
import type { CombinedBet } from '../combined-bet.model';
import { useCombinedEditor } from '../combined-editor.context';
import { ExportPdfDialog } from './print-export-dialog';

const OPEN_EXPORT_PDF_COMMAND = 'combinedPrintExport.openExportPdf';
const PRINTER_ICON = `data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%23525252' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2'/><path d='M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6'/><rect x='6' y='14' width='12' height='8' rx='1'/></svg>`;

const EXPORT_SUBMENU_ID = 'combinedPrintExport.exportOrPrint';
const EXPORT_SUBMENU_GROUP = 'combinedPrintExport.exportOrPrintItems';

const STRINGS = {
  submenuLabel: 'Export or print',
  submenuNotes: 'Design story: the flyout holding the ways to export or print the project',
  menuLabel: 'Export to PDF…',
  menuNotes: 'Design story: exports or prints the project as a PDF',
} as const;

/**
 * Opens the dialog when its main menu entry is chosen; `isOpenOnStart` opens it as soon as the
 * window does, as the bet's own story starts.
 */
function PrintExportOverlay({ isOpenOnStart }: { isOpenOnStart: boolean }) {
  const { onMainMenuCommand } = useCombinedEditor();
  const [isOpen, setIsOpen] = useState(isOpenOnStart);
  useEffect(
    () => onMainMenuCommand(OPEN_EXPORT_PDF_COMMAND, () => setIsOpen(true)),
    [onMainMenuCommand],
  );
  return <ExportPdfDialog isOpen={isOpen} onOpenChange={setIsOpen} />;
}

export const printExportBet: CombinedBet = {
  id: 'printExport',
  name: 'Export to PDF',
  description:
    'The dialog opens when the story starts; later, open the project editor’s ☰ menu and choose **Export or print › Export to PDF…** in its Project section. Step 1: pick a range the way the project writes references (empty for all of ' +
    'Genesis, `1`, or `1:3-10`). Step 2: change settings, raise the View level (top right) to see ' +
    'more tabs, search for a setting such as "margin" and change it right in the results, save ' +
    'or load a configuration, then Create PDF to preview the draft text. Step 3: open, save a ' +
    'copy or print (simulated).',
  tabs: [],
  initialActiveTabIds: [],
  projectMenuItems: [
    {
      id: EXPORT_SUBMENU_ID,
      label: STRINGS.submenuLabel,
      localizeNotes: STRINGS.submenuNotes,
      // The Project section, after Project settings (order 3).
      group: 'platform.projectTop',
      order: 4,
    },
    {
      label: STRINGS.menuLabel,
      // Menus draw named icons only from a curated lucide set, which has no printer, and a submenu
      // row draws named icons only; this command item shows lucide's `printer` as an image.
      iconPathBefore: PRINTER_ICON,
      localizeNotes: STRINGS.menuNotes,
      group: EXPORT_SUBMENU_GROUP,
      order: 1,
      command: OPEN_EXPORT_PDF_COMMAND,
    },
  ],
  projectMenuGroups: { [EXPORT_SUBMENU_GROUP]: { menuItem: EXPORT_SUBMENU_ID, order: 1 } },
  // Its own story starts in the dialog.
  overlay: ({ isOwnStory }) => <PrintExportOverlay isOpenOnStart={isOwnStory} />,
};
