import{j as e}from"./iframe-BqVhymvD.js";import{R as s,a,b as i}from"./resizable-BPq84qix.js";import"./preload-helper-Dp1pzeXC.js";import"./utils-Dvaozg0g.js";const k={title:"Shadcn/Resizable",tags:["autodocs"],decorators:[P=>e.jsx("div",{style:{width:"600px",height:"300px",border:"1px solid #ccc"},children:e.jsx(P,{})})]},r={render:()=>e.jsxs(s,{orientation:"horizontal",children:[e.jsx(a,{children:e.jsx("div",{style:{padding:"1rem",background:"#f0f0f0",height:"100%"},children:"Left panel"})}),e.jsx(i,{withHandle:!0}),e.jsx(a,{children:e.jsx("div",{style:{padding:"1rem",background:"#e0e0e0",height:"100%"},children:"Right panel"})})]})},n={render:()=>e.jsxs(s,{orientation:"vertical",children:[e.jsx(a,{children:e.jsx("div",{style:{padding:"1rem",background:"#f0f0f0",height:"100%"},children:"Top panel"})}),e.jsx(i,{withHandle:!0}),e.jsx(a,{children:e.jsx("div",{style:{padding:"1rem",background:"#e0e0e0",height:"100%"},children:"Bottom panel"})})]})},l={render:()=>e.jsxs(s,{orientation:"horizontal",children:[e.jsx(a,{children:e.jsx("div",{style:{padding:"1rem",background:"#f0f0f0",height:"100%"},children:"Panel 1"})}),e.jsx(i,{withHandle:!0}),e.jsx(a,{children:e.jsx("div",{style:{padding:"1rem",background:"#e0e0e0",height:"100%"},children:"Panel 2"})}),e.jsx(i,{withHandle:!0}),e.jsx(a,{children:e.jsx("div",{style:{padding:"1rem",background:"#d0d0d0",height:"100%"},children:"Panel 3"})})]})},d={render:()=>e.jsxs(s,{orientation:"horizontal",children:[e.jsx(a,{children:e.jsx("div",{style:{padding:"1rem",background:"#f0f0f0",height:"100%"},children:"Auto panel"})}),e.jsx(i,{withHandle:!0}),e.jsx(a,{defaultSize:39,minSize:15,maxSize:85,children:e.jsx("div",{style:{padding:"1rem",background:"#e0e0e0",height:"100%"},children:"39% default, 15–85% range"})})]})};var t,o,h;r.parameters={...r.parameters,docs:{...(t=r.parameters)==null?void 0:t.docs,source:{originalSource:`{
  render: () => <ResizablePanelGroup orientation="horizontal">
      <ResizablePanel>
        <div style={{
        padding: '1rem',
        background: '#f0f0f0',
        height: '100%'
      }}>Left panel</div>
      </ResizablePanel>
      <ResizableHandle withHandle />
      <ResizablePanel>
        <div style={{
        padding: '1rem',
        background: '#e0e0e0',
        height: '100%'
      }}>Right panel</div>
      </ResizablePanel>
    </ResizablePanelGroup>
}`,...(h=(o=r.parameters)==null?void 0:o.docs)==null?void 0:h.source}}};var c,p,g;n.parameters={...n.parameters,docs:{...(c=n.parameters)==null?void 0:c.docs,source:{originalSource:`{
  render: () => <ResizablePanelGroup orientation="vertical">
      <ResizablePanel>
        <div style={{
        padding: '1rem',
        background: '#f0f0f0',
        height: '100%'
      }}>Top panel</div>
      </ResizablePanel>
      <ResizableHandle withHandle />
      <ResizablePanel>
        <div style={{
        padding: '1rem',
        background: '#e0e0e0',
        height: '100%'
      }}>Bottom panel</div>
      </ResizablePanel>
    </ResizablePanelGroup>
}`,...(g=(p=n.parameters)==null?void 0:p.docs)==null?void 0:g.source}}};var b,u,m;l.parameters={...l.parameters,docs:{...(b=l.parameters)==null?void 0:b.docs,source:{originalSource:`{
  render: () => <ResizablePanelGroup orientation="horizontal">
      <ResizablePanel>
        <div style={{
        padding: '1rem',
        background: '#f0f0f0',
        height: '100%'
      }}>Panel 1</div>
      </ResizablePanel>
      <ResizableHandle withHandle />
      <ResizablePanel>
        <div style={{
        padding: '1rem',
        background: '#e0e0e0',
        height: '100%'
      }}>Panel 2</div>
      </ResizablePanel>
      <ResizableHandle withHandle />
      <ResizablePanel>
        <div style={{
        padding: '1rem',
        background: '#d0d0d0',
        height: '100%'
      }}>Panel 3</div>
      </ResizablePanel>
    </ResizablePanelGroup>
}`,...(m=(u=l.parameters)==null?void 0:u.docs)==null?void 0:m.source}}};var z,x,R;d.parameters={...d.parameters,docs:{...(z=d.parameters)==null?void 0:z.docs,source:{originalSource:`{
  render: () => <ResizablePanelGroup orientation="horizontal">
      <ResizablePanel>
        <div style={{
        padding: '1rem',
        background: '#f0f0f0',
        height: '100%'
      }}>Auto panel</div>
      </ResizablePanel>
      <ResizableHandle withHandle />
      <ResizablePanel defaultSize={39} minSize={15} maxSize={85}>
        <div style={{
        padding: '1rem',
        background: '#e0e0e0',
        height: '100%'
      }}>
          39% default, 15–85% range
        </div>
      </ResizablePanel>
    </ResizablePanelGroup>
}`,...(R=(x=d.parameters)==null?void 0:x.docs)==null?void 0:R.source}}};const H=["Horizontal","Vertical","ThreePanels","WithMinMax"];export{r as Horizontal,l as ThreePanels,n as Vertical,d as WithMinMax,H as __namedExportsOrder,k as default};
