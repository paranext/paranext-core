import rule from './no-hardcoded-tailwind-colors';
import { ruleTester } from '../test.utils';

ruleTester.run('no-hardcoded-tailwind-colors', rule, {
  valid: [
    // Theme token usage
    { code: `<div className="tw-bg-background tw-text-foreground" />` },
    { code: `<div className="tw:bg-background tw:text-foreground" />` },
    // Allowed semantic tokens
    { code: `<div className="tw-bg-primary tw-text-primary-foreground" />` },
    { code: `<div className="tw:bg-primary tw:text-primary-foreground" />` },
    // transparent, current, inherit
    { code: `<div className="tw-bg-transparent tw-text-inherit" />` },
    { code: `<div className="tw:bg-transparent tw:text-inherit" />` },
    // Non-color Tailwind classes
    { code: `<div className="tw-flex tw-p-4 tw-rounded-md" />` },
    { code: `<div className="tw:flex tw:p-4 tw:rounded-md" />` },
    // cn() call with theme tokens
    { code: `cn('tw-bg-muted', 'tw-text-muted-foreground')` },
    { code: `cn('tw:bg-muted', 'tw:text-muted-foreground')` },
    // Sidebar theme tokens
    { code: `<div className="tw-bg-sidebar-background tw-text-sidebar-foreground" />` },
    { code: `<div className="tw:bg-sidebar-background tw:text-sidebar-foreground" />` },
    // Theme tokens with variants and opacity
    { code: `<div className="tw:hover:bg-primary/20 tw:dark:text-destructive" />` },
    // Arbitrary values that are not colors
    {
      code: `<div className="tw:text-[10px] tw:bg-[var(--sidebar-border)] tw:w-[calc(100%-2px)]" />`,
    },
    // Words that only look like palette names
    { code: `<div className="tw:text-redirect tw:bg-blueprint" />` },
    // Non-className attribute
    { code: `<div id="tw-bg-black" />` },
    { code: `<div id="tw:bg-black" />` },
    { code: '<div id={`tw:bg-black`} />' },
    // Color functions built on a theme variable
    {
      code: `<div className="tw:bg-[hsl(var(--primary))] tw:bg-[oklch(from_var(--primary)_l_c_h_/_50%)]" />`,
    },
    { code: `<div className="tw:bg-[color:var(--primary)]" />` },
  ],
  invalid: [
    // Hardcoded color in className
    {
      code: `<div className="tw-bg-black" />`,
      errors: [{ messageId: 'hardcodedColor' }],
    },
    {
      code: `<div className="tw:bg-black" />`,
      errors: [{ messageId: 'hardcodedColor' }],
    },
    // Named color with shade
    {
      code: `<div className="tw-text-red-500" />`,
      errors: [{ messageId: 'hardcodedColor' }],
    },
    {
      code: `<div className="tw:text-red-500" />`,
      errors: [{ messageId: 'hardcodedColor' }],
    },
    // Multiple violations
    {
      code: `<div className="tw-bg-slate-100 tw-text-gray-900" />`,
      errors: [{ messageId: 'hardcodedColor' }, { messageId: 'hardcodedColor' }],
    },
    {
      code: `<div className="tw:bg-slate-100 tw:text-gray-900" />`,
      errors: [{ messageId: 'hardcodedColor' }, { messageId: 'hardcodedColor' }],
    },
    // cn() call with hardcoded colors
    {
      code: `cn('tw-bg-white', 'tw-text-black')`,
      errors: [{ messageId: 'hardcodedColor' }, { messageId: 'hardcodedColor' }],
    },
    {
      code: `cn('tw:bg-white', 'tw:text-black')`,
      errors: [{ messageId: 'hardcodedColor' }, { messageId: 'hardcodedColor' }],
    },
    // Template literal in className
    {
      code: '<div className={`tw-bg-blue-500 tw-p-4`} />',
      errors: [{ messageId: 'hardcodedColor' }],
    },
    {
      code: '<div className={`tw:bg-blue-500 tw:p-4`} />',
      errors: [{ messageId: 'hardcodedColor' }],
    },
    // With a variant
    {
      code: `<div className="tw:hover:text-red-700 tw:dark:ring-blue-900" />`,
      errors: [{ messageId: 'hardcodedColor' }, { messageId: 'hardcodedColor' }],
    },
    // Opacity and arbitrary color values
    {
      code: `<div className="tw:bg-black/50 tw:bg-[#fff] tw:text-[rgb(0,0,0)]" />`,
      errors: [
        { messageId: 'hardcodedColor' },
        { messageId: 'hardcodedColor' },
        { messageId: 'hardcodedColor' },
      ],
    },
    // A class list kept in a constant
    {
      code: `const DELETED = 'tw:bg-red-100 tw:text-red-800';`,
      errors: [{ messageId: 'hardcodedColor' }, { messageId: 'hardcodedColor' }],
    },
    // A conditional cn() argument
    {
      code: `cn('tw:p-4', isError && 'tw:border-red-300')`,
      errors: [{ messageId: 'hardcodedColor' }],
    },
    // A cn() object key
    {
      code: `cn({ 'tw:bg-red-500': isError })`,
      errors: [{ messageId: 'hardcodedColor' }],
    },
    // A component prop that takes classes
    {
      code: `<Foo buttonClassName="tw:bg-black" />`,
      errors: [{ messageId: 'hardcodedColor' }],
    },
    {
      code: '<Foo contentClassName={`tw:p-2 tw:text-red-500`} />',
      errors: [{ messageId: 'hardcodedColor' }],
    },
    // Border sides, physical and logical
    {
      code: `<div className="tw:border-s-red-500 tw:border-x-black tw:border-bs-white tw:border-be-blue-200" />`,
      errors: [
        { messageId: 'hardcodedColor' },
        { messageId: 'hardcodedColor' },
        { messageId: 'hardcodedColor' },
        { messageId: 'hardcodedColor' },
      ],
    },
    // An arbitrary value with a color type hint
    {
      code: `<div className="tw:bg-[color:#fff]" />`,
      errors: [{ messageId: 'hardcodedColor' }],
    },
    // A fixed color inside an arbitrary shadow
    {
      code: `<div className="tw:hover:shadow-[0_2px_8px_rgba(0,0,0,0.2)]" />`,
      errors: [{ messageId: 'hardcodedColor' }],
    },
    // The important marker with an opacity modifier
    {
      code: `<div className="tw:!bg-black/50 tw:text-red-500/[0.3]!" />`,
      errors: [{ messageId: 'hardcodedColor' }, { messageId: 'hardcodedColor' }],
    },
  ],
});
