import{T as E}from"./tab-dropdown-menu.component-IiBwnojA.js";import{Q as C}from"./focus.util-Czxf4w1I.js";import"./iframe-BqVhymvD.js";import"./preload-helper-Dp1pzeXC.js";import"./dropdown-menu-BQaVywdN.js";import"./menu.context-B0_91dO4.js";import"./index-83JzeEEy.js";import"./utils-Dvaozg0g.js";import"./use-dismiss-on-window-blur.hook-Z50hPiRE.js";import"./z-index-BnRf5LmQ.js";import"./createReactComponent-Df_jlw4U.js";import"./IconChevronRight-Do-u5mU7.js";import"./index-B9ibTAxE.js";import"./index-ZxI48_mX.js";import"./index-Bw6j6SEk.js";import"./index-DyTyIAGl.js";import"./index-C2V3EPPW.js";import"./index-C3urX8nI.js";import"./index-CGGfckMq.js";import"./index-Dt3LJWVH.js";import"./index-J0C2fMl-.js";import"./index-BB_oP_II.js";import"./index-6muXQ6PE.js";import"./floating-ui.dom-CQVRXqPN.js";import"./index-1_eQXerM.js";import"./index-CQTiUAgD.js";import"./index-Bovqq9c6.js";import"./IconCheck-DfiPO2ml.js";import"./tooltip-D2AoUjJm.js";import"./button-CJjE8xuV.js";import"./portal-container.context-B763D8TM.js";import"./index-BODpQFKG.js";import"./index-Djqx9YCk.js";import"./index.es-CMr98bIc.js";import"./index-oeFolKwe.js";import"./index-D_iAePuV.js";import"./use-interaction-modality.hook-BY20c1y2.js";import"./shortcut-keys.component-DNj2xH53.js";import"./kbd-GzHEwc1Q.js";import"./menu.util-Jau1no-q.js";import"./lucide-icon.component-DNuLrKiG.js";import"./createLucideIcon-yGzz0lPT.js";import"./undo-2-AS-OmkZr.js";import"./circle-check-big-Dc3eaHZl.js";import"./message-square-BxA4aReG.js";import"./search-eNOgdm85.js";import"./book-open-BMxVr3D7.js";import"./square-x-DREo-hgi.js";import"./file-text-DWhLVsGr.js";import"./eye-XkWXwerh.js";import"./external-link-h6q4A0hk.js";import"./circle-question-mark-Dfu4exVv.js";import"./settings-CLx3TMhT.js";import"./house-MrpwzPz7.js";import"./menu-icon.component-B_UYkYfS.js";const{expect:t,screen:c,userEvent:p,waitFor:B}=__STORYBOOK_MODULE_TEST__,S="Show footnotes",F={columns:{"tab.view":{label:"View",order:1}},groups:{"tab.view.display":{column:"tab.view",order:1}},items:[{label:S,localizeNotes:"Toggles footnote visibility",group:"tab.view.display",order:1,command:"tab.showFootnotes"}]},xe={title:"Advanced/Menu/TabDropdownMenu Focus",component:E,tags:["!autodocs","test"],args:{menuData:F,tabLabel:"Project",onSelectMenuItem:()=>{}},parameters:{docs:{description:{component:`Closing a menu always hands focus back to its trigger, because the tab order depends on it. What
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
