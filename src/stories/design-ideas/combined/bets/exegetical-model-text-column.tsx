/**
 * The left column with the Source Language Tools: the source text above Model text, with a divider
 * to drag between them. View options in either half's ⋮ menu show or hide each half.
 */
import {
  Button,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from 'platform-bible-react';
import { EllipsisVertical } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ModelTextPanel, ModelTextPanelOptionsContext } from '../../unified-designs.stories';
import { ExegeticalSourceTextPanel } from './exegetical-source-text.component';

const STRINGS = {
  show: 'Show',
  sourceText: 'Source language text',
  modelText: 'Model text',
  viewOptions: 'View options',
};

type ColumnViewItemsProps = {
  isSourceShown: boolean;
  isModelTextShown: boolean;
  onSourceShownChange: (isShown: boolean) => void;
  onModelTextShownChange: (isShown: boolean) => void;
};

/** The ⋮ menu entries for what the column shows; the last half shown cannot be hidden. */
function ColumnViewItems({
  isSourceShown,
  isModelTextShown,
  onSourceShownChange,
  onModelTextShownChange,
}: ColumnViewItemsProps) {
  return (
    <>
      <DropdownMenuLabel>{STRINGS.show}</DropdownMenuLabel>
      <DropdownMenuCheckboxItem
        checked={isSourceShown}
        disabled={isSourceShown && !isModelTextShown}
        onCheckedChange={(checked) => onSourceShownChange(checked === true)}
      >
        {STRINGS.sourceText}
      </DropdownMenuCheckboxItem>
      <DropdownMenuCheckboxItem
        checked={isModelTextShown}
        disabled={isModelTextShown && !isSourceShown}
        onCheckedChange={(checked) => onModelTextShownChange(checked === true)}
      >
        {STRINGS.modelText}
      </DropdownMenuCheckboxItem>
      <DropdownMenuSeparator />
    </>
  );
}

export function ExegeticalModelTextColumn() {
  const [isSourceShown, setIsSourceShown] = useState(true);
  const [isModelTextShown, setIsModelTextShown] = useState(true);
  const viewItems = (
    <ColumnViewItems
      isSourceShown={isSourceShown}
      isModelTextShown={isModelTextShown}
      onSourceShownChange={setIsSourceShown}
      onModelTextShownChange={setIsModelTextShown}
    />
  );
  // With the source text hidden, Model text's own row carries the menu to show it again.
  const modelTextOptions = useMemo(
    () => ({
      isPickerAlwaysShown: true,
      rowEnd: isSourceShown ? undefined : (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="tw:size-8"
              aria-label={STRINGS.viewOptions}
              title={STRINGS.viewOptions}
            >
              <EllipsisVertical className="tw:size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <ColumnViewItems
              isSourceShown={isSourceShown}
              isModelTextShown={isModelTextShown}
              onSourceShownChange={setIsSourceShown}
              onModelTextShownChange={setIsModelTextShown}
            />
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    }),
    [isSourceShown, isModelTextShown],
  );
  return (
    <ResizablePanelGroup orientation="vertical" className="tw:bg-background">
      {isSourceShown && (
        <ResizablePanel id="source-text" defaultSize={60} minSize={15}>
          <ExegeticalSourceTextPanel columnViewItems={viewItems} />
        </ResizablePanel>
      )}
      {isSourceShown && isModelTextShown && <ResizableHandle withHandle />}
      {isModelTextShown && (
        <ResizablePanel id="model-text" defaultSize={40} minSize={15}>
          <ModelTextPanelOptionsContext.Provider value={modelTextOptions}>
            <ModelTextPanel />
          </ModelTextPanelOptionsContext.Provider>
        </ResizablePanel>
      )}
    </ResizablePanelGroup>
  );
}
