import{j as r}from"./iframe-rvcvnsbA.js";import{T as M}from"./tab-dropdown-menu.component-WA1AoXe-.js";import{T}from"./tab-toolbar-container.component-BNfwgOUR.js";import{c as I}from"./createLucideIcon-CL1StUrF.js";import"./preload-helper-CTOgD26E.js";import"./dropdown-menu-CxMD3QA4.js";import"./menu.context-el-Rgl1a.js";import"./index-BnuTq2W6.js";import"./utils-BPbySc-g.js";import"./use-dismiss-on-window-blur.hook-CSZZtv8V.js";import"./z-index-DhRj3SmA.js";import"./createReactComponent-c8MNDa_P.js";import"./IconChevronRight-CgGREtWC.js";import"./index-DldKDyE6.js";import"./index-BOXiXtxT.js";import"./index-C_7xLAc7.js";import"./index-onO0x_1D.js";import"./index-BeZ1N27h.js";import"./index-DukpxRXr.js";import"./index-wCuj6yJE.js";import"./index-BemduHaM.js";import"./index-BszNSjq9.js";import"./index-D_nsBLnp.js";import"./index-BAwkW7nj.js";import"./floating-ui.dom-CQVRXqPN.js";import"./index-D5obKvCK.js";import"./index-4YjfOMy8.js";import"./index-CoP4oZi3.js";import"./IconCheck-DI2tPUAa.js";import"./tooltip-yhLVUW3v.js";import"./button-3cwq2RUr.js";import"./portal-container.context-DkuNvxj1.js";import"./index-g9sfoehe.js";import"./index-uQEbLL2g.js";import"./index.es-CXoS8DB2.js";import"./index-C5x4eDsm.js";import"./index-Cn7xqC4M.js";import"./focus.util-RbXtMmHY.js";import"./use-interaction-modality.hook-onJ1-u_y.js";import"./shortcut-keys.component-tKplQah8.js";import"./kbd-Ce3jH1r6.js";import"./menu.util-B8JnC1O5.js";import"./lucide-icon.component-DdSyA3Ez.js";import"./undo-2-Cs5s8AJV.js";import"./circle-check-big-D3EhfZ2f.js";import"./message-square-CF_iQ-et.js";import"./search-DSW-T0Ym.js";import"./book-open-BW31Tgoz.js";import"./square-x-DfcEOUv2.js";import"./file-text-B8XJ3Wk0.js";import"./eye-wYuyhjwn.js";import"./external-link-Ce4ukjPN.js";import"./circle-question-mark-xSEL14xj.js";import"./settings-xlkzkwMM.js";import"./house-DTxcwbpp.js";import"./menu-icon.component-DsVHE-8K.js";import"./shrink-step.context-BBVBAhph.js";import"./use-shrink-step.hook-CJ8a6KET.js";/**
 * @license lucide-react v1.8.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const C=[["path",{d:"M5 12h14",key:"1ays0h"}],["path",{d:"M12 5v14",key:"s699le"}]],j=I("plus",C);function g({onSelectProjectMenuItem:n,projectMenuData:a,id:b,className:f,menuButtonIcon:y,openMenuInOverlay:w}){return r.jsx(T,{className:"tw:pointer-events-none",id:b,children:a&&r.jsx(M,{onSelectMenuItem:n,menuData:a,tabLabel:"Project",icon:y,className:`tw:pointer-events-auto tw:shadow-lg ${f}`,buttonVariant:"outline",showSectionHeadings:!0,openMenuInOverlay:w})})}g.__docgenInfo={description:`Renders a TabDropdownMenu with a trigger button that looks like the menuButtonIcon or like the
default of three stacked horizontal lines (aka the hamburger). The menu "floats" over the content
so it is always visible. When clicked, it displays a dropdown menu with the projectMenuData.`,methods:[],displayName:"TabFloatingMenu",props:{onSelectProjectMenuItem:{required:!0,tsType:{name:"SelectMenuItemHandler"},description:`The handler to use for toolbar item commands related to the project menu. Here is a basic
example of how to create this:

@example

\`\`\`tsx
const projectMenuCommandHandler: SelectMenuItemHandler = async (selectedMenuItem) => {
  const commandName = selectedMenuItem.command;
  try {
    // Assert the more specific type. Assert the more specific type. The menu data should
    // specify a valid command name here. If not, the error will be caught.
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    await papi.commands.sendCommand(commandName as CommandNames);
  } catch (e) {
    throw new Error(
      \`handleMenuCommand error: command: \${commandName}. \${JSON.stringify(e)}\`,
    );
  }
};
\`\`\``},projectMenuData:{required:!1,tsType:{name:"Localized",elements:[{name:"MultiColumnMenu"}],raw:"Localized<MultiColumnMenu>"},description:`Menu data that is used to populate the Menubar component for the project menu. In an extension,
the menu data comes from menus.json in the contributions folder. To access that info, use
useMemo to get the WebViewMenu.`},id:{required:!1,tsType:{name:"string"},description:"Optional unique identifier"},className:{required:!1,tsType:{name:"string"},description:"Additional css classes to help with unique styling of the extensible toolbar"},menuButtonIcon:{required:!1,tsType:{name:"ReactNode"},description:"Icon that will be displayed on the Menu Button. Defaults to the hamburger menu icon."},openMenuInOverlay:{required:!1,tsType:{name:"signature",type:"function",raw:`(
  menuData: Localized<MultiColumnMenu>,
  options: TabMenuOverlayOptions,
) => Promise<Localized<MenuItemContainingCommand> | undefined>`,signature:{arguments:[{type:{name:"Localized",elements:[{name:"MultiColumnMenu"}],raw:"Localized<MultiColumnMenu>"},name:"menuData"},{type:{name:"signature",type:"object",raw:`{
  /** The trigger's rectangle; the menu opens below it, aligned with its start edge */
  anchor: TabMenuTriggerRect;
  /** Whether the menu was opened from the keyboard, so it opens with its first item focused */
  focusFirstItem?: boolean;
}`,signature:{properties:[{key:"anchor",value:{name:"signature",type:"object",raw:"{ x: number; y: number; width: number; height: number }",signature:{properties:[{key:"x",value:{name:"number",required:!0}},{key:"y",value:{name:"number",required:!0}},{key:"width",value:{name:"number",required:!0}},{key:"height",value:{name:"number",required:!0}}]},required:!0},description:"The trigger's rectangle; the menu opens below it, aligned with its start edge"},{key:"focusFirstItem",value:{name:"boolean",required:!1},description:"Whether the menu was opened from the keyboard, so it opens with its first item focused"}]}},name:"options"}],return:{name:"Promise",elements:[{name:"union",raw:"Localized<MenuItemContainingCommand> | undefined",elements:[{name:"Localized",elements:[{name:"MenuItemContainingCommand"}],raw:"Localized<MenuItemContainingCommand>"},{name:"undefined"}]}],raw:"Promise<Localized<MenuItemContainingCommand> | undefined>"}}},description:"Opens the toolbar's menus outside this document instead of in it. See `OpenTabMenuInOverlay`.\n\n@experimental This property is unstable and may change or disappear without notice"}}};const v={columns:{tools:{label:"Tools",order:1},info:{label:"Info",order:2},project:{label:"Project",order:3}},groups:{general:{column:"info",order:1},inventory:{column:"tools",order:1},checks:{column:"tools",order:2},projectTop:{column:"project",order:1,isExtensible:!0},manageBooks:{column:"project",order:2},deleteProject:{column:"project",order:3},projectDetails:{column:"project",order:4,isExtensible:!0}},items:[{label:"Inventory: Characters...",group:"inventory",order:1,command:"openCharactersInventory",localizeNotes:""},{label:"Inventory: Repeated Words...",group:"inventory",order:2,command:"openRepeatedWordsInventory",localizeNotes:""},{label:"Publisher Info",group:"general",order:1,command:"showPublisherInfo",localizeNotes:""},{label:"Assignments and Progress",group:"projectTop",order:2,command:"assignments",localizeNotes:""},{label:"Open Project Settings",group:"projectTop",order:3,command:"openSettings",localizeNotes:""}]},ze={title:"Advanced/TabFloatingMenu",component:g,tags:["autodocs"],args:{onSelectProjectMenuItem:n=>console.log("Project Menu Run command: ",n),projectMenuData:v}},e={},t={args:{menuButtonIcon:r.jsx(j,{})},parameters:{docs:{description:{story:"TabFloatingMenu with a custom icon as the menu button."}}}},o={args:{className:"tw:bg-red-100 tw:border-red-400"},parameters:{docs:{description:{story:"TabFloatingMenu with custom background and border color."}}}};var i,s,m;e.parameters={...e.parameters,docs:{...(i=e.parameters)==null?void 0:i.docs,source:{originalSource:"{}",...(m=(s=e.parameters)==null?void 0:s.docs)==null?void 0:m.source}}};var u,c,d;t.parameters={...t.parameters,docs:{...(u=t.parameters)==null?void 0:u.docs,source:{originalSource:`{
  args: {
    menuButtonIcon: <Plus />
  },
  parameters: {
    docs: {
      description: {
        story: 'TabFloatingMenu with a custom icon as the menu button.'
      }
    }
  }
}`,...(d=(c=t.parameters)==null?void 0:c.docs)==null?void 0:d.source}}};var l,p,h;o.parameters={...o.parameters,docs:{...(l=o.parameters)==null?void 0:l.docs,source:{originalSource:`{
  args: {
    className: 'tw:bg-red-100 tw:border-red-400'
  },
  parameters: {
    docs: {
      description: {
        story: 'TabFloatingMenu with custom background and border color.'
      }
    }
  }
}`,...(h=(p=o.parameters)==null?void 0:p.docs)==null?void 0:h.source}}};const Se=["Default","WithCustomIcon","WithCustomClassName"];export{e as Default,o as WithCustomClassName,t as WithCustomIcon,Se as __namedExportsOrder,ze as default};
