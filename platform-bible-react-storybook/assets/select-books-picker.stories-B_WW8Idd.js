import{j as o,r as B}from"./iframe-m6PJQqMq.js";import{c as _}from"./index.es-CMr98bIc.js";import{a as x}from"./index-Djqx9YCk.js";import{S as p,s as S,g as T}from"./select-books-picker.component-AVxF5riF.js";import"./preload-helper-Dp1pzeXC.js";import"./index-oeFolKwe.js";import"./index-D_iAePuV.js";import"./book-item.utils-DTxVinmi.js";import"./command-gG4KW50O.js";import"./index-CNpF8TF5.js";import"./index-DUw90WEm.js";import"./index-_xT1Ak5v.js";import"./index-CZqs6PhH.js";import"./index-B8MY6NrV.js";import"./index-C9QEkq5Z.js";import"./index-CBT_9tS6.js";import"./index-WloPJtP_.js";import"./index-DBuqPY7V.js";import"./index-BqNCpdAq.js";import"./index-hZxbMOAH.js";import"./utils-Dvaozg0g.js";import"./dialog-D0XqAj6P.js";import"./z-index-BnRf5LmQ.js";import"./button-BF5HWyx6.js";import"./index-83JzeEEy.js";import"./createReactComponent-B6tAAxMm.js";import"./input-group-DBstarmI.js";import"./input-RYyhhEGK.js";import"./IconCheck-BaC-6Bnw.js";import"./focus.util-BFSutBVu.js";import"./use-dismiss-on-window-blur.hook-BSfhihfv.js";import"./popover-COttMAC2.js";import"./portal-container.context-DesIpEib.js";import"./index-B-YwZbYZ.js";import"./floating-ui.dom-CQVRXqPN.js";import"./index-Cg64HUNu.js";import"./chevrons-up-down-BMwqFkOw.js";import"./createLucideIcon-DDWI5fqH.js";const{expect:d,within:E}=__STORYBOOK_MODULE_TEST__,O="1".repeat(_.allBookIds.length),I={"%webView_book_selector_books_selected%":"Books selected","%webView_book_selector_select_books%":"Select books...","%webView_book_selector_search_books%":"Search books...","%webView_book_selector_select_all%":"Select all","%webView_book_selector_clear_all%":"Clear all","%webView_book_selector_no_book_found%":"No book found.","%scripture_section_ot_long%":"Old Testament","%scripture_section_nt_long%":"New Testament","%scripture_section_dc_long%":"Deuterocanonical","%scripture_section_extra_long%":"Extra material"};function A({selectedBookIds:e,onChangeSelectedBookIds:r,...t}){const[n,a]=B.useState(e);return o.jsx("div",{className:"tw:max-w-md tw:p-4",children:o.jsx(p,{...t,selectedBookIds:n,onChangeSelectedBookIds:s=>{a(s),r(s)}})})}const ge={title:"Advanced/Select Books Picker",component:p,tags:["autodocs"],parameters:{docs:{description:{component:'The standalone searchable dropdown (combobox) used by SelectBooks. It offers a trigger button summarizing the selection, a searchable list of available books grouped by section, "Select all" / "Clear all" shortcuts, and shift-click range selection.'}}},args:{availableBookInfo:O,selectedBookIds:["GEN","EXO","MAT"],localizedStrings:I,onChangeSelectedBookIds:e=>console.log("Selected books changed:",e)},render:e=>o.jsx(A,{...e})},i={parameters:{docs:{description:{story:"Open the dropdown to search, select all/clear all, or shift-click to select a range."}}}},h=x(["RUT","JON","MRK","PHM"]);function j(e){const[r,t]=B.useState([]);return o.jsx("div",{className:"tw:w-80 tw:p-4",children:o.jsx(p,{...e,availableBookInfo:h,selectedBookIds:r,onChangeSelectedBookIds:t,placeholder:"All books",customSelectedText:S(r,T(h),"All books"),buttonClassName:"tw:w-full tw:max-w-none",popoverContentClassName:"tw:w-80"})})}const c={render:e=>o.jsx(j,{...e}),parameters:{docs:{description:{story:"A filter over the books some data spans rather than a project's books. The offered books come from `getBooksPresentFromBookIds`, the trigger names the selection instead of counting it, the trigger fills its container, and the dropdown is narrowed to fit."}}}},l={args:{selectedBookIds:["GEN","EXO","LEV","NUM","DEU","JOS","JDG","RUT","1SA","2SA","MAT","MRK","LUK","JHN","ACT"]},globals:{viewport:{value:"shortWebView"}},decorators:[e=>o.jsx("div",{className:"tw:flex tw:h-screen tw:w-full tw:flex-col tw:justify-end tw:p-2",children:o.jsx(e,{})})],play:async({canvasElement:e,userEvent:r,step:t})=>{const n=E(e.ownerDocument.body);await t("Open the picker from a trigger pinned to the bottom of a short viewport",async()=>{await r.click(n.getByRole("combobox"))}),await t("The search input stays on screen even though the popover flipped",async()=>{const s=(await n.findByPlaceholderText("Search books...")).getBoundingClientRect().top;await d(s).toBeGreaterThanOrEqual(0)}),await t("The book list absorbs the shortfall by scrolling instead of overflowing",async()=>{const a=await n.findByRole("dialog"),{height:s}=a.getBoundingClientRect();await d(s).toBeLessThanOrEqual(e.ownerDocument.documentElement.clientHeight)})},parameters:{layout:"fullscreen",viewport:{options:{shortWebView:{name:"Short web view",styles:{width:"640px",height:"300px"}}}},docs:{description:{story:"Regression guard for the books picker overrunning a short viewport. The picker sits at the bottom of a short viewport, so opening it flips the popover upward. The play function asserts that the search input stays on screen and that the popover fits within the viewport; before the fix the full-height popover overran the top and clipped the search input away inside a web view."}}}};var m,w,u;i.parameters={...i.parameters,docs:{...(m=i.parameters)==null?void 0:m.docs,source:{originalSource:`{
  parameters: {
    docs: {
      description: {
        story: 'Open the dropdown to search, select all/clear all, or shift-click to select a range.'
      }
    }
  }
}`,...(u=(w=i.parameters)==null?void 0:w.docs)==null?void 0:u.source}}};var g,b,f;c.parameters={...c.parameters,docs:{...(g=c.parameters)==null?void 0:g.docs,source:{originalSource:`{
  render: args => <BooksOutsideAProjectExample {...args} />,
  parameters: {
    docs: {
      description: {
        story: "A filter over the books some data spans rather than a project's books. The offered " + 'books come from \`getBooksPresentFromBookIds\`, the trigger names the selection instead ' + 'of counting it, the trigger fills its container, and the dropdown is narrowed to fit.'
      }
    }
  }
}`,...(f=(b=c.parameters)==null?void 0:b.docs)==null?void 0:f.source}}};var k,v,y;l.parameters={...l.parameters,docs:{...(k=l.parameters)==null?void 0:k.docs,source:{originalSource:`{
  args: {
    selectedBookIds: ['GEN', 'EXO', 'LEV', 'NUM', 'DEU', 'JOS', 'JDG', 'RUT', '1SA', '2SA', 'MAT', 'MRK', 'LUK', 'JHN', 'ACT']
  },
  // The popover portals to \`document.body\`, so Radix measures collisions against the viewport —
  // a short wrapper element around the trigger would not constrain it. Only a short viewport
  // reproduces the web view this bug was reported in, hence the small-screen global plus a
  // full-bleed layout that lets the decorator own the whole of it.
  globals: {
    viewport: {
      value: 'shortWebView'
    }
  },
  decorators: [Story => <div className="tw:flex tw:h-screen tw:w-full tw:flex-col tw:justify-end tw:p-2">
        <Story />
      </div>],
  play: async ({
    canvasElement,
    userEvent,
    step
  }) => {
    const body = within(canvasElement.ownerDocument.body);
    await step('Open the picker from a trigger pinned to the bottom of a short viewport', async () => {
      await userEvent.click(body.getByRole('combobox'));
    });
    await step('The search input stays on screen even though the popover flipped', async () => {
      // The regression: at full height the popover overran the top of the viewport and took the
      // search input with it, leaving no way to filter the list.
      const searchInput = await body.findByPlaceholderText('Search books...');
      const inputTop = searchInput.getBoundingClientRect().top;
      await expect(inputTop).toBeGreaterThanOrEqual(0);
    });
    await step('The book list absorbs the shortfall by scrolling instead of overflowing', async () => {
      const popover = await body.findByRole('dialog');
      const {
        height
      } = popover.getBoundingClientRect();
      await expect(height).toBeLessThanOrEqual(canvasElement.ownerDocument.documentElement.clientHeight);
    });
  },
  parameters: {
    layout: 'fullscreen',
    // A web view docked into a short panel — the shape this bug was reported in. Storybook's
    // stock viewports are all phone-portrait or taller, none short enough to reproduce it.
    viewport: {
      options: {
        shortWebView: {
          name: 'Short web view',
          styles: {
            width: '640px',
            height: '300px'
          }
        }
      }
    },
    docs: {
      description: {
        story: 'Regression guard for the books picker overrunning a short viewport. The picker sits at ' + 'the bottom of a short viewport, so opening it flips the popover upward. The play ' + 'function asserts that the search input stays on screen and that the popover fits ' + 'within the viewport; before the fix the full-height popover overran the top and ' + 'clipped the search input away inside a web view.'
      }
    }
  }
}`,...(y=(v=l.parameters)==null?void 0:v.docs)==null?void 0:y.source}}};const be=["Default","BooksOutsideAProject","ConstrainedHeightFlipsUpward"];export{c as BooksOutsideAProject,l as ConstrainedHeightFlipsUpward,i as Default,be as __namedExportsOrder,ge as default};
