import{f as N}from"./index-Djqx9YCk.js";import{R as b}from"./recent-searches.component-BMjP_pdr.js";import"./index.es-CMr98bIc.js";import"./index-oeFolKwe.js";import"./index-D_iAePuV.js";import"./iframe-m6PJQqMq.js";import"./preload-helper-Dp1pzeXC.js";import"./button-BF5HWyx6.js";import"./index-83JzeEEy.js";import"./utils-Dvaozg0g.js";import"./index-CZqs6PhH.js";import"./dropdown-menu-DPi6ztcB.js";import"./menu.context-BCxXhtkt.js";import"./use-dismiss-on-window-blur.hook-BSfhihfv.js";import"./z-index-BnRf5LmQ.js";import"./createReactComponent-B6tAAxMm.js";import"./IconChevronRight-OGmciPeP.js";import"./index-DUw90WEm.js";import"./index-_xT1Ak5v.js";import"./index-DSwjgdiN.js";import"./index-B8MY6NrV.js";import"./index-CBT_9tS6.js";import"./index-WloPJtP_.js";import"./index-DBuqPY7V.js";import"./index-BqNCpdAq.js";import"./index-C9QEkq5Z.js";import"./index-B-YwZbYZ.js";import"./floating-ui.dom-CQVRXqPN.js";import"./index-Cg64HUNu.js";import"./index-hZxbMOAH.js";import"./index-BZHe0ooT.js";import"./IconCheck-BaC-6Bnw.js";import"./tooltip-CW6YzpIj.js";import"./portal-container.context-DesIpEib.js";import"./index-C9eupDmV.js";import"./createLucideIcon-DDWI5fqH.js";const{expect:o,fn:f,screen:r,within:T}=__STORYBOOK_MODULE_TEST__,i=[{book:"GEN",chapterNum:1,verseNum:1},{book:"EXO",chapterNum:2,verseNum:3},{book:"MAT",chapterNum:15,verseNum:1}],pe={title:"Advanced/RecentSearches",component:b,tags:["autodocs"],parameters:{docs:{description:{component:'A clock button that opens the list of references the user visited most recently, and reports the one they pick.\n\nIt is a **menu**, not a listbox: picking an item runs an action and closes the list, which is what menu semantics (`role="menu"` / `role="menuitem"`, roving focus, type-ahead, Escape to close) describe. Consumers querying these roles are relying on a documented contract — see the `adr-recent-searches-menu-semantics` entry in `Architecture-Decisions.md`.\n\nThe menu is deliberately non-modal. It usually opens beside a search box the user is still typing in, often inside another popover, so it must not trap focus or stop the surrounding controls responding to clicks.\n\nRenders nothing at all when there are no recent searches, so a caller can mount it unconditionally.'}}},args:{recentSearches:i,onSearchItemSelect:f(),renderItem:e=>N(e,"English"),getItemKey:e=>`${e.book}-${e.chapterNum}-${e.verseNum}`,buttonClassName:"tw:h-9 tw:w-9"}},a={},t={args:{recentSearches:[]}},n={play:async({canvas:e,step:s,args:k,userEvent:c})=>{await s("Open the recent searches menu",async()=>{await c.click(e.getByRole("button",{name:"Show recent searches"}))}),await s("The list uses menu semantics, not listbox semantics",async()=>{await o(await r.findByRole("menu")).toBeInTheDocument(),await o(r.getAllByRole("menuitem")).toHaveLength(i.length),await o(r.queryByRole("option")).not.toBeInTheDocument()}),await s("Picking an entry reports it to the caller",async()=>{const v=r.getByRole("menu");await c.click(T(v).getByRole("menuitem",{name:/Exodus 2:3/})),await o(k.onSearchItemSelect).toHaveBeenCalledWith(i[1])})}};var m,p,l;a.parameters={...a.parameters,docs:{...(m=a.parameters)==null?void 0:m.docs,source:{originalSource:"{}",...(l=(p=a.parameters)==null?void 0:p.docs)==null?void 0:l.source}}};var u,h,d,y,g;t.parameters={...t.parameters,docs:{...(u=t.parameters)==null?void 0:u.docs,source:{originalSource:`{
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
