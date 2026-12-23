/**
 * This file was automatically generated on installation of the Shadcn/Lexical editor. The default
 * location of this file has been changed to integrate better with our project structure. Also,
 * modifications have been made to integrate with our codebase.
 *
 * Original file location: src/components/blocks/editor-00/editor.tsx
 *
 * Shadcn/Lexical Editor Documentation: https://shadcn-editor.vercel.app/docs/
 */

import { InitialConfigType, LexicalComposer } from '@lexical/react/LexicalComposer';
import { OnChangePlugin } from '@lexical/react/LexicalOnChangePlugin';
import { EditorState, SerializedEditorState } from 'lexical';
import { ReactNode, useCallback, useState } from 'react';

import { editorTheme } from '@/components/advanced/editor/themes/editor-theme';
import { TooltipProvider } from '@/components/shadcn-ui/tooltip';
import { cn } from '@/utils/shadcn-ui/utils';

import { nodes } from './nodes';
import { Plugins } from './plugins';

const editorConfig: InitialConfigType = {
  namespace: 'commentEditor',
  theme: editorTheme,
  nodes,
  onError: (error: Error) => {
    console.error(error);
  },
};

/**
 * Shadcn UI based Lexical Editor component
 *
 * Documentation: https://shadcn-editor.vercel.app/docs/
 */
export function Editor({
  editorState,
  editorSerializedState,
  onChange,
  onSerializedChange,
  placeholder = 'Start typing…',
  autoFocus = false,
  onClear,
  className,
  actions,
}: {
  editorState?: EditorState;
  editorSerializedState?: SerializedEditorState;
  onChange?: (editorState: EditorState) => void;
  onSerializedChange?: (editorSerializedState: SerializedEditorState) => void;
  placeholder?: string;
  autoFocus?: boolean;
  onClear?: (clearFn: () => void) => void;
  className?: string;
  /**
   * Optional controls rendered inside the editor's bordered box, below the content area — e.g. a
   * comment's assign and submit buttons. Placed after the content in DOM order so tab order runs
   * from the text to the actions.
   */
  actions?: ReactNode;
}) {
  // `LexicalComposer` reads `initialConfig` only once, at mount (it is genuinely an "initial"
  // config, not a controlled prop) — so building it fresh on every render, `JSON.stringify` of
  // `editorSerializedState` included, redoes work whose result is thrown away on every render but
  // the first. `useState`'s lazy initializer runs exactly once (unlike `useMemo`, which React does
  // not guarantee to cache permanently), matching how the value is actually consumed.
  const [initialConfig] = useState<InitialConfigType>(() => ({
    ...editorConfig,
    ...(editorState ? { editorState } : {}),
    ...(editorSerializedState ? { editorState: JSON.stringify(editorSerializedState) } : {}),
  }));

  const handleChange = useCallback(
    (latestEditorState: EditorState) => {
      onChange?.(latestEditorState);
      onSerializedChange?.(latestEditorState.toJSON());
    },
    [onChange, onSerializedChange],
  );

  return (
    // CUSTOM: Added `className` prop
    // CUSTOM: Added the has-[[contenteditable=true]:focus-visible] border and ring, so keyboard
    // focus in the text area is shown around the whole bordered editor, as input-group does. The
    // content editable itself draws no outline, so without these the editor had no focus indicator.
    <div
      className={cn(
        'pr-twp tw:overflow-hidden tw:rounded-lg tw:border tw:bg-background tw:shadow tw:has-[[contenteditable=true]:focus-visible]:border-ring tw:has-[[contenteditable=true]:focus-visible]:ring-3 tw:has-[[contenteditable=true]:focus-visible]:ring-ring/50',
        className,
      )}
    >
      <LexicalComposer initialConfig={initialConfig}>
        <TooltipProvider>
          <Plugins
            placeholder={placeholder}
            autoFocus={autoFocus}
            onClear={onClear}
            actions={actions}
          />

          <OnChangePlugin ignoreSelectionChange onChange={handleChange} />
        </TooltipProvider>
      </LexicalComposer>
    </div>
  );
}
