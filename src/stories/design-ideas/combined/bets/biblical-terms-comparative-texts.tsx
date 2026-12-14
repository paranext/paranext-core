/**
 * Select Texts, as in the original Biblical terms sketch: every text that can be compared on the
 * left, the chosen ones on the right in the order their "Renderings <short name>" columns show.
 * Double-click or use the arrows to add and remove; the up and down arrows put the chosen texts in
 * order. OK keeps the chosen biblical terms list.
 */
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
} from 'platform-bible-react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { COMPARATIVE_TEXTS } from './biblical-terms-data';

const STRINGS = {
  title: 'Select Texts',
  description:
    'Each text you select adds a Renderings column to the term list, with that text’s renderings.',
  all: 'All:',
  selected: 'Selected:',
  headType: 'Type',
  headName: 'Name',
  headFullName: 'Full name',
  headLanguage: 'Language',
  add: 'Add selected text',
  remove: 'Remove selected text',
  moveUp: 'Move up',
  moveDown: 'Move down',
  pickAll: 'Select a text in the All list first',
  pickSelected: 'Select a text in the Selected list first',
  alreadySelected: 'This text is already selected',
  first: 'This text is already first',
  last: 'This text is already last',
  doubleClickAdd: 'Double-click a text to add it',
  doubleClickRemove: 'Double-click a text to remove it',
  noneSelected: 'No texts selected',
  ok: 'OK',
  cancel: 'Cancel',
};

/** A small icon button whose reason shows as a tooltip on a wrapper while it is disabled. */
function ArrowButton({
  label,
  reason,
  onClick,
  children,
}: {
  label: string;
  reason: string | undefined;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <span className="tw:inline-flex" title={reason ?? label}>
      <Button
        variant="outline"
        size="icon"
        className="tw:size-7"
        aria-label={label}
        disabled={!!reason}
        onClick={onClick}
      >
        {children}
      </Button>
    </span>
  );
}

