/** Language tag the Library gives Hebrew and Aramaic text, and Greek text, so each takes its font */
export type SourceScriptLang = 'hbo' | 'grc';

/** A piece of text, with the language of its script when that is Hebrew or Greek */
export type ScriptRun = { text: string; lang?: SourceScriptLang };

const HEBREW = '\\u0590-\\u05FF\\uFB1D-\\uFB4F';
const GREEK = '\\u0370-\\u03FF\\u1F00-\\u1FFF';
const COMBINING_MARKS = '\\u0300-\\u036F';

/**
 * A run of one script: it starts and ends with a letter of that script and may hold combining marks
 * and spaces between its words, so a phrase stays in one run.
 */
function scriptRunPattern(letters: string) {
  return `[${letters}](?:[${letters}${COMBINING_MARKS}]|\\s+(?=[${letters}]))*`;
}

const SCRIPT_RUN_REGEX = new RegExp(
  `(?<hbo>${scriptRunPattern(HEBREW)})|(?<grc>${scriptRunPattern(GREEK)})`,
  'gu',
);

/**
 * Splits text into runs of Hebrew script, runs of Greek script and runs of anything else, in order.
 * Joining the runs' text gives back the original text.
 */
export function splitByScript(text: string): ScriptRun[] {
  const runs: ScriptRun[] = [];
  let end = 0;
  Array.from(text.matchAll(SCRIPT_RUN_REGEX)).forEach((match) => {
    if (match.index > end) runs.push({ text: text.slice(end, match.index) });
    runs.push({ text: match[0], lang: match.groups?.hbo ? 'hbo' : 'grc' });
    end = match.index + match[0].length;
  });
  if (end < text.length) runs.push({ text: text.slice(end) });
  return runs;
}
