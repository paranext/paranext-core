/**
 * The Print and export bet: Export to PDF, opened from the title bar's main menu. A dialog over the
 * window takes the user through three steps — what to export, settings beside a PDF preview of the
 * project's draft text, then open, save or print — without really writing or printing anything.
 */
import { useEffect, useState } from 'react';
import type { CombinedBet } from '../combined-bet.model';
import { useCombinedEditor } from '../combined-editor.context';
import { ExportPdfDialog } from './print-export-dialog';

const OPEN_EXPORT_PDF_COMMAND = 'combinedPrintExport.openExportPdf';

const STRINGS = {
  menuLabel: 'Export to PDF…',
  menuNotes: 'Design story: exports or prints the project as a PDF',
} as const;

/** Opens the dialog when its main menu entry is chosen. */
function PrintExportOverlay() {
  const { onMainMenuCommand } = useCombinedEditor();
  const [isOpen, setIsOpen] = useState(false);
  useEffect(
    () => onMainMenuCommand(OPEN_EXPORT_PDF_COMMAND, () => setIsOpen(true)),
    [onMainMenuCommand],
  );
  return <ExportPdfDialog isOpen={isOpen} onOpenChange={setIsOpen} />;
}

export const printExportBet: CombinedBet = {
  id: 'printExport',
  name: 'Print and export',
  description:
    'Open the main menu (the Paratext menu at the left of the title bar) and choose **Export to ' +
    'PDF…**. Step 1: pick a range the way the project writes references (empty for all of ' +
    'Genesis, `1`, or `1:3-10`). Step 2: change settings, raise the View level (top right) to see ' +
    'more tabs, search for a setting such as "margin" and change it right in the results, save ' +
    'or load a configuration, then Create PDF to preview the draft text. Step 3: open, save a ' +
    'copy or print (simulated).',
  tabs: [],
  initialActiveTabIds: [],
  mainMenuItems: [
    {
      label: STRINGS.menuLabel,
      localizeNotes: STRINGS.menuNotes,
      group: 'platform.projectProjects',
      order: 60,
      command: OPEN_EXPORT_PDF_COMMAND,
    },
  ],
  overlay: <PrintExportOverlay />,
};