export function ComparativeTextsDialog({
  isOpen,
  chosen,
  onClose,
  onChoose,
}: {
  isOpen: boolean;
  /** The short names of the texts chosen now, in column order. */
  chosen: readonly string[];
  onClose: () => void;
  onChoose: (shortNames: readonly string[]) => void;
}) {
  // The dialog's own copy of the choice: Cancel leaves `chosen` as it was.
  const [draft, setDraft] = useState<readonly string[]>(chosen);
  const [allPick, setAllPick] = useState<string | undefined>(undefined);
  const [selectedPick, setSelectedPick] = useState<string | undefined>(undefined);
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setDraft(chosen);
      setAllPick(undefined);
      setSelectedPick(undefined);
    }
  }

  const add = (shortName: string | undefined) => {
    if (!shortName || draft.includes(shortName)) return;
    setDraft([...draft, shortName]);
    setSelectedPick(shortName);
  };
  const remove = (shortName: string | undefined) => {
    if (!shortName) return;
    setDraft(draft.filter((name) => name !== shortName));
    setSelectedPick(undefined);
  };
  const move = (by: -1 | 1) => {
    if (!selectedPick) return;
    const index = draft.indexOf(selectedPick);
    const next = [...draft];
    next.splice(index, 1);
    next.splice(index + by, 0, selectedPick);
    setDraft(next);
  };

  let addReason: string | undefined;
  if (!allPick) addReason = STRINGS.pickAll;
  else if (draft.includes(allPick)) addReason = STRINGS.alreadySelected;
  const selectedIndex = selectedPick ? draft.indexOf(selectedPick) : -1;
  let upReason: string | undefined;
  if (selectedIndex < 0) upReason = STRINGS.pickSelected;
  else if (selectedIndex === 0) upReason = STRINGS.first;
  let downReason: string | undefined;
  if (selectedIndex < 0) downReason = STRINGS.pickSelected;
  else if (selectedIndex === draft.length - 1) downReason = STRINGS.last;

  const rowClass = (isPicked: boolean) =>
    `tw:cursor-default tw:border-b ${isPicked ? 'tw:bg-accent tw:text-accent-foreground' : 'tw:hover:bg-muted/50'}`;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="tw:flex tw:h-[70vh] tw:max-w-[min(64rem,94vw)] tw:flex-col tw:sm:max-w-[min(64rem,94vw)]">
        <DialogHeader>
          <DialogTitle>{STRINGS.title}</DialogTitle>
          <DialogDescription>{STRINGS.description}</DialogDescription>
        </DialogHeader>
        <div className="tw:grid tw:min-h-0 tw:flex-1 tw:grid-cols-[minmax(0,1fr)_auto_minmax(0,18rem)_auto] tw:grid-rows-[auto_minmax(0,1fr)_auto] tw:items-stretch tw:gap-x-2 tw:gap-y-1 tw:text-sm">
          <span className="tw:font-medium">{STRINGS.all}</span>
          <span />
          <span className="tw:font-medium">{STRINGS.selected}</span>
          <span />
          <div className="tw:h-full tw:min-h-0 tw:overflow-auto tw:rounded-md tw:border">
            <Table>
              <TableHeader>
                <tr className="tw:border-b">
                  <TableHead className="tw:h-8 tw:px-2">{STRINGS.headType}</TableHead>
                  <TableHead className="tw:h-8 tw:px-2">{STRINGS.headName}</TableHead>
                  <TableHead className="tw:h-8 tw:px-2">{STRINGS.headFullName}</TableHead>
                  <TableHead className="tw:h-8 tw:px-2">{STRINGS.headLanguage}</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {COMPARATIVE_TEXTS.map((text) => (
                  // A row is picked with a click and added with a double-click, or with the arrow
                  // buttons beside the list.
                  // eslint-disable-next-line jsx-a11y/click-events-have-key-events
                  <tr
                    key={text.shortName}
                    aria-selected={allPick === text.shortName}
                    onClick={() => setAllPick(text.shortName)}
                    onDoubleClick={() => add(text.shortName)}
                    className={rowClass(allPick === text.shortName)}
                  >
                    <TableCell className="tw:px-2 tw:py-1">{text.type}</TableCell>
                    <TableCell className="tw:px-2 tw:py-1 tw:font-medium">
                      {text.shortName}
                    </TableCell>
                    <TableCell className="tw:px-2 tw:py-1">{text.fullName}</TableCell>
                    <TableCell className="tw:px-2 tw:py-1">{text.language}</TableCell>
                  </tr>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="tw:flex tw:flex-col tw:justify-center tw:gap-1.5">
            <ArrowButton label={STRINGS.add} reason={addReason} onClick={() => add(allPick)}>
              <ArrowRight />
            </ArrowButton>
            <ArrowButton
              label={STRINGS.remove}
              reason={selectedPick ? undefined : STRINGS.pickSelected}
              onClick={() => remove(selectedPick)}
            >
              <ArrowLeft />
            </ArrowButton>
          </div>
          <div className="tw:h-full tw:min-h-0 tw:overflow-auto tw:rounded-md tw:border">
            {draft.length === 0 && (
              <p className="tw:p-2 tw:text-muted-foreground tw:italic">{STRINGS.noneSelected}</p>
            )}
            {draft.map((shortName) => {
              const text = COMPARATIVE_TEXTS.find((candidate) => candidate.shortName === shortName);
              return (
                // As in the All list: a click picks the text, a double-click removes it.
                // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
                <div
                  key={shortName}
                  onClick={() => setSelectedPick(shortName)}
                  onDoubleClick={() => remove(shortName)}
                  className={`tw:px-2 tw:py-1 ${rowClass(selectedPick === shortName)}`}
                >
                  {shortName} - {text?.fullName}
                </div>
              );
            })}
          </div>
          <div className="tw:flex tw:flex-col tw:justify-center tw:gap-1.5">
            <ArrowButton label={STRINGS.moveUp} reason={upReason} onClick={() => move(-1)}>
              <ArrowUp />
            </ArrowButton>
            <ArrowButton label={STRINGS.moveDown} reason={downReason} onClick={() => move(1)}>
              <ArrowDown />
            </ArrowButton>
          </div>
          <span className="tw:text-xs tw:text-muted-foreground">{STRINGS.doubleClickAdd}</span>
          <span />
          <span className="tw:text-xs tw:text-muted-foreground">{STRINGS.doubleClickRemove}</span>
          <span />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {STRINGS.cancel}
          </Button>
          <Button
            onClick={() => {
              onChoose(draft);
              onClose();
            }}
          >
            {STRINGS.ok}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
