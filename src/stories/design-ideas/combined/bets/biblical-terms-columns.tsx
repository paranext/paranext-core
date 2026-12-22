/**
 * The full view's table columns: which show and in what order, chosen in Select columns (the full
 * view's ⋮ View options). Beside the columns every table has (found mark, found count, term,
 * renderings, gloss and one Renderings column per comparative text) it offers the gloss in other
 * gloss languages, the definition and the semantic domain, all off until chosen. The term always
 * shows: a row without it has nothing to say which term it is.
 */
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
} from 'platform-bible-react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { BiblicalTerm } from './biblical-terms-data';

const STRINGS = {
  title: 'Select columns',
  description:
    'Choose the columns the table shows and put them in order. The table changes as you go.',
  done: 'Done',
  moveUp: 'Move {column} up',
  moveDown: 'Move {column} down',
  alwaysShown: 'The term always shows',
  found: 'Found',
  count: 'Count',
  term: 'Term',
  renderings: 'Renderings',
  gloss: 'Gloss',
  glossIn: 'Gloss ({language})',
  comparative: 'Renderings {name}',
  definition: 'Definition',
  domain: 'Semantic domain',
  none: '—',
};

const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);

/** The other gloss languages the sample offers columns for. */
export const GLOSS_LANGUAGES = [
  { id: 'fr', name: 'French' },
  { id: 'es', name: 'Spanish' },
  { id: 'pt', name: 'Portuguese' },
] as const;

type GlossLanguageId = (typeof GLOSS_LANGUAGES)[number]['id'];

/** A table column: a fixed one, a gloss language's, or a comparative text's (by short name). */
export type TermColumnId =
  | 'found'
  | 'count'
  | 'term'
  | 'renderings'
  | 'gloss'
  | 'definition'
  | 'domain'
  | `glossIn:${GlossLanguageId}`
  | `comparative:${string}`;

export type TermColumn = { id: TermColumnId; isShown: boolean };

/**
 * The columns before any are chosen: the table's usual ones in their usual order, then the ones
 * Select columns adds, off. Comparative texts' columns join after the gloss as texts are chosen.
 */
export const DEFAULT_TERM_COLUMNS: readonly TermColumn[] = [
  { id: 'found', isShown: true },
  { id: 'count', isShown: true },
  { id: 'term', isShown: true },
  { id: 'renderings', isShown: true },
  { id: 'gloss', isShown: true },
  ...GLOSS_LANGUAGES.map(({ id }): TermColumn => ({ id: `glossIn:${id}`, isShown: false })),
  { id: 'definition', isShown: false },
  { id: 'domain', isShown: false },
];

const comparativeId = (shortName: string): TermColumnId => `comparative:${shortName}`;

/**
 * The columns with the comparative texts now chosen: a text's column stays where it was put, a
 * newly chosen one shows after the last comparative column (or the gloss), and an unchosen one
 * goes.
 */
export function withComparativeColumns(
  columns: readonly TermColumn[],
  comparativeNames: readonly string[],
): TermColumn[] {
  const chosen = new Set(comparativeNames.map(comparativeId));
  const kept = columns.filter(
    (column) => !column.id.startsWith('comparative:') || chosen.has(column.id),
  );
  const added = comparativeNames
    .map(comparativeId)
    .filter((id) => !kept.some((column) => column.id === id))
    .map((id): TermColumn => ({ id, isShown: true }));
  if (added.length === 0) return kept;
  const lastComparative = kept
    .map((column) => column.id.startsWith('comparative:'))
    .lastIndexOf(true);
  const at = (lastComparative >= 0 ? lastComparative : kept.findIndex((c) => c.id === 'gloss')) + 1;
  return [...kept.slice(0, at), ...added, ...kept.slice(at)];
}

const FIXED_COLUMN_LABELS: Partial<Record<TermColumnId, string>> = {
  found: STRINGS.found,
  count: STRINGS.count,
  term: STRINGS.term,
  renderings: STRINGS.renderings,
  gloss: STRINGS.gloss,
  definition: STRINGS.definition,
  domain: STRINGS.domain,
};

/** A column's name, as its heading and Select columns show it. */
export function termColumnLabel(id: TermColumnId): string {
  if (id.startsWith('glossIn:')) {
    const language = GLOSS_LANGUAGES.find((each) => `glossIn:${each.id}` === id);
    return fill(STRINGS.glossIn, { language: language?.name ?? '' });
  }
  if (id.startsWith('comparative:'))
    return fill(STRINGS.comparative, { name: id.slice('comparative:'.length) });
  return FIXED_COLUMN_LABELS[id] ?? '';
}

