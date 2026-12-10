import{j as m}from"./iframe-BqVhymvD.js";import{F as W}from"./footnote-item.component-Or9AU5yp.js";import"./usj-nodes-l0sNRNKZ.js";import{c as b}from"./utils-Dvaozg0g.js";import{u as r}from"./footnotes.usj.data-_ouFV0B1.js";import"./preload-helper-Dp1pzeXC.js";import"./circle-alert-CNpDx5id.js";import"./createLucideIcon-yGzz0lPT.js";import"./index-oeFolKwe.js";const M={title:"Advanced/FootnoteItem",component:W,tags:["autodocs"],decorators:[o=>m.jsx("div",{className:b("formatted-font","tw:p-4"),children:m.jsx(o,{})})],args:{formatCaller:void 0,showMarkers:!0}},e={args:{footnote:r[0]}},t={args:{footnote:r[2]}};function P({callerSymbol:o,...v}){return m.jsx(W,{...v,formatCaller:c=>{if(c==="+")return o;if(c!=="-")return c}})}const s={args:{callerSymbol:"†",footnote:r[1]},argTypes:{callerSymbol:{control:"text"}},render:o=>m.jsx(P,{...o})},a={args:{footnote:r[5]}},n={args:{formatCaller:o=>{if(o==="+")return"a";if(o!=="-")return o},footnote:r[4]}};var i,l,p;e.parameters={...e.parameters,docs:{...(i=e.parameters)==null?void 0:i.docs,source:{originalSource:`{
  args: {
    footnote: usjFootnotes[0]
  } satisfies FootnoteItemProps
}`,...(p=(l=e.parameters)==null?void 0:l.docs)==null?void 0:p.source}}};var u,f,d;t.parameters={...t.parameters,docs:{...(u=t.parameters)==null?void 0:u.docs,source:{originalSource:`{
  args: {
    footnote: usjFootnotes[2]
  } satisfies FootnoteItemProps
}`,...(d=(f=t.parameters)==null?void 0:f.docs)==null?void 0:d.source}}};var g,F,x;s.parameters={...s.parameters,docs:{...(g=s.parameters)==null?void 0:g.docs,source:{originalSource:`{
  args: {
    callerSymbol: '†',
    footnote: usjFootnotes[1]
  },
  argTypes: {
    callerSymbol: {
      control: 'text'
    }
  },
  render: args => <FootnoteItemWithFormatCallerStory {...args} />
}`,...(x=(F=s.parameters)==null?void 0:F.docs)==null?void 0:x.source}}};var C,j,S;a.parameters={...a.parameters,docs:{...(C=a.parameters)==null?void 0:C.docs,source:{originalSource:`{
  args: {
    footnote: usjFootnotes[5]
  } satisfies FootnoteItemProps
}`,...(S=(j=a.parameters)==null?void 0:j.docs)==null?void 0:S.source}}};var h,y,I;n.parameters={...n.parameters,docs:{...(h=n.parameters)==null?void 0:h.docs,source:{originalSource:`{
  args: {
    formatCaller: c => {
      if (c === '+') return 'a';
      if (c === '-') return undefined;
      return c;
    },
    footnote: usjFootnotes[4]
  } satisfies FootnoteItemProps
}`,...(I=(y=n.parameters)==null?void 0:y.docs)==null?void 0:I.source}}};const N=["Basic","CrossReferenceWithoutCaller","WithCallerFormatting","UnmarkedFootnoteText","Complex"];export{e as Basic,n as Complex,t as CrossReferenceWithoutCaller,a as UnmarkedFootnoteText,s as WithCallerFormatting,N as __namedExportsOrder,M as default};
