import{f as N}from"./index-Djqx9YCk.js";import{R as b}from"./recent-searches.component-gtNU6cl5.js";import"./index.es-CMr98bIc.js";import"./index-oeFolKwe.js";import"./index-D_iAePuV.js";import"./iframe-BqVhymvD.js";import"./preload-helper-Dp1pzeXC.js";import"./button-CJjE8xuV.js";import"./index-83JzeEEy.js";import"./utils-Dvaozg0g.js";import"./index-C2V3EPPW.js";import"./dropdown-menu-BQaVywdN.js";import"./menu.context-B0_91dO4.js";import"./use-dismiss-on-window-blur.hook-Z50hPiRE.js";import"./z-index-BnRf5LmQ.js";import"./createReactComponent-Df_jlw4U.js";import"./IconChevronRight-Do-u5mU7.js";import"./index-B9ibTAxE.js";import"./index-ZxI48_mX.js";import"./index-Bw6j6SEk.js";import"./index-DyTyIAGl.js";import"./index-C3urX8nI.js";import"./index-CGGfckMq.js";import"./index-Dt3LJWVH.js";import"./index-J0C2fMl-.js";import"./index-BB_oP_II.js";import"./index-6muXQ6PE.js";import"./floating-ui.dom-CQVRXqPN.js";import"./index-1_eQXerM.js";import"./index-CQTiUAgD.js";import"./index-Bovqq9c6.js";import"./IconCheck-DfiPO2ml.js";import"./tooltip-D2AoUjJm.js";import"./portal-container.context-B763D8TM.js";import"./index-BODpQFKG.js";import"./createLucideIcon-yGzz0lPT.js";const{expect:o,fn:f,screen:r,within:T}=__STORYBOOK_MODULE_TEST__,i=[{book:"GEN",chapterNum:1,verseNum:1},{book:"EXO",chapterNum:2,verseNum:3},{book:"MAT",chapterNum:15,verseNum:1}],pe={title:"Advanced/RecentSearches",component:b,tags:["autodocs"],parameters:{docs:{description:{component:'A clock button that opens the list of references the user visited most recently, and reports the one they pick.\n\nIt is a **menu**, not a listbox: picking an item runs an action and closes the list, which is what menu semantics (`role="menu"` / `role="menuitem"`, roving focus, type-ahead, Escape to close) describe. Consumers querying these roles are relying on a documented contract — see the `adr-recent-searches-menu-semantics` entry in `Architecture-Decisions.md`.\n\nThe menu is deliberately non-modal. It usually opens beside a search box the user is still typing in, often inside another popover, so it must not trap focus or stop the surrounding controls responding to clicks.\n\nRenders nothing at all when there are no recent searches, so a caller can mount it unconditionally.'}}},args:{recentSearches:i,onSearchItemSelect:f(),renderItem:e=>N(e,"English"),getItemKey:e=>`${e.book}-${e.chapterNum}-${e.verseNum}`,buttonClassName:"tw:h-9 tw:w-9"}},a={},t={args:{recentSearches:[]}},n={play:async({canvas:e,step:s,args:k,userEvent:c})=>{await s("Open the recent searches menu",async()=>{await c.click(e.getByRole("button",{name:"Show recent searches"}))}),await s("The list uses menu semantics, not listbox semantics",async()=>{await o(await r.findByRole("menu")).toBeInTheDocument(),await o(r.getAllByRole("menuitem")).toHaveLength(i.length),await o(r.queryByRole("option")).not.toBeInTheDocument()}),await s("Picking an entry reports it to the caller",async()=>{const v=r.getByRole("menu");await c.click(T(v).getByRole("menuitem",{name:/Exodus 2:3/})),await o(k.onSearchItemSelect).toHaveBeenCalledWith(i[1])})}};var m,p,l;a.parameters={...a.parameters,docs:{...(m=a.parameters)==null?void 0:m.docs,source:{originalSource:"{}",...(l=(p=a.parameters)==null?void 0:p.docs)==null?void 0:l.source}}};var u,h,d,y,g;t.parameters={...t.parameters,docs:{...(u=t.parameters)==null?void 0:u.docs,source:{originalSource:`{
  args: {
    recentSearches: []
  }
}`,...(d=(h=t.parameters)==null?void 0:h.docs)==null?void 0:d.source},description:{story:`The component returns nothing when the list is empty, so the canvas below is intentionally blank
— a caller never has to guard the render itself.`,...(g=(y=t.parameters)==null?void 0:y.docs)==null?void 0:g.description}}};var w,E,R,S,B;n.parameters={...n.parameters,docs:{...(w=n.parameters)==null?void 0:w.docs,source:{originalSource:`{
  play: async ({
    canvas,
    step,
    args,
    userEvent
  }) => {
    await step('Open the recent searches menu', async () => {
      await userEvent.click(canvas.getByRole('button', {
        name: 'Show recent searches'
      }));
    });
    await step('The list uses menu semantics, not listbox semantics', async () => {
      // The menu portals out of the canvas, so query the whole document rather than \`canvas\`.
      await expect(await screen.findByRole('menu')).toBeInTheDocument();
      await expect(screen.getAllByRole('menuitem')).toHaveLength(RECENT_REFERENCES.length);
      await expect(screen.queryByRole('option')).not.toBeInTheDocument();
    });
    await step('Picking an entry reports it to the caller', async () => {
      const menu = screen.getByRole('menu');
      await userEvent.click(within(menu).getByRole('menuitem', {
        name: /Exodus 2:3/
      }));
      await expect(args.onSearchItemSelect).toHaveBeenCalledWith(RECENT_REFERENCES[1]);
    });
  }
}`,...(R=(E=n.parameters)==null?void 0:E.docs)==null?void 0:R.source},description:{story:"Opens the menu and picks an entry, asserting the roles the component promises consumers.",...(B=(S=n.parameters)==null?void 0:S.docs)==null?void 0:B.description}}};const le=["Default","NoRecentSearches","PickingARecentSearch"];export{a as Default,t as NoRecentSearches,n as PickingARecentSearch,le as __namedExportsOrder,pe as default};
