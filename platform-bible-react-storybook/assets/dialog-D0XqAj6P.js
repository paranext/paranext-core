import{j as e,b as u}from"./iframe-m6PJQqMq.js";import{a as g,b as h}from"./z-index-BnRf5LmQ.js";import{c as n}from"./utils-Dvaozg0g.js";import{B as s}from"./button-BF5HWyx6.js";import{c as f}from"./createReactComponent-B6tAAxMm.js";import{R as x,T as D,D as y,C as v,a as d,b as I,P as k,O as b}from"./index-CNpF8TF5.js";/**
 * @license @tabler/icons-react v3.41.1 - MIT
 *
 * This source code is licensed under the MIT license.
 * See the LICENSE file in the root directory of this source tree.
 */const _=[["path",{d:"M18 6l-12 12",key:"svg-0"}],["path",{d:"M6 6l12 12",key:"svg-1"}]],N=f("outline","x","X",_);function U({...t}){return e.jsx(x,{"data-slot":"dialog",...t})}function j({...t}){return e.jsx(I,{"data-slot":"dialog-trigger",...t})}function l({...t}){return e.jsx(k,{"data-slot":"dialog-portal",...t})}function r({className:t,style:o,...a}){return e.jsx(b,{"data-slot":"dialog-overlay",className:n("tw:fixed tw:inset-0 tw:isolate tw:bg-black/10 tw:duration-100 tw:supports-backdrop-filter:backdrop-blur-xs tw:data-open:animate-in tw:data-open:fade-in-0 tw:data-closed:animate-out tw:data-closed:fade-out-0",t),style:{zIndex:h,...o},...a})}function C({className:t,children:o,showCloseButton:a=!0,overlayClassName:i,overlayStyle:c,style:m,...p}){const w=u();return e.jsxs(l,{children:[e.jsx(r,{className:i,style:c}),e.jsxs(v,{"data-slot":"dialog-content",className:n("pr-twp tw:fixed tw:top-1/2 tw:start-1/2 tw:grid tw:w-full tw:max-w-[calc(100%-2rem)] tw:-translate-x-1/2 tw:rtl:translate-x-1/2 tw:-translate-y-1/2 tw:gap-4 tw:rounded-xl tw:bg-popover tw:p-4 tw:text-sm tw:text-popover-foreground tw:ring-1 tw:ring-foreground/10 tw:duration-100 tw:outline-none tw:sm:max-w-sm tw:data-open:animate-in tw:data-open:fade-in-0 tw:data-open:zoom-in-95 tw:data-closed:animate-out tw:data-closed:fade-out-0 tw:data-closed:zoom-out-95",t),style:{zIndex:g,...m},dir:w,...p,children:[o,a&&e.jsx(d,{"data-slot":"dialog-close",asChild:!0,children:e.jsxs(s,{variant:"ghost",className:"tw:absolute tw:top-2 tw:end-2",size:"icon-sm",children:[e.jsx(N,{}),e.jsx("span",{className:"tw:sr-only",children:"Close"})]})})]})]})}function R({className:t,...o}){return e.jsx("div",{"data-slot":"dialog-header",className:n("pr-twp tw:flex tw:flex-col tw:gap-2 tw:sm:text-start",t),...o})}function S({className:t,showCloseButton:o=!1,children:a,...i}){return e.jsxs("div",{"data-slot":"dialog-footer",className:n("pr-twp tw:-mx-4 tw:-mb-4 tw:flex tw:flex-col-reverse tw:gap-2 tw:rounded-b-xl tw:border-t tw:bg-muted/50 tw:p-4 tw:sm:flex-row tw:sm:justify-end",t),...i,children:[a,o&&e.jsx(d,{asChild:!0,children:e.jsx(s,{variant:"outline",children:"Close"})})]})}function T({className:t,...o}){return e.jsx(D,{"data-slot":"dialog-title",className:n("pr-twp tw:font-heading tw:text-base tw:leading-none tw:font-medium",t),...o})}function O({className:t,...o}){return e.jsx(y,{"data-slot":"dialog-description",className:n("pr-twp tw:text-sm tw:text-muted-foreground tw:*:[a]:underline tw:*:[a]:underline-offset-3 tw:*:[a]:hover:text-foreground",t),...o})}U.__docgenInfo={description:`The Dialog component displays a modal dialog window. Built on Radix UI's Dialog primitive and
styled by Shadcn UI.

@see Shadcn UI Documentation: {@link https://ui.shadcn.com/docs/components/dialog}
@see Radix UI Documentation: {@link https://www.radix-ui.com/primitives/docs/components/dialog}`,methods:[],displayName:"Dialog"};C.__docgenInfo={description:`Main container for dialog content. Renders inside a portal with an overlay backdrop, centered on
screen. Includes an optional close button in the top corner.

@see Shadcn UI Documentation: {@link https://ui.shadcn.com/docs/components/dialog}
@see Radix UI Documentation: {@link https://www.radix-ui.com/primitives/docs/components/dialog}`,methods:[],displayName:"DialogContent",props:{overlayClassName:{required:!1,tsType:{name:"string"},description:"Additional CSS classes for the backdrop (`DialogOverlay`). Use when one dialog needs different\noverlay styling than the default."},overlayStyle:{required:!1,tsType:{name:"ReactCSSProperties",raw:"React.CSSProperties"},description:"Inline styles for the backdrop (`DialogOverlay`). Needed for anything the overlay sets inline —\nnotably `zIndex`, which an `overlayClassName` cannot override."},showCloseButton:{required:!1,tsType:{name:"boolean"},description:"",defaultValue:{value:"true",computed:!1}}}};O.__docgenInfo={description:`Renders the dialog's description text in a muted style. Used inside DialogHeader.

@see Shadcn UI Documentation: {@link https://ui.shadcn.com/docs/components/dialog}
@see Radix UI Documentation: {@link https://www.radix-ui.com/primitives/docs/components/dialog}`,methods:[],displayName:"DialogDescription"};S.__docgenInfo={description:`Container for the dialog's footer area. Lays out action buttons in a row on larger screens.

@see Shadcn UI Documentation: {@link https://ui.shadcn.com/docs/components/dialog}
@see Radix UI Documentation: {@link https://www.radix-ui.com/primitives/docs/components/dialog}`,methods:[],displayName:"DialogFooter",props:{showCloseButton:{required:!1,tsType:{name:"boolean"},description:"",defaultValue:{value:"false",computed:!1}}}};R.__docgenInfo={description:`Container for the dialog's header area. Stacks title and description vertically.

@see Shadcn UI Documentation: {@link https://ui.shadcn.com/docs/components/dialog}
@see Radix UI Documentation: {@link https://www.radix-ui.com/primitives/docs/components/dialog}`,methods:[],displayName:"DialogHeader"};r.__docgenInfo={description:`Semi-transparent backdrop rendered behind the dialog content. Animates on open/close.

@see Shadcn UI Documentation: {@link https://ui.shadcn.com/docs/components/dialog}
@see Radix UI Documentation: {@link https://www.radix-ui.com/primitives/docs/components/dialog}`,methods:[],displayName:"DialogOverlay"};l.__docgenInfo={description:`Portals the dialog content into \`document.body\` to avoid z-index and overflow issues.

@see Shadcn UI Documentation: {@link https://ui.shadcn.com/docs/components/dialog}
@see Radix UI Documentation: {@link https://www.radix-ui.com/primitives/docs/components/dialog}`,methods:[],displayName:"DialogPortal"};T.__docgenInfo={description:`Renders the dialog's title as a styled heading. Used inside DialogHeader.

@see Shadcn UI Documentation: {@link https://ui.shadcn.com/docs/components/dialog}
@see Radix UI Documentation: {@link https://www.radix-ui.com/primitives/docs/components/dialog}`,methods:[],displayName:"DialogTitle"};j.__docgenInfo={description:`Button or element that opens the dialog when clicked.

@see Shadcn UI Documentation: {@link https://ui.shadcn.com/docs/components/dialog}
@see Radix UI Documentation: {@link https://www.radix-ui.com/primitives/docs/components/dialog}`,methods:[],displayName:"DialogTrigger"};export{U as D,j as a,C as b,R as c,T as d,O as e,S as f};
