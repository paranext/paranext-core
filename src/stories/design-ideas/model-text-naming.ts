/*
 * What the design stories call the text shown beside the editor in Simple's left column: "Base /
 * model text" (the app's current wording) or "Source text" (a naming under consideration). The
 * stories' own strings and the app strings they show both pass through `useModelTextName`, so a
 * story can switch the naming everywhere at once.
 */
import { createContext, useCallback, useContext } from 'react';

export type ModelTextNaming = 'baseModel' | 'source';

/** The naming the stories below it use; the app's current one unless a story sets another. */
export const ModelTextNamingContext = createContext<ModelTextNaming>('baseModel');

/**
 * Every way the app's English strings name the text: "Base / model text", "Base or Model text",
 * "base or model text", and a bare "model text".
 */
const MODEL_TEXT_NAME = /\b(?:base\s*(?:\/|or)\s*model|model) text\b/gi;

/** `text` with the left column's text named as `naming` says, keeping a leading capital. */
export function renameModelText(text: string, naming: ModelTextNaming): string {
  if (naming === 'baseModel') return text;
  return text.replace(MODEL_TEXT_NAME, (match) =>
    match[0] === match[0].toUpperCase() ? 'Source text' : 'source text',
  );
}

/** Names the left column's text in a string as the surrounding story's naming says. */
export function useModelTextName(): (text: string) => string {
  const naming = useContext(ModelTextNamingContext);
  return useCallback((text: string) => renameModelText(text, naming), [naming]);
}
