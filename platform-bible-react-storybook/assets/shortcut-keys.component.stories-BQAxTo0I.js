import{j as e}from"./iframe-m6PJQqMq.js";import{S as f,a as K}from"./shortcut-keys.component-7auQVt0r.js";import"./preload-helper-Dp1pzeXC.js";import"./index-Djqx9YCk.js";import"./index.es-CMr98bIc.js";import"./index-oeFolKwe.js";import"./index-D_iAePuV.js";import"./kbd-Ls61xOng.js";import"./utils-Dvaozg0g.js";import"./tooltip-CW6YzpIj.js";import"./button-BF5HWyx6.js";import"./index-83JzeEEy.js";import"./index-CZqs6PhH.js";import"./z-index-BnRf5LmQ.js";import"./portal-container.context-DesIpEib.js";import"./index-DUw90WEm.js";import"./index-_xT1Ak5v.js";import"./index-B8MY6NrV.js";import"./index-CBT_9tS6.js";import"./index-WloPJtP_.js";import"./index-DBuqPY7V.js";import"./index-C9QEkq5Z.js";import"./index-B-YwZbYZ.js";import"./floating-ui.dom-CQVRXqPN.js";import"./index-Cg64HUNu.js";import"./index-hZxbMOAH.js";import"./index-C9eupDmV.js";const X={title:"Basics/ShortcutKeys",component:f,tags:["autodocs","test"],parameters:{docs:{description:{component:"\nRenders one already-resolved keyboard shortcut hint as keycaps: a single key is a lone `Kbd`, while a combination puts each key in its own `Kbd` inside a `KbdGroup`. Prefer this over building the `KbdGroup` by hand. It follows the hint's own spelling (see [Guidelines/Keyboard shortcuts](?path=/docs/guidelines-keyboard-shortcuts--docs)): macOS symbols sit adjacent with no separator, while Windows/Linux keys get a literal `+` between keycaps. Choosing the spelling for the user's OS is up to the caller.\n\nHovering the keycaps shows a tooltip that reads the shortcut out (\"Press Control and +\"). The app provides its text at the root of every window and web view through `ShortcutKeysLocalizedStringsProvider`, which these stories add themselves. Inside another tooltip's content the keycaps add no tooltip of their own.\n\n`hint` takes a single key combination — such as a menu item's `shortcut` string — not a raw keyboard shortcuts catalog `keys` string with `/`-separated alternatives.\n        "}}},argTypes:{hint:{control:"text",description:"One already-resolved keyboard shortcut hint to render as keycaps."}},decorators:[a=>e.jsx(K,{localizedStrings:{"%shortcutKeys_tooltip%":"Press {keys}"},children:e.jsx("div",{className:"tw:p-4",children:e.jsx(a,{})})})]},t={args:{hint:"F7"},parameters:{docs:{description:{story:"A single-key shortcut renders as one naked `Kbd`, with no surrounding `KbdGroup`."}}}},s={args:{hint:"Ctrl+Shift+N"},parameters:{docs:{description:{story:"The Windows/Linux spelling: each key gets its own keycap, joined by a plain-text `+`."}}}},r={args:{hint:"⇧⌘Z"},parameters:{docs:{description:{story:"The macOS spelling: modifier symbols sit adjacent with no separator between the keycaps."}}}},o={args:{hint:"Ctrl++"},parameters:{docs:{description:{story:"A `+` directly after another `+` is the key itself rather than a separator, so this renders two keycaps (`Ctrl` and `+`), not three."}}}},n={render:a=>e.jsxs("div",{className:"tw:flex tw:w-64 tw:items-center tw:justify-between tw:rounded-sm tw:bg-popover tw:px-2 tw:py-1.5 tw:text-sm",children:[e.jsx("span",{children:"Redo"}),e.jsx(f,{...a})]}),args:{hint:"⇧⌘Z"},parameters:{docs:{description:{story:"A typical consumer: a menu item row with its label on the start side and the shortcut hint on the end side."}}}};var i,d,c;t.parameters={...t.parameters,docs:{...(i=t.parameters)==null?void 0:i.docs,source:{originalSource:`{
  args: {
    hint: 'F7'
  },
  parameters: {
    docs: {
      description: {
        story: 'A single-key shortcut renders as one naked \`Kbd\`, with no surrounding \`KbdGroup\`.'
      }
    }
  }
}`,...(c=(d=t.parameters)==null?void 0:d.docs)==null?void 0:c.source}}};var p,h,m;s.parameters={...s.parameters,docs:{...(p=s.parameters)==null?void 0:p.docs,source:{originalSource:`{
  args: {
    hint: 'Ctrl+Shift+N'
  },
  parameters: {
    docs: {
      description: {
        story: 'The Windows/Linux spelling: each key gets its own keycap, joined by a plain-text \`+\`.'
      }
    }
  }
}`,...(m=(h=s.parameters)==null?void 0:h.docs)==null?void 0:m.source}}};var l,u,y;r.parameters={...r.parameters,docs:{...(l=r.parameters)==null?void 0:l.docs,source:{originalSource:`{
  args: {
    hint: '⇧⌘Z'
  },
  parameters: {
    docs: {
      description: {
        story: 'The macOS spelling: modifier symbols sit adjacent with no separator between the keycaps.'
      }
    }
  }
}`,...(y=(u=r.parameters)==null?void 0:u.docs)==null?void 0:y.source}}};var w,g,b;o.parameters={...o.parameters,docs:{...(w=o.parameters)==null?void 0:w.docs,source:{originalSource:`{
  args: {
    hint: 'Ctrl++'
  },
  parameters: {
    docs: {
      description: {
        story: 'A \`+\` directly after another \`+\` is the key itself rather than a separator, so this renders two keycaps (\`Ctrl\` and \`+\`), not three.'
      }
    }
  }
}`,...(b=(g=o.parameters)==null?void 0:g.docs)==null?void 0:b.source}}};var k,S,x;n.parameters={...n.parameters,docs:{...(k=n.parameters)==null?void 0:k.docs,source:{originalSource:`{
  render: args => <div className="tw:flex tw:w-64 tw:items-center tw:justify-between tw:rounded-sm tw:bg-popover tw:px-2 tw:py-1.5 tw:text-sm">
      <span>Redo</span>
      <ShortcutKeys {...args} />
    </div>,
  args: {
    hint: '⇧⌘Z'
  },
  parameters: {
    docs: {
      description: {
        story: 'A typical consumer: a menu item row with its label on the start side and the shortcut hint on the end side.'
      }
    }
  }
}`,...(x=(S=n.parameters)==null?void 0:S.docs)==null?void 0:x.source}}};const Y=["SingleKey","WindowsMultiKey","MacOsAdjacentSymbols","CtrlPlusPlus","InMenuRow"];export{o as CtrlPlusPlus,n as InMenuRow,r as MacOsAdjacentSymbols,t as SingleKey,s as WindowsMultiKey,Y as __namedExportsOrder,X as default};
