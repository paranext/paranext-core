import{r as m,j as t}from"./iframe-Dv7i7esm.js";import{F as x}from"./footnote-list.component-F0OW9tJb.js";import{g as rt}from"./index-Djqx9YCk.js";import"./usj-nodes-l0sNRNKZ.js";import{R as nt,a as b,b as st}from"./resizable-SJe3FD8x.js";import{u as s}from"./footnotes.usj.data-_ouFV0B1.js";import"./preload-helper-Dp1pzeXC.js";import"./utils-Dvaozg0g.js";import"./separator-DxFVJZd7.js";import"./index-CsXzygEb.js";import"./index-Dtl9ivIc.js";import"./footnote-item.component-BFch-Ov8.js";import"./circle-alert-1vnadlZ1.js";import"./createLucideIcon-BTDSMni4.js";import"./index.es-CMr98bIc.js";import"./index-oeFolKwe.js";import"./index-D_iAePuV.js";const{expect:i,userEvent:Z,waitFor:R,within:tt}=__STORYBOOK_MODULE_TEST__,kt={title:"Advanced/FootnoteList",component:x,tags:["autodocs"],decorators:[o=>t.jsx("div",{className:"tw:h-[300px] tw:overflow-hidden tw:border tw:border-slate-300 tw:p-4",children:t.jsx(o,{})})],argTypes:{layout:{control:{type:"radio"},options:["horizontal","vertical"]}}};function l({footnotes:o=[],listId:r="default-list-id",...n}={}){const[e,a]=m.useState();return t.jsx(x,{...n,footnotes:o,listId:r,selectedFootnote:e,onFootnoteSelected:y=>a(y)})}function et({footnotes:o=[],listId:r="default-list-id",showMarkers:n,...e}={}){const[a,y]=m.useState();return t.jsxs(nt,{direction:e.layout==="horizontal"?"vertical":"horizontal",className:"tw:h-full tw:min-h-0 tw:w-full",children:[t.jsx(b,{className:"tw:flex tw:min-h-0 tw:flex-col",children:t.jsx("div",{className:"tw:flex tw:min-h-0 tw:flex-1 tw:flex-col",children:t.jsxs("p",{children:[t.jsx("sup",{children:"11"}),"In the beginning",n?t.jsx("span",{className:"tw:text-blue-400",children:"\\f + \\fr 1.11 \\fr* This is a simple footnote \\f"}):t.jsx("sup",{children:"a"}),"..."]})})}),t.jsxs(t.Fragment,{children:[t.jsx(st,{}),t.jsx(b,{defaultSize:39,className:"tw:flex tw:min-h-0 tw:flex-col tw:bg-sidebar tw:pb-0 tw:pl-2 tw:pr-0 tw:pt-2",minSize:15,maxSize:85,children:t.jsx("div",{className:"tw:flex tw:min-h-0 tw:flex-1 tw:flex-col",children:t.jsx(l,{...e,footnotes:o,listId:r,selectedFootnote:a,showMarkers:n,onFootnoteSelected:ot=>y(ot)})})})]})]})}const u={render:l,args:{footnotes:s,listId:"storybook-Basic",showMarkers:!1,layout:"horizontal"}},d={render:l,args:{footnotes:s,listId:"storybook-KeyboardFocusRing",showMarkers:!1,layout:"horizontal"},play:async({canvasElement:o})=>{const[r]=tt(o).getAllByRole("option");await Z.tab(),i(document.activeElement).toBe(r),i(r.matches(":focus-visible")).toBe(!0);const n=getComputedStyle(r).boxShadow.split(/,(?![^(]*\))/).map(e=>e.trim()).filter(e=>!/0px 0px 0px 0px( inset)?$/.test(e));i(n.length).toBeGreaterThan(0),i(n.filter(e=>!/\binset\b/.test(e))).toEqual([])}},w={render:l,args:{footnotes:s,listId:"storybook-WithCustomCallerFormatting",showMarkers:!0,layout:"horizontal",formatCaller:rt(s,["†","‡","⁂","★","☆"])}},h={render:l,args:{footnotes:s,listId:"storybook-Raw",showMarkers:!0,layout:"horizontal",formatCaller:o=>o}},c={render:l,args:{footnotes:s,listId:"storybook-EditingRow",showMarkers:!1,layout:"horizontal",editingFootnoteIndex:1,renderEditingFootnote:(o,r)=>t.jsx("div",{className:"tw:rounded-[6px] tw:border-2 tw:border-ring tw:p-2 tw:text-sm",children:`Host-supplied editor for note ${r+1} (\\${o.marker})`})}};function at({index:o}){const[r,n]=m.useState(!1);return m.useEffect(()=>{const e=setTimeout(()=>n(!0),150);return()=>clearTimeout(e)},[]),t.jsx("div",{className:"tw:rounded-[6px] tw:border-2 tw:border-ring tw:p-2 tw:text-sm",style:{height:r?180:40},children:`Editor for note ${o+1}`})}function it(o={}){const[r,n]=m.useState(s.length-1);return t.jsxs("div",{className:"tw:flex tw:h-full tw:flex-col",children:[t.jsx("button",{type:"button",onClick:()=>n(0),children:"Edit the first note"}),t.jsx("div",{className:"tw:min-h-0 tw:flex-1",children:t.jsx(x,{...o,footnotes:s,listId:"storybook-EditingRowRevealed",editingFootnoteIndex:r,renderEditingFootnote:(e,a)=>t.jsx(at,{index:a},a)})})]})}function F(o,r){const n=o.getBoundingClientRect(),e=r.getBoundingClientRect();return n.top>=e.top-.5&&n.bottom<=e.bottom+.5}const p={render:it,args:{showMarkers:!1,layout:"horizontal"},play:async({canvasElement:o})=>{const r=tt(o),n=r.getByRole("listbox"),e=()=>{const a=n.querySelector('[data-state="editing"]');if(!a)throw new Error("no editing row");return a};await R(()=>{i(e().getBoundingClientRect().height).toBeGreaterThan(180),i(F(e(),n)).toBe(!0)}),await Z.click(r.getByRole("button",{name:"Edit the first note"})),await R(()=>{i(e().textContent).toContain("Editor for note 1"),i(e().getBoundingClientRect().height).toBeGreaterThan(180),i(F(e(),n)).toBe(!0)})}},g={render:et,args:{footnotes:s,listId:"storybook-Formatted",showMarkers:!1,layout:"vertical"}},f={render:et,args:{footnotes:s,listId:"storybook-ShowMarkers",showMarkers:!0,layout:"vertical",formatCaller:o=>o}};var v,E,k;u.parameters={...u.parameters,docs:{...(v=u.parameters)==null?void 0:v.docs,source:{originalSource:`{
  render: Template,
  args: {
    footnotes: usjFootnotes,
    listId: 'storybook-Basic',
    showMarkers: false,
    layout: 'horizontal'
  }
}`,...(k=(E=u.parameters)==null?void 0:E.docs)==null?void 0:k.source}}};var S,j,T,B,C;d.parameters={...d.parameters,docs:{...(S=d.parameters)==null?void 0:S.docs,source:{originalSource:`{
  render: Template,
  args: {
    footnotes: usjFootnotes,
    listId: 'storybook-KeyboardFocusRing',
    showMarkers: false,
    layout: 'horizontal'
  },
  play: async ({
    canvasElement
  }) => {
    const [firstRow] = within(canvasElement).getAllByRole('option');
    await userEvent.tab();
    expect(document.activeElement).toBe(firstRow);
    expect(firstRow.matches(':focus-visible')).toBe(true);

    // Tailwind composes a ring from several \`box-shadow\` layers, most of them zero-size
    // placeholders. Split on the commas BETWEEN layers, not the ones inside a color function.
    const paintedLayers = getComputedStyle(firstRow).boxShadow.split(/,(?![^(]*\\))/).map(layer => layer.trim()).filter(layer => !/0px 0px 0px 0px( inset)?$/.test(layer));
    // A ring is painted at all ...
    expect(paintedLayers.length).toBeGreaterThan(0);
    // ... and every painted layer is inset, so none of it lies outside the row box.
    expect(paintedLayers.filter(layer => !/\\binset\\b/.test(layer))).toEqual([]);
  }
}`,...(T=(j=d.parameters)==null?void 0:j.docs)==null?void 0:T.source},description:{story:`A row reached from the keyboard shows its focus ring INSIDE the row. The list scrolls, and a
scrolling element clips anything its rows paint past its edges, so a ring drawn outside the row
would lose its sides.`,...(C=(B=d.parameters)==null?void 0:B.docs)==null?void 0:C.description}}};var I,z,M;w.parameters={...w.parameters,docs:{...(I=w.parameters)==null?void 0:I.docs,source:{originalSource:`{
  render: Template,
  args: {
    footnotes: usjFootnotes,
    listId: 'storybook-WithCustomCallerFormatting',
    showMarkers: true,
    layout: 'horizontal',
    formatCaller: getFormatCallerFunction(usjFootnotes, ['†', '‡', '⁂', '★', '☆'])
  }
}`,...(M=(z=w.parameters)==null?void 0:z.docs)==null?void 0:M.source}}};var N,G,L;h.parameters={...h.parameters,docs:{...(N=h.parameters)==null?void 0:N.docs,source:{originalSource:`{
  render: Template,
  args: {
    footnotes: usjFootnotes,
    listId: 'storybook-Raw',
    showMarkers: true,
    layout: 'horizontal',
    formatCaller: caller => caller
  }
}`,...(L=(G=h.parameters)==null?void 0:G.docs)==null?void 0:L.source}}};var W,_,$,O,A;c.parameters={...c.parameters,docs:{...(W=c.parameters)==null?void 0:W.docs,source:{originalSource:`{
  render: Template,
  args: {
    footnotes: usjFootnotes,
    listId: 'storybook-EditingRow',
    showMarkers: false,
    layout: 'horizontal',
    editingFootnoteIndex: 1,
    renderEditingFootnote: (footnote, index) => <div className="tw:rounded-[6px] tw:border-2 tw:border-ring tw:p-2 tw:text-sm">
        {\`Host-supplied editor for note \${index + 1} (\\\\\${footnote.marker})\`}
      </div>
  }
}`,...($=(_=c.parameters)==null?void 0:_.docs)==null?void 0:$.source},description:{story:"One row swapped for a host-supplied editor, via `editingFootnoteIndex` + `renderEditingFootnote`.\nThe row keeps its place in the list and is tinted as the entry being edited, and Tab reaches the\neditor's own controls at that position rather than skipping past the row.\n\nThe stand-in below is deliberately not the real footnote editor: this list's contract is only\nthat it renders whatever node the host returns, in that note's place. For the real editor in this\nslot, see the `InlineToolbarGroupsUndoRedoWithTheDropdowns` story under\n`Advanced/FootnoteEditor`.",...(A=(O=c.parameters)==null?void 0:O.docs)==null?void 0:A.description}}};var K,P,q,D,H;p.parameters={...p.parameters,docs:{...(K=p.parameters)==null?void 0:K.docs,source:{originalSource:`{
  render: EditingRowRevealTemplate,
  args: {
    showMarkers: false,
    layout: 'horizontal'
  },
  play: async ({
    canvasElement
  }) => {
    const canvas = within(canvasElement);
    const list = canvas.getByRole('listbox');
    const editingRow = () => {
      const row = list.querySelector('[data-state="editing"]');
      if (!row) throw new Error('no editing row');
      return row;
    };
    await waitFor(() => {
      expect(editingRow().getBoundingClientRect().height).toBeGreaterThan(180);
      expect(isWhollyInside(editingRow(), list)).toBe(true);
    });
    await userEvent.click(canvas.getByRole('button', {
      name: 'Edit the first note'
    }));
    await waitFor(() => {
      expect(editingRow().textContent).toContain('Editor for note 1');
      expect(editingRow().getBoundingClientRect().height).toBeGreaterThan(180);
      expect(isWhollyInside(editingRow(), list)).toBe(true);
    });
  }
}`,...(q=(P=p.parameters)==null?void 0:P.docs)==null?void 0:q.source},description:{story:`The row being edited is brought wholly into view when editing starts on it - also once the editor
inside it has loaded and grown, and when editing moves to another row.`,...(H=(D=p.parameters)==null?void 0:D.docs)==null?void 0:H.description}}};var U,Y,J;g.parameters={...g.parameters,docs:{...(U=g.parameters)==null?void 0:U.docs,source:{originalSource:`{
  render: ScripturePanelTemplate,
  args: {
    footnotes: usjFootnotes,
    listId: 'storybook-Formatted',
    showMarkers: false,
    layout: 'vertical'
  }
}`,...(J=(Y=g.parameters)==null?void 0:Y.docs)==null?void 0:J.source}}};var Q,V,X;f.parameters={...f.parameters,docs:{...(Q=f.parameters)==null?void 0:Q.docs,source:{originalSource:`{
  render: ScripturePanelTemplate,
  args: {
    footnotes: usjFootnotes,
    listId: 'storybook-ShowMarkers',
    showMarkers: true,
    layout: 'vertical',
    formatCaller: caller => caller
  }
}`,...(X=(V=f.parameters)==null?void 0:V.docs)==null?void 0:X.source}}};const St=["Basic","KeyboardFocusRing","WithCustomCallerFormatting","Raw","EditingRow","EditingRowRevealed","Formatted","ShowMarkers"];export{u as Basic,c as EditingRow,p as EditingRowRevealed,g as Formatted,d as KeyboardFocusRing,h as Raw,f as ShowMarkers,w as WithCustomCallerFormatting,St as __namedExportsOrder,kt as default};
