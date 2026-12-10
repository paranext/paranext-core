import{r as d,j as p}from"./iframe-m6PJQqMq.js";import{e as s}from"./index-Djqx9YCk.js";import{S as t}from"./scroll-group-selector.component-DFjxZUBK.js";import"./preload-helper-Dp1pzeXC.js";import"./index.es-CMr98bIc.js";import"./index-oeFolKwe.js";import"./index-D_iAePuV.js";import"./select-rAkd97YH.js";import"./utils-Dvaozg0g.js";import"./z-index-BnRf5LmQ.js";import"./use-dismiss-on-window-blur.hook-BSfhihfv.js";import"./IconSelector-DLjyk82i.js";import"./createReactComponent-B6tAAxMm.js";import"./IconCheck-BaC-6Bnw.js";import"./index-BdQq_4o_.js";import"./index-DUw90WEm.js";import"./index-_xT1Ak5v.js";import"./index-DSwjgdiN.js";import"./index-B8MY6NrV.js";import"./index-CZqs6PhH.js";import"./index-CBT_9tS6.js";import"./index-WloPJtP_.js";import"./index-DBuqPY7V.js";import"./index-BqNCpdAq.js";import"./index-C9QEkq5Z.js";import"./index-B-YwZbYZ.js";import"./floating-ui.dom-CQVRXqPN.js";import"./index-Cg64HUNu.js";import"./index-C1NN-726.js";import"./index-C9eupDmV.js";const u=[void 0,0,1,2,3,4],i={[s("undefined")]:"None",[s(0)]:"A",[s(1)]:"B",[s(2)]:"C",[s(3)]:"D",[s(4)]:"E"},re={title:"Advanced/ScrollGroupSelector",component:t,tags:["autodocs"]},l={render:e=>{const[r,o]=d.useState(e.scrollGroupId);return p.jsx(t,{...e,scrollGroupId:r,onChangeScrollGroupId:o})},args:{availableScrollGroupIds:u,scrollGroupId:void 0,localizedStrings:i}},c={render:e=>{const[r,o]=d.useState(e.scrollGroupId);return p.jsx(t,{...e,scrollGroupId:r,onChangeScrollGroupId:o,disabled:!0})},args:{availableScrollGroupIds:u,scrollGroupId:1,localizedStrings:i}},n={render:e=>{const[r,o]=d.useState(e.scrollGroupId);return p.jsx(t,{...e,scrollGroupId:r,onChangeScrollGroupId:o,size:"default"})},args:{availableScrollGroupIds:u,scrollGroupId:2,localizedStrings:i}},a={render:e=>{const[r,o]=d.useState(e.scrollGroupId);return p.jsx(t,{...e,scrollGroupId:r,onChangeScrollGroupId:o,className:"tw:bg-yellow-100",size:"sm"})},args:{availableScrollGroupIds:u,scrollGroupId:1,localizedStrings:i}};var m,S,G;l.parameters={...l.parameters,docs:{...(m=l.parameters)==null?void 0:m.docs,source:{originalSource:`{
  render: args => {
    const [selected, setSelected] = useState<number | undefined>(args.scrollGroupId);
    return <ScrollGroupSelector {...args} scrollGroupId={selected} onChangeScrollGroupId={setSelected} />;
  },
  args: {
    availableScrollGroupIds,
    scrollGroupId: undefined,
    localizedStrings
  }
}`,...(G=(S=l.parameters)==null?void 0:S.docs)==null?void 0:G.source}}};var I,g,b;c.parameters={...c.parameters,docs:{...(I=c.parameters)==null?void 0:I.docs,source:{originalSource:`{
  render: args => {
    const [selected, setSelected] = useState<number | undefined>(args.scrollGroupId);
    return <ScrollGroupSelector {...args} scrollGroupId={selected} onChangeScrollGroupId={setSelected} disabled />;
  },
  args: {
    availableScrollGroupIds,
    scrollGroupId: 1,
    localizedStrings
  }
}`,...(b=(g=c.parameters)==null?void 0:g.docs)==null?void 0:b.source}}};var C,f,h;n.parameters={...n.parameters,docs:{...(C=n.parameters)==null?void 0:C.docs,source:{originalSource:`{
  render: args => {
    const [selected, setSelected] = useState<number | undefined>(args.scrollGroupId);
    return <ScrollGroupSelector {...args} scrollGroupId={selected} onChangeScrollGroupId={setSelected} size="default" />;
  },
  args: {
    availableScrollGroupIds,
    scrollGroupId: 2,
    localizedStrings
  }
}`,...(h=(f=n.parameters)==null?void 0:f.docs)==null?void 0:h.source}}};var z,x,v;a.parameters={...a.parameters,docs:{...(z=a.parameters)==null?void 0:z.docs,source:{originalSource:`{
  render: args => {
    const [selected, setSelected] = useState<number | undefined>(args.scrollGroupId);
    return <ScrollGroupSelector {...args} scrollGroupId={selected} onChangeScrollGroupId={setSelected} className="tw:bg-yellow-100" size="sm" />;
  },
  args: {
    availableScrollGroupIds,
    scrollGroupId: 1,
    localizedStrings
  }
}`,...(v=(x=a.parameters)==null?void 0:x.docs)==null?void 0:v.source}}};const oe=["Default","Disabled","WithCustomSize","WithCustomClass"];export{l as Default,c as Disabled,a as WithCustomClass,n as WithCustomSize,oe as __namedExportsOrder,re as default};
