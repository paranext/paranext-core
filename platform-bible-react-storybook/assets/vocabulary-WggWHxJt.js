import{j as e,M as o}from"./iframe-BqVhymvD.js";import{useMDXComponents as r}from"./index-8wd63O9Q.js";import"./preload-helper-Dp1pzeXC.js";function s(t){const n={a:"a",code:"code",h1:"h1",h2:"h2",h3:"h3",p:"p",pre:"pre",...r(),...t.components};return e.jsxs(e.Fragment,{children:[e.jsx(o,{title:"Guidelines/Vocabulary"}),`
`,`
`,e.jsx(n.h1,{id:"vocabulary",children:"Vocabulary"}),`
`,e.jsx(n.p,{children:"Vocabulary isn’t a glossary or a dictionary. It contains usage guidelines for terms specific to products, extensions, and training in the Paratext Ecosystem."}),`
`,e.jsxs(n.p,{children:["To recommend additions, ",e.jsx(n.a,{href:"mailto:feedback+studio@paratext.org",children:"email the UX team"})," or make a pull request to ",e.jsx(n.a,{href:"https://github.com/paranext/paranext-core/tree/main/src/stories/Vocabulary.mdx",rel:"nofollow",children:"this file on Github"}),"."]}),`
`,e.jsx(n.h2,{id:"user-facing-vocabulary",children:"User-facing vocabulary"}),`
`,e.jsx(n.h3,{id:"my-vs-your",children:"my vs. your"}),`
`,e.jsx(n.p,{children:'Use "your", not "my", in the UI and related text'}),`
`,e.jsx(n.p,{children:`Using second person maintains a consistent voice and promotes a friendly, conversational quality. While "my" can feel personal, it risks encroaching on a user's sense of personal space and attributing choices to them that they haven't made. "Your" is clearer and avoids confusion because it can be used more consistently. For example, try writing this error message with "my":`}),`
`,e.jsx(n.pre,{children:e.jsx(n.code,{className:"language-diff",children:`+ The following files are different from the shared project.  Do you wish to overwrite them with the shared project files?
- The following files are different from the shared project.  Do I wish to overwrite them with the shared project files?
`})}),`
`,e.jsx(n.p,{children:`Since some messages are best given in the second person, we use "your" to refer to the user. This keeps the focus on the user's actions and choices, while still allowing for a personal touch when needed.`}),`
`,e.jsx(n.h3,{id:"entry",children:"entry"}),`
`,e.jsx(n.p,{children:"Use entry to refer to a single item in a list."}),`
`,e.jsx(n.h3,{id:"filter",children:"filter"}),`
`,e.jsx(n.p,{children:"Use filter for UI elements that narrow down lists by type, language, or other criteria."}),`
`,e.jsx(n.h2,{id:"development-vocabulary",children:"Development vocabulary"}),`
`,e.jsx(n.h3,{id:"badge",children:"badge"}),`
`,e.jsx(n.p,{children:"Use badge for small UI elements that highlight status or category (e.g., installed, update available)."}),`
`,e.jsx(n.h3,{id:"muted",children:"muted"}),`
`,e.jsx(n.p,{children:"Use muted for text or UI elements that are less prominent, often for secondary information."}),`
`,e.jsx(n.h3,{id:"ghost",children:"ghost"}),`
`,e.jsx(n.p,{children:"Use ghost for control styles with very low emphasis. Ghost styles lack visual indications of their bounds, such as background color or border (unless they're hovered or focused). Ghost styles are often used in toolbars, dropdowns, or secondary actions."}),`
`]})}function h(t={}){const{wrapper:n}={...r(),...t.components};return n?e.jsx(n,{...t,children:e.jsx(s,{...t})}):s(t)}export{h as default};
