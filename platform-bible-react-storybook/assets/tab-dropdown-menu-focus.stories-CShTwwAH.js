import{T as E}from"./tab-dropdown-menu.component-rbQPxxxk.js";import{Q as C}from"./focus.util-Bi6zX_ik.js";import"./iframe-Bmf3kA6c.js";import"./preload-helper-Dp1pzeXC.js";import"./dropdown-menu-B4KY8AvS.js";import"./menu.context-D9RVJae1.js";import"./index-83JzeEEy.js";import"./utils-Dvaozg0g.js";import"./use-dismiss-on-window-blur.hook-DCDcHT3c.js";import"./z-index-BnRf5LmQ.js";import"./createReactComponent-cog48ujn.js";import"./IconChevronRight-CvyVz8Zt.js";import"./index-CNZaJqxw.js";import"./index-C1QWIU8F.js";import"./index-CRMP4dt9.js";import"./index-DOQkJIQN.js";import"./index-D51F5mp4.js";import"./index-BAThr3HQ.js";import"./index-CeDmntSg.js";import"./index-CWY7zVdL.js";import"./index-ChNIDBD_.js";import"./index-DRKDl2Ag.js";import"./index-D-begSHg.js";import"./floating-ui.dom-CQVRXqPN.js";import"./index-BtWaH_aC.js";import"./index-BnOfdK2T.js";import"./index-DV58ADNt.js";import"./IconCheck-CRrcroPD.js";import"./tooltip-ypW9JYfy.js";import"./button-6YLEJHiY.js";import"./portal-container.context-D6QQJ-wq.js";import"./index-BI8o7tw5.js";import"./index-Djqx9YCk.js";import"./index.es-CMr98bIc.js";import"./index-oeFolKwe.js";import"./index-D_iAePuV.js";import"./use-interaction-modality.hook-Bmc9tmB4.js";import"./shortcut-keys.component-Bkfn9G42.js";import"./kbd-CiVvjR_T.js";import"./menu.util-CRWkzEPr.js";import"./lucide-icon.component-oKl9TDVx.js";import"./createLucideIcon-C3-IdVjl.js";import"./undo-2-D-hI3ilV.js";import"./circle-check-big-Ca9o8LgL.js";import"./message-square-tg-hLZTD.js";import"./search-CNlxjeag.js";import"./book-open-VT3z34aX.js";import"./square-x-BQbm6h10.js";import"./file-text-50ZtQry-.js";import"./eye-C68cMCoa.js";import"./external-link-BnQTw_-1.js";import"./circle-question-mark-0yXn7FYN.js";import"./settings-Vm6z5FcA.js";import"./house-gupzrItz.js";import"./menu-icon.component-DD0bbuqW.js";const{expect:t,screen:c,userEvent:p,waitFor:B}=__STORYBOOK_MODULE_TEST__,S="Show footnotes",F={columns:{"tab.view":{label:"View",order:1}},groups:{"tab.view.display":{column:"tab.view",order:1}},items:[{label:S,localizeNotes:"Toggles footnote visibility",group:"tab.view.display",order:1,command:"tab.showFootnotes"}]},xe={title:"Advanced/Menu/TabDropdownMenu Focus",component:E,tags:["!autodocs","test"],args:{menuData:F,tabLabel:"Project",onSelectMenuItem:()=>{}},parameters:{docs:{description:{component:`Closing a menu always hands focus back to its trigger, because the tab order depends on it. What
differs is whether the focus ring shows: it belongs there after a keyboard close and not after a
pointer close, and the trigger carries \`data-quiet-focus\` to say which.

These stories add the half jsdom cannot judge — \`:focus-visible\`, which jsdom reports for any
programmatic focus and so cannot distinguish.

What they can and cannot see is worth knowing before adding to them. The trigger's \`box-shadow\`
ring never renders in this harness (it stays zero-width even with the suppression removed), so
asserting on it would pass whatever the code did. \`outline\` is a different matter: the stories
below inject a host rule and assert the computed \`outline-style\`, which does distinguish a
working suppression from a broken one. Anything resting on the ring itself still has to be
confirmed in the running app.`}}}};async function n(e){const o=c.getByRole("button",{name:"Project"});await p.click(o);const A=await c.findByRole("menuitem",{name:S});return e==="item click"?await p.click(A):await p.keyboard("{Escape}"),await B(()=>t(c.queryByRole("menu")).not.toBeInTheDocument()),o}const r={play:async()=>{const e=await n("item click");await t(e).toHaveFocus(),await t(e.hasAttribute(C)).toBe(!0)}},i={play:async()=>{const e=await n("Escape");await t(e).toHaveFocus(),await t(e.hasAttribute(C)).toBe(!1),await t(e.matches(":focus-visible")).toBe(!0)}},O=":focus-visible:not(.editor-input) { outline: 2px solid transparent; }";async function k(e){const o=document.createElement("style");o.textContent=O,document.head.appendChild(o);try{await e()}finally{o.remove()}}const a={play:async()=>{await k(async()=>{const e=await n("item click");await t(e).toHaveFocus(),await t(getComputedStyle(e).outlineStyle).toBe("none")})}},s={play:async()=>{await k(async()=>{const e=await n("Escape");await t(e).toHaveFocus(),await t(getComputedStyle(e).outlineStyle).toBe("solid")})}};var m,l,u;r.parameters={...r.parameters,docs:{...(m=r.parameters)==null?void 0:m.docs,source:{originalSource:`{
  play: async () => {
    const trigger = await openAndCloseMenu('item click');
    await expect(trigger).toHaveFocus();
    await expect(trigger.hasAttribute(QUIET_FOCUS_ATTRIBUTE)).toBe(true);
  }
}`,...(u=(l=r.parameters)==null?void 0:l.docs)==null?void 0:u.source}}};var d,g,h;i.parameters={...i.parameters,docs:{...(d=i.parameters)==null?void 0:d.docs,source:{originalSource:`{
  play: async () => {
    const trigger = await openAndCloseMenu('Escape');
    await expect(trigger).toHaveFocus();
    await expect(trigger.hasAttribute(QUIET_FOCUS_ATTRIBUTE)).toBe(false);
    // The ring the attribute would suppress is genuinely owed here, which is what makes leaving the
    // trigger unmarked the whole point of the keyboard path.
    await expect(trigger.matches(':focus-visible')).toBe(true);
  }
}`,...(h=(g=i.parameters)==null?void 0:g.docs)==null?void 0:h.source}}};var w,y,b;a.parameters={...a.parameters,docs:{...(w=a.parameters)==null?void 0:w.docs,source:{originalSource:`{
  play: async () => {
    await withHostFocusOutline(async () => {
      const trigger = await openAndCloseMenu('item click');
      await expect(trigger).toHaveFocus();
      await expect(getComputedStyle(trigger).outlineStyle).toBe('none');
    });
  }
}`,...(b=(y=a.parameters)==null?void 0:y.docs)==null?void 0:b.source}}};var T,f,v;s.parameters={...s.parameters,docs:{...(T=s.parameters)==null?void 0:T.docs,source:{originalSource:`{
  play: async () => {
    await withHostFocusOutline(async () => {
      const trigger = await openAndCloseMenu('Escape');

      // The positive control for the story above: it proves the injected rule reaches this trigger,
      // so \`outline-style: none\` there is the suppression working rather than the rule never landing.
      await expect(trigger).toHaveFocus();
      await expect(getComputedStyle(trigger).outlineStyle).toBe('solid');
    });
  }
}`,...(v=(f=s.parameters)==null?void 0:f.docs)==null?void 0:v.source}}};const He=["PointerCloseMarksTheTrigger","KeyboardCloseLeavesTheTriggerUnmarked","PointerCloseSuppressesAHostOutline","KeyboardCloseKeepsAHostOutline"];export{s as KeyboardCloseKeepsAHostOutline,i as KeyboardCloseLeavesTheTriggerUnmarked,r as PointerCloseMarksTheTrigger,a as PointerCloseSuppressesAHostOutline,He as __namedExportsOrder,xe as default};
