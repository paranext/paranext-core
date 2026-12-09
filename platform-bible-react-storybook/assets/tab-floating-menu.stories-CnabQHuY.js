import{j as r}from"./iframe-Dv7i7esm.js";import{T as M}from"./tab-dropdown-menu.component-D0HeVsvP.js";import{T as I}from"./tab-toolbar-container.component-CWfKFI56.js";import{c as T}from"./createLucideIcon-BTDSMni4.js";import"./preload-helper-Dp1pzeXC.js";import"./dropdown-menu-Dh2wOqgF.js";import"./menu.context-DQHsZ56J.js";import"./index-83JzeEEy.js";import"./utils-Dvaozg0g.js";import"./use-dismiss-on-window-blur.hook-DV9RJ3CW.js";import"./z-index-BnRf5LmQ.js";import"./createReactComponent-xYTXrD9p.js";import"./IconChevronRight-DY1BUvh-.js";import"./index-DFkxBY8G.js";import"./index-DgF-Voao.js";import"./index-Dk0Bha-J.js";import"./index-CW6a-P0m.js";import"./index-Dtl9ivIc.js";import"./index-C00kkshS.js";import"./index-CsXzygEb.js";import"./index-BCKdpE-5.js";import"./index-DXpqrFqm.js";import"./index-BzOeVrGi.js";import"./index-DpQ2Fcf-.js";import"./floating-ui.dom-CQVRXqPN.js";import"./index-DEeS9-fJ.js";import"./index-DgOunXD2.js";import"./index-CpjGkQgH.js";import"./IconCheck--2Rc2M0C.js";import"./tooltip-B7jDltRJ.js";import"./button-ukT5dxBP.js";import"./portal-container.context-CLLFimGN.js";import"./index-D7DfVphO.js";import"./index-Djqx9YCk.js";import"./index.es-CMr98bIc.js";import"./index-oeFolKwe.js";import"./index-D_iAePuV.js";import"./focus.util-B8AUgNE1.js";import"./use-interaction-modality.hook-B9HfKr09.js";import"./shortcut-keys.component-Dho_fomL.js";import"./kbd-0UtVH8aP.js";import"./menu.util-FsldAD-a.js";import"./lucide-icon.component-De_x6I_z.js";import"./undo-2-BwFH_gwH.js";import"./circle-check-big-BEbInPzJ.js";import"./message-square-PdnV86GK.js";import"./search-D2sIWDUR.js";import"./book-open-Ik-fwnMd.js";import"./square-x-JlzlFd0m.js";import"./file-text-CzkIS-S3.js";import"./eye-vAYWARDF.js";import"./external-link-YCA1yXyT.js";import"./circle-question-mark-JOhjl9re.js";import"./settings-Duyp_29I.js";import"./house-BUYuru2w.js";import"./menu-icon.component-CxwtaxsW.js";import"./shrink-step.context-DXb8AAhh.js";import"./use-shrink-step.hook-Biwtd7AE.js";/**
 * @license lucide-react v1.8.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const j=[["path",{d:"M5 12h14",key:"1ays0h"}],["path",{d:"M12 5v14",key:"s699le"}]],C=T("plus",j);function g({onSelectProjectMenuItem:n,projectMenuData:a,id:b,className:y,menuButtonIcon:f,openMenuInOverlay:w}){return r.jsx(I,{className:"tw:pointer-events-none",id:b,children:a&&r.jsx(M,{onSelectMenuItem:n,menuData:a,tabLabel:"Project",icon:f,className:`tw:pointer-events-auto tw:shadow-lg ${y}`,buttonVariant:"outline",showSectionHeadings:!0,openMenuInOverlay:w})})}g.__docgenInfo={description:`Renders a TabDropdownMenu with a trigger button that looks like the menuButtonIcon or like the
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
}`,signature:{properties:[{key:"anchor",value:{name:"signature",type:"object",raw:"{ x: number; y: number; width: number; height: number }",signature:{properties:[{key:"x",value:{name:"number",required:!0}},{key:"y",value:{name:"number",required:!0}},{key:"width",value:{name:"number",required:!0}},{key:"height",value:{name:"number",required:!0}}]},required:!0},description:"The trigger's rectangle; the menu opens below it, aligned with its start edge"},{key:"focusFirstItem",value:{name:"boolean",required:!1},description:"Whether the menu was opened from the keyboard, so it opens with its first item focused"}]}},name:"options"}],return:{name:"Promise",elements:[{name:"union",raw:"Localized<MenuItemContainingCommand> | undefined",elements:[{name:"Localized",elements:[{name:"MenuItemContainingCommand"}],raw:"Localized<MenuItemContainingCommand>"},{name:"undefined"}]}],raw:"Promise<Localized<MenuItemContainingCommand> | undefined>"}}},description:"Opens the toolbar's menus outside this document instead of in it. See `OpenTabMenuInOverlay`.\n\n@experimental This property is unstable and may change or disappear without notice"}}};const v={columns:{tools:{label:"Tools",order:1},info:{label:"Info",order:2},project:{label:"Project",order:3}},groups:{general:{column:"info",order:1},inventory:{column:"tools",order:1},checks:{column:"tools",order:2},projectTop:{column:"project",order:1,isExtensible:!0},manageBooks:{column:"project",order:2},deleteProject:{column:"project",order:3},projectDetails:{column:"project",order:4,isExtensible:!0}},items:[{label:"Inventory: Characters...",group:"inventory",order:1,command:"openCharactersInventory",localizeNotes:""},{label:"Inventory: Repeated Words...",group:"inventory",order:2,command:"openRepeatedWordsInventory",localizeNotes:""},{label:"Publisher Info",group:"general",order:1,command:"showPublisherInfo",localizeNotes:""},{label:"Assignments and Progress",group:"projectTop",order:2,command:"assignments",localizeNotes:""},{label:"Open Project Settings",group:"projectTop",order:3,command:"openSettings",localizeNotes:""}]},Pe={title:"Advanced/TabFloatingMenu",component:g,tags:["autodocs"],args:{onSelectProjectMenuItem:n=>console.log("Project Menu Run command: ",n),projectMenuData:v}},e={},t={args:{menuButtonIcon:r.jsx(C,{})},parameters:{docs:{description:{story:"TabFloatingMenu with a custom icon as the menu button."}}}},o={args:{className:"tw:bg-red-100 tw:border-red-400"},parameters:{docs:{description:{story:"TabFloatingMenu with custom background and border color."}}}};var i,s,m;e.parameters={...e.parameters,docs:{...(i=e.parameters)==null?void 0:i.docs,source:{originalSource:"{}",...(m=(s=e.parameters)==null?void 0:s.docs)==null?void 0:m.source}}};var u,c,p;t.parameters={...t.parameters,docs:{...(u=t.parameters)==null?void 0:u.docs,source:{originalSource:`{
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
}`,...(p=(c=t.parameters)==null?void 0:c.docs)==null?void 0:p.source}}};var l,d,h;o.parameters={...o.parameters,docs:{...(l=o.parameters)==null?void 0:l.docs,source:{originalSource:`{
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
}`,...(h=(d=o.parameters)==null?void 0:d.docs)==null?void 0:h.source}}};const qe=["Default","WithCustomIcon","WithCustomClassName"];export{e as Default,o as WithCustomClassName,t as WithCustomIcon,qe as __namedExportsOrder,Pe as default};
