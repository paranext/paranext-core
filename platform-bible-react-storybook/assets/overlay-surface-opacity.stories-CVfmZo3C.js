import{j as e,S as ae,f as T,g as se}from"./iframe-BqVhymvD.js";import{C as ce,c as ue,e as ie}from"./command-DLtW3WAC.js";import{C as le,a as pe,b as de,d as f,k as me,l as xe,m as ge}from"./context-menu-DNPR6BLZ.js";import{D as Se,b as he,d as Me}from"./dialog-Cc4Tc8qo.js";import{D as be,b as Ce,d as Te}from"./drawer-D0IYBHCp.js";import{D as fe,a as we,b as ye,c as w,d as je,e as De,f as ve}from"./dropdown-menu-BQaVywdN.js";import{M as Oe,a as Ie,b as Ee,c as Pe,d as y,g as qe,h as _e,i as Fe}from"./menubar-BSoz3nng.js";import{P as Re,c as ke,b as Be}from"./popover-Zm6PWr-g.js";import{S as Le,a as Ve,b as Ne,c as Ae,d as j}from"./select-DwMzWf-z.js";import{T as He,a as Ke,b as Ue,c as Ye}from"./tooltip-D2AoUjJm.js";import"./preload-helper-Dp1pzeXC.js";import"./index-D267UgQS.js";import"./index-B9ibTAxE.js";import"./index-ZxI48_mX.js";import"./index-C2V3EPPW.js";import"./index-DyTyIAGl.js";import"./index-BB_oP_II.js";import"./index-C3urX8nI.js";import"./index-CGGfckMq.js";import"./index-Dt3LJWVH.js";import"./index-J0C2fMl-.js";import"./index-CQTiUAgD.js";import"./utils-Dvaozg0g.js";import"./input-group-B6H0xCGE.js";import"./index-83JzeEEy.js";import"./button-CJjE8xuV.js";import"./input-NM2UcMXl.js";import"./IconCheck-DfiPO2ml.js";import"./createReactComponent-Df_jlw4U.js";import"./use-dismiss-on-window-blur.hook-Z50hPiRE.js";import"./z-index-BnRf5LmQ.js";import"./IconChevronRight-Do-u5mU7.js";import"./index-Bw6j6SEk.js";import"./index-6muXQ6PE.js";import"./floating-ui.dom-CQVRXqPN.js";import"./index-1_eQXerM.js";import"./index-Bovqq9c6.js";import"./menu.context-B0_91dO4.js";import"./portal-container.context-B763D8TM.js";import"./IconSelector-BobysTEO.js";import"./index-BdQq_4o_.js";import"./index-Dw6r5WjE.js";import"./index-BODpQFKG.js";const{expect:u,fireEvent:$e,screen:ze,waitFor:D}=__STORYBOOK_MODULE_TEST__,Vn={title:"Shadcn/Overlay Surface Opacity",tags:["!autodocs","test"]},oe="translucent-control";function s(){return e.jsx("div",{"data-testid":oe,style:{width:8,height:8,backgroundColor:"color-mix(in oklab, var(--popover) 70%, transparent)"}})}function v(t){const r=getComputedStyle(t).backgroundColor,n=document.createElement("canvas");n.width=1,n.height=1;const o=n.getContext("2d",{willReadFrequently:!0});if(!o)throw new Error("No 2D canvas context available");o.fillStyle="rgba(1, 2, 3, 0.5)";const l=o.fillStyle;if(o.fillStyle=r,o.fillStyle===l)throw new Error(`Canvas could not parse "${r}"`);return o.fillRect(0,0,1,1),o.getImageData(0,0,1,1).data[3]/255}function O(t){const r=[];for(let n=t;n&&n!==document.body;n=n.parentElement)getComputedStyle(n).opacity!=="1"&&r.push(n.dataset.slot??n.tagName.toLowerCase());return r}function Ge(t){const r=document.querySelector(`[data-slot="${t}"]`);if(!r)throw new Error(`No rendered element with data-slot="${t}"`);return r}async function c(t){const r=await D(()=>t.map(Ge));await D(()=>u(r.flatMap(O)).toEqual([]));const n=[],o=[],l=new Set,b=[];try{ae.forEach(a=>{T(document.documentElement,a),l.add(getComputedStyle(document.documentElement).getPropertyValue("--popover").trim()),o.push(v(ze.getByTestId(oe))),b.push({themeId:a,layers:r.flatMap(O)}),r.forEach(C=>n.push({themeId:a,slot:C.dataset.slot??"",alpha:v(C)}))})}finally{T(document.documentElement,se)}await u(l.size).toBeGreaterThan(1),await u(o.every(a=>a<1)).toBe(!0),await u(b.filter(a=>a.layers.length>0)).toEqual([]),await u(n).toEqual(n.map(a=>({...a,alpha:1})))}const p={render:()=>e.jsxs(e.Fragment,{children:[e.jsx(s,{}),e.jsxs(fe,{defaultOpen:!0,children:[e.jsx(we,{children:"Open menu"}),e.jsxs(ye,{children:[e.jsx(w,{children:"Item"}),e.jsxs(je,{open:!0,children:[e.jsx(De,{children:"More"}),e.jsx(ve,{children:e.jsx(w,{children:"Sub item"})})]})]})]})]}),play:async()=>{await c(["dropdown-menu-content","dropdown-menu-sub-content"])}},d={render:()=>e.jsxs(e.Fragment,{children:[e.jsx(s,{}),e.jsxs(le,{children:[e.jsx(pe,{children:"Right-click here"}),e.jsxs(de,{children:[e.jsx(f,{children:"Item"}),e.jsxs(me,{open:!0,children:[e.jsx(xe,{children:"More"}),e.jsx(ge,{children:e.jsx(f,{children:"Sub item"})})]})]})]})]}),play:async({canvas:t})=>{$e.contextMenu(t.getByText("Right-click here")),await c(["context-menu-content","context-menu-sub-content"])}},m={render:()=>e.jsxs(e.Fragment,{children:[e.jsx(s,{}),e.jsx(Oe,{defaultValue:"file",children:e.jsxs(Ie,{value:"file",children:[e.jsx(Ee,{children:"File"}),e.jsxs(Pe,{children:[e.jsx(y,{children:"Item"}),e.jsxs(qe,{open:!0,children:[e.jsx(_e,{children:"More"}),e.jsx(Fe,{children:e.jsx(y,{children:"Sub item"})})]})]})]})})]}),play:async()=>{await c(["menubar-content","menubar-sub-content"])}},x={render:()=>e.jsxs(e.Fragment,{children:[e.jsx(s,{}),e.jsxs(Le,{defaultOpen:!0,defaultValue:"one",children:[e.jsx(Ve,{children:e.jsx(Ne,{})}),e.jsxs(Ae,{children:[e.jsx(j,{value:"one",children:"One"}),e.jsx(j,{value:"two",children:"Two"})]})]})]}),play:async()=>{await c(["select-content"])}},g={render:()=>e.jsxs(e.Fragment,{children:[e.jsx(s,{}),e.jsxs(Re,{defaultOpen:!0,children:[e.jsx(ke,{children:"Open popover"}),e.jsx(Be,{children:"Popover body"})]})]}),play:async()=>{await c(["popover-content"])}},i={render:()=>e.jsxs(e.Fragment,{children:[e.jsx(s,{}),e.jsx(ce,{children:e.jsx(ue,{children:e.jsx(ie,{children:"Item"})})})]}),play:async()=>{await c(["command"])}},S={render:()=>e.jsxs(e.Fragment,{children:[e.jsx(s,{}),e.jsx(He,{children:e.jsxs(Ke,{defaultOpen:!0,children:[e.jsx(Ue,{children:"Hover me"}),e.jsx(Ye,{children:"Tooltip body"})]})})]}),play:async()=>{await c(["tooltip-content"])}},h={render:()=>e.jsxs(e.Fragment,{children:[e.jsx(s,{}),e.jsx(Se,{defaultOpen:!0,children:e.jsx(he,{children:e.jsx(Me,{children:"Dialog"})})})]}),play:async()=>{await c(["dialog-content"])}},M={render:()=>e.jsxs(e.Fragment,{children:[e.jsx(s,{}),e.jsx(be,{defaultOpen:!0,children:e.jsx(Ce,{children:e.jsx(Te,{children:"Drawer"})})})]}),play:async()=>{await c(["drawer-content"])}};var I,E,P;p.parameters={...p.parameters,docs:{...(I=p.parameters)==null?void 0:I.docs,source:{originalSource:`{
  render: () => <>
      <TranslucentControl />
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Open menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Item</DropdownMenuItem>
          <DropdownMenuSub open>
            <DropdownMenuSubTrigger>More</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem>Sub item</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
    </>,
  play: async () => {
    await expectSurfacesOpaqueInEveryTheme(['dropdown-menu-content', 'dropdown-menu-sub-content']);
  }
}`,...(P=(E=p.parameters)==null?void 0:E.docs)==null?void 0:P.source}}};var q,_,F;d.parameters={...d.parameters,docs:{...(q=d.parameters)==null?void 0:q.docs,source:{originalSource:`{
  render: () => <>
      <TranslucentControl />
      <ContextMenu>
        <ContextMenuTrigger>Right-click here</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem>Item</ContextMenuItem>
          <ContextMenuSub open>
            <ContextMenuSubTrigger>More</ContextMenuSubTrigger>
            <ContextMenuSubContent>
              <ContextMenuItem>Sub item</ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
        </ContextMenuContent>
      </ContextMenu>
    </>,
  play: async ({
    canvas
  }) => {
    fireEvent.contextMenu(canvas.getByText('Right-click here'));
    await expectSurfacesOpaqueInEveryTheme(['context-menu-content', 'context-menu-sub-content']);
  }
}`,...(F=(_=d.parameters)==null?void 0:_.docs)==null?void 0:F.source}}};var R,k,B;m.parameters={...m.parameters,docs:{...(R=m.parameters)==null?void 0:R.docs,source:{originalSource:`{
  render: () => <>
      <TranslucentControl />
      <Menubar defaultValue="file">
        <MenubarMenu value="file">
          <MenubarTrigger>File</MenubarTrigger>
          <MenubarContent>
            <MenubarItem>Item</MenubarItem>
            <MenubarSub open>
              <MenubarSubTrigger>More</MenubarSubTrigger>
              <MenubarSubContent>
                <MenubarItem>Sub item</MenubarItem>
              </MenubarSubContent>
            </MenubarSub>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>
    </>,
  play: async () => {
    await expectSurfacesOpaqueInEveryTheme(['menubar-content', 'menubar-sub-content']);
  }
}`,...(B=(k=m.parameters)==null?void 0:k.docs)==null?void 0:B.source}}};var L,V,N;x.parameters={...x.parameters,docs:{...(L=x.parameters)==null?void 0:L.docs,source:{originalSource:`{
  render: () => <>
      <TranslucentControl />
      <Select defaultOpen defaultValue="one">
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="one">One</SelectItem>
          <SelectItem value="two">Two</SelectItem>
        </SelectContent>
      </Select>
    </>,
  play: async () => {
    await expectSurfacesOpaqueInEveryTheme(['select-content']);
  }
}`,...(N=(V=x.parameters)==null?void 0:V.docs)==null?void 0:N.source}}};var A,H,K;g.parameters={...g.parameters,docs:{...(A=g.parameters)==null?void 0:A.docs,source:{originalSource:`{
  render: () => <>
      <TranslucentControl />
      <Popover defaultOpen>
        <PopoverTrigger>Open popover</PopoverTrigger>
        <PopoverContent>Popover body</PopoverContent>
      </Popover>
    </>,
  play: async () => {
    await expectSurfacesOpaqueInEveryTheme(['popover-content']);
  }
}`,...(K=(H=g.parameters)==null?void 0:H.docs)==null?void 0:K.source}}};var U,Y,$,z,G;i.parameters={...i.parameters,docs:{...(U=i.parameters)==null?void 0:U.docs,source:{originalSource:`{
  render: () => <>
      <TranslucentControl />
      <Command>
        <CommandList>
          <CommandItem>Item</CommandItem>
        </CommandList>
      </Command>
    </>,
  play: async () => {
    await expectSurfacesOpaqueInEveryTheme(['command']);
  }
}`,...($=(Y=i.parameters)==null?void 0:Y.docs)==null?void 0:$.source},description:{story:"`Command` is the body of every combobox popover, e.g. `ProjectSelector` and `BookChapterControl`.",...(G=(z=i.parameters)==null?void 0:z.docs)==null?void 0:G.description}}};var J,Q,W;S.parameters={...S.parameters,docs:{...(J=S.parameters)==null?void 0:J.docs,source:{originalSource:`{
  render: () => <>
      <TranslucentControl />
      <TooltipProvider>
        <Tooltip defaultOpen>
          <TooltipTrigger>Hover me</TooltipTrigger>
          <TooltipContent>Tooltip body</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </>,
  play: async () => {
    await expectSurfacesOpaqueInEveryTheme(['tooltip-content']);
  }
}`,...(W=(Q=S.parameters)==null?void 0:Q.docs)==null?void 0:W.source}}};var X,Z,ee;h.parameters={...h.parameters,docs:{...(X=h.parameters)==null?void 0:X.docs,source:{originalSource:`{
  render: () => <>
      <TranslucentControl />
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>Dialog</DialogTitle>
        </DialogContent>
      </Dialog>
    </>,
  play: async () => {
    await expectSurfacesOpaqueInEveryTheme(['dialog-content']);
  }
}`,...(ee=(Z=h.parameters)==null?void 0:Z.docs)==null?void 0:ee.source}}};var ne,re,te;M.parameters={...M.parameters,docs:{...(ne=M.parameters)==null?void 0:ne.docs,source:{originalSource:`{
  render: () => <>
      <TranslucentControl />
      <Drawer defaultOpen>
        <DrawerContent>
          <DrawerTitle>Drawer</DrawerTitle>
        </DrawerContent>
      </Drawer>
    </>,
  play: async () => {
    await expectSurfacesOpaqueInEveryTheme(['drawer-content']);
  }
}`,...(te=(re=M.parameters)==null?void 0:re.docs)==null?void 0:te.source}}};const Nn=["DropdownMenuSurfaces","ContextMenuSurfaces","MenubarSurfaces","SelectSurface","PopoverSurface","CommandSurface","TooltipSurface","DialogSurface","DrawerSurface"];export{i as CommandSurface,d as ContextMenuSurfaces,h as DialogSurface,M as DrawerSurface,p as DropdownMenuSurfaces,m as MenubarSurfaces,g as PopoverSurface,x as SelectSurface,S as TooltipSurface,Nn as __namedExportsOrder,Vn as default};
