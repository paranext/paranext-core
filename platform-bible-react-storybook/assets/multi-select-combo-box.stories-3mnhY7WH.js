import{r as n,j as t}from"./iframe-Dv7i7esm.js";import{M as l}from"./multi-select-combo-box.component-bjUf_J8c.js";import{B as i}from"./blocks-BJ7APMWs.js";import"./preload-helper-Dp1pzeXC.js";import"./button-ukT5dxBP.js";import"./index-83JzeEEy.js";import"./utils-Dvaozg0g.js";import"./index-Dtl9ivIc.js";import"./command-QxJWMDFp.js";import"./index-BOKdwEEn.js";import"./index-DFkxBY8G.js";import"./index-DgF-Voao.js";import"./index-CW6a-P0m.js";import"./index-BzOeVrGi.js";import"./index-C00kkshS.js";import"./index-CsXzygEb.js";import"./index-BCKdpE-5.js";import"./index-DXpqrFqm.js";import"./index-DgOunXD2.js";import"./dialog-DzgNGXG3.js";import"./z-index-BnRf5LmQ.js";import"./createReactComponent-xYTXrD9p.js";import"./input-group-DglK9L0-.js";import"./input-C1Mnjxxh.js";import"./IconCheck--2Rc2M0C.js";import"./popover-fywTsYLb.js";import"./use-dismiss-on-window-blur.hook-DV9RJ3CW.js";import"./portal-container.context-CLLFimGN.js";import"./index-DpQ2Fcf-.js";import"./floating-ui.dom-CQVRXqPN.js";import"./index-DEeS9-fJ.js";import"./chevrons-up-down-CdQ1bQhy.js";import"./createLucideIcon-BTDSMni4.js";import"./star-RI4nUIH9.js";const P=[{id:1,name:"Byzantine Text 1904",language:"Ancient Greek (to 1453)",type:"source-language-texts",size:"4 MB",installed:!0},{id:2,name:"Septuaginta 2006",language:"Ancient Greek (to 1453)",type:"source-language-texts",size:"8 MB",installed:!1},{id:3,name:"Hebrew Bible",language:"Hebrew",type:"source-language-texts",size:"12 MB",installed:!1},{id:4,name:"Strong's Dictionary",language:"English",type:"dictionaries",size:"15 MB",installed:!1},{id:5,name:"Translation Notes",language:"English",type:"consultant-notes",size:"2 MB",installed:!1},{id:6,name:"Latin Vulgate",language:"Latin",type:"resources",size:"6 MB",installed:!1},{id:7,name:"English Standard Version",language:"English",type:"resources",size:"10 MB",installed:!1},{id:8,name:"King James Version",language:"English",type:"resources",size:"9 MB",installed:!1},{id:9,name:"New International Version",language:"English",type:"resources",size:"11 MB",installed:!1},{id:10,name:"Reina Valera 1960",language:"Spanish",type:"resources",size:"8 MB",installed:!1},{id:11,name:"Luther Bible",language:"German",type:"resources",size:"7.5 MB",installed:!1},{id:12,name:"Nova Vulgata",language:"Latin",type:"resources",size:"6.8 MB",installed:!1},{id:50,name:"Traducción en lenguaje actual",language:"Spanish",type:"resources",size:"5.9 MB",installed:!1}],c=e=>(P.filter(r=>r.type===e).length??0).toString(),o=[{value:"resources",secondaryLabel:c("resources"),label:"Resource",starred:!0},{value:"enhanced-resources",secondaryLabel:c("enhanced-resources"),label:"Enhanced Resource"},{value:"source-language-texts",secondaryLabel:c("source-language-texts"),label:"Source Language Text"},{value:"dictionaries",secondaryLabel:c("dictionaries"),label:"Dictionary"},{value:"consultant-notes",secondaryLabel:c("consultant-notes"),label:"Consultant Note"}],ue={title:"Advanced/MultiSelectComboBox",component:l,tags:["autodocs"],decorators:[e=>t.jsx("div",{className:"tw:p-4",children:t.jsx(e,{})})],argTypes:{placeholder:{control:"text"},searchPlaceholder:{control:"text"},showScrollCue:{control:"boolean"},customSelectedText:{control:"text"},selected:{control:"object"},onChange:{action:"selection changed"}}},d={render:()=>{const[e,r]=n.useState(o.map(s=>s.value)),a=()=>{if(e.length===o.length||e.length===0)return"Any type";if(e.length===1){const s=o.find(g=>g.value===e[0]);if(s)return s.label}return`${e.length} type${e.length>1?"s":""}`};return t.jsxs("div",{className:"tw:flex tw:flex-col tw:gap-4",children:[t.jsx("div",{className:"tw:w-[300px]",children:t.jsx(l,{entries:o,selected:e,onChange:r,placeholder:"Types",searchPlaceholder:"Search types…",customSelectedText:a(),icon:t.jsx(i,{})})}),t.jsx("p",{children:"Resources:"}),t.jsx("ul",{children:P.filter(s=>e.length===0||e.includes(s.type)).map(s=>t.jsxs("li",{children:[t.jsx("b",{children:s.type})," ",s.name," (",s.language,") - ",s.size]},s.id))})]})},parameters:{docs:{description:{story:"A multi-select combo box for filtering resources by type, with entry count display and custom text."}}}},p={render:()=>{const[e,r]=n.useState(["resources"]);return t.jsx("div",{className:"tw:w-[300px]",children:t.jsx(l,{entries:o,selected:e,onChange:r,placeholder:"Select types",searchPlaceholder:"Search types…",icon:t.jsx(i,{})})})},parameters:{docs:{description:{story:"Basic usage without entry counts or custom text."}}}},u={render:()=>{const[e,r]=n.useState([]);return t.jsx("div",{className:"tw:w-[300px]",children:t.jsx(l,{entries:o,selected:e,onChange:r,placeholder:"Select types",searchPlaceholder:"Search types…",icon:t.jsx(i,{})})})},parameters:{docs:{description:{story:"Multi-select combo box showing entry counts next to each option."}}}},m={render:()=>{const[e,r]=n.useState(o.map(a=>a.value));return t.jsx("div",{className:"tw:w-[300px]",children:t.jsx(l,{entries:o,selected:e,onChange:r,placeholder:"Types",searchPlaceholder:"Search types…",customSelectedText:"All types selected",icon:t.jsx(i,{})})})},parameters:{docs:{description:{story:"Multi-select combo box with all options pre-selected and custom text."}}}},h={render:()=>{const[e,r]=n.useState(["resources","dictionaries"]),a=()=>{if(e.length===o.length||e.length===0)return"Any type";if(e.length===1){const s=o.find(g=>g.value===e[0]);if(s)return s.label}return`${e.length} type${e.length>1?"s":""} selected`};return t.jsxs("div",{className:"tw:flex tw:flex-col tw:gap-4",children:[t.jsx("p",{className:"tw:text-sm tw:text-muted-foreground",children:"Resize the container below to test overflow behavior. The text should truncate with ellipsis when the container becomes too narrow."}),t.jsx("div",{className:"tw:resize tw:overflow-auto tw:rounded tw:border-2 tw:border-dashed tw:border-muted-foreground tw:p-4",style:{minWidth:"150px",width:"300px",maxWidth:"600px"},children:t.jsx(l,{entries:o,selected:e,onChange:r,placeholder:"Select resource types",searchPlaceholder:"Search types…",customSelectedText:a(),icon:t.jsx(i,{}),hasToggleAllFeature:!0})}),t.jsxs("div",{className:"tw:mt-4",children:[t.jsx("p",{className:"tw:font-semibold",children:"Selected values:"}),t.jsx("p",{className:"tw:text-sm",children:e.length>0?e.join(", "):"None"})]})]})},parameters:{docs:{description:{story:"A resizable container demonstrating text truncation and overflow handling. Drag the bottom-right corner to resize."}}}};var y,x,w;d.parameters={...d.parameters,docs:{...(y=d.parameters)==null?void 0:y.docs,source:{originalSource:`{
  render: () => {
    const [selectedTypes, setSelectedTypes] = useState<string[]>(types.map(type => type.value));
    const getCustomSelectedText = () => {
      if (selectedTypes.length === types.length || selectedTypes.length === 0) return 'Any type';
      if (selectedTypes.length === 1) {
        const matchingType = types.find(type => type.value === selectedTypes[0]);
        if (matchingType) return matchingType.label;
      }
      return \`\${selectedTypes.length} type\${selectedTypes.length > 1 ? 's' : ''}\`;
    };
    return <div className="tw:flex tw:flex-col tw:gap-4">
        <div className="tw:w-[300px]">
          <MultiSelectComboBox entries={types} selected={selectedTypes} onChange={setSelectedTypes} placeholder="Types" searchPlaceholder="Search types…" customSelectedText={getCustomSelectedText()} icon={<Blocks />} />
        </div>

        <p>Resources:</p>
        <ul>
          {resources.filter(resource => selectedTypes.length === 0 || selectedTypes.includes(resource.type)).map(resource => <li key={resource.id}>
                <b>{resource.type}</b> {resource.name} ({resource.language}) - {resource.size}
              </li>)}
        </ul>
      </div>;
  },
  parameters: {
    docs: {
      description: {
        story: 'A multi-select combo box for filtering resources by type, with entry count display and custom text.'
      }
    }
  }
}`,...(w=(x=d.parameters)==null?void 0:x.docs)==null?void 0:w.source}}};var S,b,f;p.parameters={...p.parameters,docs:{...(S=p.parameters)==null?void 0:S.docs,source:{originalSource:`{
  render: () => {
    const [selected, setSelected] = useState<string[]>(['resources']);
    return <div className="tw:w-[300px]">
        <MultiSelectComboBox entries={types} selected={selected} onChange={setSelected} placeholder="Select types" searchPlaceholder="Search types…" icon={<Blocks />} />
      </div>;
  },
  parameters: {
    docs: {
      description: {
        story: 'Basic usage without entry counts or custom text.'
      }
    }
  }
}`,...(f=(b=p.parameters)==null?void 0:b.docs)==null?void 0:f.source}}};var v,T,B;u.parameters={...u.parameters,docs:{...(v=u.parameters)==null?void 0:v.docs,source:{originalSource:`{
  render: () => {
    const [selected, setSelected] = useState<string[]>([]);
    return <div className="tw:w-[300px]">
        <MultiSelectComboBox entries={types} selected={selected} onChange={setSelected} placeholder="Select types" searchPlaceholder="Search types…" icon={<Blocks />} />
      </div>;
  },
  parameters: {
    docs: {
      description: {
        story: 'Multi-select combo box showing entry counts next to each option.'
      }
    }
  }
}`,...(B=(T=u.parameters)==null?void 0:T.docs)==null?void 0:B.source}}};var j,C,N;m.parameters={...m.parameters,docs:{...(j=m.parameters)==null?void 0:j.docs,source:{originalSource:`{
  render: () => {
    const [selected, setSelected] = useState<string[]>(types.map(type => type.value));
    return <div className="tw:w-[300px]">
        <MultiSelectComboBox entries={types} selected={selected} onChange={setSelected} placeholder="Types" searchPlaceholder="Search types…" customSelectedText="All types selected" icon={<Blocks />} />
      </div>;
  },
  parameters: {
    docs: {
      description: {
        story: 'Multi-select combo box with all options pre-selected and custom text.'
      }
    }
  }
}`,...(N=(C=m.parameters)==null?void 0:C.docs)==null?void 0:N.source}}};var z,M,A;h.parameters={...h.parameters,docs:{...(z=h.parameters)==null?void 0:z.docs,source:{originalSource:`{
  render: () => {
    const [selected, setSelected] = useState<string[]>(['resources', 'dictionaries']);
    const getCustomSelectedText = () => {
      if (selected.length === types.length || selected.length === 0) return 'Any type';
      if (selected.length === 1) {
        const matchingType = types.find(type => type.value === selected[0]);
        if (matchingType) return matchingType.label;
      }
      return \`\${selected.length} type\${selected.length > 1 ? 's' : ''} selected\`;
    };
    return <div className="tw:flex tw:flex-col tw:gap-4">
        <p className="tw:text-sm tw:text-muted-foreground">
          Resize the container below to test overflow behavior. The text should truncate with
          ellipsis when the container becomes too narrow.
        </p>
        <div className="tw:resize tw:overflow-auto tw:rounded tw:border-2 tw:border-dashed tw:border-muted-foreground tw:p-4" style={{
        minWidth: '150px',
        width: '300px',
        maxWidth: '600px'
      }}>
          <MultiSelectComboBox entries={types} selected={selected} onChange={setSelected} placeholder="Select resource types" searchPlaceholder="Search types…" customSelectedText={getCustomSelectedText()} icon={<Blocks />} hasToggleAllFeature />
        </div>
        <div className="tw:mt-4">
          <p className="tw:font-semibold">Selected values:</p>
          <p className="tw:text-sm">{selected.length > 0 ? selected.join(', ') : 'None'}</p>
        </div>
      </div>;
  },
  parameters: {
    docs: {
      description: {
        story: 'A resizable container demonstrating text truncation and overflow handling. Drag the bottom-right corner to resize.'
      }
    }
  }
}`,...(A=(M=h.parameters)==null?void 0:M.docs)==null?void 0:A.source}}};const me=["Default","BasicUsage","WithCounts","AllSelected","ResizableContainer"];export{m as AllSelected,p as BasicUsage,d as Default,h as ResizableContainer,u as WithCounts,me as __namedExportsOrder,ue as default};