/** Sample glosses in the other gloss languages and a semantic domain, by the English gloss. */
const TERM_EXTRAS: Record<string, { fr: string; es: string; pt: string; domain: string }> = {
  God: { fr: 'Dieu', es: 'Dios', pt: 'Deus', domain: 'Supernatural beings' },
  create: { fr: 'créer', es: 'crear', pt: 'criar', domain: 'Create, make' },
  'heavens, sky': {
    fr: 'cieux, ciel',
    es: 'cielos, cielo',
    pt: 'céus, céu',
    domain: 'Sky, heavens',
  },
  'earth, land': {
    fr: 'terre, pays',
    es: 'tierra, país',
    pt: 'terra, país',
    domain: 'Land, ground',
  },
  'formless and empty': {
    fr: 'informe et vide',
    es: 'desordenada y vacía',
    pt: 'sem forma e vazia',
    domain: 'Empty, desolate',
  },
  'Spirit, wind, breath': {
    fr: 'Esprit, vent, souffle',
    es: 'Espíritu, viento, aliento',
    pt: 'Espírito, vento, fôlego',
    domain: 'Spirit; wind',
  },
  light: { fr: 'lumière', es: 'luz', pt: 'luz', domain: 'Light, darkness' },
  day: { fr: 'jour', es: 'día', pt: 'dia', domain: 'Units of time' },
  'kind, species': { fr: 'espèce', es: 'especie', pt: 'espécie', domain: 'Kind, class' },
  'living creature': {
    fr: 'être vivant',
    es: 'ser viviente',
    pt: 'ser vivente',
    domain: 'Animals',
  },
  bless: { fr: 'bénir', es: 'bendecir', pt: 'abençoar', domain: 'Bless, curse' },
  'image, likeness': {
    fr: 'image, ressemblance',
    es: 'imagen, semejanza',
    pt: 'imagem, semelhança',
    domain: 'Likeness, copy',
  },
  Israel: { fr: 'Israël', es: 'Israel', pt: 'Israel', domain: 'Peoples, nations' },
  Jacob: { fr: 'Jacob', es: 'Jacob', pt: 'Jacó', domain: 'Persons' },
  Joseph: { fr: 'Joseph', es: 'José', pt: 'José', domain: 'Persons' },
  Egypt: { fr: 'Égypte', es: 'Egipto', pt: 'Egito', domain: 'Places' },
  Pharaoh: { fr: 'Pharaon', es: 'Faraón', pt: 'Faraó', domain: 'Rulers' },
  king: { fr: 'roi', es: 'rey', pt: 'rei', domain: 'Rulers' },
  Hebrew: { fr: 'Hébreu', es: 'hebreo', pt: 'hebreu', domain: 'Peoples, nations' },
  midwife: { fr: 'sage-femme', es: 'partera', pt: 'parteira', domain: 'Birth' },
  'fear, revere': {
    fr: 'craindre, révérer',
    es: 'temer, reverenciar',
    pt: 'temer, reverenciar',
    domain: 'Fear; worship',
  },
  David: { fr: 'David', es: 'David', pt: 'Davi', domain: 'Persons' },
  Solomon: { fr: 'Salomon', es: 'Salomón', pt: 'Salomão', domain: 'Persons' },
  Word: { fr: 'Parole, Verbe', es: 'Palabra, Verbo', pt: 'Palavra, Verbo', domain: 'Speak, word' },
  Jesus: { fr: 'Jésus', es: 'Jesús', pt: 'Jesus', domain: 'Persons' },
  'Christ, Messiah': {
    fr: 'Christ, Messie',
    es: 'Cristo, Mesías',
    pt: 'Cristo, Messias',
    domain: 'Titles',
  },
  John: { fr: 'Jean', es: 'Juan', pt: 'João', domain: 'Persons' },
  life: { fr: 'vie', es: 'vida', pt: 'vida', domain: 'Live, die' },
  world: { fr: 'monde', es: 'mundo', pt: 'mundo', domain: 'World, universe' },
  grace: { fr: 'grâce', es: 'gracia', pt: 'graça', domain: 'Kindness, favour' },
  truth: { fr: 'vérité', es: 'verdad', pt: 'verdade', domain: 'True, false' },
  father: { fr: 'père', es: 'padre', pt: 'pai', domain: 'Family' },
  law: { fr: 'loi', es: 'ley', pt: 'lei', domain: 'Law, command' },
  Spirit: { fr: 'Esprit', es: 'Espíritu', pt: 'Espírito', domain: 'Supernatural beings' },
  lamb: { fr: 'agneau', es: 'cordero', pt: 'cordeiro', domain: 'Animals; sacrifice' },
  baptize: { fr: 'baptiser', es: 'bautizar', pt: 'batizar', domain: 'Religious rites' },
  believe: { fr: 'croire', es: 'creer', pt: 'crer', domain: 'Trust, believe' },
  prophet: { fr: 'prophète', es: 'profeta', pt: 'profeta', domain: 'Religious roles' },
};

