import{b as S,j as o}from"./iframe-BoUSDgV_.js";import{D as l,e as t}from"./index-Djqx9YCk.js";import"./index.es-CMr98bIc.js";import{S as h,a as y,b as I,c as G,d as z}from"./select-CF3pWTH3.js";import{c as w}from"./utils-Dvaozg0g.js";import{Z as L}from"./z-index-BnRf5LmQ.js";const i=-17;function T({availableScrollGroupIds:a,scrollGroupId:r,onChangeScrollGroupId:d,localizedStrings:c={},size:u="sm",className:p,id:m,disabled:f}){const n={...l,...Object.fromEntries(Object.entries(c).map(([e,s])=>[e,e===s&&e in l?l[e]:s]))},g=S();return o.jsxs(h,{value:`${r}`,onValueChange:e=>d(e==="undefined"?void 0:parseInt(e,10)),disabled:f,children:[o.jsx(y,{size:u,className:w("pr-twp tw:w-auto",p),children:o.jsx(I,{placeholder:n[t(r)]??r})}),o.jsx(G,{id:m,align:g==="rtl"?"end":"start",alignOffset:i,style:{zIndex:L,minWidth:`calc(var(--radix-select-trigger-width) - ${i}px)`},children:a.map(e=>o.jsx(z,{value:`${e}`,children:n[t(e)]},`${e}`))})]})}T.__docgenInfo={description:"Selector component for choosing a scroll group",methods:[],displayName:"ScrollGroupSelector",props:{availableScrollGroupIds:{required:!0,tsType:{name:"Array",elements:[{name:"unknown"}],raw:"(ScrollGroupId | undefined)[]"},description:"List of scroll group ids to show to the user. Either a `ScrollGroupId` or `undefined` for no\nscroll group"},scrollGroupId:{required:!0,tsType:{name:"union",raw:"ScrollGroupId | undefined",elements:[{name:"ScrollGroupId"},{name:"undefined"}]},description:"Currently selected scroll group id. `undefined` for no scroll group"},onChangeScrollGroupId:{required:!0,tsType:{name:"signature",type:"function",raw:"(newScrollGroupId: ScrollGroupId | undefined) => void",signature:{arguments:[{type:{name:"union",raw:"ScrollGroupId | undefined",elements:[{name:"ScrollGroupId"},{name:"undefined"}]},name:"newScrollGroupId"}],return:{name:"void"}}},description:"Callback function run when the user tries to change the scroll group id"},localizedStrings:{required:!1,tsType:{name:"LanguageStrings"},description:`Localized strings to use for displaying scroll group ids. Must be an object whose keys are
\`getLocalizeKeyForScrollGroupId(scrollGroupId)\` for all scroll group ids (and \`undefined\` if
included) in {@link ScrollGroupSelectorProps.availableScrollGroupIds} and whose values are the
localized strings to use for those scroll group ids.

Defaults to English localizations of English alphabet for scroll groups 0-25 (e.g. 0 is A) and
Ø for \`undefined\`. Will fill in any that are not provided with these English localizations.
Also, if any values match the keys, the English localization will be used. This is useful in
case you want to pass in a temporary version of the localized strings while your localized
strings load.

@example

\`\`\`typescript
const myScrollGroupIdLocalizedStrings = {
  [getLocalizeKeyForScrollGroupId('undefined')]: 'Ø',
  [getLocalizeKeyForScrollGroupId(0)]: 'A',
  [getLocalizeKeyForScrollGroupId(1)]: 'B',
  [getLocalizeKeyForScrollGroupId(2)]: 'C',
  [getLocalizeKeyForScrollGroupId(3)]: 'D',
  [getLocalizeKeyForScrollGroupId(4)]: 'E',
};
\`\`\`

@example

\`\`\`tsx
const availableScrollGroupIds = [undefined, 0, 1, 2, 3, 4];

const localizeKeys = getLocalizeKeysForScrollGroupIds();

const [localizedStrings] = useLocalizedStrings(localizeKeys);

...

<ScrollGroupSelector localizedStrings={localizedStrings} />
\`\`\``,defaultValue:{value:"{}",computed:!1}},size:{required:!1,tsType:{name:"union",raw:"'default' | 'sm'",elements:[{name:"literal",value:"'default'"},{name:"literal",value:"'sm'"}]},description:"Size of the scroll group dropdown button. Defaults to 'sm'",defaultValue:{value:"'sm'",computed:!1}},className:{required:!1,tsType:{name:"string"},description:"Additional css classes to help with unique styling"},id:{required:!1,tsType:{name:"string"},description:"Optional id for the select element"},disabled:{required:!1,tsType:{name:"boolean"},description:"When true, the selector is disabled"}}};export{T as S};
