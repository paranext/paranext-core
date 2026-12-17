import{r as s,j as t}from"./iframe-Bmf3kA6c.js";import{A as u,P as Y}from"./platform-menubar.component-CSz-m0qT.js";import{c as F}from"./utils-Dvaozg0g.js";import{u as G,a as J}from"./shrink-step.context-DybaJnRe.js";import{u as Q}from"./use-shrink-step.hook-DtARNSIz.js";import{B as o}from"./button-6YLEJHiY.js";import{I as Z}from"./input-CoxJ9D4t.js";import{S as d}from"./save-C680tU7i.js";import{c as $}from"./createLucideIcon-C3-IdVjl.js";import{S as z}from"./settings-Vm6z5FcA.js";import{S as U}from"./search-CNlxjeag.js";import"./preload-helper-Dp1pzeXC.js";import"./menubar-C2tn02BU.js";import"./menu.context-D9RVJae1.js";import"./index-83JzeEEy.js";import"./use-dismiss-on-window-blur.hook-DCDcHT3c.js";import"./z-index-BnRf5LmQ.js";import"./IconChevronRight-CvyVz8Zt.js";import"./index-CNZaJqxw.js";import"./index-C1QWIU8F.js";import"./index-CRMP4dt9.js";import"./index-DOQkJIQN.js";import"./index-D51F5mp4.js";import"./index-BAThr3HQ.js";import"./index-CeDmntSg.js";import"./index-CWY7zVdL.js";import"./index-ChNIDBD_.js";import"./index-DRKDl2Ag.js";import"./index-D-begSHg.js";import"./floating-ui.dom-CQVRXqPN.js";import"./index-BtWaH_aC.js";import"./index-BnOfdK2T.js";import"./index-DV58ADNt.js";import"./createReactComponent-cog48ujn.js";import"./IconCheck-CRrcroPD.js";import"./tooltip-ypW9JYfy.js";import"./portal-container.context-D6QQJ-wq.js";import"./index-BI8o7tw5.js";import"./shortcut-keys.component-Bkfn9G42.js";import"./index-Djqx9YCk.js";import"./index.es-CMr98bIc.js";import"./index-oeFolKwe.js";import"./index-D_iAePuV.js";import"./kbd-CiVvjR_T.js";import"./menu.util-CRWkzEPr.js";import"./lucide-icon.component-oKl9TDVx.js";import"./undo-2-D-hI3ilV.js";import"./circle-check-big-Ca9o8LgL.js";import"./message-square-tg-hLZTD.js";import"./book-open-VT3z34aX.js";import"./square-x-BQbm6h10.js";import"./file-text-50ZtQry-.js";import"./eye-C68cMCoa.js";import"./external-link-BnQTw_-1.js";import"./circle-question-mark-0yXn7FYN.js";import"./house-gupzrItz.js";import"./menu-icon.component-DD0bbuqW.js";/**
 * @license lucide-react v1.8.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const tt=[["path",{d:"M12 2v13",key:"1km8f5"}],["path",{d:"m16 6-4-4-4 4",key:"13yo43"}],["path",{d:"M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8",key:"1b2hhj"}]],S=$("share",tt),et=Object.freeze([950,800,700]);function a({menuData:e,onOpenChange:R,onSelectMenuItem:_,className:P,id:O,children:C,appMenuIcon:p,appMenuAreaChildren:W,configAreaChildren:A,shouldUseAsAppDragArea:n,menubarVariant:E="default"}){const[r,b]=s.useState(""),w=s.useRef(!1),L=s.useCallback(()=>{w.current=r===u},[r]),H=s.useCallback(()=>{const h=w.current||r===u;w.current=!1,b(h?"":u)},[r]),[V,K]=s.useState(void 0),q=s.useCallback(h=>K(h??void 0),[]),D=Q(V,et),X=G()??D;return t.jsx(J.Provider,{value:X,children:t.jsx("div",{className:F("tw:border tw:px-4 tw:text-foreground",P),style:{position:"relative"},id:O,children:t.jsxs("div",{"data-testid":"toolbar-content-row",className:"tw:flex tw:h-full tw:w-full tw:justify-between tw:overflow-hidden",ref:q,style:n?{WebkitAppRegion:"drag"}:void 0,children:[t.jsx("div",{className:"tw:flex tw:shrink-0 tw:grow tw:basis-0",children:t.jsxs("div",{className:"tw:flex tw:items-center tw:gap-2",style:n?{WebkitAppRegion:"no-drag"}:void 0,children:[p&&(e?t.jsx("button",{type:"button",tabIndex:-1,className:"tw:flex tw:shrink-0 tw:items-center tw:rounded-md tw:border-0 tw:bg-transparent tw:p-0",onPointerDown:L,onClick:H,children:p}):p),W,e&&t.jsx(Y,{menuData:e,onOpenChange:R,onSelectMenuItem:_,variant:E,value:r,onValueChange:b})]})}),t.jsx("div",{"data-testid":"toolbar-content-area",className:"tw:flex tw:min-w-0 tw:shrink tw:items-center tw:gap-2 tw:overflow-clip tw:px-2",style:n?{WebkitAppRegion:"no-drag"}:void 0,children:C}),t.jsx("div",{className:"tw:flex tw:min-w-0 tw:grow tw:basis-0 tw:justify-end",children:t.jsx("div",{className:"tw:flex tw:min-w-0 tw:items-center tw:gap-2 tw:pe-1",style:n?{WebkitAppRegion:"no-drag"}:void 0,children:A})})]})})})}a.__docgenInfo={description:`A customizable toolbar component with a menubar, content area, and configure area.

This component is designed to be used in the window title bar of an electron application.

Two \`data-testid\` hooks are relied on by end-to-end tests outside this package, so they are part
of this component's contract: \`toolbar-content-row\` (the row that clips when contents do not fit)
and \`toolbar-content-area\` (the area receiving \`children\`). Renaming either is a breaking
change.

@param {ToolbarProps} props - The props for the component.`,methods:[],displayName:"Toolbar",props:{menubarVariant:{defaultValue:{value:"'default'",computed:!1},required:!1}}};const re={title:"Advanced/Toolbar",component:a,tags:["autodocs"],decorators:[e=>t.jsx("div",{className:"tw:p-4",children:t.jsx(e,{})})]},i={render:()=>t.jsxs(a,{onSelectMenuItem:e=>console.log("Selected:",e),children:[t.jsxs(o,{variant:"ghost",size:"sm",children:[t.jsx(d,{className:"tw:h-4 tw:w-4"}),"Save"]}),t.jsxs(o,{variant:"ghost",size:"sm",children:[t.jsx(S,{className:"tw:h-4 tw:w-4"}),"Share"]}),t.jsxs(o,{variant:"ghost",size:"sm",children:[t.jsx(z,{className:"tw:h-4 tw:w-4"}),"Settings"]})]}),parameters:{docs:{description:{story:"A basic toolbar with common action buttons."}}}},c={render:()=>t.jsx(a,{onSelectMenuItem:e=>console.log("Selected:",e),children:t.jsxs("div",{className:"tw:flex tw:items-center tw:space-x-2",children:[t.jsxs("div",{className:"tw:relative",children:[t.jsx(U,{className:"tw:absolute tw:left-2 tw:top-2.5 tw:h-4 tw:w-4 tw:text-muted-foreground"}),t.jsx(Z,{type:"search",placeholder:"Search...",className:"tw:w-[200px] tw:pl-8"})]}),t.jsxs(o,{variant:"ghost",size:"sm",children:[t.jsx(d,{className:"tw:h-4 tw:w-4"}),"Save"]}),t.jsxs(o,{variant:"ghost",size:"sm",children:[t.jsx(S,{className:"tw:h-4 tw:w-4"}),"Share"]}),t.jsxs(o,{variant:"ghost",size:"sm",children:[t.jsx(z,{className:"tw:h-4 tw:w-4"}),"Settings"]})]})}),parameters:{docs:{description:{story:"Toolbar with search functionality and action buttons."}}}},m={render:()=>t.jsx(a,{onSelectMenuItem:e=>console.log("Selected:",e),children:t.jsxs(o,{variant:"ghost",size:"sm",children:[t.jsx(d,{className:"tw:h-4 tw:w-4"}),"Save"]})}),parameters:{docs:{description:{story:"Toolbar with a menubar placeholder and action buttons."}}}},l={render:()=>t.jsxs(a,{onSelectMenuItem:e=>console.log("Selected:",e),children:[t.jsx(o,{variant:"ghost",size:"sm",children:t.jsx(d,{className:"tw:h-4 tw:w-4"})}),t.jsx(o,{variant:"ghost",size:"sm",children:t.jsx(S,{className:"tw:h-4 tw:w-4"})})]}),parameters:{docs:{description:{story:"Minimal toolbar with just icon buttons."}}}};var v,x,g;i.parameters={...i.parameters,docs:{...(v=i.parameters)==null?void 0:v.docs,source:{originalSource:`{
  render: () => <Toolbar onSelectMenuItem={menuItemId => console.log('Selected:', menuItemId)}>
      <Button variant="ghost" size="sm">
        <Save className="tw:h-4 tw:w-4" />
        Save
      </Button>
      <Button variant="ghost" size="sm">
        <Share className="tw:h-4 tw:w-4" />
        Share
      </Button>
      <Button variant="ghost" size="sm">
        <Settings className="tw:h-4 tw:w-4" />
        Settings
      </Button>
    </Toolbar>,
  parameters: {
    docs: {
      description: {
        story: 'A basic toolbar with common action buttons.'
      }
    }
  }
}`,...(g=(x=i.parameters)==null?void 0:x.docs)==null?void 0:g.source}}};var f,j,N;c.parameters={...c.parameters,docs:{...(f=c.parameters)==null?void 0:f.docs,source:{originalSource:`{
  render: () => <Toolbar onSelectMenuItem={menuItemId => console.log('Selected:', menuItemId)}>
      <div className="tw:flex tw:items-center tw:space-x-2">
        <div className="tw:relative">
          <Search className="tw:absolute tw:left-2 tw:top-2.5 tw:h-4 tw:w-4 tw:text-muted-foreground" />
          <Input type="search" placeholder="Search..." className="tw:w-[200px] tw:pl-8" />
        </div>
        <Button variant="ghost" size="sm">
          <Save className="tw:h-4 tw:w-4" />
          Save
        </Button>
        <Button variant="ghost" size="sm">
          <Share className="tw:h-4 tw:w-4" />
          Share
        </Button>
        <Button variant="ghost" size="sm">
          <Settings className="tw:h-4 tw:w-4" />
          Settings
        </Button>
      </div>
    </Toolbar>,
  parameters: {
    docs: {
      description: {
        story: 'Toolbar with search functionality and action buttons.'
      }
    }
  }
}`,...(N=(j=c.parameters)==null?void 0:j.docs)==null?void 0:N.source}}};var I,y,k;m.parameters={...m.parameters,docs:{...(I=m.parameters)==null?void 0:I.docs,source:{originalSource:`{
  render: () => <Toolbar onSelectMenuItem={menuItemId => console.log('Selected:', menuItemId)}>
      <Button variant="ghost" size="sm">
        <Save className="tw:h-4 tw:w-4" />
        Save
      </Button>
    </Toolbar>,
  parameters: {
    docs: {
      description: {
        story: 'Toolbar with a menubar placeholder and action buttons.'
      }
    }
  }
}`,...(k=(y=m.parameters)==null?void 0:y.docs)==null?void 0:k.source}}};var B,M,T;l.parameters={...l.parameters,docs:{...(B=l.parameters)==null?void 0:B.docs,source:{originalSource:`{
  render: () => <Toolbar onSelectMenuItem={menuItemId => console.log('Selected:', menuItemId)}>
      <Button variant="ghost" size="sm">
        <Save className="tw:h-4 tw:w-4" />
      </Button>
      <Button variant="ghost" size="sm">
        <Share className="tw:h-4 tw:w-4" />
      </Button>
    </Toolbar>,
  parameters: {
    docs: {
      description: {
        story: 'Minimal toolbar with just icon buttons.'
      }
    }
  }
}`,...(T=(M=l.parameters)==null?void 0:M.docs)==null?void 0:T.source}}};const ne=["Default","WithSearch","WithMenuBar","MinimalToolbar"];export{i as Default,l as MinimalToolbar,m as WithMenuBar,c as WithSearch,ne as __namedExportsOrder,re as default};
