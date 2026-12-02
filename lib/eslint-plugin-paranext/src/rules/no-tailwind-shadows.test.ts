import rule from './no-tailwind-shadows';
import { ruleTester } from '../test.utils';

ruleTester.run('no-tailwind-shadows', rule, {
  valid: [
    // Non-shadow Tailwind classes
    { code: `<div className="tw-flex tw-p-4 tw-rounded-md" />` },
    { code: `<div className="tw:flex tw:p-4 tw:rounded-md" />` },
    // Shadow-like word in non-className attribute
    { code: `<div id="tw-shadow" />` },
    { code: `<div id="tw:shadow" />` },
    // cn() with no shadow classes
    { code: `cn('tw-flex', 'tw-p-4')` },
    { code: `cn('tw:flex', 'tw:p-4')` },
    // Removing a shadow is fine
    { code: `<div className="tw:shadow-none tw:focus-visible:shadow-none" />` },
    // A string that is not a class list
    { code: `const message = 'The shadow is gone';` },
    // Non-class attribute given a template literal
    { code: '<div id={`tw:shadow-md`} />' },
    // A shadow utility given only a color adds no shadow
    {
      code: `<div className="tw:shadow-transparent tw:shadow-current tw:shadow-inherit tw:shadow-red-500 tw:shadow-black/10" />`,
    },
    {
      code: `<div className="tw:inset-shadow-red-500 tw:drop-shadow-black/10 tw:text-shadow-current tw:shadow-[#fff]" />`,
    },
  ],
  invalid: [
    // Basic shadow class
    {
      code: `<div className="tw-shadow" />`,
      errors: [{ messageId: 'shadowClass' }],
    },
    {
      code: `<div className="tw:shadow" />`,
      errors: [{ messageId: 'shadowClass' }],
    },
    // Shadow size variant
    {
      code: `<div className="tw-shadow-sm" />`,
      errors: [{ messageId: 'shadowClass' }],
    },
    {
      code: `<div className="tw:shadow-sm" />`,
      errors: [{ messageId: 'shadowClass' }],
    },
    // Shadow large
    {
      code: `<div className="tw-shadow-lg" />`,
      errors: [{ messageId: 'shadowClass' }],
    },
    {
      code: `<div className="tw:shadow-lg" />`,
      errors: [{ messageId: 'shadowClass' }],
    },
    // In cn() call
    {
      code: `cn('tw-shadow-md', 'tw-p-4')`,
      errors: [{ messageId: 'shadowClass' }],
    },
    {
      code: `cn('tw:shadow-md', 'tw:p-4')`,
      errors: [{ messageId: 'shadowClass' }],
    },
    // In template literal className
    {
      code: '<div className={`tw-shadow tw-flex`} />',
      errors: [{ messageId: 'shadowClass' }],
    },
    {
      code: '<div className={`tw:shadow tw:flex`} />',
      errors: [{ messageId: 'shadowClass' }],
    },
    // With a variant
    {
      code: `<div className="tw:hover:shadow-md tw:data-[state=on]:shadow-xs" />`,
      errors: [{ messageId: 'shadowClass' }, { messageId: 'shadowClass' }],
    },
    // Important, extra-large and arbitrary shadows
    {
      code: `<div className="tw:!shadow-2xl tw:shadow-[inset_0_2px_0_0_var(--tw-ring-color)]" />`,
      errors: [{ messageId: 'shadowClass' }, { messageId: 'shadowClass' }],
    },
    // Drop and inset shadows
    {
      code: `<div className="tw:drop-shadow-lg tw:inset-shadow-sm" />`,
      errors: [{ messageId: 'shadowClass' }, { messageId: 'shadowClass' }],
    },
    // A conditional cn() argument
    {
      code: `cn('tw:p-4', isOpen && 'tw:shadow-md')`,
      errors: [{ messageId: 'shadowClass' }],
    },
    // A class list kept in a constant
    {
      code: `const CARD_CLASSES = 'tw:rounded-md tw:shadow-sm';`,
      errors: [{ messageId: 'shadowClass' }],
    },
    // A cva() variant map
    {
      code: `cva('tw:p-2', { variants: { raised: { true: 'tw:shadow-lg' } } })`,
      errors: [{ messageId: 'shadowClass' }],
    },
    // A component prop that takes classes
    {
      code: `<Foo buttonClassName="tw:shadow-md" />`,
      errors: [{ messageId: 'shadowClass' }],
    },
    {
      code: '<Foo contentClassName={`tw:p-2 tw:shadow-md`} />',
      errors: [{ messageId: 'shadowClass' }],
    },
    // A size with an opacity modifier is still a shadow
    {
      code: `<div className="tw:shadow-md/20 tw:text-shadow-lg" />`,
      errors: [{ messageId: 'shadowClass' }, { messageId: 'shadowClass' }],
    },
    // A theme-token shadow color is not recognized as a color, so it is reported like a shadow
    {
      code: `<div className="tw:shadow-primary" />`,
      errors: [{ messageId: 'shadowClass' }],
    },
  ],
});
