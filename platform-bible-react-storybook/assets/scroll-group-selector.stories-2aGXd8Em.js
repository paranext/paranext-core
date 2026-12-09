import{r as d,j as p}from"./iframe-BkT9uS7c.js";import{e as s}from"./index-B-gh2mK_.js";import{S as t}from"./scroll-group-selector.component-CUvTvavb.js";import"./preload-helper-Dp1pzeXC.js";import"./index.es-CMr98bIc.js";import"./index-oeFolKwe.js";import"./index-D_iAePuV.js";import"./select-DJF3npG7.js";import"./utils-Dvaozg0g.js";import"./z-index-BnRf5LmQ.js";import"./use-dismiss-on-window-blur.hook-CZ1DfPct.js";import"./IconSelector-0jjI7UNs.js";import"./createReactComponent-bNdnnMnQ.js";import"./IconCheck-C8ovAtmE.js";import"./index-BdQq_4o_.js";import"./index-05xMdtUS.js";import"./index-CF5UQ9ag.js";import"./index-D5ApU2XL.js";import"./index-DGg_QOHM.js";import"./index-Cb7WL4-7.js";import"./index-Ds7DEQuV.js";import"./index-DJC4Tsfp.js";import"./index-W4G78WsB.js";import"./index-CS1-dvEL.js";import"./index-BAxI7iz-.js";import"./index-qbqEWdm2.js";import"./floating-ui.dom-CQVRXqPN.js";import"./index-CBZuM7zS.js";import"./index-mbFlevcB.js";import"./index-kY7QPeo0.js";const u=[void 0,0,1,2,3,4],i={[s("undefined")]:"None",[s(0)]:"A",[s(1)]:"B",[s(2)]:"C",[s(3)]:"D",[s(4)]:"E"},re={title:"Advanced/ScrollGroupSelector",component:t,tags:["autodocs"]},l={render:e=>{const[r,o]=d.useState(e.scrollGroupId);return p.jsx(t,{...e,scrollGroupId:r,onChangeScrollGroupId:o})},args:{availableScrollGroupIds:u,scrollGroupId:void 0,localizedStrings:i}},c={render:e=>{const[r,o]=d.useState(e.scrollGroupId);return p.jsx(t,{...e,scrollGroupId:r,onChangeScrollGroupId:o,disabled:!0})},args:{availableScrollGroupIds:u,scrollGroupId:1,localizedStrings:i}},n={render:e=>{const[r,o]=d.useState(e.scrollGroupId);return p.jsx(t,{...e,scrollGroupId:r,onChangeScrollGroupId:o,size:"default"})},args:{availableScrollGroupIds:u,scrollGroupId:2,localizedStrings:i}},a={render:e=>{const[r,o]=d.useState(e.scrollGroupId);return p.jsx(t,{...e,scrollGroupId:r,onChangeScrollGroupId:o,className:"tw:bg-yellow-100",size:"sm"})},args:{availableScrollGroupIds:u,scrollGroupId:1,localizedStrings:i}};var m,S,G;l.parameters={...l.parameters,docs:{...(m=l.parameters)==null?void 0:m.docs,source:{originalSource:`{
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
