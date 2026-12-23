import rule from './require-localized-aria';
import { ruleTester } from '../test.utils';

ruleTester.run('require-localized-aria', rule, {
  valid: [
    // Localized string reference
    { code: `<button aria-label={localizedStrings['%general_close%']} />` },
    // Variable reference
    { code: `<button aria-label={closeLabel} />` },
    // Function call result
    { code: `<button aria-label={getLabel()} />` },
    // Member expression
    { code: `<button aria-label={labels.close} />` },
    // Empty string allowed
    { code: `<button aria-label="" />` },
    // Single character allowed
    { code: `<button aria-label="x" />` },
    // Non-aria prop is not checked
    { code: `<button title="Close dialog" />` },
    // Template literal with expressions
    // eslint-disable-next-line no-template-curly-in-string
    { code: '<button aria-label={`${prefix} close`} />' },
    // Conditional expression with localized values
    { code: `<div aria-label={isOpen ? closeLabel : openLabel} />` },
    // aria-describedby holds element IDs, not text
    { code: `<input aria-describedby="email-hint" />` },
    { code: `<input aria-describedby="email-hint email-error" />` },
    { code: `<input aria-describedby={"email-hint"} />` },
    { code: '<input aria-describedby={`email-hint`} />' },
    { code: `<input aria-describedby="emailHint form.error" />` },
    { code: `<input aria-describedby="Hint" />` },
    // A capitalized first ID followed by a kebab-case, camelCase or PascalCase ID
    { code: `<input aria-describedby="Hint email-error" />` },
    { code: `<input aria-describedby="Hint fieldError" />` },
    { code: `<input aria-describedby="FieldHint error" />` },
    // Template literal with expressions: the code sample is meant to contain `${...}` in a string
    // eslint-disable-next-line no-template-curly-in-string
    { code: '<input aria-describedby={`${fieldId}-hint`} />' },
    // Known limits, not desired behavior: text the aria-describedby check cannot tell from an ID
    // list. All lowercase, a word in capitals, and a leading space.
    { code: `<input aria-describedby="enter your email" />` },
    { code: `<input aria-describedby="Enter your PIN" />` },
    { code: `<input aria-describedby=" This describes it" />` },
  ],
  invalid: [
    // Hardcoded string in aria-label
    {
      code: `<button aria-label="Close dialog" />`,
      errors: [{ messageId: 'hardcodedAria' }],
    },
    // Expression with hardcoded string
    {
      code: `<button aria-label={"Close dialog"} />`,
      errors: [{ messageId: 'hardcodedAria' }],
    },
    // Template literal with no expressions
    {
      code: '<button aria-label={`Close dialog`} />',
      errors: [{ messageId: 'hardcodedAria' }],
    },
    // Text in aria-describedby, which takes element IDs: a capitalized word followed by more words
    {
      code: `<div aria-describedby="This describes the element" />`,
      errors: [{ messageId: 'textInIdReference' }],
    },
    {
      code: `<input aria-describedby={"Enter your email address"} />`,
      errors: [{ messageId: 'textInIdReference' }],
    },
    {
      code: '<input aria-describedby={`Must be at least 10 characters`} />',
      errors: [{ messageId: 'textInIdReference' }],
    },
    {
      code: `<input aria-describedby="Enter your Paratext username" />`,
      errors: [{ messageId: 'textInIdReference' }],
    },
    // Text in aria-describedby: sentence punctuation
    {
      code: `<input aria-describedby="required, at most 20 characters" />`,
      errors: [{ messageId: 'textInIdReference' }],
    },
    {
      code: `<input aria-describedby="Required." />`,
      errors: [{ messageId: 'textInIdReference' }],
    },
    // Known limit, not desired behavior: a valid list of plain-word IDs that starts with a
    // capitalized one is reported
    {
      code: `<input aria-describedby="Description footnote" />`,
      errors: [{ messageId: 'textInIdReference' }],
    },
  ],
});