/** The text of an added column's cell for a term: a gloss language's gloss or its domain. */
export function termExtra(term: BiblicalTerm, id: TermColumnId): string {
  const extras = TERM_EXTRAS[term.gloss];
  if (id === 'domain') return extras?.domain ?? STRINGS.none;
  const language = GLOSS_LANGUAGES.find((each) => `glossIn:${each.id}` === id);
  return (language && extras?.[language.id]) || STRINGS.none;
}

/**
 * Select columns: each column with a checkbox to show it and buttons to move it up or down, the
 * order being the table's from start to end. The table follows each change at once.
 */
export function SelectColumnsDialog({
  isOpen,
  columns,
  onChange,
  onClose,
}: {
  isOpen: boolean;
  columns: readonly TermColumn[];
  onChange: (columns: TermColumn[]) => void;
  onClose: () => void;
}) {
  const buttons = useRef(new Map<string, HTMLButtonElement | null>());
  // The button just used to move a column, to keep the keyboard on it as its row moves.
  const [moved, setMoved] = useState<{ id: TermColumnId; by: -1 | 1 }>();
  useEffect(() => {
    if (!moved) return;
    const index = columns.findIndex((column) => column.id === moved.id);
    // At the top or bottom the button is disabled, so its partner takes the focus.
    const isAtEnd = moved.by === -1 ? index === 0 : index === columns.length - 1;
    const by = isAtEnd ? -moved.by : moved.by;
    buttons.current.get(`${moved.id}:${by}`)?.focus();
  }, [moved, columns]);

  const move = (index: number, by: -1 | 1) => {
    const next = [...columns];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onChange(next);
    setMoved({ id: columns[index].id, by });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="tw:max-w-md">
        <DialogHeader>
          <DialogTitle>{STRINGS.title}</DialogTitle>
          <DialogDescription>{STRINGS.description}</DialogDescription>
        </DialogHeader>
        <ol className="tw:m-0 tw:flex tw:max-h-[60vh] tw:list-none tw:flex-col tw:overflow-auto tw:p-0">
          {columns.map((column, index) => {
            const label = termColumnLabel(column.id);
            const checkboxId = `biblical-terms-column-${column.id}`;
            const isRequired = column.id === 'term';
            return (
              <li
                key={column.id}
                className="tw:flex tw:items-center tw:gap-2 tw:rounded-md tw:px-1 tw:py-0.5 tw:hover:bg-muted/50"
              >
                <Checkbox
                  id={checkboxId}
                  checked={column.isShown}
                  disabled={isRequired}
                  title={isRequired ? STRINGS.alwaysShown : undefined}
                  onCheckedChange={(checked) =>
                    onChange(
                      columns.map((each) =>
                        each.id === column.id ? { ...each, isShown: checked === true } : each,
                      ),
                    )
                  }
                />
                <Label htmlFor={checkboxId} className="tw:flex-1 tw:py-1 tw:font-normal">
                  {label}
                </Label>
                {([-1, 1] as const).map((by) => {
                  const isDisabled = by === -1 ? index === 0 : index === columns.length - 1;
                  const name = fill(by === -1 ? STRINGS.moveUp : STRINGS.moveDown, {
                    column: label,
                  });
                  return (
                    <Button
                      key={by}
                      ref={(element) => {
                        buttons.current.set(`${column.id}:${by}`, element);
                      }}
                      variant="ghost"
                      size="icon"
                      className="tw:size-7"
                      aria-label={name}
                      title={name}
                      disabled={isDisabled}
                      onClick={() => move(index, by)}
                    >
                      {by === -1 ? (
                        <ArrowUp className="tw:size-4" />
                      ) : (
                        <ArrowDown className="tw:size-4" />
                      )}
                    </Button>
                  );
                })}
              </li>
            );
          })}
        </ol>
        <DialogFooter>
          <Button onClick={onClose}>{STRINGS.done}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
